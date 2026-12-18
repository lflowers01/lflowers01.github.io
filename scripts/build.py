"""Build the static site with Python 3.11+, markdown-it-py, and PyYAML."""
from datetime import date, datetime, timezone
from email.utils import format_datetime
import hashlib
from html import escape
import json
from pathlib import Path
import re
import shutil
import struct
from urllib.parse import quote, urlsplit
import xml.etree.ElementTree as ET
from markdown_it import MarkdownIt
from posts import load_posts

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
CONTACT_EMAIL = "lucas@lucasflowers.net"
TOOL_FILTERS = (("all", "All"), ("MCP", "MCP"), ("Skill", "Skills"), ("App", "Apps"))


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def allow_sub_sup(html_str):
    parts = re.split(r"(<pre\b.*?</pre>)", html_str, flags=re.S)
    for idx in range(0, len(parts), 2):
        parts[idx] = re.sub(r"&lt;(/?su[bp])&gt;", r"<\1>", parts[idx])
    return "".join(parts)


def markdown(text):
    return allow_sub_sup(MarkdownIt('commonmark', {'html': False}).render(text).strip())


def fill(template, values):
    for key, value in values.items():
        template = template.replace("{{" + key + "}}", str(value))
    if re.search(r"{{[\w-]+}}", template):
        raise ValueError("Unfilled template value")
    return template


def public_path(path):
    """Vercel serves with cleanUrls: /about, not /about.html."""
    path = path.replace("index.html", "")
    return path[:-5] if path.endswith(".html") else path


def clean_links(html):
    return re.sub(r'(href="/[^"#?]*?)\.html(?=[#?"])', r'\1', html)


BOOTSTRAP_JS = "<script>document.documentElement.classList.add('js');try{var t=localStorage.getItem('lf.theme.v1');if(t==='oled'||t==='forest')document.documentElement.dataset.theme=t}catch(e){}</script>"
SPECULATION_RULES = '<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/api/*"}},{"not":{"href_matches":"/*.pdf"}},{"not":{"href_matches":"/assets/archive/*"}}]},"eagerness":"moderate"}]}</script>'


def minify_css(css):
    css = re.sub(r'''("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|/\*[\s\S]*?\*/''', lambda m: m.group(1) or "\n", css)
    out = []
    for idx, tok in enumerate(re.split(r'''("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')''', css)):
        if idx % 2 == 0:
            tok = re.sub(r"\s+", " ", tok)
            tok = re.sub(r"\s*([{};,])\s*", r"\1", tok)
            tok = re.sub(r":\s+(?!;)", ":", tok)
            tok = tok.replace(";}", "}")
        out.append(tok)
    return "".join(out).strip()


def image_size(path):
    data = (ROOT / path.lstrip("/")).read_bytes()
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return struct.unpack(">II", data[16:24])
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return struct.unpack("<HH", data[6:10])
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        chunk = data[12:16]
        if chunk == b"VP8 ":
            w, h = struct.unpack("<HH", data[26:30])
            return w & 0x3FFF, h & 0x3FFF
        if chunk == b"VP8L":
            bits = struct.unpack("<I", data[21:25])[0]
            return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
        if chunk == b"VP8X":
            return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
    if data.startswith(b"\xff\xd8"):
        i = 2
        while i < len(data) - 9:
            while i < len(data) and data[i] != 0xFF:
                i += 1
            while i < len(data) and data[i] == 0xFF:
                i += 1
            if i >= len(data):
                break
            marker = data[i]
            i += 1
            if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
                continue
            length = struct.unpack(">H", data[i:i + 2])[0]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3):
                h, w = struct.unpack(">HH", data[i + 3:i + 7])
                return w, h
            i += length
    raise ValueError(f"Unsupported image header: {path}")


CREDENTIAL_GROUPS = (("now", "Now at"), ("previously", "Previously at"))


def credentials_html(entries):
    """Logo rows under the portrait: where Lucas is now, and where he has worked. Entries without a logo show their name."""
    groups = []
    for when, label in CREDENTIAL_GROUPS:
        items = []
        for e in (e for e in entries if e["when"] == when):
            mark = (f'<img src="{escape(e["logo"], quote=True)}" alt="{escape(e["name"], quote=True)}" width="{int(e["width"])}" height="{int(e["height"])}" loading="lazy">'
                    if e.get("logo") else f'<span>{escape(e["name"])}</span>')
            items.append(f'<li><a href="{escape(e["url"], quote=True)}">{mark}</a></li>' if e.get("url") else f'<li>{mark}</li>')
        if items:
            groups.append(f'<div class="credential-group"><p>{label}</p><ul>{"".join(items)}</ul></div>')
    return f'<div class="credentials">{"".join(groups)}</div>' if groups else ''


def data_json(data):
    return json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")


def external_links(html, host):
    """Off-site links and PDFs open in a new tab; ring traversal, site pages and mailto stay put."""
    def tag(match):
        a = match.group(0)
        href = re.search(r'href="([^"]*)"', a)
        url = urlsplit(href.group(1)) if href else None
        pdf = url is not None and url.path.lower().endswith(".pdf")
        ring_step = url is not None and url.hostname == "ring.purduehackers.com" and url.path in ("/previous", "/next")
        if ring_step or not href or "target=" in a or not (pdf or (url.scheme in ("http", "https") and url.hostname != host)):
            return a
        return a[:-1] + ' target="_blank" rel="noopener">'
    return re.sub(r"<a\s[^>]*>", tag, html)


ALLOWED_TOOL_KEYS = {
    "id", "enabled", "name", "type", "summary", "features",
    "works_with", "requires", "note", "repo", "report", "install_prompt", "status",
}
TOOL_STATUSES = {"Available", "In progress"}


def project_file_slugs(directory=None):
    target = (ROOT / "content/projects") if directory is None else Path(directory)
    return {
        re.sub(r"[^a-z0-9]+", "-", p.stem.lower()).strip("-")
        for p in target.iterdir()
        if p.is_file() and p.suffix.lower() == ".md" and not p.name.startswith("_")
    }


def validate_tools(tools, project_files=None):
    ids = set()
    for tool in tools:
        if not isinstance(tool, dict):
            raise ValueError("content/tools.json: each entry must be an object")
        slug = tool.get("id", "")
        if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            raise ValueError(f"content/tools.json: invalid id {slug!r}")
        if slug in ids:
            raise ValueError(f"content/tools.json: duplicate id {slug!r}")
        ids.add(slug)
        unknown = set(tool) - ALLOWED_TOOL_KEYS
        if unknown:
            raise ValueError(f"content/tools.json: {slug}: unknown fields: {', '.join(sorted(map(str, unknown)))}")
        if "enabled" in tool and type(tool["enabled"]) is not bool:
            raise ValueError(f"content/tools.json: {slug}: enabled must be true or false")
        if tool.get("type") not in dict(TOOL_FILTERS[1:]):
            raise ValueError(f"content/tools.json: {slug}: unknown type {tool.get('type')!r}")
        if tool.get("status") not in TOOL_STATUSES:
            raise ValueError(f"content/tools.json: {slug}: unknown status {tool.get('status')!r}")
        if not isinstance(tool.get("install_prompt", ""), str):
            raise ValueError(f"content/tools.json: {slug}: install_prompt must be text")
        if tool["status"] == "Available":
            try:
                repo = urlsplit(tool.get("repo") or "")
                valid_repo = repo.scheme == "https" and repo.hostname
            except ValueError:
                valid_repo = False
            if not valid_repo:
                raise ValueError(f"content/tools.json: {slug}: Available tools need an HTTPS repo URL")
        report = tool.get("report", "")
        if not isinstance(report, str) or (report and not re.fullmatch(r"/projects/[a-z0-9]+(?:-[a-z0-9]+)*", report)):
            raise ValueError(f"content/tools.json: {slug}: report must link to a project path")
        if report and project_files is not None and report.removeprefix("/projects/") not in project_files:
            raise ValueError(f"content/tools.json: {slug}: report target does not exist: {report}")


