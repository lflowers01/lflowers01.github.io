"""Interactive G11 2-domination workbench, responsive layout, themes, and no-JS fallback on /projects/wowii-399c."""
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
        await page.route("**/api/visits", lambda route: route.fulfill(json={"visits": 123}))

        # Homepage Projects mat surfaces Formal proofs collection -> /projects/formal-proofs -> /projects/wowii-399c
        await page.goto(base_url + "/")
        await page.evaluate("document.fonts.ready")
        card = page.locator('.study-project-list .project-card[href="/projects/formal-proofs"]')
        assert await card.count() == 1
        await card.focus()
        assert "is-selected" in (await card.get_attribute("class"))
        await card.click()
        await page.wait_for_url(base_url + "/projects/formal-proofs")
        await page.evaluate("document.fonts.ready")
        await page.locator('a[href="/projects/wowii-399c"]').first.click()
        await page.wait_for_url(base_url + "/projects/wowii-399c")
        await page.evaluate("document.fonts.ready")

        # Default witness {0, 1, 2, 3, 10}: |D| = 5, valid 2-dominating set, exact SVG edge-node alignment, updated copy
        body_text = await page.locator("main").inner_text()
        assert "@" not in body_text
        assert "11,989,762" in body_text
        assert "(2, 0)" in body_text
        assert "Registered on Palomar" in body_text
        assert "PALOMAR-2026-12-13-000030" in body_text
        assert "10.5281/zenodo.25149401" in body_text
        assert "v1.0.0" in body_text
        assert "PR #10437 open (under review)" in body_text
        assert "#10208" in body_text
        for forbidden in ("edge-minimal", "unique coordinatewise", "first machine-checked", "d38gd1lrjdnu", "Registration requested", "accepted by DeepMind"):
            assert forbidden not in body_text, forbidden
        workbench = page.locator("#g11-workbench")
        assert await workbench.is_visible()
        assert await page.evaluate('''() => {
            const centers = {};
            for (const g of document.querySelectorAll("[data-vertex]")) {
                const c = g.querySelector(".g11-ring");
                centers[g.dataset.vertex] = [c.getAttribute("cx"), c.getAttribute("cy")];
            }
            return [...document.querySelectorAll("[data-edge]")].every(line => {
                const [u, v] = line.dataset.edge.split("-");
                return line.getAttribute("x1") === centers[u][0] && line.getAttribute("y1") === centers[u][1]
                    && line.getAttribute("x2") === centers[v][0] && line.getAttribute("y2") === centers[v][1];
            });
        }'''), "Misaligned SVG edges"
        box_before = await workbench.bounding_box()
        status = page.locator("[data-g11-verdict]")
        assert "Valid 2-dominating set" in (await status.inner_text())
        assert await page.locator('[data-vertex][aria-pressed="true"]').count() == 5
        assert await page.locator('[data-vertex][data-state="uncovered"]').count() == 0

        # Closest 4-vertex attempt {1, 2, 3, 10}: only vertex 9 falls short (1/2 neighbors)
        await page.locator('[data-g11-preset="near"]').click()
        assert await page.locator('[data-vertex][aria-pressed="true"]').count() == 4
        assert "Not 2-dominating" in (await status.inner_text())
        assert "9" in (await status.inner_text())
        assert await page.locator('[data-vertex][data-state="uncovered"]').count() == 1
        assert await page.locator('[data-vertex="9"]').get_attribute("data-state") == "uncovered"
        box_after = await workbench.bounding_box()
        assert abs(box_after["height"] - box_before["height"]) < 1, (box_before, box_after)

        # Keyboard toggle on vertex 9 makes {1, 2, 3, 9, 10} a valid 5-vertex 2-dominating set
        v9 = page.locator('[data-vertex="9"]')
        await v9.focus()
        await page.keyboard.press("Enter")
        assert await page.locator('[data-vertex][aria-pressed="true"]').count() == 5
        assert "Valid 2-dominating set" in (await status.inner_text())
        assert await page.locator('[data-vertex][data-state="uncovered"]').count() == 0

        # Clear and restore default witness
        await page.locator('[data-g11-preset="clear"]').click()
        assert await page.locator('[data-vertex][aria-pressed="true"]').count() == 0
        assert await page.locator('[data-vertex][data-state="uncovered"]').count() == 11
        await page.locator('[data-g11-preset="witness"]').click()
        assert await page.locator('[data-vertex][aria-pressed="true"]').count() == 5

        # Responsive, touch-target, legend & theme checks across 320, 390, 768, 1440px
        back_box = await page.locator(".reading-page .back-link").bounding_box()
        assert back_box["height"] >= 44, back_box
        for width in (320, 390, 768, 1440):
            await page.set_viewport_size({"width": width, "height": 900})
            assert await page.locator(".g11-legend").is_visible(), width
            if width >= 390:
                v0_box = await page.locator('[data-vertex="0"]').bounding_box()
                assert v0_box["width"] >= 44 and v0_box["height"] >= 44, (width, v0_box)
            for theme in ("oled", "forest"):
                await page.evaluate("(t) => { document.body.dataset.theme = t; }", theme)
                await page.wait_for_timeout(80)
                assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, theme)

        # No-JS resilience: static witness SVG + prose + PDF link work, interactive preset buttons stay hidden
        nojs = await browser.new_page(viewport={"width": 1200, "height": 900}, java_script_enabled=False)
        await nojs.goto(base_url + "/projects/wowii-399c")
        assert await nojs.locator("#g11-workbench svg").is_visible()
        assert await nojs.locator("[data-g11-presets]").is_hidden()
        assert await nojs.locator('a[href="/assets/projects/wowii-399c-disproof.pdf"]').first.is_visible()
        await nojs.close()

        assert not errors, errors
        await browser.close()
        print("PASS: wowii-399c card, interactive G11 2-domination workbench, keyboard/touch, 320-1440px OLED/forest, and no-JS fallback.")


def main():
    with tempfile.TemporaryDirectory() as tmp:
        srv = subprocess.Popen(
            [sys.executable, "scripts/serve.py", "--port", "49289", "--database", str(Path(tmp) / "visits.sqlite3")],
            cwd=str(ROOT),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(0.7)
        try:
            asyncio.run(run_checks("http://127.0.0.1:49289"))
        finally:
            srv.terminate()
            srv.wait(timeout=5)


if __name__ == "__main__":
    main()
