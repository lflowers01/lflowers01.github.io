"""Deterministic offline DOM, WCAG >= 4.5:1 contrast, link, SEO, ARIA, and monotone tests."""
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "scripts"))
from build import build  # noqa: E402


def _srgb_lin(c: int) -> float:
    v = c / 255.0
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def wcag_ratio(hex_a: str, hex_b: str) -> float:
    def lum(h: str) -> float:
        s = h.lstrip("#")
        if len(s) == 3:
            s = "".join(ch * 2 for ch in s)
        r, g, b = int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16)
        return 0.2126 * _srgb_lin(r) + 0.7152 * _srgb_lin(g) + 0.0722 * _srgb_lin(b)

    l1, l2 = lum(hex_a), lum(hex_b)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


class _DomInspector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables = []
        self._in_table = 0
        self._table_has_th = False
        self.aria_labelled = []
        self.forms = []
        self.canvases = []
        self.imgs = []

    def handle_starttag(self, tag, attrs):
        ad = dict(attrs)
        if tag == "table":
            self._in_table += 1
            if self._in_table == 1:
                self._table_has_th = False
        elif tag == "th" and self._in_table:
            self._table_has_th = True
        if "aria-label" in ad:
            self.aria_labelled.append((tag, ad.get("role", ""), ad.get("id", "")))
        if tag == "form":
            self.forms.append(ad)
        if tag == "canvas":
            self.canvases.append(ad)
        if tag == "img":
            self.imgs.append(ad)

    def handle_endtag(self, tag):
        if tag == "table" and self._in_table:
            if self._in_table == 1:
                self.tables.append(self._table_has_th)
            self._in_table -= 1


class OfflineDomVisualTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not (DIST / "index.html").is_file():
            build()

    def _site_html_files(self):
        return sorted(
            p for p in DIST.rglob("*.html")
            if not p.relative_to(DIST).as_posix().startswith("assets/archive/")
        )

    def test_dual_theme_wcag_contrast_tokens_and_surfaces(self):
        themes = {
            "oled": {
                "bg": "#000000", "surface": "#090b09",
                "ink": "#edece4", "soft": "#aaa99b", "accent": "#b7c6a3", "copper": "#b08e70",
            },
            "forest": {
                "bg": "#173629", "surface": "#234637",
                "ink": "#f5f0e5", "soft": "#bec6af", "accent": "#e2ddb9", "copper": "#d3ac85",
            },
        }
        for mode, pal in themes.items():
            for bg_key in ("bg", "surface"):
                for fg_key in ("ink", "soft", "accent", "copper"):
                    ratio = wcag_ratio(pal[fg_key], pal[bg_key])
                    self.assertGreaterEqual(ratio, 4.5, f"{mode} {fg_key} on {bg_key}: {ratio:.2f}:1")
        for fg, bg, name in (
            ("#2c2d22", "#f7edba", "sticky-body"),
            ("#4f4c39", "#f7edba", "sticky-handle"),
            ("#7d3f20", "#f7edba", "sticky-read"),
            ("#273322", "#c3cfa8", "ipod-lcd"),
            ("#23301e", "#bfcca3", "ipod-lcd-grad"),
            ("#25281f", "#e9e1c9", "dialog-paper"),
            ("#555946", "#e9e1c9", "dialog-label"),
            ("#27271e", "#e4dcc4", "photo-hint"),
        ):
            self.assertGreaterEqual(wcag_ratio(fg, bg), 4.5, name)

    def test_tables_aria_forms_touch_targets_and_responsive_guards(self):
        for html_path in self._site_html_files():
            rel = html_path.relative_to(DIST).as_posix()
            text = html_path.read_text(encoding="utf-8")
            self.assertNotIn("\u2014", text, f"{rel}: em-dash in built HTML")
            insp = _DomInspector()
            insp.feed(text)
            for has_th in insp.tables:
                self.assertTrue(has_th, f"{rel}: table missing semantic <th>")
            for tag, role, el_id in insp.aria_labelled:
                if tag == "div":
                    self.assertTrue(role, f"{rel}: roleless <div id={el_id!r}> has aria-label")
            for canvas in insp.canvases:
                if canvas.get("aria-hidden") != "true":
                    self.assertIn(canvas.get("role"), {"img", "button"}, f"{rel}: canvas missing role")
            for img in insp.imgs:
                src = img.get("src", "")
                self.assertFalse(src.startswith("assets/"), f"{rel}: non-root-relative img {src}")
        for form_page in ("ai.html", "websites.html"):
            html = (DIST / form_page).read_text(encoding="utf-8")
            self.assertIn('id="inquiry-form"', html)
            self.assertIn('aria-labelledby="start-title"', html)
        home_css = (DIST / "assets/home-study.css").read_text(encoding="utf-8")
        site_css = (DIST / "assets/site.css").read_text(encoding="utf-8")
        wb_css = (DIST / "assets/workbenches.css").read_text(encoding="utf-8")
        self.assertRegex(home_css, r'input\[type=["\x27]?radio["\x27]?\]\{[^}]*width:24px;[^}]*height:24px')
        self.assertRegex(site_css, r'\.dap input\[type=["\x27]?range["\x27]?\]\{[^}]*height:24px')
        self.assertIn(".a355350-tri{min-width:fit-content}", wb_css)
        self.assertIn("inset-inline-start:0", site_css)

    def test_seo_canonicals_jsonld_rss_and_sitemap(self):
        for noindex_rel in ("404.html", "classic.html", "home-study.html", "desk-demo.html"):
            html = (DIST / noindex_rel).read_text(encoding="utf-8")
            self.assertIn('name="robots" content="noindex"', html, noindex_rel)
            self.assertNotIn('rel="canonical"', html, noindex_rel)
        for article_rel in ("notes/meat-proxy.html", "notes/fifty-years-out.html", "projects/wowii-399c.html"):
            head = (DIST / article_rel).read_text(encoding="utf-8").split("</head>", 1)[0]
            self.assertIn('<meta property="og:type" content="article">', head, article_rel)
        note_head = (DIST / "notes/meat-proxy.html").read_text(encoding="utf-8").split("</head>", 1)[0]
        ld_raw = re.search(r'<script type="application/ld\+json">(.*?)</script>', note_head).group(1)
        self.assertEqual(json.loads(ld_raw)["@type"], "BlogPosting")
        feed = ET.parse(DIST / "feed.xml").getroot()
        self.assertIsNotNone(feed.find("./channel/{http://www.w3.org/2005/Atom}link"))
        self.assertIsNotNone(feed.find("./channel/lastBuildDate"))
        sitemap = ET.parse(DIST / "sitemap.xml").getroot()
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        urls = sitemap.findall("sm:url", ns)
        expected_sitemap_urls = sum(
            1 for p in self._site_html_files()
            if p.relative_to(DIST).as_posix() not in {"404.html", "desk-demo.html", "classic.html", "home-study.html"}
        )
        self.assertEqual(len(urls), expected_sitemap_urls)
        for u in urls:
            self.assertTrue((u.findtext("sm:lastmod", default="", namespaces=ns)).strip())

    def test_monotone_ascii_and_reduced_motion_guards(self):
        for rel in ("assets/plan/demo-art.js", "assets/notebook.js", "assets/sand.js"):
            js = (ROOT / rel).read_text(encoding="utf-8")
            self.assertIn("--accent", js, rel)
            for bad in ("--copper", "#c87d55", "#b08e70", "#d3ac85"):
                self.assertNotIn(bad, js.lower() if bad.startswith("#") else js, rel)
        for rel in ("assets/plan/demo-art.js", "assets/flower.js", "assets/sand.js"):
            self.assertIn("prefers-reduced-motion: reduce", (ROOT / rel).read_text(encoding="utf-8"), rel)


if __name__ == "__main__":
    unittest.main()
