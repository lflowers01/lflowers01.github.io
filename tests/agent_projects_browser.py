"""Browser checks for sticky-header torus clearance and agent project pages."""
import asyncio
import json
import os
import re
import sys
import tempfile
import threading
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from serve import Counter, ThreadingHTTPServer, handler  # noqa: E402


async def run_checks(base_url: str) -> None:
    dist = ROOT / "dist"
    tools = [t for t in json.loads((ROOT / "content/tools.json").read_text(encoding="utf-8")) if t.get("enabled", True)]
    home_html = (dist / "index.html").read_text(encoding="utf-8")
    home_card_hrefs = re.findall(r'class="project-card[^"]*" href="([^"]+)"', home_html)
    async with async_playwright() as pw:
        exe = os.environ.get("BROWSER_EXECUTABLE")
        default_chrome = ROOT / ".local/chrome-for-testing/chrome-win64/chrome.exe"
        launch_kwargs = {"headless": True}
        if exe:
            launch_kwargs["executable_path"] = exe
        elif default_chrome.is_file():
            launch_kwargs["executable_path"] = str(default_chrome)
        browser = await pw.chromium.launch(**launch_kwargs)
        page = await browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        errors = []
        bad_responses = []
        page.on("pageerror", lambda err: errors.append(f"pageerror: {err}"))
        page.on("console", lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None)
        page.on("response", lambda res: bad_responses.append((res.status, res.url)) if res.status >= 400 and "/api/visits" not in res.url else None)
        await page.route("**/api/visits", lambda route: route.fulfill(json={"visits": 123}))

        # 1. Regression check: sticky-header clearance is scroll-invariant across all viewports and never masks the torus.
        for vw, vh in ((1920, 960), (1440, 900), (768, 1024), (390, 844)):
            await page.set_viewport_size({"width": vw, "height": vh})
            for route in ("/", "/websites", "/ai", "/home-study.html", "/classic.html"):
                await page.goto(base_url + route, wait_until="networkidle")
                await page.evaluate("document.fonts.ready")
                result = await page.evaluate("""() => {
                    window.scrollTo({ top: 0, behavior: 'instant' });
                    const f = fields.find(x => x.spins);
                    if (!f || !f.visible) return { ok: document.documentElement.scrollWidth <= innerWidth };
                    f.updateTextRegions();
                    const base = f.textRegions.map(r => [r.left, r.right, r.top, r.bottom]);
                    for (const sy of [160, 265, 480]) {
                        window.scrollTo({ top: sy, behavior: 'instant' });
                        f.updateTextRegions();
                        f.draw(performance.now());
                        const cur = f.textRegions;
                        if (cur.length !== base.length) {
                            return { ok: false, reason: `region count ${cur.length} != ${base.length} at scroll=${sy}` };
                        }
                        for (let i = 0; i < base.length; i++) {
                            const [l0, r0, t0, b0] = base[i];
                            const c = cur[i];
                            if (Math.max(Math.abs(c.left - l0), Math.abs(c.right - r0), Math.abs(c.top - t0), Math.abs(c.bottom - b0)) > 1.0) {
                                return { ok: false, reason: `region ${i} drifted at scroll=${sy}: ${JSON.stringify(c)} vs ${JSON.stringify(base[i])}` };
                            }
                        }
                        const g = f.objectGeometry, cell = 7, cols = Math.ceil(f.width / cell), mask = f.textMask;
                        if (mask && g && g.size > 40 && f.width > 700) {
                            for (let y = Math.max(f.navigationHeight + 36, Math.floor(g.cy - g.size * 0.8)); y <= Math.floor(g.cy + g.size * 0.8); y += 7) {
                                const row = Math.floor(y / cell);
                                const xStart = Math.max(Math.floor((g.cx - g.size * 0.6) / cell), Math.ceil((f.width * 0.58) / cell));
                                const xEnd = Math.floor((g.cx + g.size * 0.8) / cell);
                                for (let col = xStart; col <= xEnd; col++) {
                                    if (mask[row * cols + col] < 0.05) {
                                        return { ok: false, reason: `masked torus cell (${col},${row}) at scroll=${sy}` };
                                    }
                                }
                            }
                        }
                    }
                    window.scrollTo({ top: 0, behavior: 'instant' });
                    return { ok: document.documentElement.scrollWidth <= innerWidth };
                }""")
                assert result["ok"], f"Hero clearance or overflow failed on {route} at {vw}x{vh}: {result}"

        # 2. Responsive, image-decode, and dual-theme checks across project routes.
        project_routes = [
            "/",
            "/projects/",
            "/projects/ai-tools",
            *(f"/projects/{slug}" for slug in ("always-on-t3-kit", "agent-tree-visualizer") if (dist / f"projects/{slug}.html").is_file()),
        ]
        for vw, vh in ((1440, 900), (768, 1024), (390, 844), (320, 800)):
            await page.set_viewport_size({"width": vw, "height": vh})
            for route in project_routes:
                await page.goto(base_url + route, wait_until="networkidle")
                await page.evaluate("document.fonts.ready")
                for theme in ("oled", "forest"):
                    await page.evaluate("(t) => { document.documentElement.dataset.theme = t; document.body.dataset.theme = t; dispatchEvent(new Event('resize')); }", theme)
                    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, vw, theme)
                    for img in await page.locator("main img").all():
                        await img.scroll_into_view_if_needed()
                        await img.evaluate("""el => {
                            if (el.complete && el.naturalWidth > 0) return el.decode();
                            el.loading = 'eager';
                            return new Promise((resolve, reject) => {
                                el.addEventListener('load', () => el.decode().then(resolve, reject), { once: true });
                                el.addEventListener('error', () => reject(new Error(el.currentSrc || el.src)), { once: true });
                            });
                        }""")
                        assert await img.evaluate("el => el.naturalWidth > 0"), (route, vw)

        # 3. Homepage cutting-mat selection and /projects/ai-tools filters.
        await page.set_viewport_size({"width": 1440, "height": 900})
        await page.goto(base_url + "/", wait_until="networkidle")
        cards = page.locator(".study-project-list .project-card")
        assert await cards.count() == len(home_card_hrefs)
        if len(home_card_hrefs) >= 3:
            lead_href = home_card_hrefs[2]
            lead_card = page.locator(f'.study-project-list .project-card[href="{lead_href}"]')
            assert await lead_card.count() == 1
            await lead_card.hover()
            assert "is-selected" in (await lead_card.get_attribute("class"))

        await page.goto(base_url + "/projects/ai-tools", wait_until="networkidle")
        expected_counts = (
            ("MCP", sum(1 for t in tools if t["type"] == "MCP")),
            ("Skill", sum(1 for t in tools if t["type"] == "Skill")),
            ("App", sum(1 for t in tools if t["type"] == "App")),
            ("all", len(tools)),
        )
        for kind, expected in expected_counts:
            await page.locator(f'[data-tool-filter="{kind}"]').click()
            shown = await page.evaluate("[...document.querySelectorAll('.tool-entry')].filter(e => !e.hidden).length")
            assert shown == expected, (kind, shown, expected)

        assert not errors, errors
        assert not bad_responses, bad_responses
        await browser.close()
        print("PASS: sticky-header torus clearance, agent project routes, 4 viewports x 2 themes, and AI tools filters verified.")


def main() -> None:
    if len(sys.argv) > 1:
        asyncio.run(run_checks(sys.argv[1].rstrip("/")))
        return
    with tempfile.TemporaryDirectory() as tmp:
        srv = ThreadingHTTPServer(("127.0.0.1", 0), handler(Counter(Path(tmp) / "visits.sqlite3")))
        thread = threading.Thread(target=srv.serve_forever, daemon=True)
        thread.start()
        try:
            asyncio.run(run_checks(f"http://127.0.0.1:{srv.server_port}"))
        finally:
            srv.shutdown()
            srv.server_close()


if __name__ == "__main__":
    main()