def load_tools(path=None, project_files=None):
    source = (ROOT / "content/tools.json") if path is None else Path(path)
    raw_tools = json.loads(source.read_text(encoding="utf-8"))
    validate_tools(raw_tools, project_files=project_files)
    return [tool for tool in raw_tools if tool.get("enabled", True)]


def tool_entry(tool, published_project_ids=None):
    slug, kind, status = (escape(tool[key]) for key in ("id", "type", "status"))
    features = "".join(f"<li>{escape(feature)}</li>" for feature in tool["features"])
    features = f'<ul class="tool-features">{features}</ul>' if features else ""
    details = "".join(
        f"<div><dt>{label}</dt><dd>{escape(tool[key])}</dd></div>"
        for key, label in (("works_with", "Works with"), ("requires", "Needs")) if tool[key]
    )
    details = f'<dl class="tool-details">{details}</dl>' if details else ""
    note = f'<p class="tool-note"><em>{escape(tool["note"])}</em></p>' if tool["note"] else ""
    actions = ""
    if tool["status"] == "Available":
        repo = escape(tool["repo"])
        report_slug = tool.get("report", "").removeprefix("/projects/")
        show_report = bool(tool.get("report")) and (published_project_ids is None or report_slug in published_project_ids)
        report = f'<a href="{escape(tool["report"])}">Read the build notes</a>' if show_report else ""
        prompt_text = escape(tool.get("install_prompt") or f"Read the README at {tool['repo']} and set it up for me. Let me sign in myself.")
        actions = f'''<div class="tool-actions">
  <a href="{repo}">GitHub ↗</a>
  <button type="button" data-copy-install hidden>Copy install prompt</button>
  {report}
</div>
<pre class="tool-prompt" hidden>{prompt_text}</pre>'''
    return f'''<article class="tool-entry" id="{slug}" data-tool-type="{kind}" data-tool-status="{status}">
  <div class="tool-meta"><span class="project-tag">{kind}</span>{status}</div>
  <h2>{escape(tool["name"])}</h2>
  <p>{escape(tool["summary"])}</p>
  {features}{details}{note}{actions}
</article>'''


EXT_ICON = '<span aria-hidden="true">\u2197</span><span class="sr-only"> (opens in a new tab)</span>'


def proof_glance_dl(proof, include_decls=True, include_author=True):
    decl_items = [f"<code>{escape(d)}</code>" for d in proof["declarations"]]
    if len(decl_items) > 4:
        decls_html = (
            f'<details class="proof-decls-disclosure"><summary>{len(decl_items)} comparator-audited declarations</summary>'
            f'<div class="proof-decls-list">{", ".join(decl_items)}</div></details>'
        )
    else:
        decls_html = ", ".join(decl_items)
    decl_row = f'<div><dt>Theorems</dt><dd class="proof-decls">{decls_html}</dd></div>' if include_decls else ""
    palomar_dd = (
        f'<a href="{escape(proof["palomar_url"], quote=True)}">{escape(proof["palomar_status"])} {EXT_ICON}</a>'
        if proof["palomar_url"] else escape(proof["palomar_status"])
    )
    repo = escape(proof["repo"], quote=True)
    sha = escape(proof["commit"], quote=True)
    archive_parts = []
    if proof.get("doi"):
        doi_href = escape("https://doi.org/" + proof["doi"], quote=True)
        archive_parts.append(f'Zenodo DOI <a href="{doi_href}">{escape(proof["doi"])} {EXT_ICON}</a>')
    if proof.get("release_tag"):
        tag_href = f'{repo}/releases/tag/{escape(proof["release_tag"], quote=True)}'
        commit_note = (
            f' (locked commit <a href="{repo}/tree/{sha}"><code>{sha[:7]}</code> {EXT_ICON}</a>)'
            if sha else ""
        )
        archive_parts.append(f'GitHub release <a href="{tag_href}">{escape(proof["release_tag"])} {EXT_ICON}</a>{commit_note}')
    archive_row = f'<div><dt>Archive</dt><dd>{" &middot; ".join(archive_parts)}</dd></div>' if archive_parts else ""
    upstream_row = ""
    if proof.get("upstream_url"):
        up_main = f'<a href="{escape(proof["upstream_url"], quote=True)}">{escape(proof["upstream_status"])} {EXT_ICON}</a>'
        up_issue = (
            f' &middot; <a href="{escape(proof["upstream_issue_url"], quote=True)}">{escape(proof["upstream_issue_label"])} {EXT_ICON}</a>'
            if proof.get("upstream_issue_url") else ""
        )
        upstream_row = f'<div><dt>Upstream</dt><dd>{up_main}{up_issue}</dd></div>'
    author_row = (
        f'<div><dt>Author</dt><dd>{escape(proof["author"])} <span class="proof-ai-credit">(formalized with {escape(proof["ai_system"])})</span></dd></div>'
        if include_author else ""
    )
    return f'''<dl class="tool-details proof-details">
  <div><dt>Problem</dt><dd>{allow_sub_sup(escape(proof["problem"]))}</dd></div>
  <div><dt>Posed by</dt><dd>{escape(proof["posed_by"])}</dd></div>
  <div><dt>Result</dt><dd>{allow_sub_sup(escape(proof["result"]))}</dd></div>
  <div><dt>Verification</dt><dd>{escape(proof["verification"])} &middot; <span class="proof-toolchain">{escape(proof["toolchain"])}</span></dd></div>
  {decl_row}
  <div><dt>Palomar</dt><dd>{palomar_dd}</dd></div>
  {archive_row}
  {upstream_row}
  {author_row}
</dl>'''


def proof_detail_actions(proof):
    repo = escape(proof["repo"], quote=True)
    sha = escape(proof["commit"], quote=True)
    links = []
    if proof["pdf"]:
        links.append(f'<a href="{escape(proof["pdf"], quote=True)}">Read the paper (PDF)</a>')
    if proof["palomar_url"]:
        links.append(f'<a href="{escape(proof["palomar_url"], quote=True)}">Palomar entry {EXT_ICON}</a>')
    if proof.get("doi"):
        links.append(f'<a href="{escape("https://doi.org/" + proof["doi"], quote=True)}">DOI {EXT_ICON}</a>')
    if sha:
        links.append(f'<a href="{repo}/blob/{sha}/Solution.lean">Solution.lean {EXT_ICON}</a>')
        links.append(f'<a href="{repo}/blob/{sha}/Challenge.lean">Challenge.lean {EXT_ICON}</a>')
        if not proof.get("release_tag"):
            links.append(f'<a href="{repo}/tree/{sha}">Commit {sha[:7]} {EXT_ICON}</a>')
    if proof.get("source_url"):
        links.append(f'<a href="{escape(proof["source_url"], quote=True)}">{escape(proof["source_label"])} {EXT_ICON}</a>')
    links.append(f'<a href="{repo}">GitHub {EXT_ICON}</a>')
    return f'<div class="tool-actions proof-actions">{"".join(links)}</div>'


DRAWER_CHEVRON = '<svg class="proof-drawer-chevron" width="14" height="8" viewBox="0 0 14 8" fill="none" aria-hidden="true"><path d="M1.5 1.5L7 6.5L12.5 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>'


def proof_compact_status(proof):
    if proof["palomar_url"]:
        return "Registered on Palomar"
    status = proof["palomar_status"]
    if "Submitted to Palomar" in status:
        return "Submitted to Palomar"
    if "Mechanical preflight passed" in status:
        return "Preflight passed"
    return status


