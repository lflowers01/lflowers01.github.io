"""50-year forecast timeline note (/notes/fifty-years-out): desk & index links, scenarios, chart scrubbing, filters, search, responsive themes, and no-JS fallback."""
import asyncio
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]


async def run_checks(base_url: str):
    async with async_playwright() as pw:
        exe = os.environ.get("BROWSER_EXECUTABLE")
        default_chrome = ROOT / ".local/chrome-for-testing/chrome-win64/chrome.exe"
        launch_kwargs = {"headless": True}
        if exe:
            launch_kwargs["executable_path"] = exe
        elif default_chrome.is_file():
            launch_kwargs["executable_path"] = str(default_chrome)
        browser = await pw.chromium.launch(**launch_kwargs)
        errors = []
        page = await browser.new_page(viewport={"width": 1440, "height": 960}, reduced_motion="reduce")
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        await page.route("**/api/visits", lambda route: route.fulfill(json={"visits": 123}))

        # 1. Homepage desk sticky notes (desktop + fresh 390px/320px mobile non-overlap with iPod) and /notes/ index
        await page.goto(base_url + "/")
        await page.evaluate("document.fonts.ready")
        sticky = page.locator('.desk-surface .sticky[data-id="fifty-years-out"] a.note-open')
        assert await sticky.count() == 1
        assert await page.locator('.desk-surface .handwriting-bitmap').count() == 0
        for mwidth in (390, 320):
            mpage = await browser.new_page(viewport={"width": mwidth, "height": 844}, is_mobile=True, has_touch=True, reduced_motion="reduce")
            await mpage.route("**/api/visits", lambda route: route.fulfill(json={"visits": 123}))
            await mpage.goto(base_url + "/")
            await mpage.evaluate("document.fonts.ready")
            await mpage.wait_for_timeout(150)
            heading_box = await mpage.locator(".desk-heading").bounding_box()
            player_box = await mpage.locator(".desk-player").bounding_box()
            sticky_boxes = await mpage.locator(".desk-surface .sticky").evaluate_all(
                "es => es.map(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; })"
            )
            assert len(sticky_boxes) >= 2
            assert player_box["y"] >= heading_box["y"] + heading_box["height"], (mwidth, heading_box, player_box)
            assert sticky_boxes[0]["top"] >= player_box["y"] + player_box["height"] + 12, (mwidth, player_box, sticky_boxes)
            assert sticky_boxes[1]["top"] >= sticky_boxes[0]["bottom"] + 12, (mwidth, sticky_boxes)
            await mpage.close()
        await page.goto(base_url + "/notes/")
        note_link = page.locator('.entry-list a[href="/notes/fifty-years-out"]')
        assert await note_link.count() == 1
        await note_link.click()
        await page.wait_for_url(base_url + "/notes/fifty-years-out")
        await page.evaluate("document.fonts.ready")

        # 2. Top disclosure + initial 2027 Central state + 4 SVG horizon curves
        assert await page.locator(".proof-disclosure").is_visible()
        assert "Gemini 4 Carbon" in (await page.locator(".proof-disclosure").inner_text())
        repo_link = page.locator('.proof-disclosure > a[href="https://github.com/lflowers01/fifty-years-out"]')
        assert await repo_link.is_visible()
        repo_box = await repo_link.bounding_box()
        assert repo_box["height"] >= 44, repo_box
        assert await page.locator('.prose a[href="https://github.com/lflowers01/fifty-years-out"]').count() >= 2
        wb = page.locator("#forecast-workbench")
        assert await wb.is_visible()
        assert await page.locator("#horizonSvg path[data-series]").count() == 4
        assert await page.locator("#spotYear").inner_text() == "2027"
        assert await page.locator("#toggleLucas").count() == 0
        assert await page.locator("#spotAge").count() == 0
        assert await page.locator("#spotLucas").count() == 0
        assert await page.locator("#ledgerList [data-year]").count() == 10
        rel_central_2027 = await page.locator("#mRel").inner_text()

        # 3. Scenario switches update metrics & chart paths (77.3% Central -> 13.7% Early AGI -> 9.0% Plateau)
        await page.locator('[data-scenario="agi"]').click()
        assert await page.locator('[data-scenario="agi"]').get_attribute("aria-pressed") == "true"
        rel_agi_2027 = await page.locator("#mRel").inner_text()
        assert rel_agi_2027 != rel_central_2027
        await page.locator('[data-scenario="stall"]').click()
        rel_stall_2027 = await page.locator("#mRel").inner_text()
        assert rel_stall_2027 != rel_agi_2027
        await page.locator('[data-scenario="central"]').click()

        # 4. Next/Prev (+1y / +5y) buttons, 5-year ruler ticks, slider, SVG pointer scrub, and Purdue age toggle
        await page.locator("#nextYrBtn").click()
        assert await page.locator("#spotYear").inner_text() == "2028"
        await page.locator("#next5Btn").click()
        assert await page.locator("#spotYear").inner_text() == "2033"
        await page.locator('[data-jump-year="2050"]').click()
        assert await page.locator("#spotYear").inner_text() == "2050"
        assert await page.locator('[data-decade="2047"]').get_attribute("aria-selected") == "true"
        await page.locator('[data-jump-year="2027"]').click()
        assert await page.locator("#spotYear").inner_text() == "2027"
        assert await page.locator("#prevYrBtn").is_disabled()

        svg_box = await page.locator("#horizonSvg").bounding_box()
        await page.mouse.click(svg_box["x"] + svg_box["width"] * 0.92, svg_box["y"] + svg_box["height"] * 0.5)
        scrubbed_yr = int(await page.locator("#spotYear").inner_text())
        assert 2068 <= scrubbed_yr <= 2076, scrubbed_yr
        assert await page.locator('[data-decade="2067"]').get_attribute("aria-selected") == "true"

        # 5. Decade tabs (All 50 years = 50 items), domain filters, inline expand, and search
        await page.locator('[data-decade="all"]').click()
        assert await page.locator("#ledgerList [data-year]").count() == 50
        await page.locator('[data-tag="ai"]').click()
        ai_count = await page.locator("#ledgerList [data-year]").count()
        assert 5 <= ai_count < 50, ai_count
        await page.locator('[data-tag="all"]').click()
        assert await page.locator("#ledgerList [data-year]").count() == 50

        await page.locator("#searchInput").fill("cryo-photonic")
        assert await page.locator("#ledgerList [data-year]").count() >= 1
        await page.locator("#ledgerList [data-year]").first.click()
        assert await page.locator("#spotYear").inner_text() == "2053"

        await page.locator("#toggleExpandRows").click()
        assert await page.locator("#ledgerList .ft-row-expanded").first.is_visible()
        await page.locator("#searchInput").fill("")
        await page.locator('[data-decade="2027"]').click()
        assert await page.locator("#ledgerList [data-year]").count() == 10

        # 6. Responsive & theme checks across 320, 390, 768, 1440px in OLED and forest
        for width in (320, 390, 768, 1440):
            await page.set_viewport_size({"width": width, "height": 900})
            for theme in ("oled", "forest"):
                await page.evaluate("(t) => { document.body.dataset.theme = t; }", theme)
                await page.wait_for_timeout(80)
                assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, theme)

        # 7. No-JS resilience: prose + static 5-decade fallback summary readable, JS controls hidden
        nojs = await browser.new_page(viewport={"width": 1200, "height": 900}, java_script_enabled=False)
        await nojs.goto(base_url + "/notes/fifty-years-out")
        assert await nojs.locator(".proof-disclosure").is_visible()
        assert await nojs.locator(".ft-noscript").is_visible()
        await nojs.close()

        assert not errors, errors
        await browser.close()
        print("PASS: 50-year forecast note, scenarios, SVG horizon chart, scrubbing, decade/domain/search filters, 320-1440px OLED/forest, and no-JS fallback.")


def main():
    with tempfile.TemporaryDirectory() as tmp:
        srv = subprocess.Popen(
            [sys.executable, "scripts/serve.py", "--port", "49292", "--database", str(Path(tmp) / "visits.sqlite3")],
            cwd=str(ROOT),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(0.7)
        try:
            asyncio.run(run_checks("http://127.0.0.1:49292"))
        finally:
            srv.terminate()
            srv.wait(timeout=5)


if __name__ == "__main__":
    main()
