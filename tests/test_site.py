"""Build/content checks and real SQLite/HTTP counter tests; no external services."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "scripts"))
from build import build, load_tools, markdown, validate_tools
from posts import load_posts
from serve import Counter, handler, ThreadingHTTPServer


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links, self.ids, self.images, self.duplicate_ids = [], set(), [], []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            if attrs["id"] in self.ids:
                self.duplicate_ids.append(attrs["id"])
            self.ids.add(attrs["id"])
        if tag == "img":
            self.images.append(attrs)
        for key in ("href", "src"):
            if attrs.get(key):
                self.links.append(attrs[key])
        if attrs.get("srcset"):
            for candidate in attrs["srcset"].split(","):
                url = candidate.strip().split()[0]
                if url:
                    self.links.append(url)


class SiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build()

    def test_ai_tools_collection(self):
        dist = ROOT / "dist"
        html = (dist / "projects/ai-tools.html").read_text(encoding="utf-8")
        projects = (dist / "projects/index.html").read_text(encoding="utf-8")
        home = (dist / "index.html").read_text(encoding="utf-8")
        tools = load_tools()
        self.assertIn('<h1>AI tools</h1>', html)
        self.assertIn('href="/projects/" aria-current="page"', html)
        skill_pack = 'href="https://github.com/lflowers01/skill-pack" target="_blank" rel="noopener"'
        self.assertIn(skill_pack, html.split('How to install', 1)[0])
        self.assertRegex(projects, r'class="project-card[^"]*" href="/projects/ai-tools"')
        self.assertEqual(projects.split('class="project-card', 1)[1].split('href="', 1)[1].split('"', 1)[0], '/projects/ai-tools')
        self.assertEqual(home.split('class="project-card', 1)[1].split('href="', 1)[1].split('"', 1)[0], '/projects/ai-tools')
        self.assertIn('src="/assets/projects/ai-tools.webp"', home)
        self.assertNotIn('href="/projects/academic-dashboard"', home)
        self.assertNotIn('href="/projects/academic-dashboard"', projects)
        self.assertIn('/projects/ai-tools</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        positions = [html.index(f'id="{tool["id"]}" data-tool-type=') for tool in tools]
        self.assertEqual(positions, sorted(positions))
        for item, tool in zip(html.split('<article class="tool-entry"')[1:], tools):
            if tool["status"] == "Available":
                self.assertIn(f'href="{tool["repo"]}"', item)
                self.assertIn('data-copy-install hidden', item)
            else:
                self.assertNotIn('class="tool-actions"', item.split('</article>', 1)[0])
        self.assertIn('href="/projects/academic-dashboard">Read the build notes</a>', html)
        self.assertIn('<em>Purdue students only</em>', html)
        self.assertNotIn('jack-and-jill-career-ops', html)

    def test_ai_tools_validation(self):
        tool = {"id": "sample", "type": "MCP", "status": "Available", "repo": "https://github.com/example/repo"}
        for entries, error in (
            ([tool, tool], "duplicate id"),
            ([dict(tool, type="Library")], "unknown type"),
            ([{key: value for key, value in tool.items() if key != "repo"}], "HTTPS repo"),
            ([dict(tool, repo="")], "HTTPS repo"),
            ([dict(tool, repo="http://github.com/example/repo")], "HTTPS repo"),
            ([dict(tool, enabled="yes")], "enabled must be true or false"),
            ([dict(tool, extra=True)], "unknown fields"),
            ([dict(tool, status="Archived")], "unknown status"),
            ([dict(tool, install_prompt=123)], "install_prompt must be text"),
        ):
            with self.subTest(error=error), self.assertRaisesRegex(ValueError, error):
                validate_tools(entries)
        with self.assertRaisesRegex(ValueError, "report target does not exist"):
            validate_tools([dict(tool, report="/projects/missing-project")], project_files={"existing-project"})
        with tempfile.TemporaryDirectory() as temp:
            (Path(temp) / "AI Tools.md").write_text("# Reserved\n\nBody", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "ai-tools is reserved"):
                load_posts(temp, "projects")

    def test_clean_urls_without_html(self):
        import re as _re
        self.assertTrue(json.loads((ROOT / 'vercel.json').read_text(encoding='utf-8')).get('cleanUrls'))
        for path in (ROOT / 'dist').rglob('*.html'):
            html = path.read_text(encoding='utf-8')
            self.assertFalse(_re.findall(r'href="/[^"]*\.html', html), str(path))
            self.assertNotRegex(html, r'rel="canonical" href="[^"]*\.html"', str(path))
        self.assertNotIn('.html</loc>', (ROOT / 'dist/sitemap.xml').read_text(encoding='utf-8'))

    def test_every_local_destination_and_fragment(self):
        pages = {}
        for path in (ROOT / "dist").rglob("*.html"):
            parser = Links()
            parser.feed(path.read_text(encoding="utf-8"))
            self.assertFalse(parser.duplicate_ids, str(path))
            pages[path] = parser
            for image in parser.images:
                self.assertIn("alt", image, str(path))
        for source, parser in pages.items():
            for link in parser.links:
                parts = urlsplit(link)
                if parts.scheme or parts.netloc:
                    continue
                dest = ROOT / "dist" / unquote(parts.path).lstrip("/") if parts.path.startswith("/") else source.parent / unquote(parts.path)
                if not parts.path:
                    dest = source
                if dest.is_dir():
                    dest /= "index.html"
                elif not dest.suffix:
                    dest = dest.with_suffix(".html")
                self.assertTrue(dest.is_file(), f"{source.name}: {link}")
                if parts.fragment and dest.suffix == ".html":
                    self.assertIn(unquote(parts.fragment), pages[dest].ids, f"{source.name}: {link}")

    def test_off_site_links_open_in_new_tab(self):
        import re
        for path in (ROOT / "dist").glob("**/*.html"):
            if "archive" in path.parts and path.parent.name == "archive":
                continue  # the packaged game is a historical build, not site markup
            for a in re.findall(r"<a\s[^>]*>", path.read_text(encoding="utf-8")):
                href = re.search(r'href="(https?://[^"]+)"', a)
                if href and urlsplit(href.group(1)).hostname == "ring.purduehackers.com" and urlsplit(href.group(1)).path in ("/previous", "/next"):
                    self.assertNotIn('target=', a)
                    self.assertNotIn('noreferrer', a)
                elif href and urlsplit(href.group(1)).hostname != "www.lucasflowers.com":
                    self.assertIn('target="_blank"', a, f"{path.name}: {a}")
                    self.assertIn('rel="noopener"', a, f"{path.name}: {a}")
                if 'href="/Resume.pdf"' in a:
                    self.assertIn('target="_blank"', a, f"{path.name}: {a}")

    def test_search_metadata_and_square_favicon(self):
        import re
        import struct
        from urllib.robotparser import RobotFileParser
        base = 'https://www.lucasflowers.com'
        home = (ROOT / 'dist/index.html').read_text(encoding='utf-8')
        self.assertIn('Artificial Intelligence &amp; Computer Engineering', home)
        self.assertIn('John Martinson Honors College', home)
        self.assertIn(f'<link rel="canonical" href="{base}/">', home)
        self.assertIn('sizes="96x96" href="/assets/favicon.png"', home)
        self.assertTrue((ROOT / 'dist/favicon.ico').is_file())
        raw = (ROOT / 'dist/assets/favicon.png').read_bytes()
        self.assertEqual(raw[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual(struct.unpack('>II', raw[16:24]), (96, 96))
        self.assertEqual(raw[25], 6)  # RGBA keeps the surrounding padding transparent.
        for path in ('index.html', 'about.html'):
            html = (ROOT / 'dist' / path).read_text(encoding='utf-8')
            data = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html).group(1))
            person = next(item for item in data['@graph'] if item['@type'] == 'Person')
            self.assertEqual(person['name'], 'Lucas Flowers')
            self.assertEqual(person['url'], base + '/')
            self.assertIn('https://github.com/lflowers01', person['sameAs'])
        for path in ('index.html', 'about.html', 'projects/index.html'):
            html = (ROOT / 'dist' / path).read_text(encoding='utf-8')
            self.assertIn('property="og:title"', html)
            self.assertIn('property="og:description"', html)
            self.assertNotIn('name="robots" content="noindex"', html)
        sitemap = (ROOT / 'dist/sitemap.xml').read_text(encoding='utf-8')
        self.assertNotIn('lucasflowers.net', sitemap)
        for path in ('home-study.html', 'classic.html'):
            self.assertNotIn(path, sitemap)
            self.assertIn('name="robots" content="noindex"', (ROOT / 'dist' / path).read_text(encoding='utf-8'))
        robots = RobotFileParser()
        robots.parse((ROOT / 'dist/robots.txt').read_text(encoding='utf-8').splitlines())
        for bot in ('Googlebot', 'Googlebot-Image', 'OAI-SearchBot', 'Claude-SearchBot'):
            self.assertTrue(robots.can_fetch(bot, base + '/'))
            self.assertTrue(robots.can_fetch(bot, base + '/assets/favicon.png'))

    def test_credentials_under_portrait(self):
        home = (ROOT / 'dist/index.html').read_text(encoding='utf-8')
        self.assertIn('class="credentials"', home)
        self.assertIn('Now at', home)
        self.assertIn('alt="Purdue University"', home)
        self.assertNotIn('Previously at', home)  # a group with no entries is not shown
        sys.path.insert(0, str(ROOT / 'scripts'))
        from build import credentials_html
        html = credentials_html([{'name': 'Acme Robotics', 'when': 'previously', 'url': 'https://acme.example'}])
        self.assertIn('Previously at', html)
        self.assertIn('>Acme Robotics<', html)  # no logo: the name stands in

    def test_websites_page_is_the_client_page(self):
        html = (ROOT / 'dist/websites.html').read_text(encoding='utf-8')
        self.assertIn('Web building<br>services', html)
        self.assertNotIn('$400', html)
        self.assertIn('href="#start"', html)
        for name in ('name', 'email', 'organization', 'existing_site', 'pages', 'inspiration',
                     'photos', 'finish_date', 'maintenance', 'notes', 'website'):
            self.assertIn(f'name="{name}"', html)
        self.assertNotIn('name="writing"', html)
        self.assertNotIn('writing your content', html)
        self.assertIn('/assets/inquiry.js', html)
        home = (ROOT / 'dist/index.html').read_text(encoding='utf-8')
        self.assertNotIn('$400', home)
        self.assertIn('class="contact-button" href="/websites"', home)
        self.assertNotIn('Website%20help', home)

    def test_ai_page_is_its_own_client_page(self):
        html = (ROOT / 'dist/ai.html').read_text(encoding='utf-8')
        self.assertIn('AI help for your team', html)
        for phrase in ('nonprofit', 'after-school', 'children'):
            self.assertNotIn(phrase, html)
        self.assertIn('We keep private information out of the AI tools.', html)
        self.assertIn('href="#start">Book a free 30-minute call</a>', html)
        self.assertIn('within 3 business days', html)
        self.assertIn('Check before you trust.', html)
        self.assertIn('Count the time saved.', html)
        self.assertLess(html.index('Why now'), html.index('How I help'))
        self.assertLess(html.index('How I help'), html.index('How it works'))
        self.assertLess(html.index('How it works'), html.index('id="inquiry-form"'))
        self.assertIn('name="service" value="ai"', html)
        self.assertNotIn('$', html.split('<main', 1)[1].split('</main>')[0])  # no prices yet
        home = (ROOT / 'dist/index.html').read_text(encoding='utf-8')
        self.assertIn('href="/ai"', home)
        self.assertIn('Summer 2027 internships', home)
        self.assertIn('href="/ai"', (ROOT / 'dist/websites.html').read_text(encoding='utf-8'))

    def test_minimal_404_has_only_return_home(self):
        html = (ROOT / 'dist/404.html').read_text(encoding='utf-8')
        self.assertIn('<h1 class="sr-only">404</h1>', html)
        self.assertIn('id="error-art"', html)
        self.assertIn('>Return home</a>', html)
        self.assertIn('name="robots" content="noindex"', html)
        self.assertNotIn('<header', html)
        self.assertNotIn('<footer', html)
        self.assertNotIn('<nav', html)
        self.assertEqual(html.count('<a '), 1)

    def test_webring_links_follow_profile_links(self):
        home = (ROOT / "dist/index.html").read_text(encoding="utf-8")
        self.assertLess(home.index('class="profile-links"'), home.index('class="hero-webring"'))
        self.assertLess(home.index('class="hero-webring"'), home.index('</section>'))
        for direction in ('previous','next'):
            self.assertIn(f'href="https://ring.purduehackers.com/{direction}"',home)

    def test_promoted_layout_keeps_single_hero_and_main_storage(self):
        home = (ROOT / 'dist/index.html').read_text(encoding='utf-8')
        for value in ('data-home-study', 'class="study-about"', 'class="study-project-list"', '/assets/home-study.css', '/assets/home-study.js', 'data-home="true"'):
            self.assertIn(value, home)
        for value in ('data-object-forms', '/assets/home-study-objects.js', 'study.desk.', 'study.lf.photos.', 'class="study-banner"', 'name="robots" content="noindex"'):
            self.assertNotIn(value, home)
        self.assertIn('Rotating ASCII torus', home)
        self.assertIn('data-storage-prefix="desk."', home)

    def test_published_content_and_feed(self):
        home = (ROOT / "dist/index.html").read_text(encoding="utf-8")
        self.assertIn("John Martinson Honors College", home)
        self.assertNotIn("Pin a demo note", home)
        self.assertNotIn("project-template.html", home)
        self.assertIn('href="/projects/archive"', home)
        self.assertNotIn("<iframe", home)  # Remote audio connects only after explicit play.
        notes = load_posts(ROOT / "content/notes", "notes")
        notes_index = (ROOT / "dist/notes/index.html").read_text(encoding="utf-8")
        feed = ET.parse(ROOT / "dist/feed.xml")
        self.assertEqual(len(feed.findall("./channel/item")), len(notes))
        for note in notes[:3]:
            self.assertIn(f'/notes/{note["id"]}"', home)
        for note in notes:
            self.assertIn(f'/notes/{note["id"]}"', notes_index)
            self.assertTrue((ROOT / 'dist/notes' / (note['id'] + '.html')).is_file())
        self.assertNotIn("/notes/a-place-to-leave-things", home)
        ET.parse(ROOT / "dist/sitemap.xml")
        self.assertEqual(markdown('<script>alert(1)</script>'), '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>')

    def test_critical_css_subset_fonts_and_pruned_dist(self):
        dist = ROOT / "dist"
        site_css = (dist / "assets/site.css").read_text(encoding="utf-8")
        self.assertNotIn("@import", site_css)
        self.assertNotIn("Arial", site_css)
        self.assertIn(".report-source-link", site_css)
        self.assertIn("/assets/plan/DepartureMono-1.500.woff2", site_css)
        for page_rel in (
            "index.html",
            "websites.html",
            "ai.html",
            "projects/ai-tools.html",
            "projects/formal-proofs.html",
            "notes/fifty-years-out.html",
        ):
            html = (dist / page_rel).read_text(encoding="utf-8")
            self.assertRegex(
                html,
                r'<link rel="preload" href="/assets/plan/DepartureMono-1\.500\.woff2[^"]*" as="font" type="font/woff2" crossorigin>',
                page_rel,
            )
        kalam = (dist / "assets/fonts/Kalam-Regular.woff2").read_bytes()
        departure = (dist / "assets/plan/DepartureMono-1.500.woff2").read_bytes()
        self.assertEqual(kalam[:4], b"wOF2")
        self.assertEqual(departure[:4], b"wOF2")
        self.assertLess(len(kalam), 45_000)
        self.assertLess(len(departure), 12_000)
        for unreferenced in (
            "assets/plan/portrait-original.png",
            "assets/photos/boiler-up.png",
            "assets/fonts/Kalam-Regular.ttf",
            "assets/plan/demo.js",
            "assets/pages-revamp.css",
        ):
            self.assertFalse((dist / unreferenced).exists(), unreferenced)

    def test_responsive_images_intrinsic_dimensions_and_script_scoping(self):
        dist = ROOT / "dist"
        for page_rel in ("index.html", "websites.html", "projects/index.html", "projects/academic-dashboard.html", "projects/archive.html"):
            parser = Links()
            parser.feed((dist / page_rel).read_text(encoding="utf-8"))
            for img in parser.images:
                if not img.get("src"):
                    continue
                self.assertTrue(img.get("width", "").isdigit() and int(img["width"]) > 0, (page_rel, img))
                self.assertTrue(img.get("height", "").isdigit() and int(img["height"]) > 0, (page_rel, img))
        for lead_page in ("websites.html", "projects/index.html", "projects/academic-dashboard.html"):
            parser = Links()
            parser.feed((dist / lead_page).read_text(encoding="utf-8"))
            content_imgs = [img for img in parser.images if img.get("src", "").startswith(("/assets/projects/", "/assets/archive/"))]
            self.assertTrue(content_imgs, lead_page)
            first = content_imgs[0]
            self.assertNotEqual(first.get("loading"), "lazy", lead_page)
            self.assertEqual(first.get("fetchpriority"), "high", lead_page)
            self.assertRegex(first.get("srcset", ""), r"-800w\.webp\?v=[0-9a-f]{8} 800w", lead_page)
        for non_desk in ("about.html", "websites.html", "ai.html", "projects/ai-tools.html", "notes/meat-proxy.html"):
            self.assertNotIn("/assets/notebook.js", (dist / non_desk).read_text(encoding="utf-8"), non_desk)
        for desk_page in ("index.html", "home-study.html", "classic.html"):
            self.assertIn("/assets/notebook.js", (dist / desk_page).read_text(encoding="utf-8"), desk_page)

    def test_versioned_assets_and_cache_headers(self):
        import re
        vercel = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
        headers = vercel.get("headers", [])
        sources = {entry["source"]: dict((h["key"], h["value"]) for h in entry["headers"]) for entry in headers if "has" not in entry}
        versioned = [entry for entry in headers if entry.get("has")]
        self.assertTrue(versioned and "immutable" in versioned[0]["headers"][0]["value"])
        self.assertIn("/assets/(.*)", sources)
        self.assertIn("max-age=", sources["/assets/(.*)"]["Cache-Control"])
        self.assertNotIn("max-age=0", sources["/assets/(.*)"]["Cache-Control"])
        home = (ROOT / "dist/index.html").read_text(encoding="utf-8")
        self.assertRegex(home, r'href="/assets/site\.css\?v=[0-9a-f]{8}"')
        self.assertRegex(home, r'src="/assets/plan/demo-art\.js\?v=[0-9a-f]{8}"')

    def test_wowii_399c_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        home = (dist / "index.html").read_text(encoding="utf-8")
        projects = (dist / "projects/index.html").read_text(encoding="utf-8")
        proofs_index = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        report_path = dist / "projects/wowii-399c.html"
        self.assertTrue(report_path.is_file())
        report = report_path.read_text(encoding="utf-8")
        self.assertIn('/projects/wowii-399c</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        self.assertIn('/projects/formal-proofs</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing in (home, projects):
            self.assertIn('href="/projects/formal-proofs"', listing)
            self.assertLess(listing.index('href="/projects/ai-tools"'), listing.index('href="/projects/formal-proofs"'))
            self.assertNotIn('href="/projects/wowii-399c"', listing)
            self.assertNotIn('href="/projects/oeis-a278847"', listing)
        self.assertIn('src="/assets/projects/formal-proofs.webp"', home)
        self.assertIn('href="/projects/wowii-399c"', proofs_index)
        self.assertIn('href="/projects/oeis-a278847"', proofs_index)
        pdf_dist = dist / "assets/projects/wowii-399c-disproof.pdf"
        expected_wowii_sha = "533884b1c78607bfaa44684fca07eb74d1b18c6a2ebc6bb8e7c742589b69b6a6"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(hashlib.sha256(pdf_dist.read_bytes()).hexdigest(), expected_wowii_sha)
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            hashlib.sha256((ROOT / "assets/projects/wowii-399c-disproof.pdf").read_bytes()).hexdigest(),
        )
        self.assertIn('href="/assets/projects/wowii-399c-disproof.pdf" target="_blank" rel="noopener"', report)
        self.assertIn('href="https://github.com/lflowers01/wowii-399c" target="_blank" rel="noopener"', report)
        self.assertIn('href="https://github.com/lflowers01/wowii-399c/blob/96a841ed3ceae3c4ec9c400d0ada11f866f512b8/Solution.lean" target="_blank" rel="noopener"', report)
        self.assertIn('96a841e', report)
        self.assertIn('11,989,762', report)
        self.assertIn('(1, 1)', report)
        self.assertIn('(2, 0)', report)
        for surface in (report, proofs_index):
            self.assertIn('Registered on Palomar', surface)
            self.assertIn('PALOMAR-2026-12-13-000030', surface)
            self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-13-000030" target="_blank" rel="noopener"', surface)
            self.assertIn('10.5281/zenodo.25149401', surface)
            self.assertIn('href="https://doi.org/10.5281/zenodo.25149401" target="_blank" rel="noopener"', surface)
            self.assertIn('href="https://github.com/lflowers01/wowii-399c/releases/tag/v1.0.0" target="_blank" rel="noopener"', surface)
            self.assertIn('href="https://github.com/google-deepmind/formal-conjectures/pull/10437" target="_blank" rel="noopener"', surface)
            self.assertIn('open (under review)', surface)
            self.assertIn('href="https://github.com/google-deepmind/formal-conjectures/issues/10208" target="_blank" rel="noopener"', surface)
        self.assertIn('Author: Lucas Daniel Flowers', report)
        for stale in ('edge-minimal', 'unique coordinatewise', 'first machine-checked', 'd38gd1lrjdnu', '<PALOMAR_ENTRY_ID>', 'Registration requested', 'accepted by DeepMind'):
            self.assertNotIn(stale, report)
            self.assertNotIn(stale, proofs_index)
        self.assertNotIn('11.7M', home)
        self.assertNotIn('11.7M', projects)
        self.assertIn('JoZfnjtrwC?', report)
        self.assertIn('id="g11-workbench"', report)
        for v in range(11):
            self.assertIn(f'data-vertex="{v}"', report)
        expected_edges = [
            (0, 1), (0, 2), (0, 5), (0, 6), (0, 7), (0, 8), (0, 9),
            (1, 4), (1, 5), (1, 6), (1, 7), (1, 8), (1, 9),
            (2, 4), (2, 5), (2, 6), (2, 7), (2, 8),
            (3, 6), (3, 7), (3, 8), (4, 9),
            (5, 6), (5, 7), (5, 8), (5, 9),
            (6, 9), (6, 10), (7, 8), (7, 9), (8, 9),
        ]
        for u, v in expected_edges:
            self.assertIn(f'data-edge="{u}-{v}"', report)
        self.assertRegex(report, r'src="/assets/wowii-399c\.js\?v=[0-9a-f]{8}"')
        for other in ("index.html", "about.html", "websites.html", "projects/ai-tools.html", "projects/formal-proofs.html", "projects/oeis-a278847.html"):
            self.assertNotIn("/assets/wowii-399c.js", (dist / other).read_text(encoding="utf-8"))

    def test_formal_proofs_collection_and_oeis_a278847(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        a278_path = dist / "projects/oeis-a278847.html"
        self.assertTrue(a278_path.is_file())
        a278_html = a278_path.read_text(encoding="utf-8")
        self.assertIn('/projects/oeis-a278847</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        self.assertIn('href="/projects/" aria-current="page"', proofs_html)
        self.assertIn('href="/projects/" aria-current="page"', a278_html)
        self.assertIn('href="/projects/formal-proofs"', a278_html)
        for page_html in (proofs_html, a278_html):
            main_body = page_html.split('<main', 1)[1].split('</main>', 1)[0]
            self.assertNotIn('@', main_body)
            self.assertNotIn('mailto:', main_body)
            self.assertIn('Verified in Lean 4 (kernel-checked, comparator-audited)', main_body)
            self.assertIn('Registered on Palomar (PALOMAR-2026-12-15-000049)', main_body)
            self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-15-000049" target="_blank" rel="noopener"', page_html)
            self.assertIn('10.5281/zenodo.25248546', main_body)
            self.assertIn('href="https://doi.org/10.5281/zenodo.25248546" target="_blank" rel="noopener"', page_html)
            self.assertIn('href="https://github.com/lflowers01/oeis-a278847/releases/tag/v1.0.0" target="_blank" rel="noopener"', page_html)
            self.assertNotIn('Registration pending', main_body)
            self.assertIn('Lucas Daniel Flowers', main_body)
            self.assertIn('Gemini 4 Carbon', main_body)
        a278_main = a278_html.split('<main', 1)[1].split('</main>', 1)[0]
        a278_entry = proofs_html.split('id="oeis-a278847"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-15-000049)', a278_entry)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-15-000049)', a278_main)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-15-000049-v1.json" target="_blank" rel="noopener"', a278_main)
        self.assertIn('Registered (13)', proofs_html)
        self.assertNotIn('Submitted to Palomar', a278_entry)
        self.assertNotIn('Submitted to Palomar', a278_main)
        self.assertNotIn('5xkv4tpfqfog', a278_entry)
        self.assertNotIn('5xkv4tpfqfog', a278_main)
        self.assertNotIn('google-deepmind/formal-conjectures', a278_entry)
        self.assertNotIn('google-deepmind/formal-conjectures', a278_main)
        for decl in (
            'OeisA278847.conjecture_1',
            'OeisA278847.dvd_iff_not_prime',
            'OeisA278847.evenPowMatrix_permanent_dvd_of_composite',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, a278_html)
        pdf_dist = dist / "assets/projects/oeis-a278847.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            hashlib.sha256((ROOT / "assets/projects/oeis-a278847.pdf").read_bytes()).hexdigest(),
        )
        self.assertIn('Audited with leanprover/comparator', proofs_html)
        self.assertIn('designed, architected, and orchestrated the automated multi-agent research and verification pipeline', proofs_html)
        self.assertIn('autonomously carried out the mathematical proof discovery, computational certificates, Lean 4 formalizations, and <code>amsart</code> paper write-ups end-to-end', proofs_html)
        self.assertIn('<code>leanchecker</code>', proofs_html)
        self.assertIn('(opens in a new tab)', proofs_html)
        self.assertIn('href="/assets/projects/oeis-a278847.pdf" target="_blank" rel="noopener"', a278_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a278847" target="_blank" rel="noopener"', a278_html)
        self.assertIn('6951658', a278_html)
        self.assertIn('data-perm-n="0"', a278_html)
        self.assertIn('id="a278847-workbench"', a278_html)
        self.assertLess(a278_html.index('class="proof-glance-box"'), a278_html.index('id="a278847-workbench"'))
        self.assertRegex(a278_html, r'src="/assets/oeis-a278847\.js\?v=[0-9a-f]{8}"')
        self.assertRegex(proofs_html, r'src="/assets/formal-proofs\.js\?v=[0-9a-f]{8}"')
        self.assertIn('id="proofs-jump"', proofs_html)
        self.assertIn('data-proofs-toolbar hidden', proofs_html)
        self.assertIn('data-proofs-expand', proofs_html)
        self.assertIn('data-proof-filter="all"', proofs_html)
        self.assertIn('data-proof-filter="Number theory"', proofs_html)
        self.assertIn('data-proof-filter="registered"', proofs_html)
        self.assertNotIn('<details class="proof-entry-drawer" open', proofs_html)
        self.assertNotIn('proof-pdf-pill', proofs_html)
        self.assertNotIn('proof-drawer-label', proofs_html)
        self.assertGreaterEqual(proofs_html.count('<details class="proof-entry-drawer">'), 13)
        for other in ("index.html", "projects/ai-tools.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "notes/fifty-years-out.html"):
            self.assertNotIn("/assets/formal-proofs.js", (dist / other).read_text(encoding="utf-8"))
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a355350.html", "notes/fifty-years-out.html"):
            self.assertNotIn("/assets/oeis-a278847.js", (dist / other).read_text(encoding="utf-8"))

    def test_oeis_a355350_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        home = (dist / "index.html").read_text(encoding="utf-8")
        projects = (dist / "projects/index.html").read_text(encoding="utf-8")
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        a355_path = dist / "projects/oeis-a355350.html"
        self.assertTrue(a355_path.is_file())
        a355_html = a355_path.read_text(encoding="utf-8")
        self.assertIn('/projects/oeis-a355350</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing in (home, projects):
            self.assertNotIn('href="/projects/oeis-a355350"', listing)
        self.assertIn('href="/projects/oeis-a355350"', proofs_html)
        self.assertLess(proofs_html.index('href="/projects/cycles-weight-divisible-by-k"'), proofs_html.index('href="/projects/oeis-a278847"'))
        self.assertLess(proofs_html.index('href="/projects/oeis-a278847"'), proofs_html.index('href="/projects/karpov-karabekyan-scoring-range"'))
        self.assertLess(proofs_html.index('href="/projects/karpov-karabekyan-scoring-range"'), proofs_html.index('href="/projects/oeis-a355350"'))
        self.assertLess(proofs_html.index('href="/projects/oeis-a355350"'), proofs_html.index('href="/projects/oeis-a161800"'))
        self.assertLess(proofs_html.index('href="/projects/oeis-a161800"'), proofs_html.index('href="/projects/oeis-a289315"'))
        self.assertLess(proofs_html.index('href="/projects/oeis-a289315"'), proofs_html.index('href="/projects/non-nested-matching"'))
        self.assertLess(proofs_html.index('href="/projects/non-nested-matching"'), proofs_html.index('href="/projects/bipartite-strong-edge-ore"'))
        self.assertLess(proofs_html.index('href="/projects/bipartite-strong-edge-ore"'), proofs_html.index('href="/projects/turning-codes-spanning-paths"'))
        self.assertLess(proofs_html.index('href="/projects/turning-codes-spanning-paths"'), proofs_html.index('href="/projects/kalai-meagher-triangulations"'))
        self.assertLess(proofs_html.index('href="/projects/kalai-meagher-triangulations"'), proofs_html.index('href="/projects/periodic-costas"'))
        self.assertLess(proofs_html.index('href="/projects/periodic-costas"'), proofs_html.index('href="/projects/wowii-399c"'))
        main_body = a355_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-16-000057)', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-16-000057)', proofs_html)
        a355_entry = proofs_html.split('id="oeis-a355350"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-16-000057)', a355_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-16-000057" target="_blank" rel="noopener"', a355_html)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-16-000057" target="_blank" rel="noopener"', a355_entry)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-16-000057-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('10.5281/zenodo.25349437', main_body)
        self.assertIn('10.5281/zenodo.25349437', a355_entry)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25349437" target="_blank" rel="noopener"', a355_html)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25349437" target="_blank" rel="noopener"', a355_entry)
        self.assertIn('href="https://github.com/lflowers01/oeis-a355350/releases/tag/v1.0.0" target="_blank" rel="noopener"', a355_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a355350/releases/tag/v1.0.0" target="_blank" rel="noopener"', a355_entry)
        self.assertNotIn('Submitted to Palomar', a355_entry)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('ugb75ylqm6gr', a355_entry)
        self.assertNotIn('ugb75ylqm6gr', main_body)
        self.assertNotIn('formal-conjectures', a355_entry)
        self.assertNotIn('formal-conjectures', main_body)
        for decl in (
            'OeisA355350.hanna_series_exists_unique',
            'OeisA355350.hanna_conjecture_C1',
            'OeisA355350.hanna_conjecture_C2',
            'OeisA355350.hanna_param_series_exists_unique',
            'OeisA355350.hanna_param_conjecture_C1',
            'OeisA355350.hanna_param_conjecture_C2',
            'OeisA355350.hanna_column_3_sigma1',
            'OeisA355350.hanna_column_4_sigma1',
            'OeisA355350.hanna_column_5_sigma1',
            'OeisA355350.pairedBinomSeries_exists_operatorPoly',
            'OeisA355350.jacobi_cube_identity',
            'OeisA355350.hanna_initial_values',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, a355_html)
        pdf_dist = dist / "assets/projects/oeis-a355350.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            hashlib.sha256((ROOT / "assets/projects/oeis-a355350.pdf").read_bytes()).hexdigest(),
        )
        self.assertIn('href="/assets/projects/oeis-a355350.pdf" target="_blank" rel="noopener"', a355_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a355350" target="_blank" rel="noopener"', a355_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a355350/blob/a77a723cb62fcc9ed475869a632bceea6918a6e6/Solution.lean" target="_blank" rel="noopener"', a355_html)
        self.assertIn('a77a723', a355_html)
        self.assertIn('id="a355350-workbench"', a355_html)
        self.assertLess(a355_html.index('class="proof-glance-box"'), a355_html.index('id="a355350-workbench"'))
        self.assertRegex(a355_html, r'src="/assets/oeis-a355350\.js\?v=[0-9a-f]{8}"')
        for stale in ('GiugaSequences', 'a355360_conjecture_C1', 'a355360_conjecture_C2', 'T(4, 3) = 9', 'Proposition 4.2', 'Corollary 4.4'):
            self.assertNotIn(stale, a355_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/non-nested-matching.html"):
            self.assertNotIn("/assets/oeis-a355350.js", (dist / other).read_text(encoding="utf-8"))

    def test_non_nested_matching_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        nnm_path = dist / "projects/non-nested-matching.html"
        self.assertTrue(nnm_path.is_file())
        nnm_html = nnm_path.read_text(encoding="utf-8")
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/non-nested-matching"', listing)
        self.assertIn('href="/projects/non-nested-matching"', proofs_html)
        main_body = nnm_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000001)', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000001)', proofs_html)
        nnm_entry = proofs_html.split('id="non-nested-matching"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000001)', nnm_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000001" target="_blank" rel="noopener"', nnm_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000001-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518655" target="_blank" rel="noopener"', nnm_html)
        self.assertIn('href="https://github.com/lflowers01/non-nested-matching/releases/tag/v1.0.0" target="_blank" rel="noopener"', nnm_html)
        self.assertNotIn('Submitted to Palomar', nnm_entry)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('xaao1hn25cto', main_body)
        for decl in (
            'NonNestedMatching.ramsey_non_nested.variants.three_mul_sub_one_le_five',
            'NonNestedMatching.ramsey_non_nested_offdiag_four',
            'NonNestedMatching.ramsey_non_nested_offdiag_five',
            'NonNestedMatching.ramsey_non_nested_offdiag_le_five',
            'NonNestedMatching.hasMonoNonNestedMatching_four_mul_sub_six',
            'NonNestedMatching.ramsey_non_nested_bounds',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, nnm_html)
        pdf_dist = dist / "assets/projects/non-nested-matching.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "1e8df772512a93150cf099c04a5e2efe8c7d4145916f6f6b077e3ecdcf04867b",
        )
        self.assertIn('href="/assets/projects/non-nested-matching.pdf" target="_blank" rel="noopener"', nnm_html)
        self.assertIn('href="https://github.com/lflowers01/non-nested-matching" target="_blank" rel="noopener"', nnm_html)
        self.assertIn('href="https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/Solution.lean" target="_blank" rel="noopener"', nnm_html)
        self.assertIn('href="https://arxiv.org/abs/2511.02892v1" target="_blank" rel="noopener"', nnm_html)
        self.assertIn('396056f', nnm_html)
        self.assertIn('id="nnm-workbench"', nnm_html)
        self.assertLess(nnm_html.index('class="proof-glance-box"'), nnm_html.index('id="nnm-workbench"'))
        self.assertRegex(nnm_html, r'src="/assets/non-nested-matching\.js\?v=[0-9a-f]{8}"')
        for stale in ('5066371', 'Arxiv.\u00ab2511.02892\u00bb', '4n - 6 for all n >= 4', '4n \u2212 6 for all n \u2265 4', '593'):
            self.assertNotIn(stale, nnm_html)
            self.assertNotIn(stale, nnm_entry)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/karpov-karabekyan-scoring-range.html"):
            self.assertNotIn("/assets/non-nested-matching.js", (dist / other).read_text(encoding="utf-8"))

    def test_karpov_karabekyan_scoring_range_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        sr_path = dist / "projects/karpov-karabekyan-scoring-range.html"
        self.assertTrue(sr_path.is_file())
        sr_html = sr_path.read_text(encoding="utf-8")
        self.assertIn('/projects/karpov-karabekyan-scoring-range</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/karpov-karabekyan-scoring-range"', listing)
        self.assertIn('href="/projects/karpov-karabekyan-scoring-range"', proofs_html)
        main_body = sr_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000008)', main_body)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('Submitted to Palomar', proofs_html)
        self.assertIn('Daniel Karabekyan', main_body)
        self.assertIn('PALOMAR-2026-11-06-000015-v1', main_body)
        sr_entry = proofs_html.split('id="karpov-karabekyan-scoring-range"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000008)', sr_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000008" target="_blank" rel="noopener"', sr_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000008-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518335" target="_blank" rel="noopener"', sr_html)
        self.assertIn('href="https://github.com/lflowers01/karpov-karabekyan-scoring-range/releases/tag/v1.0.0" target="_blank" rel="noopener"', sr_html)
        self.assertNotIn('14c14e6fa4f2', main_body)
        for decl in (
            'ScoringRange.kApproval_attainable_iff',
            'ScoringRange.twoValued_attainable_iff',
            'ScoringRange.kApproval_duality_iff',
            'ScoringRange.kApproval_parity_refutation_even',
            'ScoringRange.kApproval_parity_refutation_odd',
            'ScoringRange.kApproval_strictOrder_iff',
            'ScoringRange.kApproval_twoLevel_one_pred_iff',
            'ScoringRange.kApproval_universal_electorate_iff',
            'ScoringRange.kApproval_gcd_complete_eventually',
            'ScoringRange.pluralityWithVeto_attainable_one_iff',
            'ScoringRange.pluralityWithVeto_attainable_iff',
            'ScoringRange.pluralityWithVeto_strictOrder_iff',
            'ScoringRange.positional_strictOrder_int_lower_bound',
            'ScoringRange.positional_strictOrder_support_lower_bound',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, sr_html)
        pdf_dist = dist / "assets/projects/karpov-karabekyan-scoring-range.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "47f7d1d39bf310209c568233d4b779c43cebc902ba91517d7e3cac776b85fa3c",
        )
        self.assertIn('href="/assets/projects/karpov-karabekyan-scoring-range.pdf" target="_blank" rel="noopener"', sr_html)
        self.assertIn('href="https://github.com/lflowers01/karpov-karabekyan-scoring-range" target="_blank" rel="noopener"', sr_html)
        self.assertIn('href="https://github.com/lflowers01/karpov-karabekyan-scoring-range/blob/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1/Solution.lean" target="_blank" rel="noopener"', sr_html)
        self.assertIn('href="https://arxiv.org/abs/2612.15764v1" target="_blank" rel="noopener"', sr_html)
        self.assertIn('b2da118', sr_html)
        self.assertIn('id="sr-workbench"', sr_html)
        self.assertLess(sr_html.index('class="proof-glance-box"'), sr_html.index('id="sr-workbench"'))
        self.assertRegex(sr_html, r'src="/assets/karpov-karabekyan-scoring-range\.js\?v=[0-9a-f]{8}"')
        for stale in ('ed23425', 'Ruben Karabekyan', 'world-first', 'first-ever', 'cryptographic priority', '<PALOMAR_ENTRY_ID>'):
            self.assertNotIn(stale, sr_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/non-nested-matching.html", "projects/oeis-a161800.html"):
            self.assertNotIn("/assets/karpov-karabekyan-scoring-range.js", (dist / other).read_text(encoding="utf-8"))

    def test_oeis_a161800_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        a161_path = dist / "projects/oeis-a161800.html"
        self.assertTrue(a161_path.is_file())
        a161_html = a161_path.read_text(encoding="utf-8")
        self.assertIn('/projects/oeis-a161800</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/oeis-a161800"', listing)
        self.assertIn('href="/projects/oeis-a161800"', proofs_html)
        main_body = a161_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000013)', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000013)', proofs_html)
        a161_entry = proofs_html.split('id="oeis-a161800"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000013)', a161_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000013" target="_blank" rel="noopener"', a161_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000013-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518319" target="_blank" rel="noopener"', a161_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a161800/releases/tag/v1.0.0" target="_blank" rel="noopener"', a161_html)
        self.assertNotIn('Submitted to Palomar', main_body)
        for decl in (
            'OeisA161800.hanna_series_exists_unique',
            'OeisA161800.theta_and_base_series_exists_unique',
            'OeisA161800.hanna_conjecture_mod4_vanishing',
            'OeisA161800.hanna_quadrasection_units',
            'OeisA161800.hanna_conjecture_quadrasection_ratio',
            'OeisA161800.hanna_four_section_and_euler_products',
            'OeisA161800.hanna_parametric_2adic_iff',
            'OeisA161800.hanna_parametric_2adic_integrality_iff',
            'OeisA161800.hanna_a161803_quadrasections',
            'OeisA161800.hanna_a161804_exists_unique_and_dissection',
            'OeisA161800.hanna_a161804_trisection_conjectures',
            'OeisA161800.universal_p_adic_hanna_transform',
            'OeisA161800.universal_two_adic_quadrasection',
            'OeisA161800.hanna_cluster_initial_values',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, a161_html)
        pdf_dist = dist / "assets/projects/oeis-a161800.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "86572ac1df49a8d4e324f5d1ca6308191e06cd4cd12f4b7f729bddf445038682",
        )
        self.assertIn('href="/assets/projects/oeis-a161800.pdf" target="_blank" rel="noopener"', a161_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a161800" target="_blank" rel="noopener"', a161_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a161800/blob/2140768bb0a940f7af9a59ebfa479eaca3e15f0b/Solution.lean" target="_blank" rel="noopener"', a161_html)
        self.assertIn('href="https://oeis.org/A161800" target="_blank" rel="noopener"', a161_html)
        self.assertIn('2140768', a161_html)
        self.assertIn('id="a161800-workbench"', a161_html)
        self.assertLess(a161_html.index('class="proof-glance-box"'), a161_html.index('id="a161800-workbench"'))
        self.assertRegex(a161_html, r'src="/assets/oeis-a161800\.js\?v=[0-9a-f]{8}"')
        for stale in ('GiugaSequences', '14,226', '33,512', 'JacobiTheta/Basic.lean', 'exists_expand_iff_eulerTheta_eq_off_dvd', 'theta_2(X^(1/4))', '#print axioms', 'A161808 (July 20, 2009)', 'sm37qt8c2nw2', '<PALOMAR_ENTRY_ID>'):
            self.assertNotIn(stale, a161_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/non-nested-matching.html", "projects/karpov-karabekyan-scoring-range.html", "projects/kalai-meagher-triangulations.html"):
            self.assertNotIn("/assets/oeis-a161800.js", (dist / other).read_text(encoding="utf-8"))

    def test_kalai_meagher_triangulations_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        km_path = dist / "projects/kalai-meagher-triangulations.html"
        self.assertTrue(km_path.is_file())
        km_html = km_path.read_text(encoding="utf-8")
        self.assertIn('/projects/kalai-meagher-triangulations</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/kalai-meagher-triangulations"', listing)
        self.assertIn('href="/projects/kalai-meagher-triangulations"', proofs_html)
        self.assertLess(proofs_html.index('id="turning-codes-spanning-paths"'), proofs_html.index('id="kalai-meagher-triangulations"'))
        self.assertLess(proofs_html.index('id="kalai-meagher-triangulations"'), proofs_html.index('id="periodic-costas"'))
        main_body = km_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000035)', main_body)
        self.assertNotIn('Palomar submission pending', main_body)
        self.assertIn('Aligned with formal-conjectures open PR #9817 (awaiting review)', main_body)
        self.assertIn('Aligned with formal-conjectures open PR #9817 (awaiting review)', proofs_html)
        self.assertIn('PALOMAR-2026-12-06-000008', main_body)
        km_entry = proofs_html.split('id="kalai-meagher-triangulations"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000035)', km_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000035" target="_blank" rel="noopener"', km_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000035-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518680" target="_blank" rel="noopener"', km_html)
        self.assertIn('href="https://github.com/lflowers01/kalai-meagher-triangulations/releases/tag/v1.0.0" target="_blank" rel="noopener"', km_html)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('mixzmovr3hsd', main_body)
        for decl in (
            'KalaiMeagher.ambientTriangulations_spec_and_card',
            'KalaiMeagher.kalai_triangulations_le_ten',
            'KalaiMeagher.kalai_triangulations_eq_catalan_iff',
            'KalaiMeagher.hilton_milner_seven',
            'KalaiMeagher.hilton_milner_eight',
            'KalaiMeagher.fractional_clique_five_to_eight',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, km_html)
        pdf_dist = dist / "assets/projects/kalai-meagher-triangulations.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "39925cfe0548794d0d445b1cdf8d6a5c9cda601858b51906355760682639adb2",
        )
        self.assertIn('href="/assets/projects/kalai-meagher-triangulations.pdf" target="_blank" rel="noopener"', km_html)
        self.assertIn('href="https://github.com/lflowers01/kalai-meagher-triangulations" target="_blank" rel="noopener"', km_html)
        self.assertIn('href="https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/Solution.lean" target="_blank" rel="noopener"', km_html)
        self.assertIn('href="https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/Challenge.lean" target="_blank" rel="noopener"', km_html)
        self.assertIn('href="https://mathoverflow.net/questions/114646/intersecting-family-of-triangulations" target="_blank" rel="noopener"', km_html)
        self.assertIn('href="https://github.com/google-deepmind/formal-conjectures/pull/9817" target="_blank" rel="noopener"', km_html)
        self.assertIn('def1804', km_html)
        self.assertIn('November 27, 2012', km_html)
        for oma_pr in ('#11636', '#211443', '#220800', '#250422', '#253397'):
            self.assertIn(oma_pr, km_html)
        self.assertIn('id="km-workbench"', km_html)
        self.assertLess(km_html.index('class="proof-glance-box"'), km_html.index('id="km-workbench"'))
        self.assertRegex(km_html, r'src="/assets/kalai-meagher-triangulations\.js\?v=[0-9a-f]{8}"')
        for stale in ('04bbde5', 'November 26, 2012', '31 near-star', 'near-star at 31', '105235', 'Ser. A 173', 'ears_card = n', 'world-first', 'first-ever', '<PALOMAR'):
            self.assertNotIn(stale, km_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/non-nested-matching.html", "projects/karpov-karabekyan-scoring-range.html", "projects/oeis-a161800.html", "projects/periodic-costas.html"):
            self.assertNotIn("/assets/kalai-meagher-triangulations.js", (dist / other).read_text(encoding="utf-8"))

    def test_periodic_costas_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        pc_path = dist / "projects/periodic-costas.html"
        self.assertTrue(pc_path.is_file())
        pc_html = pc_path.read_text(encoding="utf-8")
        self.assertIn('/projects/periodic-costas</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/periodic-costas"', listing)
        self.assertIn('href="/projects/periodic-costas"', proofs_html)
        self.assertLess(proofs_html.index('id="kalai-meagher-triangulations"'), proofs_html.index('id="periodic-costas"'))
        self.assertLess(proofs_html.index('id="periodic-costas"'), proofs_html.index('id="wowii-399c"'))
        main_body = pc_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000015)', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000015)', proofs_html)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertIn('Aligned with formal-conjectures PeriodicCostas.lean (PR #10378)', main_body)
        self.assertIn('Aligned with formal-conjectures PeriodicCostas.lean (PR #10378)', proofs_html)
        pc_entry = proofs_html.split('id="periodic-costas"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000015)', pc_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000015" target="_blank" rel="noopener"', pc_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000015-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518687" target="_blank" rel="noopener"', pc_html)
        self.assertIn('href="https://github.com/lflowers01/periodic-costas/releases/tag/v1.0.0" target="_blank" rel="noopener"', pc_html)
        self.assertNotIn('tsusippv7ytm', main_body)
        for decl in (
            'PeriodicCostas.isWelch_imp_isSinglyPeriodic',
            'PeriodicCostas.not_isSinglyPeriodic_of_odd',
            'PeriodicCostas.singlyPeriodic_antipodal_sub',
            'PeriodicCostas.isCircularCostas_iff_isWelch_of_prime',
            'PeriodicCostas.isSinglyPeriodic_not_isCircularCostas_iff_complementarySignPair',
            'PeriodicCostas.card_collided_residues_ne_one',
            'PeriodicCostas.golomb_taylor_upto_fifteen',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, pc_html)
        pdf_dist = dist / "assets/projects/periodic-costas.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "ccb188f87bb3c15f375f1af5781e90da9707abd94495c97b81a1fdbddddf8eb4",
        )
        self.assertIn('href="/assets/projects/periodic-costas.pdf" target="_blank" rel="noopener"', pc_html)
        self.assertIn('href="https://github.com/lflowers01/periodic-costas" target="_blank" rel="noopener"', pc_html)
        self.assertIn('href="https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/Solution.lean" target="_blank" rel="noopener"', pc_html)
        self.assertIn('href="https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/Challenge.lean" target="_blank" rel="noopener"', pc_html)
        self.assertIn('href="https://arxiv.org/abs/2210.16661" target="_blank" rel="noopener"', pc_html)
        self.assertIn('href="https://github.com/google-deepmind/formal-conjectures/blob/efec437a49762c6673b77af7f747d4c2b4a80b0d/FormalConjectures/Arxiv/2210.16661/PeriodicCostas.lean" target="_blank" rel="noopener"', pc_html)
        self.assertIn('10.1109/18.556616', pc_html)
        self.assertIn('b6df3be', pc_html)
        self.assertIn('id="pc-workbench"', pc_html)
        self.assertLess(pc_html.index('class="proof-glance-box"'), pc_html.index('id="pc-workbench"'))
        self.assertRegex(pc_html, r'src="/assets/periodic-costas\.js\?v=[0-9a-f]{8}"')
        for stale in ('556614', 'world-first', 'first-ever', '<PALOMAR'):
            self.assertNotIn(stale, pc_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/non-nested-matching.html", "projects/karpov-karabekyan-scoring-range.html", "projects/oeis-a161800.html", "projects/kalai-meagher-triangulations.html", "projects/cycles-weight-divisible-by-k.html"):
            self.assertNotIn("/assets/periodic-costas.js", (dist / other).read_text(encoding="utf-8"))

    def test_cycles_weight_divisible_by_k_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        cw_path = dist / "projects/cycles-weight-divisible-by-k.html"
        self.assertTrue(cw_path.is_file())
        cw_html = cw_path.read_text(encoding="utf-8")
        self.assertIn('/projects/cycles-weight-divisible-by-k</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/cycles-weight-divisible-by-k"', listing)
        self.assertIn('href="/projects/cycles-weight-divisible-by-k"', proofs_html)
        self.assertLess(proofs_html.index('id="cycles-weight-divisible-by-k"'), proofs_html.index('id="oeis-a278847"'))
        main_body = cw_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000100)', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000100)', proofs_html)
        self.assertNotIn('verification in progress', main_body)
        self.assertIn('Aligned with formal-conjectures CyclesOfWeightDivisibleByK.lean (PR #10020)', main_body)
        self.assertIn('Aligned with formal-conjectures CyclesOfWeightDivisibleByK.lean (PR #10020)', proofs_html)
        cw_entry = proofs_html.split('id="cycles-weight-divisible-by-k"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000100)', cw_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000100" target="_blank" rel="noopener"', cw_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000100-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518532" target="_blank" rel="noopener"', cw_html)
        self.assertIn('href="https://github.com/lflowers01/cycles-weight-divisible-by-k/releases/tag/v1.0.0" target="_blank" rel="noopener"', cw_html)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('wpirpz5ri5sl', main_body)
        for decl in (
            'Arxiv2407_01198.exists_cycle_weight_dvd_three',
            'Arxiv2407_01198.exists_cycle_weight_dvd_le_three',
            'Arxiv2407_01198.exists_zero_edge_cycle_of_two_torsion',
            'Arxiv2407_01198.exists_cycle_weight_dvd_four_of_even_vertex_weights',
            'Arxiv2407_01198.exists_cycle_weight_dvd_of_two_mul_sub_one',
            'Arxiv2407_01198.exists_arbitrarily_large_sharpness',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, cw_html)
        pdf_dist = dist / "assets/projects/cycles-weight-divisible-by-3.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "50b8f98eb6a844492746ae706cec5a721bd1fbda349d2b997778e2d064dc08dd",
        )
        self.assertIn('href="/assets/projects/cycles-weight-divisible-by-3.pdf" target="_blank" rel="noopener"', cw_html)
        self.assertIn('href="https://github.com/lflowers01/cycles-weight-divisible-by-k" target="_blank" rel="noopener"', cw_html)
        self.assertIn('href="https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/Solution.lean" target="_blank" rel="noopener"', cw_html)
        self.assertIn('href="https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/Challenge.lean" target="_blank" rel="noopener"', cw_html)
        self.assertIn('href="https://arxiv.org/abs/2407.01198" target="_blank" rel="noopener"', cw_html)
        self.assertIn('href="https://github.com/google-deepmind/formal-conjectures/blob/e9d6584f46a23a9b04d3a5ad09071b6b5cc9f322/FormalConjectures/Arxiv/2407.01198/CyclesOfWeightDivisibleByK.lean" target="_blank" rel="noopener"', cw_html)
        self.assertIn('773e6c9', cw_html)
        self.assertNotIn('aa5a2f5', cw_html); self.assertNotIn('4be2e96', cw_html); self.assertNotIn('5a37713', cw_html)
        self.assertIn('id="cw-workbench"', cw_html)
        self.assertLess(cw_html.index('class="proof-glance-box"'), cw_html.index('id="cw-workbench"'))
        self.assertRegex(cw_html, r'src="/assets/cycles-weight-divisible-by-k\.js\?v=[0-9a-f]{8}"')
        for stale in ('cse.iitb.ac.in', 'Arxiv.\u00ab2407.01198\u00bb', 'KnuthStableMarriage', 'world-first', 'first-ever', 'solves Question 2 in full', '<PALOMAR'):
            self.assertNotIn(stale, cw_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/oeis-a289315.html", "projects/non-nested-matching.html", "projects/karpov-karabekyan-scoring-range.html", "projects/oeis-a161800.html", "projects/kalai-meagher-triangulations.html", "projects/periodic-costas.html"):
            self.assertNotIn("/assets/cycles-weight-divisible-by-k.js", (dist / other).read_text(encoding="utf-8"))

    def test_oeis_a289315_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        a289_path = dist / "projects/oeis-a289315.html"
        self.assertTrue(a289_path.is_file())
        a289_html = a289_path.read_text(encoding="utf-8")
        self.assertIn('/projects/oeis-a289315</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/oeis-a289315"', listing)
        self.assertIn('href="/projects/oeis-a289315"', proofs_html)
        self.assertLess(proofs_html.index('id="oeis-a161800"'), proofs_html.index('id="oeis-a377979"'))
        self.assertLess(proofs_html.index('id="oeis-a377979"'), proofs_html.index('id="oeis-a289315"'))
        self.assertLess(proofs_html.index('id="oeis-a289315"'), proofs_html.index('id="non-nested-matching"'))
        main_body = a289_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-22-000040)', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-22-000040)', proofs_html)
        self.assertNotIn('Mechanical preflight passed', main_body)
        a289_entry = proofs_html.split('id="oeis-a289315"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-22-000040)', a289_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-22-000040" target="_blank" rel="noopener"', a289_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-22-000040-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518660" target="_blank" rel="noopener"', a289_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a289315/releases/tag/v1.0.0" target="_blank" rel="noopener"', a289_html)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('pyg14qgn0lzr', main_body)
        self.assertNotIn('formal-conjectures', main_body)
        for decl in (
            'OeisA289315.fishburnGF_hasSum',
            'OeisA289315.bala_continuant_eval_bridge',
            'OeisA289315.bala_cf1_cf2_contraction_eq',
            'OeisA289315.bala_cf1_parametric',
            'OeisA289315.bala_cf2_parametric',
            'OeisA289315.bala_cf1_cf2_tendsto',
            'OeisA289315.fishburn_hankel_det',
            'OeisA289315.bala_oeis_a005321_a289314_a289315',
            'OeisA289315.fishburn_initial_values_and_boundary_locks',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, a289_html)
        pdf_dist = dist / "assets/projects/oeis-a289315.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "3fb13ef873fd9b763aab813de21e72cc279676133cff9c65b98e12b6fc1b3713",
        )
        self.assertIn('href="/assets/projects/oeis-a289315.pdf" target="_blank" rel="noopener"', a289_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a289315" target="_blank" rel="noopener"', a289_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a289315/blob/6c2d369fc6d0c8bd4124f42305fd12858861b1d3/Solution.lean" target="_blank" rel="noopener"', a289_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a289315/blob/6c2d369fc6d0c8bd4124f42305fd12858861b1d3/Challenge.lean" target="_blank" rel="noopener"', a289_html)
        for oeis_url in ('https://oeis.org/A289315', 'https://oeis.org/A289314', 'https://oeis.org/A005321', 'https://oeis.org/A022493'):
            self.assertIn(f'href="{oeis_url}" target="_blank" rel="noopener"', a289_html)
        self.assertIn('6c2d369', a289_html)
        self.assertIn('id="a289315-workbench"', a289_html)
        self.assertLess(a289_html.index('class="proof-glance-box"'), a289_html.index('id="a289315-workbench"'))
        self.assertRegex(a289_html, r'src="/assets/oeis-a289315\.js\?v=[0-9a-f]{8}"')
        for stale in ('1d5f228', '5244eaa', 'b11e2db', '6ac05ab', '1106.2261v2', 'H_q(1)', 'Fishburn numbers A005321', 'Jelinek 2015', 'world-first', 'first-ever', '<PALOMAR'):
            self.assertNotIn(stale, a289_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/oeis-a377979.html", "projects/non-nested-matching.html", "projects/turning-codes-spanning-paths.html", "projects/karpov-karabekyan-scoring-range.html", "projects/oeis-a161800.html", "projects/kalai-meagher-triangulations.html", "projects/periodic-costas.html", "projects/cycles-weight-divisible-by-k.html"):
            self.assertNotIn("/assets/oeis-a289315.js", (dist / other).read_text(encoding="utf-8"))

    def test_turning_codes_spanning_paths_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        tc_path = dist / "projects/turning-codes-spanning-paths.html"
        self.assertTrue(tc_path.is_file())
        tc_html = tc_path.read_text(encoding="utf-8")
        self.assertIn('/projects/turning-codes-spanning-paths</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/turning-codes-spanning-paths"', listing)
        self.assertIn('href="/projects/turning-codes-spanning-paths"', proofs_html)
        self.assertLess(proofs_html.index('id="non-nested-matching"'), proofs_html.index('id="turning-codes-spanning-paths"'))
        self.assertLess(proofs_html.index('id="turning-codes-spanning-paths"'), proofs_html.index('id="kalai-meagher-triangulations"'))
        main_body = tc_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000062)', main_body)
        self.assertNotIn('Mechanical preflight passed', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000062)', proofs_html)
        self.assertIn('Mahmoud Elashmawi', main_body)
        self.assertIn('Jelena Gli\u0161i\u0107', main_body)
        self.assertIn('PALOMAR-2026-11-08-000007-v1', main_body)
        tc_entry = proofs_html.split('id="turning-codes-spanning-paths"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000062)', tc_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000062" target="_blank" rel="noopener"', tc_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000062-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518350" target="_blank" rel="noopener"', tc_html)
        self.assertIn('href="https://github.com/lflowers01/turning-codes-spanning-paths/releases/tag/v1.0.0" target="_blank" rel="noopener"', tc_html)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('qw44gb2kkwsl', main_body)
        for decl in (
            'TurningCodes.gpCoveredBy_convex_n_log_n',
            'TurningCodes.convexCoveredBy_n_log_n',
            'TurningCodes.universal_four_block_freq_refined',
            'TurningCodes.walshCoeff_odd_eq_zero_of_le_seven',
            'TurningCodes.gpFreq_compCode_eq_of_le_seven',
            'TurningCodes.exists_gp_eight_zigzag_freq_ne_comp',
            'TurningCodes.balanced_two_run_convex_decomp',
            'TurningCodes.piecewise_affine_odd_half_decomp',
            'TurningCodes.single_switch_convex_decomp_eight',
            'TurningCodes.llrlCode_not_convexDecomposable',
            'TurningCodes.convexFreq_nearZigzagCode',
            'TurningCodes.convexDecomposable_six_iff',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, tc_html)
        pdf_dist = dist / "assets/projects/turning-codes-spanning-paths.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "0a50775dde7dba8bdc4fdcbd180f57ce19ebaeb141bb1af7746a798de506a8f9",
        )
        self.assertIn('href="/assets/projects/turning-codes-spanning-paths.pdf" target="_blank" rel="noopener"', tc_html)
        self.assertIn('href="https://github.com/lflowers01/turning-codes-spanning-paths" target="_blank" rel="noopener"', tc_html)
        self.assertIn('href="https://github.com/lflowers01/turning-codes-spanning-paths/blob/c6ec4a90187c7e601e9029e07dd04dd605cdada5/Solution.lean" target="_blank" rel="noopener"', tc_html)
        self.assertIn('href="https://github.com/lflowers01/turning-codes-spanning-paths/blob/c6ec4a90187c7e601e9029e07dd04dd605cdada5/Challenge.lean" target="_blank" rel="noopener"', tc_html)
        self.assertIn('href="https://arxiv.org/abs/2612.11185v1" target="_blank" rel="noopener"', tc_html)
        self.assertIn('c6ec4a9', tc_html)
        self.assertIn('id="tc-workbench"', tc_html)
        self.assertLess(tc_html.index('class="proof-glance-box"'), tc_html.index('id="tc-workbench"'))
        self.assertRegex(tc_html, r'src="/assets/turning-codes-spanning-paths\.js\?v=[0-9a-f]{8}"')
        for stale in ('8fefadb', '1.508369', '1.5084', 'Abeer Elashmawi', 'Tamara Glisic', 'Tamara Gli\u0161i\u0107', 'Conjecture 5.1', 'Conjecture 5.3', 'world-first', 'first-ever', '<PALOMAR'):
            self.assertNotIn(stale, tc_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/oeis-a377979.html", "projects/oeis-a289315.html", "projects/non-nested-matching.html", "projects/karpov-karabekyan-scoring-range.html", "projects/oeis-a161800.html", "projects/kalai-meagher-triangulations.html", "projects/periodic-costas.html", "projects/cycles-weight-divisible-by-k.html"):
            self.assertNotIn("/assets/turning-codes-spanning-paths.js", (dist / other).read_text(encoding="utf-8"))

    def test_oeis_a377979_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        a377_path = dist / "projects/oeis-a377979.html"
        self.assertTrue(a377_path.is_file())
        a377_html = a377_path.read_text(encoding="utf-8")
        self.assertIn('/projects/oeis-a377979</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/oeis-a377979"', listing)
        self.assertIn('href="/projects/oeis-a377979"', proofs_html)
        self.assertLess(proofs_html.index('id="oeis-a161800"'), proofs_html.index('id="oeis-a377979"'))
        self.assertLess(proofs_html.index('id="oeis-a377979"'), proofs_html.index('id="oeis-a289315"'))
        main_body = a377_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000056)', main_body)
        self.assertNotIn('verification in progress', main_body)
        self.assertNotIn('Mechanical preflight passed', main_body)
        a377_entry = proofs_html.split('id="oeis-a377979"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-18-000056)', a377_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000056" target="_blank" rel="noopener"', a377_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000056-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518321" target="_blank" rel="noopener"', a377_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a377979/releases/tag/v1.0.0" target="_blank" rel="noopener"', a377_html)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('2g6awd7a2l0c', main_body)
        self.assertNotIn('formal-conjectures', main_body)
        for decl in (
            'OeisA377979.partial_euler_exists_unique',
            'OeisA377979.enumerator_and_false_theta_exists_unique',
            'OeisA377979.bala_conjecture_1_bounded_coeffs',
            'OeisA377979.bala_conjecture_2_sign_cycle',
            'OeisA377979.bala_conjecture_3_quasi_polynomial',
            'OeisA377979.bala_conjecture_4_rational_ogf',
            'OeisA377979.bala_conjecture_5_false_theta_support',
            'OeisA377979.bala_partial_euler_bilateral_theta_and_mod48',
            'OeisA377979.bala_false_theta_exact_coeffs_and_alternating_signs',
            'OeisA377979.bala_false_theta_companion_r31',
            'OeisA377979.parametric_odd_false_theta_dichotomy',
            'OeisA377979.bala_a377979_initial_values',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, a377_html)
        pdf_dist = dist / "assets/projects/oeis-a377979.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "f51856f457a6b5f7e419ab80d2b0e291c95f347f9527b828cdf6c5835baa3e1a",
        )
        self.assertIn('href="/assets/projects/oeis-a377979.pdf" target="_blank" rel="noopener"', a377_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a377979" target="_blank" rel="noopener"', a377_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a377979/blob/72119ab9dbb8210d71640b222050964b597d24d2/Solution.lean" target="_blank" rel="noopener"', a377_html)
        self.assertIn('href="https://github.com/lflowers01/oeis-a377979/blob/72119ab9dbb8210d71640b222050964b597d24d2/Challenge.lean" target="_blank" rel="noopener"', a377_html)
        for oeis_url in ('https://oeis.org/A377979', 'https://oeis.org/A268539', 'https://oeis.org/A154293', 'https://oeis.org/A143062'):
            self.assertIn(f'href="{oeis_url}" target="_blank" rel="noopener"', a377_html)
        self.assertIn('72119ab', a377_html)
        self.assertIn('id="a377979-workbench"', a377_html)
        self.assertLess(a377_html.index('class="proof-glance-box"'), a377_html.index('id="a377979-workbench"'))
        self.assertRegex(a377_html, r'src="/assets/oeis-a377979\.js\?v=[0-9a-f]{8}"')
        for stale in ('99377b5', '42caf75', 'dce94272', 'sgn(m)', '8.5/10', '#print axioms', 'Schur-Bressoud', 'q-Gauss', '#94', 'closed PR #147521', '1,551,642,410', 'Unbounded (556', 'blowup', 'world-first', 'first-ever', '<PALOMAR'):
            self.assertNotIn(stale, a377_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/oeis-a289315.html", "projects/non-nested-matching.html", "projects/bipartite-strong-edge-ore.html", "projects/turning-codes-spanning-paths.html", "projects/karpov-karabekyan-scoring-range.html", "projects/oeis-a161800.html", "projects/kalai-meagher-triangulations.html", "projects/periodic-costas.html", "projects/cycles-weight-divisible-by-k.html"):
            self.assertNotIn("/assets/oeis-a377979.js", (dist / other).read_text(encoding="utf-8"))

    def test_bipartite_strong_edge_ore_formal_proof_project(self):
        import hashlib
        dist = ROOT / "dist"
        proofs_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        bse_path = dist / "projects/bipartite-strong-edge-ore.html"
        self.assertTrue(bse_path.is_file())
        bse_html = bse_path.read_text(encoding="utf-8")
        self.assertIn('/projects/bipartite-strong-edge-ore</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        for listing_path in ("index.html", "projects/index.html"):
            listing = (dist / listing_path).read_text(encoding="utf-8")
            self.assertNotIn('href="/projects/bipartite-strong-edge-ore"', listing)
        self.assertIn('href="/projects/bipartite-strong-edge-ore"', proofs_html)
        self.assertLess(proofs_html.index('id="non-nested-matching"'), proofs_html.index('id="bipartite-strong-edge-ore"'))
        self.assertLess(proofs_html.index('id="bipartite-strong-edge-ore"'), proofs_html.index('id="turning-codes-spanning-paths"'))
        main_body = bse_html.split('<main', 1)[1].split('</main>', 1)[0]
        self.assertNotIn('@', main_body)
        self.assertNotIn('mailto:', main_body)
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-19-000048)', main_body)
        bse_entry = proofs_html.split('id="bipartite-strong-edge-ore"', 1)[1].split('</article>', 1)[0]
        self.assertIn('Registered on Palomar (PALOMAR-2026-12-19-000048)', bse_entry)
        self.assertIn('href="https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-19-000048" target="_blank" rel="noopener"', bse_html)
        self.assertIn('href="https://data.palomar-registry.org/entries/PALOMAR-2026-12-19-000048-v1.json" target="_blank" rel="noopener"', main_body)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25518545" target="_blank" rel="noopener"', bse_html)
        self.assertIn('href="https://github.com/lflowers01/bipartite-strong-edge-ore/releases/tag/v1.0.0" target="_blank" rel="noopener"', bse_html)
        self.assertNotIn('Mechanical preflight passed', main_body)
        self.assertNotIn('Submitted to Palomar', main_body)
        self.assertNotIn('r6rx8d64js4t', main_body)
        for decl in (
            'BipartiteStrongEdge.adnan_wang_of_min_part_maxDegree_le_two',
            'BipartiteStrongEdge.adnan_wang_of_min_part_maxDegree_le_three_main',
            'BipartiteStrongEdge.strong_colorable_12_of_oreDegree_le_seven_core',
            'BipartiteStrongEdge.exists_bipartite_sharpness',
        ):
            self.assertIn(decl, proofs_html)
            self.assertIn(decl, bse_html)
        pdf_dist = dist / "assets/projects/bipartite-strong-edge-ore.pdf"
        self.assertTrue(pdf_dist.is_file())
        self.assertEqual(
            hashlib.sha256(pdf_dist.read_bytes()).hexdigest(),
            "7a49b6ea28609eb352ec2aad96188e9a9d325570b4425ff7739ef255a630da73",
        )
        self.assertIn('href="/assets/projects/bipartite-strong-edge-ore.pdf" target="_blank" rel="noopener"', bse_html)
        self.assertIn('href="https://github.com/lflowers01/bipartite-strong-edge-ore" target="_blank" rel="noopener"', bse_html)
        self.assertIn('href="https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/Solution.lean" target="_blank" rel="noopener"', bse_html)
        self.assertIn('href="https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/Challenge.lean" target="_blank" rel="noopener"', bse_html)
        self.assertIn('href="https://arxiv.org/abs/2612.15484v1" target="_blank" rel="noopener"', bse_html)
        self.assertIn('href="https://doi.org/10.5281/zenodo.25090395" target="_blank" rel="noopener"', bse_html)
        self.assertIn('bf8c3fa', bse_html)
        self.assertIn('id="bse-workbench"', bse_html)
        self.assertLess(bse_html.index('class="proof-glance-box"'), bse_html.index('id="bse-workbench"'))
        self.assertRegex(bse_html, r'src="/assets/bipartite-strong-edge-ore\.js\?v=[0-9a-f]{8}"')
        for stale in ('d99d8db', '014f76be', '700dd23d', 'world-first', 'first-ever', '<PALOMAR'):
            self.assertNotIn(stale, bse_html)
            self.assertNotIn(stale, proofs_html)
        for other in ("index.html", "projects/formal-proofs.html", "projects/wowii-399c.html", "projects/oeis-a278847.html", "projects/oeis-a355350.html", "projects/oeis-a377979.html", "projects/oeis-a289315.html", "projects/non-nested-matching.html", "projects/turning-codes-spanning-paths.html", "projects/karpov-karabekyan-scoring-range.html", "projects/oeis-a161800.html", "projects/kalai-meagher-triangulations.html", "projects/periodic-costas.html", "projects/cycles-weight-divisible-by-k.html"):
            self.assertNotIn("/assets/bipartite-strong-edge-ore.js", (dist / other).read_text(encoding="utf-8"))

    def test_proof_pages_shared_frame_rank_and_math_formatting(self):
        import html as _html
        import re as _re
        dist = ROOT / "dist"
        raw_math = _re.compile(r"_\{|\^\(|\^\{|sigma_|\b[A-Za-z]_[A-Za-z0-9]\b")
        proofs = load_posts(ROOT / "content/proofs", "proofs")
        self.assertGreaterEqual(len(proofs), 3)
        ranks = [p["rank"] for p in proofs]
        self.assertEqual(ranks, sorted(ranks))
        self.assertEqual(len(ranks), len(set(ranks)))
        index_html = (dist / "projects/formal-proofs.html").read_text(encoding="utf-8")
        positions = [index_html.index(f'id="{p["id"]}"') for p in proofs]
        self.assertEqual(positions, sorted(positions))
        for meta_bar in _re.findall(r'<div class="tool-meta">(.*?)</div>', index_html, _re.S):
            self.assertIsNone(_re.search(r"\b\d{4}-\d{2}-\d{2}\b", meta_bar), f"Unexpected date on proof card top: {meta_bar!r}")
            self.assertNotIn("/ Registered", meta_bar)
        registered_statuses = {
            "cycles-weight-divisible-by-k": "Registered on Palomar (PALOMAR-2026-12-18-000100)",
            "oeis-a278847": "Registered on Palomar (PALOMAR-2026-12-15-000049)",
            "karpov-karabekyan-scoring-range": "Registered on Palomar (PALOMAR-2026-12-18-000008)",
            "oeis-a355350": "Registered on Palomar (PALOMAR-2026-12-16-000057)",
            "oeis-a161800": "Registered on Palomar (PALOMAR-2026-12-18-000013)",
            "oeis-a377979": "Registered on Palomar (PALOMAR-2026-12-18-000056)",
            "oeis-a289315": "Registered on Palomar (PALOMAR-2026-12-22-000040)",
            "non-nested-matching": "Registered on Palomar (PALOMAR-2026-12-18-000001)",
            "bipartite-strong-edge-ore": "Registered on Palomar (PALOMAR-2026-12-19-000048)",
            "turning-codes-spanning-paths": "Registered on Palomar (PALOMAR-2026-12-18-000062)",
            "kalai-meagher-triangulations": "Registered on Palomar (PALOMAR-2026-12-18-000035)",
            "periodic-costas": "Registered on Palomar (PALOMAR-2026-12-18-000015)",
            "wowii-399c": "Registered on Palomar (PALOMAR-2026-12-13-000030, version 1)",
        }
        self.assertEqual({p["id"] for p in proofs}, set(registered_statuses))
        for proof in proofs:
            slug = proof["id"]
            entry_html = index_html.split(f'id="{slug}"', 1)[1].split('</article>', 1)[0]
            self.assertEqual(proof["palomar_status"], registered_statuses[slug], slug)
            self.assertEqual(proof["release_tag"], "v1.0.0", slug)
            self.assertTrue(proof["palomar_url"].startswith("https://palomar-registry.org/entry.html?id=PALOMAR-"), slug)
            self.assertIn('<span class="proof-meta-status" data-registered="true">Registered on Palomar</span>', entry_html, slug)
            for req_key in (
                "title", "date", "area", "summary", "problem", "posed_by", "result",
                "verification", "toolchain", "palomar_status", "repo", "commit", "pdf",
                "author", "ai_system", "disclosure", "source_label", "source_url",
            ):
                self.assertTrue(proof[req_key].strip(), f"{slug}: missing {req_key}")
            self.assertEqual(proof["author"], "Lucas Daniel Flowers", f"{slug}: unexpected author")
            self.assertIn("Author: Lucas Daniel Flowers", proof["disclosure"], f"{slug}: unexpected disclosure author")
            self.assertTrue((ROOT / f"templates/{slug}-figure.html").is_file(), f"{slug}: missing bespoke figure template")
            page_html = (dist / f"projects/{slug}.html").read_text(encoding="utf-8")
            if len(Path.home().name) >= 4 and Path.home().name.lower() not in ("lucas", "lucasflowers", "lflowers01"):
                self.assertNotIn(Path.home().name.lower(), page_html.lower())
                self.assertNotIn(Path.home().name.lower(), index_html.lower())
            main_html = _re.search(r"<main\b.*?</main>", page_html, _re.S | _re.I).group(0)
            h1_html = _re.search(r"<h1[^>]*>(.*?)</h1>", main_html, _re.S).group(1)
            title = _html.unescape(_re.sub(r"<[^>]+>", "", h1_html)).strip()
            self.assertLessEqual(len(title), 48, f"{slug}: title too long ({len(title)} chars): {title!r}")
            self.assertIn("<figure", main_html, f"{slug}: missing <figure> in <main>")
            glance = _re.search(r'<section class="proof-glance-box"[^>]*>(.*?)</section>', main_html, _re.S).group(1)
            for label, href_part in (
                ("PDF", proof["pdf"]),
                ("GitHub repo", f'href="{proof["repo"]}"'),
                ("Solution.lean", "/Solution.lean"),
                ("Challenge.lean", "/Challenge.lean"),
                ("Source", f'href="{proof["source_url"]}"'),
            ):
                self.assertIn(href_part, glance, f"{slug}: missing top link {label} ({href_part})")
            h2s = [_html.unescape(_re.sub(r"<[^>]+>", "", h)).strip() for h in _re.findall(r"<h2[^>]*>(.*?)</h2>", main_html, _re.S)]
            self.assertEqual(h2s[-2:], ["What Lean checks", "Credits & prior work"], f"{slug}: unexpected closing sections {h2s[-2:]}")
            first_h2 = main_html.find("<h2")
            writeup_clean = _re.sub(r"<(script|style|noscript|details)\b.*?</\1>", " ", main_html[first_h2:], flags=_re.S | _re.I)
            writeup_words = len(_html.unescape(_re.sub(r"<[^>]+>", " ", writeup_clean)).split())
            self.assertTrue(750 <= writeup_words <= 1150, f"{slug}: write-up is {writeup_words} words (expected 750..1150)")
            cleaned = _re.sub(r"<(script|style|noscript|details)\b.*?</\1>", " ", main_html, flags=_re.S | _re.I)
            visible_text = _html.unescape(_re.sub(r"<[^>]+>", " ", cleaned))
            hits = sorted(set(raw_math.findall(visible_text)))
            self.assertEqual(hits, [], f"{slug}: raw math notation visible: {hits}")
        index_main = _re.search(r"<main\b.*?</main>", index_html, _re.S | _re.I).group(0)
        index_clean = _re.sub(r"<(script|style|noscript|details)\b.*?</\1>", " ", index_main, flags=_re.S | _re.I)
        index_text = _html.unescape(_re.sub(r"<[^>]+>", " ", index_clean))
        self.assertEqual(sorted(set(raw_math.findall(index_text))), [])
        with tempfile.TemporaryDirectory() as tmp:
            sample = (ROOT / "content/proofs/wowii-399c.md").read_text(encoding="utf-8")
            (Path(tmp) / "a.md").write_text(_re.sub(r"^rank:\s*\d+\r?\n", "", sample, flags=_re.M), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "rank"):
                load_posts(tmp, "proofs")
            (Path(tmp) / "a.md").write_text(_re.sub(r"^source_url:.*\r?\n", "", sample, flags=_re.M), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Proof metadata|source_label"):
                load_posts(tmp, "proofs")
            (Path(tmp) / "a.md").write_text(sample, encoding="utf-8")
            (Path(tmp) / "b.md").write_text(sample, encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Duplicate proof rank"):
                load_posts(tmp, "proofs")

    def test_fifty_years_out_forecast_note(self):
        dist = ROOT / "dist"
        home = (dist / "index.html").read_text(encoding="utf-8")
        notes_index = (dist / "notes/index.html").read_text(encoding="utf-8")
        note_path = dist / "notes/fifty-years-out.html"
        self.assertTrue(note_path.is_file())
        note_html = note_path.read_text(encoding="utf-8")
        self.assertNotIn("<iframe", note_html)
        self.assertIn('/notes/fifty-years-out</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        self.assertIn('href="/notes/fifty-years-out"', home)
        self.assertIn('href="/notes/fifty-years-out"', notes_index)
        self.assertLess(notes_index.index('href="/notes/fifty-years-out"'), notes_index.index('href="/notes/meat-proxy"'))
        feed = (dist / "feed.xml").read_text(encoding="utf-8")
        self.assertIn("https://www.lucasflowers.com/notes/fifty-years-out", feed)
        self.assertNotIn("forecast-timeline-data", feed)
        self.assertIn('href="/notes/" aria-current="page"', note_html)
        self.assertIn("Gemini 4 Carbon", note_html)
        self.assertIn("orchestrated by Lucas Flowers", note_html)
        self.assertIn('href="https://github.com/lflowers01/fifty-years-out" target="_blank" rel="noopener"', note_html)
        self.assertIn("updated quarterly", note_html)
        self.assertIn("verified community pull requests", note_html)
        self.assertIn('id="forecast-workbench"', note_html)
        for scenario, pct in (("central", "77.3%"), ("agi", "13.7%"), ("stall", "9.0%")):
            self.assertIn(f'data-scenario="{scenario}"', note_html)
            self.assertIn(pct, note_html)
        for decade in ("2027", "2037", "2047", "2057", "2067", "all"):
            self.assertIn(f'data-decade="{decade}"', note_html)
        for tag in ("all", "ai", "econ", "society", "world"):
            self.assertIn(f'data-tag="{tag}"', note_html)
        data_path = dist / "assets/fifty-years-out-data.js"
        self.assertTrue(data_path.is_file())
        data_js = data_path.read_text(encoding="utf-8")
        for yr in range(2027, 2077):
            self.assertIn(f'"year": {yr}', data_js)
        self.assertRegex(note_html, r'src="/assets/fifty-years-out-data\.js\?v=[0-9a-f]{8}"')
        self.assertRegex(note_html, r'src="/assets/fifty-years-out\.js\?v=[0-9a-f]{8}"')
        for other in ("index.html", "about.html", "notes/index.html", "notes/meat-proxy.html", "notes/gray-areas-in-arguments.html", "projects/wowii-399c.html"):
            other_html = (dist / other).read_text(encoding="utf-8")
            self.assertNotIn("/assets/fifty-years-out.js", other_html)
            self.assertNotIn("/assets/fifty-years-out-data.js", other_html)

    def test_gray_areas_in_arguments_note(self):
        dist = ROOT / "dist"
        home = (dist / "index.html").read_text(encoding="utf-8")
        notes_index = (dist / "notes/index.html").read_text(encoding="utf-8")
        note_path = dist / "notes/gray-areas-in-arguments.html"
        self.assertTrue(note_path.is_file())
        note_html = note_path.read_text(encoding="utf-8")
        self.assertIn("<h1>Gray areas in arguments</h1>", note_html)
        self.assertIn('<time datetime="2026-12-22">2026-12-22</time>', note_html)
        self.assertIn('href="/notes/" aria-current="page"', note_html)
        self.assertIn('property="og:type" content="article"', note_html)
        self.assertIn('"@type": "BlogPosting"', note_html)
        self.assertIn('"datePublished": "2026-12-22"', note_html)
        self.assertIn('href="/notes/gray-areas-in-arguments"', home)
        self.assertIn('href="/notes/gray-areas-in-arguments"', notes_index)
        self.assertLess(
            notes_index.index('href="/notes/gray-areas-in-arguments"'),
            notes_index.index('href="/notes/fifty-years-out"'),
        )
        self.assertIn('/notes/gray-areas-in-arguments</loc>', (dist / "sitemap.xml").read_text(encoding="utf-8"))
        self.assertIn("https://www.lucasflowers.com/notes/gray-areas-in-arguments", (dist / "feed.xml").read_text(encoding="utf-8"))
        for expected in ("nuanced", "gray areas", "thought experiments", "positive ROI or positive EV"):
            self.assertIn(expected, note_html)
        for forbidden in ("[Speaker 1]", "[Speaker 2]", "\u2014", "nuised", "great areas", "/assets/notebook.js"):
            self.assertNotIn(forbidden, note_html)

    def test_scholar_metadata_dataset_assets_and_pipeline_note(self):
        import html as _html
        import re as _re
        dist = ROOT / "dist"
        canonical_base = "https://www.lucasflowers.com"
        expected_registry = {
            "wowii-399c": ("PALOMAR-2026-12-13-000030", "10.5281/zenodo.25149401", "96a841ed3ceae3c4ec9c400d0ada11f866f512b8", "2e0e683d2f498a9a32f0b401ad87fe73e0b6b9eb"),
            "oeis-a278847": ("PALOMAR-2026-12-15-000049", "10.5281/zenodo.25248546", "6951658a72039727ca5f383a3024914ee3663bb9", "6354e41fa1a1bf2a780b530df3e211b851c92070"),
            "non-nested-matching": ("PALOMAR-2026-12-18-000001", "10.5281/zenodo.25518655", "396056f4fa277c73f3d45e2f1d2a0366bffa60a4", "d2add049e52904c7c8f0a3c816272ad9dd8fa488"),
            "oeis-a289315": ("PALOMAR-2026-12-22-000040", "10.5281/zenodo.25518660", "6c2d369fc6d0c8bd4124f42305fd12858861b1d3", "bc642d5cc31ca02abb0c83beaca3e6f8b1981270"),
            "cycles-weight-divisible-by-k": ("PALOMAR-2026-12-18-000100", "10.5281/zenodo.25518532", "773e6c906b131b36ee17c635c7cdf516c23e1d8c", "e316afb5cc142919a2313d49c4d304a22e2bc391"),
            "bipartite-strong-edge-ore": ("PALOMAR-2026-12-19-000048", "10.5281/zenodo.25518545", "bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887", "fb1a6f0f71469f319dc62c47e46dc01701912e0f"),
            "oeis-a355350": ("PALOMAR-2026-12-16-000057", "10.5281/zenodo.25349437", "a77a723cb62fcc9ed475869a632bceea6918a6e6", "78c529cc368cd7e153536e4207a182418bf58bc0"),
            "oeis-a161800": ("PALOMAR-2026-12-18-000013", "10.5281/zenodo.25518319", "2140768bb0a940f7af9a59ebfa479eaca3e15f0b", "e3cfadbcefa37d48808433f684a9a8ec1c51c549"),
            "oeis-a377979": ("PALOMAR-2026-12-18-000056", "10.5281/zenodo.25518321", "72119ab9dbb8210d71640b222050964b597d24d2", "093d1c77e7f5b6e864cb93e9fd8e7c7c8cc55a62"),
            "kalai-meagher-triangulations": ("PALOMAR-2026-12-18-000035", "10.5281/zenodo.25518680", "def180418ff6c503c11754c00918f84e0d460180", "539640eb2d5ffacfd47a9b9f0d081dd5a8607d76"),
            "periodic-costas": ("PALOMAR-2026-12-18-000015", "10.5281/zenodo.25518687", "b6df3beafaf3dfecae857ca45ede98182c10a948", "bc03270cb253e76694957de02b4b188679a8facd"),
            "karpov-karabekyan-scoring-range": ("PALOMAR-2026-12-18-000008", "10.5281/zenodo.25518335", "b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1", "5eec18a3f162d918f9c998d7f7103d2f9a58a221"),
            "turning-codes-spanning-paths": ("PALOMAR-2026-12-18-000062", "10.5281/zenodo.25518350", "c6ec4a90187c7e601e9029e07dd04dd605cdada5", "be2c945f65d35f3a7da114592bfdfe2e53e893b5"),
        }
        expected_dois = {slug: vals[1] for slug, vals in expected_registry.items()}
        for rel in ("assets/projects/formal-proofs-dataset.json", "assets/projects/formal-proofs-manifest.csv"):
            self.assertTrue((dist / rel).is_file(), rel)
            self.assertEqual((dist / rel).read_bytes(), (ROOT / rel).read_bytes(), rel)
        dataset = json.loads((dist / "assets/projects/formal-proofs-dataset.json").read_text(encoding="utf-8"))
        self.assertEqual(dataset["expected_proofs"], 13)
        self.assertEqual(dataset["verified_proofs"], 13)
        self.assertEqual(dataset["total_lean_lines"], 103599)
        self.assertEqual(dataset["total_primary_theorems"], 128)
        self.assertEqual(dataset["total_paper_pages"], 205)
        runtime_ms = dataset["total_verifier_runtime_ms"]
        self.assertIsInstance(runtime_ms, (int, float))
        self.assertNotIsInstance(runtime_ms, bool)
        self.assertTrue(0 < runtime_ms <= 5000.0, f"verifier runtime {runtime_ms} ms out of (0, 5000] ms")
        ds_proofs = dataset["proofs"]
        self.assertEqual(len(ds_proofs), 13)
        for dp in ds_proofs:
            exp_pid, exp_doi, exp_locked, exp_head = expected_registry[dp["slug"]]
            self.assertEqual(dp["palomar"]["status"], "registered", dp["slug"])
            self.assertEqual(dp["palomar"]["palomar_id"], exp_pid, dp["slug"])
            self.assertTrue(dp["palomar"]["submission_id"], dp["slug"])
            self.assertEqual(dp["doi"], exp_doi, dp["slug"])
            self.assertEqual(dp["locked_commit"], exp_locked, dp["slug"])
            self.assertEqual(dp["head_commit"], exp_head, dp["slug"])
        self.assertEqual(sum(p["lean"]["lean_lines"] for p in ds_proofs), 103599)
        self.assertEqual(sum(len(p["lean"]["primary_theorems"]) for p in ds_proofs), 128)
        self.assertEqual(sum(p["paper_pages"] for p in ds_proofs), 205)
        self.assertEqual({p["slug"]: p.get("doi") for p in ds_proofs if p.get("doi")}, expected_dois)
        for dp in ds_proofs:
            self.assertEqual(dp["lean"]["sorry_count"], 0, dp["slug"])
            self.assertEqual(dp["lean"]["native_decide_count"], 0, dp["slug"])
            self.assertEqual(dp["lean"]["axioms"], ["propext", "Classical.choice", "Quot.sound"], dp["slug"])
        proofs = load_posts(ROOT / "content/proofs", "proofs")
        self.assertEqual(len(proofs), 13)
        self.assertEqual({p["slug"] for p in ds_proofs}, {p["id"] for p in proofs})
        self.assertEqual({p["id"]: p.get("doi") for p in proofs if p.get("doi")}, expected_dois)
        emitted_dois = {}
        for proof in proofs:
            slug = proof["id"]
            page_html = (dist / f"projects/{slug}.html").read_text(encoding="utf-8")
            head_html = page_html.split("</head>", 1)[0]
            self.assertNotIn("lucasflowers.net", head_html, slug)
            self.assertIn(f'<link rel="canonical" href="{canonical_base}/projects/{slug}">', head_html, slug)
            self.assertIn(f'<meta name="citation_title" content="{_html.escape(proof["title"], quote=True)}">', head_html, slug)
            self.assertIn('<meta name="citation_author" content="Lucas Daniel Flowers">', head_html, slug)
            self.assertIn('<meta name="citation_author_institution" content="Purdue University">', head_html, slug)
            self.assertIn(f'<meta name="citation_publication_date" content="{proof["date"].replace("-", "/")}">', head_html, slug)
            pdf_urls = _re.findall(r'<meta name="citation_pdf_url" content="([^"]+)">', head_html)
            self.assertEqual(len(pdf_urls), 1, slug)
            self.assertTrue(proof["pdf"].startswith("/assets/projects/") and proof["pdf"].endswith(".pdf"), slug)
            self.assertTrue(pdf_urls[0].startswith(f"{canonical_base}/assets/projects/"), slug)
            self.assertEqual(pdf_urls[0], canonical_base + proof["pdf"], slug)
            self.assertTrue((dist / proof["pdf"].lstrip("/")).is_file(), slug)
            og_images = _re.findall(r'<meta property="og:image" content="([^"]+)">', head_html)
            self.assertEqual(len(og_images), 1, slug)
            self.assertTrue(proof["image"].startswith("/assets/projects/"), slug)
            self.assertTrue(og_images[0].startswith(f"{canonical_base}/assets/projects/"), slug)
            self.assertEqual(og_images[0], canonical_base + proof["image"], slug)
            self.assertTrue((dist / proof["image"].lstrip("/")).is_file(), slug)
            self.assertIn('<meta name="twitter:card" content="summary_large_image">', head_html, slug)
            self.assertIn(f'<meta name="twitter:image" content="{canonical_base}{proof["image"]}">', head_html, slug)
            ld_match = _re.search(r'<script type="application/ld\+json">(.*?)</script>', head_html)
            self.assertIsNotNone(ld_match, slug)
            ld = json.loads(ld_match.group(1))
            self.assertEqual(ld["@context"], "https://schema.org")
            self.assertEqual(ld["@type"], "ScholarlyArticle")
            self.assertEqual(ld["headline"], proof["title"])
            self.assertEqual(ld["description"], proof["summary"])
            self.assertEqual(ld["datePublished"], proof["date"])
            self.assertEqual(ld["url"], f"{canonical_base}/projects/{slug}")
            self.assertEqual(ld["codeRepository"], proof["repo"])
            self.assertEqual(ld["encoding"], {"@type": "MediaObject", "contentUrl": canonical_base + proof["pdf"], "encodingFormat": "application/pdf"})
            self.assertEqual(ld["author"], {"@type": "Person", "name": "Lucas Daniel Flowers", "affiliation": {"@type": "CollegeOrUniversity", "name": "Purdue University"}})
            doi_values = _re.findall(r'<meta name="citation_doi" content="([^"]*)">', page_html)
            if slug in expected_dois:
                exp_doi = expected_dois[slug]
                self.assertEqual(proof.get("doi"), exp_doi, slug)
                self.assertEqual(doi_values, [exp_doi], slug)
                self.assertIn(f'<meta name="citation_doi" content="{exp_doi}">', head_html, slug)
                self.assertEqual(ld.get("sameAs"), f"https://doi.org/{exp_doi}", slug)
                emitted_dois[slug] = doi_values[0]
            else:
                self.assertFalse(proof.get("doi"), slug)
                self.assertEqual(doi_values, [], slug)
                self.assertNotIn("citation_doi", page_html, slug)
                self.assertNotIn("sameAs", ld, slug)
        self.assertEqual(emitted_dois, expected_dois)
        import hashlib
        ds_by_slug = {dp["slug"]: dp for dp in ds_proofs}
        for proof in proofs:
            hosted_pdf = dist / proof["pdf"].lstrip("/")
            self.assertEqual(
                hashlib.sha256(hosted_pdf.read_bytes()).hexdigest(),
                ds_by_slug[proof["id"]]["paper_sha256"],
                f"Hosted PDF SHA-256 drift vs dataset for {proof['id']}",
            )
        for canonical_pdf, alias_pdf in (
            ("assets/projects/wowii-399c.pdf", "assets/projects/wowii-399c-disproof.pdf"),
            ("assets/projects/cycles-weight-divisible-by-k.pdf", "assets/projects/cycles-weight-divisible-by-3.pdf"),
        ):
            canonical_path = dist / canonical_pdf
            alias_path = dist / alias_pdf
            self.assertTrue(canonical_path.is_file(), canonical_pdf)
            self.assertTrue(alias_path.is_file(), alias_pdf)
            self.assertEqual(
                hashlib.sha256(canonical_path.read_bytes()).hexdigest(),
                hashlib.sha256(alias_path.read_bytes()).hexdigest(),
                f"PDF SHA mismatch: {canonical_pdf} vs {alias_pdf}",
            )
        self.assertFalse((dist / "notes/verifying-thirteen-lean-proofs.html").exists())
        self.assertFalse((ROOT / "content/notes/verifying-thirteen-lean-proofs.md").exists())
        for rel in ("index.html", "notes/index.html", "projects/formal-proofs.html", "sitemap.xml", "feed.xml"):
            self.assertNotIn("verifying-thirteen-lean-proofs", (dist / rel).read_text(encoding="utf-8"), rel)
        banned_voice_words = (
            "harness", "delve", "tapestry", "seamless", "leverage", "synergy",
            "robust", "cutting-edge", "paradigm", "game-changer", "supercharge", "unprecedented",
        )
        banned_voice_re = _re.compile(r"\b(?:" + "|".join(_re.escape(w) for w in banned_voice_words) + r")\b", _re.I)
        voice_sources = [
            ROOT / "templates/formal-proofs.html",
            ROOT / "content/tools.json",
            *sorted((ROOT / "content/projects").glob("*.md")),
            *sorted((ROOT / "content/proofs").glob("*.md")),
        ]
        self.assertGreaterEqual(len(voice_sources), 14)
        for src_path in voice_sources:
            src_rel = src_path.relative_to(ROOT).as_posix()
            self.assertTrue(src_path.is_file(), src_rel)
            src_text = src_path.read_text(encoding="utf-8")
            self.assertEqual(banned_voice_re.findall(src_text), [], f"{src_rel}: banned voice words found")
            self.assertNotIn("\u2014", src_text, f"{src_rel}: em-dash found")
            for em_entity in ("&mdash;", "&#8212;", "&#x2014;", "&#X2014;"):
                self.assertNotIn(em_entity, src_text, f"{src_rel}: HTML em-dash {em_entity} found")

    def test_pages_revamp_css_links_and_30_page_inventory(self):
        dist = ROOT / "dist"
        site_css = (dist / "assets/site.css").read_text(encoding="utf-8")
        self.assertNotIn("Arial", site_css)
        self.assertTrue(not (dist / "assets/pages-revamp.css").exists())
        self.assertIn(".report-source-link", site_css)
        about_html = (dist / "about.html").read_text(encoding="utf-8")
        self.assertIn('class="about-links"', about_html)
        painted_html = (dist / "projects/painted-desktop.html").read_text(encoding="utf-8")
        self.assertIn('class="report-source-link"', painted_html)
        projects = load_posts(ROOT / "content/projects", "projects")
        for project in projects:
            proj_html = (dist / f"projects/{project['id']}.html").read_text(encoding="utf-8")
            if project["repo"]:
                self.assertIn('class="report-source-link"', proj_html, project["id"])
            else:
                self.assertNotIn('class="report-source-link"', proj_html, project["id"])
        notes = load_posts(ROOT / "content/notes", "notes")
        proofs = load_posts(ROOT / "content/proofs", "proofs")
        expected_non_redirect = {
            "index.html",
            "websites.html",
            "ai.html",
            "about.html",
            "home-study.html",
            "classic.html",
            "404.html",
            "projects/index.html",
            "projects/ai-tools.html",
            "projects/formal-proofs.html",
            "projects/archive.html",
            "notes/index.html",
            *(f"projects/{p['id']}.html" for p in projects),
            *(f"notes/{n['id']}.html" for n in notes),
            *(f"projects/{p['id']}.html" for p in proofs),
        }
        self.assertEqual(len(expected_non_redirect), 12 + len(projects) + len(notes) + len(proofs))
        actual_non_redirect = set()
        for html_path in dist.rglob("*.html"):
            rel = html_path.relative_to(dist).as_posix()
            if rel.startswith("assets/archive/"):
                continue
            text = html_path.read_text(encoding="utf-8")
            self.assertNotIn("pages-revamp.css", text, rel)
            if 'http-equiv="refresh"' in text.lower():
                self.assertEqual(rel, "desk-demo.html")
            else:
                actual_non_redirect.add(rel)
        self.assertEqual(actual_non_redirect, expected_non_redirect)

    def test_ascii_art_uses_monotone_accent_without_copper(self):
        for path in (ROOT / "assets/plan/demo-art.js", DIST / "assets/plan/demo-art.js"):
            label = path.relative_to(ROOT).as_posix()
            self.assertTrue(path.is_file(), label)
            js = path.read_text(encoding="utf-8")
            self.assertIn("getPropertyValue('--accent')", js, label)
            for forbidden in ("--copper", "themeCopper", "dualTone", "copperCell", "_toneBuf"):
                self.assertNotIn(forbidden, js, f"{label}: unexpected {forbidden}")
            js_lower = js.lower()
            for hex_code in ("#c87d55", "#b08e70", "#d3ac85"):
                self.assertNotIn(hex_code, js_lower, f"{label}: unexpected {hex_code}")
            self.assertIn("headerOriginY", js, label)

    def test_agent_projects_public_safety_and_toggle(self):
        import hashlib
        import re as _re
        import shutil
        from unittest.mock import patch
        import build as builder
        dist = ROOT / "dist"
        home = (dist / "index.html").read_text(encoding="utf-8")
        projects_index = (dist / "projects/index.html").read_text(encoding="utf-8")
        ai_tools = (dist / "projects/ai-tools.html").read_text(encoding="utf-8")
        published_projects = {p["id"]: p for p in load_posts(ROOT / "content/projects", "projects")}
        enabled_tools = {t["id"]: t for t in load_tools()}
        if "always-on-t3-kit" in published_projects and published_projects["always-on-t3-kit"]["listed"]:
            self.assertIn('href="/projects/always-on-t3-kit"', home)
        for slug in ("always-on-t3-kit", "agent-tree-visualizer"):
            if slug in published_projects:
                self.assertTrue((dist / f"projects/{slug}.html").is_file())
                if published_projects[slug]["listed"]:
                    self.assertIn(f'href="/projects/{slug}"', projects_index)
            if slug in enabled_tools:
                self.assertIn(f'id="{slug}"', ai_tools)
        if "agent-tree-visualizer" in enabled_tools:
            vis_article = ai_tools.split('id="agent-tree-visualizer"', 1)[1].split('</article>', 1)[0]
            self.assertIn("Read the README at https://github.com/lflowers01/always-on-t3-kit and set up visualizer/ for me.", vis_article)
        forbidden_sha256_16 = {
            "66eafc7842f7ac6d", "6ddb7aeaed38ed3a", "33bf8233f1346823", "6619462c729cdd03",
            "938a2a0ca34e9462", "af8022b480acefe4", "5bc456c4029a896f", "fc657ea1026c3c6a",
            "2525a04b1a1c038f", "f5eade6eaeaab271",
        }
        forbidden_patterns = (
            _re.compile(r"\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b(?!/10)"),
            _re.compile(r"\btail[0-9a-f]{5,}\b", _re.I),
            _re.compile(r"\.ts\.net\b", _re.I),
            _re.compile(r"@purdue\.edu\b", _re.I),
            _re.compile(r"\b[a-z]:[/\\]users[/\\]", _re.I),
            _re.compile(r"\bdesktop-(?=[a-z0-9]*[a-z])(?=[a-z0-9]*\d)(?!\d+w\b)[a-z0-9]{6,8}\b", _re.I),
        )
        token_re = _re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
        check_paths = [
            dist / "index.html",
            dist / "projects/index.html",
            dist / "projects/ai-tools.html",
            *(p for p in sorted((dist / "projects").glob("*.html"))),
            ROOT / "content/tools.json",
            Path(__file__),
        ]
        for check_path in check_paths:
            text = check_path.read_text(encoding="utf-8")
            for pat in forbidden_patterns:
                self.assertIsNone(pat.search(text), f"{check_path.name}: matched forbidden pattern {pat.pattern}")
            for tok in set(token_re.findall(text.lower())):
                digest = hashlib.sha256(tok.encode("utf-8")).hexdigest()[:16]
                self.assertNotIn(digest, forbidden_sha256_16, f"{check_path.name}: matched forbidden token digest {digest}")
        with tempfile.TemporaryDirectory() as tmp:
            temp_root = Path(tmp)
            for name in ("content", "templates", "assets"):
                shutil.copytree(ROOT / name, temp_root / name)
            kit_md = temp_root / "content/projects/always-on-t3-kit.md"
            kit_md.write_text(kit_md.read_text(encoding="utf-8").replace("draft: false", "draft: true", 1), encoding="utf-8")
            tools_path = temp_root / "content/tools.json"
            raw_tools = json.loads(tools_path.read_text(encoding="utf-8"))
            raw_tools[0]["enabled"] = True
            raw_tools[-1]["enabled"] = False
            disabled_id = raw_tools[-1]["id"]
            tools_path.write_text(json.dumps(raw_tools), encoding="utf-8")
            with patch.object(builder, "ROOT", temp_root), patch.object(builder, "OUT", temp_root / "dist"):
                builder.build()
            self.assertFalse((temp_root / "dist/projects/always-on-t3-kit.html").exists())
            temp_ai = (temp_root / "dist/projects/ai-tools.html").read_text(encoding="utf-8")
            self.assertIn('id="always-on-t3-kit"', temp_ai)
            self.assertNotIn('href="/projects/always-on-t3-kit">Read the build notes</a>', temp_ai)
            self.assertNotIn(f'id="{disabled_id}"', temp_ai)


class CounterTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "counter.sqlite3"
        self.counter = Counter(self.path)

    def tearDown(self):
        self.temp.cleanup()

    def test_atomic_concurrent_increments_and_restart(self):
        with ThreadPoolExecutor(max_workers=12) as pool:
            values = list(pool.map(lambda i: self.counter.visit(str(i)), range(40)))
        self.assertEqual(sorted(values), list(range(1, 41)))
        self.assertEqual(Counter(self.path).value(), 40)

    def test_rate_limit_does_not_mutate_total(self):
        for _ in range(30):
            self.assertIsNotNone(self.counter.visit("127.0.0.1"))
        self.assertIsNone(self.counter.visit("127.0.0.1"))
        self.assertEqual(self.counter.value(), 30)
        with self.counter.connect() as db:
            self.assertNotIn("127.0.0.1", str(db.execute("SELECT * FROM limits").fetchall()))

    def test_http_validation_and_read_only_get(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler(self.counter))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f"http://127.0.0.1:{server.server_port}"
        try:
            request = Request(base + "/api/visits", data=b"{}", headers={"Content-Type":"application/json", "Origin":base})
            with urlopen(request) as response:
                self.assertEqual(json.load(response)["visits"], 1)
            with urlopen(base + "/api/visits") as response:
                self.assertEqual(json.load(response)["visits"], 1)
            for payload, origin, expected in [(b'{"visits":999}', base, 400), (b"{}", "https://other.example", 403), (b"x"*65, base, 400)]:
                with self.assertRaises(HTTPError) as raised:
                    urlopen(Request(base + "/api/visits", data=payload, headers={"Content-Type":"application/json", "Origin":origin}))
                self.assertEqual(raised.exception.code, expected)
                raised.exception.close()
            self.assertEqual(self.counter.value(), 1)
        finally:
            server.shutdown(); server.server_close(); thread.join()


if __name__ == "__main__":
    unittest.main()