def proof_entry(proof):
    slug = escape(proof["id"])
    area = escape(proof["area"])
    is_reg = "true" if proof["palomar_url"] else "false"
    repo = escape(proof["repo"], quote=True)
    meta_status = escape(proof_compact_status(proof))
    meta_source = f'<span class="proof-meta-source">{escape(proof["source_label"])}</span>' if proof.get("source_label") else ""
    commit_link = (
        f'<a href="{repo}/tree/{escape(proof["commit"], quote=True)}">Commit {escape(proof["commit"][:7])} {EXT_ICON}</a>'
        if proof["commit"] and not proof.get("release_tag") else ""
    )
    pdf_link = f'<a href="{escape(proof["pdf"], quote=True)}">Paper (PDF)</a>' if proof["pdf"] else ""
    palomar_link = (
        f'<a href="{escape(proof["palomar_url"], quote=True)}">Palomar entry {EXT_ICON}</a>'
        if proof["palomar_url"]
        else f'<a href="https://palomar-registry.org/">Palomar Registry {EXT_ICON}</a>'
    )
    doi_link = (
        f'<a href="{escape("https://doi.org/" + proof["doi"], quote=True)}">DOI {EXT_ICON}</a>'
        if proof.get("doi") else ""
    )
    source_link = (
        f'<a href="{escape(proof["source_url"], quote=True)}">{escape(proof["source_label"])} {EXT_ICON}</a>'
        if proof.get("source_url") else ""
    )
    return f'''<article class="tool-entry proof-entry" id="{slug}" data-proof-area="{escape(proof["area"], quote=True)}" data-proof-registered="{is_reg}">
  <div class="proof-entry-head">
    <div class="proof-entry-main">
      <div class="tool-meta"><span class="project-tag">{area}</span>{meta_source}<span class="proof-meta-status" data-registered="{is_reg}">{meta_status}</span></div>
      <h2><a class="proof-title-link" href="/projects/{slug}.html">{escape(proof["title"])}</a></h2>
    </div>
  </div>
  <details class="proof-entry-drawer">
    <summary>{DRAWER_CHEVRON}<span class="sr-only">Details and links for {escape(proof["title"])}</span></summary>
    <div class="proof-drawer-body">
      <p>{escape(proof["summary"])}</p>
      {proof_glance_dl(proof)}
      <div class="tool-actions">
        <a href="/projects/{slug}.html">Read the proof</a>
        {pdf_link}
        {palomar_link}
        {doi_link}
        {source_link}
        <a href="{repo}">Repository {EXT_ICON}</a>
        {commit_link}
      </div>
    </div>
  </details>
</article>'''


def build():
    site = json.loads(read("content/site.json"))
    base = site["url"].rstrip("/")
    assert urlsplit(base).scheme == "https" and urlsplit(base).netloc
    assert urlsplit(site["soundcloud"]).hostname == "soundcloud.com"
    assert site["counterEndpoint"].startswith(("/api/", "https://"))
    site['notes'] = load_posts(ROOT / 'content/notes', 'notes')
    site['projects'] = load_posts(ROOT / 'content/projects', 'projects')
    site['proofs'] = load_posts(ROOT / 'content/proofs', 'proofs')
    project_ids = {p['id'] for p in site['projects']}
    for proof in site['proofs']:
        if proof['id'] in project_ids:
            raise ValueError(f"Duplicate slug across projects and proofs: {proof['id']}")
        for asset_key in ('image', 'pdf'):
            if proof[asset_key].startswith('/assets/') and not (ROOT / proof[asset_key].lstrip('/')).is_file():
                raise ValueError(f"Proof {proof['id']}: {asset_key} does not exist: {proof[asset_key]}")
    tools = load_tools(project_files=project_file_slugs())
    for project in site['projects']:
        if project['image'].startswith('/assets/') and not (ROOT / project['image'].lstrip('/')).is_file():
            raise ValueError(f"Project {project['id']}: image does not exist: {project['image']}")
    assert site["tracks"] and all(isinstance(t["id"], int) and not isinstance(t["id"], bool) and t["id"] > 0 for t in site["tracks"])
    assert all(urlsplit(t["url"]).scheme == "https" and urlsplit(t["url"]).hostname == "soundcloud.com" for t in site["tracks"])

    asset_hashes = {}
    def ver(path):
        if path not in asset_hashes:
            fp = ROOT / path.lstrip("/")
            if not fp.is_file():
                return path
            asset_hashes[path] = hashlib.sha256(fp.read_bytes()).hexdigest()[:8]
        return f"{path}?v={asset_hashes[path]}"

    demo_css = read("assets/plan/demo.css").replace("url(DepartureMono-1.500.woff2)", f"url('{ver('/assets/plan/DepartureMono-1.500.woff2')}')")
    site_css_out = (
        read("assets/site.css")
        .replace("@import url('/assets/plan/demo.css');", demo_css, 1)
        .replace("url('/assets/fonts/Kalam-Regular.woff2')", f"url('{ver('/assets/fonts/Kalam-Regular.woff2')}')")
    )
    wb_marker = "/* Formal proof workbench"
    if wb_marker in site_css_out:
        site_css_core_raw, wb_raw = site_css_out.split(wb_marker, 1)
        site_css_core_raw += (
            "\n.prose code{overflow-wrap:anywhere}"
            ".prose :not(pre)>code{font-family:Consolas,ui-monospace,monospace;font-size:.9em;color:var(--ink)}"
            ".prose a code{color:inherit}"
            ".reading-page h1{text-wrap:balance}"
            ".tools-skill-pack p a{display:inline;min-height:0}"
            ".tools-skill-pack p+p{margin-top:10px}"
            ".proof-disclosure{margin:-16px 0 24px;padding:12px 16px}.proof-disclosure p{font-size:13px;line-height:1.65}.reading-page .proof-disclosure{margin:0 0 28px}"
            ".reading-page:has(.proofs-catalog,.proof-glance-box) .back-link{display:inline-flex;align-items:center;min-height:44px;margin-bottom:34px}"
            ".proof-actions{margin:0 0 28px;gap:8px}.proof-actions a{display:inline-flex;align-items:center;gap:6px;min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--line);border-radius:6px;background:color-mix(in srgb,var(--bg) 45%,var(--surface));font:12px/1.3 'Departure',Departure-fallback,monospace;color:var(--ink);text-decoration:none}.proof-actions a [aria-hidden]{color:var(--copper)}"
            ".proof-details>div{grid-template-columns:112px minmax(0,1fr);align-items:baseline}.proof-details dd{line-height:1.55;color:var(--soft)}.proof-details dd a{color:var(--ink)}.proof-toolchain,.proof-ai-credit{color:var(--soft)}"
            ".prose .proof-decls code{font:12px/1.6 'Departure',Departure-fallback,monospace;color:var(--accent)}.proof-decls details>summary{display:inline-flex;align-items:center;gap:6px;min-height:28px;cursor:pointer;list-style:none;font:12px/1.5 'Departure',Departure-fallback,monospace;color:var(--accent)}@media(max-width:700px),(pointer:coarse){.proof-decls details>summary{min-height:44px}}.proof-decls details>summary::-webkit-details-marker{display:none}.proof-decls details>summary::before{content:'+';color:var(--copper)}.proof-decls details[open]>summary::before{content:'-'}.proof-decls-list{margin-top:4px;line-height:1.6}"
            ".proof-glance-box{margin:0 0 34px;padding:20px 22px 18px;border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,color-mix(in srgb,var(--surface) 97%,var(--ink)),var(--surface));box-shadow:inset 0 1px 0 oklch(1 0 0 / 0.06),0 14px 32px oklch(0 0 0 / 0.28)}.proof-glance-box .proof-details{margin:0;gap:0}.proof-glance-box .proof-details>div{padding:8px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 65%,transparent)}.proof-glance-box .proof-details>div:first-child{padding-top:0}.proof-glance-box .proof-details>div:last-child{border-bottom:0;padding-bottom:2px}.proof-glance-box .proof-actions{margin:12px 0 0;padding-top:14px;border-top:1px solid var(--line)}"
            ".g11-workbench{margin:0 0 46px;padding:18px 20px 16px;border:1px solid var(--line);border-radius:8px;background:var(--surface);box-shadow:inset 0 1px 0 oklch(1 0 0 / 0.06),0 12px 28px oklch(0 0 0 / 0.28)}.g11-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:6px 18px;padding-bottom:12px;border-bottom:1px solid var(--line);font:12px/1.6 'Departure',Departure-fallback,monospace;font-variant-numeric:tabular-nums}.g11-workbench>.g11-bar:first-child{margin:-18px -20px 8px;padding:12px 20px;border-radius:7px 7px 0 0;background:color-mix(in srgb,var(--bg) 97.5%,var(--ink));box-shadow:inset 0 1px 0 oklch(1 0 0 / 0.06)}.g11-svg{display:block;width:100%;height:auto;margin:6px 0 10px}"
            "@media(max-width:700px){.proof-details>div{grid-template-columns:1fr;gap:2px}.proof-glance-box{padding:16px 16px 14px;margin-bottom:28px}}"
        )
        wb_root = ":root,body{--bg:#000;--surface:#090b09;--ink:#edece4;--soft:#aaa99b;--line:#33382e;--accent:#b7c6a3;--copper:#b08e70;--grid:#1a211a;background:var(--bg);color:var(--ink)}\n"
        workbenches_css = minify_css(wb_root + wb_marker + wb_raw)
    else:
        site_css_core_raw, workbenches_css = site_css_out, ""
    revamp_raw = read("assets/pages-revamp.css") if (ROOT / "assets/pages-revamp.css").is_file() else ""
    proof_core_raw = site_css_core_raw + (
        "\n.reading-page .back-link{display:inline-flex;align-items:center;gap:6px;min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--line);border-radius:6px;background:color-mix(in srgb,var(--surface) 78%,transparent);font:12px/1.3 'Departure',Departure-fallback,monospace;color:var(--ink);text-decoration:none;box-shadow:inset 0 1px 0 oklch(1 0 0 / 0.06)}"
        ".reading-page:not(:has(.proofs-catalog))>.report-summary{padding-bottom:20px;border-bottom:1px solid color-mix(in srgb,var(--copper) 30%,var(--line))}"
        ".reading-page:not(:has(.proofs-catalog)) .prose h2:not(.sr-only){padding-top:20px;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent)}"
        "@media(max-width:700px){.project-report h1,.reading-page h1{font-size:clamp(1.85rem,6.8vw,2.25rem);line-height:1.14}}@media(max-width:480px){.project-report h1,.reading-page h1{font-size:clamp(1.65rem,6.8vw,1.95rem);line-height:1.16}}"
        ".reading-page .prose blockquote{padding:14px 18px;border:1px solid var(--line);border-left:0;border-radius:0 8px 8px 0;background:color-mix(in srgb,var(--surface) 80%,transparent);box-shadow:inset 3px 0 0 var(--copper),inset 0 1px 0 oklch(1 0 0 / 0.05)}"
    )
    if revamp_raw:
        site_css_core_raw += "\n" + revamp_raw
        workbenches_css = minify_css((wb_root + wb_marker + wb_raw + "\n" + revamp_raw) if workbenches_css else revamp_raw)
    site_css_core = minify_css(site_css_core_raw)
    proof_css_core = minify_css(proof_core_raw)
    desk_css_out = minify_css(read("assets/desk.css"))
    home_study_css_out = minify_css(read("assets/home-study.css"))
    css_outputs = {
        "/assets/site.css": site_css_core,
        "/assets/proof-core.css": proof_css_core,
        "/assets/desk.css": desk_css_out,
        "/assets/home-study.css": home_study_css_out,
        "/assets/home-bundle.css": desk_css_out + "\n" + home_study_css_out,
    }
    if workbenches_css:
        css_outputs["/assets/workbenches.css"] = workbenches_css
    css_vers = {
        css_path: f"{css_path}?v={hashlib.sha256(css_text.encode('utf-8')).hexdigest()[:8]}"
        for css_path, css_text in css_outputs.items()
    }
    site_css_ver = css_vers["/assets/site.css"]
    sync_workbench_pages = {"projects/formal-proofs.html", "notes/fifty-years-out.html"}
    async_workbench_pages = {f"projects/{p['id']}.html" for p in site["proofs"]}

    def responsive_img(src, alt, sizes="(max-width: 700px) 92vw, 640px", eager=False):
        w, h = image_size(src)
        stem = Path(src).stem
        p800, pfull = f"/assets/responsive/{stem}-800w.webp", f"/assets/responsive/{stem}-{w}w.webp"
        srcset = ""
        if (ROOT / p800.lstrip("/")).is_file() and (ROOT / pfull.lstrip("/")).is_file():
            srcset = f' srcset="{ver(p800)} 800w, {ver(pfull)} {w}w" sizes="{sizes}"'
        loading = ' fetchpriority="high" decoding="async"' if eager else ' loading="lazy" decoding="async"'
        return f'<img src="{escape(src, quote=True)}"{srcset} width="{w}" height="{h}" alt="{escape(alt, quote=True)}"{loading}>'

    photo_labels = json.loads(read("content/photos.json"))
    featured = photo_labels.pop("_featured", [])
    photos = []
    for image in sorted((ROOT / "assets/photos").iterdir()):
        if not image.is_file() or image.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        label = photo_labels.get(image.name, {})
        caption = label.get("caption", image.stem.replace("-", " ").replace("_", " ").capitalize())
        src = "/assets/photos/" + quote(image.name)
        entry = {"id": image.name, "src": src, "caption": caption, "alt": label.get("alt", caption)}
        for tw in (600, 250):
            cand = f"/assets/responsive/{image.stem}-{tw}w.webp"
            if (ROOT / cand.lstrip("/")).is_file():
                ow, _ = image_size(src)
                entry["srcset"] = f"{ver(cand)} {tw}w, {src} {ow}w" if ow > tw else f"{ver(cand)} {tw}w"
                break
        photos.append(entry)
    if featured:
        by_id = {p["id"]: p for p in photos}
        missing = [f for f in featured if f not in by_id]
        if missing:
            raise ValueError(f"content/photos.json _featured: no such photo: {missing}")
        photos = [by_id[f] for f in featured]
    photo_html = "".join(
        f'<figure><a href="{p["src"]}"><img src="{p["src"]}"'
        + (f' srcset="{escape(p["srcset"], quote=True)}" sizes="(max-width: 700px) 32vw, 266px"' if p.get("srcset") else "")
        + f' width="250" height="333" loading="lazy" alt="{escape(p["alt"],quote=True)}"></a><figcaption>{escape(p["caption"])}</figcaption></figure>'
        for p in photos[:3]
    )

    header = read("templates/header.html").replace('src="assets/', 'src="/assets/')
    ring = '<a href="https://ring.purduehackers.com/" target="_blank" rel="noopener">Purdue Hackers webring ↗</a>'
    ring_navigation = ''
    if site["ringNavigation"]:
        ring_navigation = read('templates/webring.html')
    footer = fill(read("templates/footer.html"), {"ring": ring, "email": CONTACT_EMAIL})
    pages = {}

    def page(path, title, description, body, home=False, image="", extra_head=""):
        nav = next((f'href="/{p}"' for p in ('about.html', 'projects/', 'websites.html', 'notes/') if path.startswith(p)), None)
        canonical = base + "/" + public_path(path)
        profile = ''
        if path in ('index.html', 'about.html'):
            person_id = base + '/#lucas-flowers'
            profile = '<script type="application/ld+json">' + data_json({
                '@context': 'https://schema.org',
                '@graph': [
                    {'@type': 'Person', '@id': person_id, 'name': site['name'], 'url': base + '/',
                     'sameAs': ['https://github.com/lflowers01', 'https://linkedin.com/in/lucas-flowers-phx'],
                     'affiliation': [{'@type': 'CollegeOrUniversity', 'name': 'Purdue University'},
                                     {'@type': 'Organization', 'name': 'John Martinson Honors College'}]},
                    {'@type': 'WebSite', '@id': base + '/#website', 'name': site['name'], 'url': base + '/',
                     'publisher': {'@id': person_id}},
                    {'@type': 'ProfilePage', '@id': canonical + '#page', 'url': canonical,
                     'name': title, 'mainEntity': {'@id': person_id}, 'isPartOf': {'@id': base + '/#website'}}
                ]
            }) + '</script>'
        img_url = (image if image.startswith("https://") else base + image) if image else ""
        og_img = f'<meta property="og:image" content="{escape(img_url, quote=True)}"><meta property="og:image:alt" content="{escape(title, quote=True)}">' if img_url else ""
        tw_card = "summary_large_image" if img_url else "summary"
        tw_img = f'<meta name="twitter:image" content="{escape(img_url, quote=True)}">' if img_url else ""
        is_404 = path == "404.html"
        is_noindex = path in {"404.html", "classic.html", "home-study.html"}
        canonical_tag = "" if is_noindex else f'<link rel="canonical" href="{escape(canonical)}">'
        og_type = "article" if (path.startswith("notes/") and path != "notes/index.html") or path in async_workbench_pages else "website"
        crit_css = "<style>html,body{background:#000000;color:#edece4}html[data-theme=forest],body[data-theme=forest]{background:#173629;color:#f5f0e5}img{max-width:100%;height:auto}</style>"
        metadata = (f'<meta name="author" content="{escape(site["name"], quote=True)}">'
                    f'<meta property="og:type" content="{og_type}"><meta property="og:site_name" content="{escape(site["name"], quote=True)}">'
                    f'<meta property="og:title" content="{escape(title, quote=True)}"><meta property="og:description" content="{escape(description, quote=True)}">'
                    f'<meta property="og:url" content="{escape(canonical, quote=True)}">{og_img}<meta name="twitter:card" content="{tw_card}">'
                    f'<meta name="twitter:title" content="{escape(title, quote=True)}"><meta name="twitter:description" content="{escape(description, quote=True)}">{tw_img}')
        boot_js = "" if is_404 else BOOTSTRAP_JS
        if workbenches_css and path in sync_workbench_pages:
            wb_link = '<link rel="stylesheet" href="/assets/workbenches.css">'
        elif workbenches_css and path in async_workbench_pages:
            wb_link = '<link rel="stylesheet" href="/assets/workbenches.css" media="print" onload="this.media=\'all\'"><noscript><link rel="stylesheet" href="/assets/workbenches.css"></noscript>'
        else:
            wb_link = ''
        home_js = '<script src="/assets/notebook.js" defer></script><script src="/assets/plan/demo-photo.js" defer></script><script src="/assets/music.js" defer></script><script src="/assets/photos.js" defer></script>' if home else ''
        spec_js = "" if is_404 else SPECULATION_RULES
        preload_font = '<link rel="preload" href="/assets/plan/DepartureMono-1.500.woff2" as="font" type="font/woff2" crossorigin>' if (home or path in ("websites.html", "ai.html", "projects/ai-tools.html", "projects/formal-proofs.html", "notes/fifty-years-out.html")) else ""
        base_css_href = "/assets/proof-core.css" if path in async_workbench_pages else "/assets/site.css"
        pages[path] = external_links(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="{escape(description, quote=True)}"><meta name="theme-color" content="#000000"><title>{escape(title)}</title>{canonical_tag}{metadata}{profile}{extra_head}<link rel="icon" type="image/png" sizes="96x96" href="/assets/favicon.png"><link rel="shortcut icon" href="/favicon.ico"><link rel="alternate" type="application/rss+xml" title="Lucas Flowers | notebook" href="/feed.xml">{crit_css}{boot_js}<link rel="stylesheet" href="{base_css_href}">{wb_link}{preload_font}<script src="/assets/plan/demo-art.js" defer></script><script src="/assets/site.js" defer></script><script src="/assets/flower.js" defer></script>{home_js}{spec_js}</head>
<body data-theme="oled" id="top" data-home="{str(home).lower()}" data-counter="{escape(site['counterEndpoint'],quote=True)}"><a class="skip" href="#main">Skip to content</a><canvas id="ambient-art" class="art-field ambient-art" aria-hidden="true"></canvas>{header.replace(nav, nav + ' aria-current="page"') if nav else header}{body}{footer}</body></html>''', urlsplit(base).hostname)

    def project_card(project, link_label=None, eager=False):
        if link_label is None:
            link_label = "Read the proof" if project.get("tag") == "Formal proof" else "Read the build notes"
        visual = f'<div class="project-visual">{responsive_img(project["image"], "", sizes="(max-width: 700px) 90vw, 580px", eager=eager)}</div>' if project['image'] else ''
        card_class = 'project-card' if visual else 'project-card project-card-text'
        metadata = f"{escape(project['status'])} / {project['date'][:4]}" if project["date"] else escape(project["status"])
        return f'''<a class="{card_class}" href="/projects/{project['id']}.html">{visual}<div class="project-card-copy"><span class="small-note">{f'<span class="project-tag">{escape(project["tag"])}</span>' if project['tag'] else ''}{metadata}</span><h3>{escape(project['title'])}</h3><p>{escape(project['summary'])}</p><span class="report-link">{escape(link_label)}</span></div><span class="row-arrow" aria-hidden="true">→</span></a>'''

    notes_html = ""
    for i, note in enumerate(site["notes"][:3]):
        colors = ["#f7edba", "#f7edba", "#f7edba"]
        notes_html += f'''<article class="sticky" data-id="{note['id']}" data-x="{note['x']}" data-y="{note['y']}" style="--angle:{[-4,3,-2][i%3]}deg;--note-color:{colors[note['color']]}"><button class="note-handle" type="button" aria-label="Move {escape(note['title'],quote=True)}. Use arrow keys." hidden><span>{note['date']}</span></button><a class="note-open" href="/notes/{note['id']}.html"><strong>{escape(note['title'])}</strong><span>{escape(note['excerpt'])}</span><time datetime="{note['date']}">{note['date']}</time><em class="note-read">Read the note</em></a></article>'''
    if not site["notes"]:
        notes_html = '<article class="sticky" data-id="more-ideas-soon" data-x=".5" data-y=".15"><button class="note-handle" type="button" aria-label="Move note. Use arrow keys." hidden></button><div class="note-open"><strong>More ideas soon</strong></div></article>'
    index = "".join(f'<li><a href="/notes/{n["id"]}.html"><time datetime="{n["date"]}">{n["date"]}</time><h2>{escape(n["title"])}</h2><p>{escape(n["excerpt"])}</p><span class="row-arrow" aria-hidden="true">→</span></a></li>' for n in site["notes"])
    music = fill(read("templates/music.html"), {
        "track-count": f"{len(site['tracks']):02}", "track-title": escape(site["tracks"][0]["title"]),
        "track-artist": escape(site["tracks"][0]["artist"]), "music-title": escape(site["musicTitle"]),
        "artist-url": escape(site["tracks"][0]["url"], quote=True),
        "soundcloud": escape(site["soundcloud"], quote=True), "tracks-json": data_json(site["tracks"]),
    })
    desk = fill(read('templates/desk.html'), {'notes': notes_html, 'music': music})
    home_values = {"ring-navigation": ring_navigation, "notes": notes_html, "photos": photo_html, "photo-data": data_json(photos), "note-list": "".join(f'<li><a href="/notes/{n["id"]}.html"><time>{n["date"]}</time><h3>{escape(n["title"])}</h3><p>{escape(n["excerpt"])}</p></a></li>' for n in site["notes"][:3]), "projects": "".join(map(project_card, site["projects"][:3])), "music": music}
    home_values['desk'] = desk
    credentials = json.loads(read("content/credentials.json"))
    for e in credentials:
        assert e["when"] in dict(CREDENTIAL_GROUPS), e
        assert not e.get("url") or e["url"].startswith("https://"), e
        if e.get("logo") and not (ROOT / e["logo"].lstrip("/")).is_file():
            raise ValueError(f"content/credentials.json: logo does not exist: {e['logo']}")
    home_values['credentials'] = credentials_html(credentials)
    websites = json.loads(read("content/websites.json"))
    def shot_img(w, eager=False):
        return responsive_img(w["image"], w["alt"], sizes="(max-width: 700px) 90vw, 637px", eager=eager)
    home_values['site-list'] = ''.join(f'<a class="site-item" href="{w["url"]}">{shot_img(w)}<span class="site-meta">{w["domain"]} ↗</span><h3>{escape(w["title"])}</h3><p>{escape(w["text"])}</p></a>' for w in websites if w["home"])
    tools_project = {
        "id": "ai-tools", "title": "AI tools", "tag": "Collection", "image": "", "status": "", "date": "",
        "summary": "MCP servers, agent skills and apps I built, with install instructions.",
    }
    proofs_project = {
        "id": "formal-proofs", "title": "Formal proofs", "tag": "Collection", "image": "",
        "status": "", "date": "",
        "summary": "Machine-checked Lean 4 proofs and disproofs, with companion papers and Palomar Registry entries.",
    }
    featured_tools = project_card(dict(tools_project, image="/assets/projects/ai-tools.webp"), "Browse the tools")
    featured_proofs = project_card(dict(proofs_project, image="/assets/projects/formal-proofs.webp"), "Browse the proofs")
    standalone_projects = [project for project in site["projects"] if project["listed"]]
    featured_values = dict(home_values, projects=featured_tools + featured_proofs + "".join(map(project_card, standalone_projects[:1])))
    page('index.html', 'Lucas Flowers | Artificial Intelligence', 'Lucas Flowers is an AI major at Purdue University, minoring in electrical and computer engineering, in the John Martinson Honors College. Projects in AI, robotics, embedded systems and web development.', fill(read('templates/home.html'), featured_values), True)
    pages['index.html'] = (pages['index.html']
        .replace('</head>', '<link rel="stylesheet" href="/assets/home-bundle.css"><!-- /assets/desk.css + /assets/home-study.css --><script src="/assets/desk.js" defer></script><script src="/assets/home-study.js" defer></script></head>')
        .replace('<body data-theme=', '<body data-home-study data-theme='))
    pages['index.html'] = pages['index.html'].replace('<script src="/assets/notebook.js"', '<script src="/assets/sand.js" defer></script><script src="/assets/notebook.js"')
    study_values = dict(home_values)
    study_values['desk'] = desk.replace('data-storage-prefix="desk."', 'data-storage-prefix="study.desk." data-item-storage="study.desk.items.v1"')
    page('home-study.html', 'Homepage study | Lucas Flowers', 'An alternate composition for Lucas Flowers’s homepage.', fill(read('templates/home-study.html'), study_values), True)
    pages['home-study.html'] = (pages['home-study.html']
        .replace('<script src="/assets/plan/demo-art.js"', '<script src="/assets/home-study-objects.js" defer></script><script src="/assets/plan/demo-art.js"')
        .replace('</head>', '<meta name="robots" content="noindex"><link rel="stylesheet" href="/assets/home-bundle.css"><!-- /assets/desk.css + /assets/home-study.css --><script src="/assets/desk.js" defer></script><script src="/assets/home-study.js" defer></script></head>')
        .replace('<body data-theme=', '<body data-home-study data-theme=')
        .replace('data-home="true"', 'data-home="false"')
        .replace('<script src="/assets/notebook.js"', '<script src="/assets/sand.js" defer></script><script src="/assets/notebook.js"')
        .replace('<header class="site-header">', '<div class="study-banner"><span>Homepage study</span><a href="/">Compare with current site</a></div><header class="site-header">'))
    page('classic.html', 'Classic layout | Lucas Flowers', 'Previous separate music and notes layout.', fill(read('templates/home-classic.html'), home_values), True)
    pages['classic.html'] = pages['classic.html'].replace('</head>', '<meta name="robots" content="noindex"></head>')
    pages['desk-demo.html'] = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=/"><title>Desk layout</title><style>html,body{background:#000000;color:#edece4}</style></head><body><a href="/">The desk is now on the homepage.</a></body></html>'

    def reading(title, intro, content, back="/", back_label="Home"):
        return f'<main id="main" class="project-report reading-page"><a class="back-link" href="{back}">← {back_label}</a><h1>{escape(title)}</h1><p class="report-summary">{intro}</p><div class="prose">{content}</div></main>'

    page("notes/index.html", "Notebook | Lucas Flowers", "Notes on projects, design, and engineering.", reading("Notebook", "Notes on projects, design, and engineering.", f'<ol class="entry-list">{index}</ol>' if index else '<p>More ideas soon.</p>'))
    for note in site["notes"]:
        note_fig_tpl = ROOT / f"templates/{note['id']}-figure.html"
        note_fig = read(f"templates/{note['id']}-figure.html") if note_fig_tpl.is_file() else ""
        note_data_js = f'<script src="/assets/{note["id"]}-data.js" defer></script>' if (ROOT / f"assets/{note['id']}-data.js").is_file() else ""
        note_js = f'<script src="/assets/{note["id"]}.js" defer></script>' if (ROOT / f"assets/{note['id']}.js").is_file() else ""
        body = reading(note["title"], f'<time datetime="{note["date"]}">{note["date"]}</time>', note_fig + markdown(note["body"]) + note_data_js + note_js, "/notes/", "All notes")
        note_ld = '<script type="application/ld+json">' + data_json({"@context": "https://schema.org", "@type": "BlogPosting", "headline": note["title"], "description": note["excerpt"], "datePublished": note["date"], "url": base + "/notes/" + note["id"], "author": {"@type": "Person", "name": site["name"], "url": base + "/"}}) + '</script>'
        page(f"notes/{note['id']}.html", note["title"] + " | Lucas Flowers", note["excerpt"], body, extra_head=note_ld)
    # High-school work: one archive page, listed at the bottom of the projects index, never on the homepage.
    archive = json.loads(read("content/archive.json"))
    for entry in archive:
        assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", entry["id"])
        assert all(link["url"].startswith(("https://", "/assets/archive/")) for link in entry["links"])
    def archive_entry(entry):
        slug, entry_title = entry["id"], entry["title"]
        shot = f'<figure class="project-shot">{responsive_img(f"/assets/archive/{slug}.jpg", f"Screenshot of {entry_title}", sizes="(max-width: 700px) 92vw, 638px")}</figure>' if (ROOT / f"assets/archive/{slug}.jpg").exists() else ""
        ext_attr = ' target="_blank" rel="noopener"'
        links = " · ".join(f'<a href="{escape(l["url"], quote=True)}"{ext_attr if l["url"].startswith("https://") else ""}>{escape(l["label"])} ↗</a>' for l in entry["links"])
        return f'<section class="archive-entry" id="{entry["id"]}"><h2>{escape(entry["title"])}</h2><p class="archive-period">{escape(entry["period"])}</p>{shot}' + "".join(f"<p>{escape(t)}</p>" for t in entry["paragraphs"]) + (f"<p>{links}</p>" if links else "") + "</section>"
    page("projects/archive.html", "High school archive | Lucas Flowers", "Earlier projects from high school.", reading("High school archive", "Earlier projects from high school, kept for the record.", "".join(map(archive_entry, archive)), "/projects/", "All projects"))
    archive_list = f'<details class="archive-list"><summary><h2>High school archive</h2><span class="archive-count">{len(archive)} projects</span></summary><p>Earlier work, kept for the record. Select a project to read about it.</p><ol class="entry-list">' + "".join(f'<li><a href="/projects/archive.html#{e["id"]}"><time>{escape(e["period"])}</time><h3>{escape(e["title"])}</h3><p>{escape(e["summary"])}</p><span class="row-arrow" aria-hidden="true">→</span></a></li>' for e in archive) + "</ol></details>"
    tools_card = project_card(tools_project, "Browse the tools")
    proofs_card = project_card(proofs_project, "Browse the proofs")
    page("projects/index.html", "Projects | Lucas Flowers", "Current projects and independent builds by Lucas Flowers.", reading("Projects", "Current work, with room for what comes next.", '<h2 class="sr-only">Current projects</h2>' + tools_card + proofs_card + "".join(project_card(p, eager=(i == 0)) for i, p in enumerate(standalone_projects)) + archive_list))
    proofs_intro = "Machine-checked mathematics in Lean 4 and Mathlib, with kernel-audited declarations and companion papers."
    proof_total = len(site["proofs"])
    area_counts = {}
    for p in site["proofs"]:
        area_counts[p["area"]] = area_counts.get(p["area"], 0) + 1
    reg_count = sum(1 for p in site["proofs"] if p["palomar_url"])
    proof_filter_btns = [f'<button type="button" data-proof-filter="all" aria-pressed="true">All ({proof_total})</button>']
    for area_name, cnt in area_counts.items():
        proof_filter_btns.append(
            f'<button type="button" data-proof-filter="{escape(area_name, quote=True)}" aria-pressed="false">{escape(area_name)} ({cnt})</button>'
        )
    if reg_count:
        proof_filter_btns.append(
            f'<button type="button" data-proof-filter="registered" aria-pressed="false">Registered ({reg_count})</button>'
        )
    proof_jump_opts = "".join(
        f'<option value="{escape(p["id"], quote=True)}">{p["rank"]}. {escape(p["title"])}</option>'
        for p in site["proofs"]
    )
    proofs_content = fill(read("templates/formal-proofs.html"), {
        "total": str(proof_total),
        "jump-options": proof_jump_opts,
        "filters": "".join(proof_filter_btns),
        "entries": "".join(map(proof_entry, site["proofs"])),
    })
    page("projects/formal-proofs.html", "Formal proofs | Lucas Flowers", proofs_intro,
         reading("Formal proofs", proofs_intro, proofs_content, "/projects/", "All projects"))
    tools_intro = "Tools I built for AI agents and everyday work. Each one lives on GitHub with its own instructions."
    tool_filters = "".join(
        f'<button type="button" data-tool-filter="{kind}" aria-pressed="{str(kind == "all").lower()}">{label}</button>'
        for kind, label in TOOL_FILTERS
    )
    tools_content = fill(read("templates/ai-tools.html"), {
        "filters": tool_filters, "entries": "".join(tool_entry(t, project_ids) for t in tools), "email": CONTACT_EMAIL,
    })
    page("projects/ai-tools.html", "AI tools | Lucas Flowers", tools_intro,
         reading("AI tools", tools_intro, tools_content, "/projects/", "All projects"))
    site_rows = ''.join(f'<li><a class="web-row" href="{w["url"]}"><div><h3>{escape(w["title"])}</h3><p>{escape(w["text"])}</p><span class="site-meta">{w["domain"]} ↗</span></div>{shot_img(w, eager=(idx == 0))}</a></li>' for idx, w in enumerate(websites))
    page("websites.html", "Websites | Lucas Flowers", "Websites built by Lucas Flowers, who is open to new web design clients.", fill(read("templates/websites.html"), {"site-rows": site_rows, "mail": "mailto:lucas@lucasflowers.net?subject=Website%20help"}))
    page("ai.html", "AI help | Lucas Flowers", "AI help for your team: one working session on a real task, a one-page plan, and no personal data in AI tools.", read("templates/ai.html"))
    for client_page in ('websites.html', 'ai.html'):
        pages[client_page] = (pages[client_page]
            .replace('</head>', '<link rel="stylesheet" href="/assets/home-study.css"></head>')
            .replace('<script src="/assets/plan/demo-art.js"', '<script src="/assets/home-study-objects.js" defer></script><script src="/assets/inquiry.js" defer></script><script src="/assets/plan/demo-art.js"')
            .replace('<body data-theme=', '<body data-home-study data-theme='))
    for project in site["projects"]:
        tag_html = f'<div><dt>Tag</dt><dd>{escape(project["tag"])}</dd></div>' if project['tag'] else ''
        meta = f'<dl class="report-meta"><div><dt>Status</dt><dd>{escape(project["status"])}</dd></div><div><dt>Updated</dt><dd>{project["date"]}</dd></div><div><dt>Role</dt><dd>{escape(project["role"])}</dd></div>{tag_html}</dl>'
        figure_tpl = ROOT / f"templates/{project['id']}-figure.html"
        shot = read(f"templates/{project['id']}-figure.html") if figure_tpl.is_file() else (f'<figure class="project-shot">{responsive_img(project["image"], project["imageAlt"], sizes="(max-width: 500px) 68vw, (max-width: 880px) 92vw, 838px", eager=True)}</figure>' if project.get("image") else "")
        extra_js = f'<script src="/assets/{project["id"]}.js" defer></script>' if (ROOT / f"assets/{project['id']}.js").is_file() else ""
        content = meta + shot + markdown(project["body"]) + (f'<p class="report-source-wrap"><a class="report-source-link" href="{escape(project["repo"], quote=True)}" target="_blank" rel="noopener">Source ↗</a></p>' if project["repo"] else "") + extra_js
        page(f"projects/{project['id']}.html", project["title"] + " | Lucas Flowers", project["summary"], reading(project["title"], escape(project["summary"]), content, "/projects/", "All projects"), image=project.get("image", ""))

    for proof in site["proofs"]:
        disclosure = f'<aside class="tools-skill-pack proof-disclosure" aria-label="Disclosure"><p>{escape(proof["disclosure"])}</p></aside>'
        glance = f'<section class="proof-glance-box" aria-label="Formalization summary">{proof_glance_dl(proof, include_author=False)}{proof_detail_actions(proof)}</section>'
        figure_tpl = ROOT / f"templates/{proof['id']}-figure.html"
        shot = read(f"templates/{proof['id']}-figure.html") if figure_tpl.is_file() else (f'<figure class="project-shot">{responsive_img(proof["image"], proof["imageAlt"], sizes="(max-width: 500px) 68vw, (max-width: 880px) 92vw, 838px", eager=True)}</figure>' if proof.get("image") else "")
        extra_js = f'<script src="/assets/{proof["id"]}.js" defer></script>' if (ROOT / f"assets/{proof['id']}.js").is_file() else ""
        content = disclosure + glance + shot + markdown(proof["body"]) + extra_js
        doi = proof.get("doi", "").strip()
        scholar_ld = {
            "@context": "https://schema.org",
            "@type": "ScholarlyArticle",
            "headline": proof["title"],
            "description": proof["summary"],
            "datePublished": proof["date"],
            "url": base + "/projects/" + proof["id"],
            "codeRepository": proof["repo"],
            "encoding": {"@type": "MediaObject", "contentUrl": base + proof["pdf"], "encodingFormat": "application/pdf"},
            "author": {"@type": "Person", "name": "Lucas Daniel Flowers", "affiliation": {"@type": "CollegeOrUniversity", "name": "Purdue University"}},
        }
        if doi:
            scholar_ld["sameAs"] = "https://doi.org/" + doi
        proof_author = proof.get("author", "Lucas Daniel Flowers")
        proof_head = (
            f'<meta name="citation_title" content="{escape(proof["title"], quote=True)}">'
            f'<meta name="citation_author" content="{escape(proof_author, quote=True)}">'
            '<meta name="citation_author_institution" content="Purdue University">'
            f'<meta name="citation_publication_date" content="{escape(proof["date"].replace("-", "/"), quote=True)}">'
            f'<meta name="citation_pdf_url" content="{escape(base + proof["pdf"], quote=True)}">'
            + (f'<meta name="citation_doi" content="{escape(doi, quote=True)}">' if doi else "")
            + f'<script type="application/ld+json">{data_json(scholar_ld)}</script>'
        )
        page(f"projects/{proof['id']}.html", proof["title"] + " | Lucas Flowers", proof["summary"], reading(proof["title"], escape(proof["summary"]), content, "/projects/formal-proofs.html", "Formal proofs"), image=proof.get("image", ""), extra_head=proof_head)

    page("about.html", "About | Lucas Flowers", "Lucas Flowers, AI major at Purdue University, minoring in electrical and computer engineering.", reading("Hi, I'm Lucas.", "Artificial Intelligence at Purdue University, minoring in electrical and computer engineering.", '''<figure class="about-portrait"><img src="/assets/portrait.webp" width="420" height="630" alt="Lucas Flowers"></figure>
<p>I'm from Phoenix and I'm in my first year at Purdue. I'm studying AI, minoring in electrical and computer engineering, and part of the John Martinson Honors College.</p>
<p>I want to build machines that can sense what's around them and decide what to do. That means I need to understand the electronics as well as the software.</p>
<h2>At Purdue</h2>
<p>I'm learning PCB design in Altium with Purdue Electric Racing's low-voltage team and working on avionics boards in KiCad with Purdue Orbital. I'm also a Purdue Professional Ambassador.</p>
<p>At the Bechtel Innovation Design Center, I'm learning TIG and MIG welding. Jewelry casting and design are next on my list.</p>
<h2>Before Purdue</h2>
<p>I co-founded <a href="/projects/team-epsilon.html">Team Epsilon</a> with students from five schools around Phoenix. I served as president and wrote the robot code. We raised more than $20,000 as a registered nonprofit and built the team around two things I wanted as a rookie: real engineering work and a chance to lead.</p>
<p>I used camera data from AprilTags to build the robot's auto-aim. It hit about 80% of its shots in practice. We earned Rookie All-Star at the 2026 Utah Regional, and now I help the team as a mentor.</p>
<p>I programmed for two other FRC teams, finished Harvard's CS50, and interned at Phoenix Forge, where I worked with wood, welded and used a laser cutter. Most of my code is Java and Python, from robot controls to Raspberry Pi projects.</p>
<p>Away from the workshop, I like backpacking, fitness, music and making art. I also went to Japan on an exchange in 2025.</p>
<h2>Get in touch</h2>
<p>I'm looking for research at Purdue and summer 2027 internships in robotics, embedded systems, manufacturing or applied AI, especially in Phoenix or San Diego. If you're working on something in one of those areas, I'd like to hear about it.</p>
<p class="about-links"><a href="mailto:lucas@lucasflowers.net">lucas@lucasflowers.net</a><a href="https://linkedin.com/in/lucas-flowers-phx" target="_blank" rel="noopener">LinkedIn</a><a href="https://github.com/lflowers01" target="_blank" rel="noopener">GitHub</a><a href="/Resume.pdf">Résumé (PDF)</a></p>'''))
    page("404.html", "404 | Page not found", "Page not found.", '')
    error_head = pages['404.html'].split('<body', 1)[0]
    error_head = re.sub(r'<script\b[^>]*>.*?</script>', '', error_head)
    pages['404.html'] = error_head.replace('</head>', '<meta name="robots" content="noindex"><script src="/assets/plan/demo-art.js" defer></script></head>') + '''<body data-theme="oled" class="not-found"><main id="main"><h1 class="sr-only">404</h1><p class="sr-only">Page not found</p><canvas id="error-art" class="art-field" tabindex="0" role="img" aria-label="ASCII 404. Hover for X dithering. Click or press Enter for ripples."></canvas><a href="/">Return home</a><noscript><pre class="error-fallback" aria-hidden="true">#   #   ###   #   #
#   #  #   #  #   #
#####  #   #  #####
    #  #   #      #
    #   ###       #</pre></noscript></main></body></html>'''

    def version_tags(html):
        def sub(m):
            attr, asset_path = m.group(1), m.group(2)
            if asset_path in css_vers:
                return f'{attr}="{css_vers[asset_path]}"'
            if asset_path == "/assets/favicon.png":
                return m.group(0)
            if asset_path.endswith((".css", ".js", ".woff2")) and (ROOT / asset_path.lstrip("/")).is_file():
                return f'{attr}="{ver(asset_path)}"'
            return m.group(0)
        return re.sub(r'\b(href|src)="(/assets/[^"?#]+)"', sub, html)

    referenced_photos = {p["id"] for p in photos}
    unreferenced_photos = {
        f"assets/photos/{img.name}"
        for img in (ROOT / "assets/photos").iterdir()
        if img.is_file() and img.name not in referenced_photos and not any(quote(img.name) in h for h in pages.values())
    }
    skip_dist = {"assets/plan/portrait-original.png", "assets/photos/boiler-up.png", "assets/fonts/Kalam-Regular.ttf", "assets/plan/demo.js", "assets/plan/demo.css", "assets/plan/Resume.pdf", "assets/plan/CV.pdf", "assets/pages-revamp.css"} | unreferenced_photos
    # Only replace this builder's dedicated output directory.
    assert OUT.resolve() == ROOT.resolve() / "dist"
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for path, html in pages.items():
        dest = OUT / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(version_tags(clean_links(html)), encoding="utf-8")
    for asset in (ROOT / "assets").rglob("*"):
        if asset.relative_to(ROOT).as_posix() in skip_dist:
            continue
        if asset.is_file() and (asset.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".woff2", ".ttf", ".css", ".js", ".txt", ".pdf", ".json", ".csv"} or asset.parent.name == "archive"):
            dest = OUT / asset.relative_to(ROOT)
            dest.parent.mkdir(parents=True, exist_ok=True)
            if asset.suffix.lower() == ".css" and asset.parent.name != "archive":
                dest.write_text(minify_css(asset.read_text(encoding="utf-8")), encoding="utf-8")
            else:
                shutil.copyfile(asset, dest)
    for css_path, css_text in css_outputs.items():
        dest = OUT / css_path.lstrip("/")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(css_text, encoding="utf-8")
    shutil.copyfile(ROOT / "assets/plan/Resume.pdf", OUT / "Resume.pdf")
    shutil.copyfile(ROOT / "assets/plan/CV.pdf", OUT / "CV.pdf")
    shutil.copyfile(ROOT / "assets/favicon.ico", OUT / "favicon.ico")
    (OUT / "CNAME").write_text(urlsplit(base).hostname + "\n", encoding="utf-8")
    (OUT / ".nojekyll").touch()
    ET.register_namespace("atom", "http://www.w3.org/2005/Atom")
    feed = ET.Element("rss", version="2.0")
    channel = ET.SubElement(feed, "channel")
    for tag, value in {"title":"Lucas Flowers | notebook", "link":base + "/notes/", "description":"Notes on projects, design, and engineering."}.items():
        ET.SubElement(channel, tag).text = value
    ET.SubElement(channel, "{http://www.w3.org/2005/Atom}link", href=base + "/feed.xml", rel="self", type="application/rss+xml")
    latest_note_date = max((n["date"] for n in site["notes"]), default=site["updated"])
    ET.SubElement(channel, "lastBuildDate").text = format_datetime(datetime.fromisoformat(latest_note_date).replace(tzinfo=timezone.utc))
    for note in site["notes"]:
        item = ET.SubElement(channel, "item")
        for tag, value in {"title":note["title"], "link":base+f"/notes/{note['id']}", "guid":base+f"/notes/{note['id']}", "description":markdown(note["body"]), "pubDate":format_datetime(datetime.fromisoformat(note["date"]).replace(tzinfo=timezone.utc))}.items():
            ET.SubElement(item, tag).text = value
    ET.ElementTree(feed).write(OUT / "feed.xml", encoding="utf-8", xml_declaration=True)
    lastmod_by_path = {
        **{f"notes/{n['id']}.html": n["date"] for n in site["notes"]},
        **{f"projects/{p['id']}.html": p["date"] for p in site["projects"] if p.get("date")},
        **{f"projects/{p['id']}.html": p["date"] for p in site["proofs"] if p.get("date")},
    }
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path in pages:
        if path not in {"404.html", "desk-demo.html", "classic.html", "home-study.html"}:
            url_el = ET.SubElement(sitemap, "url")
            ET.SubElement(url_el, "loc").text = base + "/" + public_path(path)
            ET.SubElement(url_el, "lastmod").text = lastmod_by_path.get(path, site["updated"])
    ET.ElementTree(sitemap).write(OUT / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {base}/sitemap.xml\n", encoding="utf-8")
    print(f"Built {len(pages)} pages, {len(site['notes'])} notes, RSS, sitemap and assets in {OUT}")


if __name__ == "__main__":
    build()
