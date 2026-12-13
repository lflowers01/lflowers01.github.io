"""Formal Proofs catalog (/projects/formal-proofs) and OEIS A278847 interactive permanent workbench (/projects/oeis-a278847)."""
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

        # 1. Homepage Projects mat -> Formal proofs collection -> /projects/formal-proofs
        await page.goto(base_url + "/")
        await page.evaluate("document.fonts.ready")
        card = page.locator('.study-project-list .project-card[href="/projects/formal-proofs"]')
        assert await card.count() == 1
        await card.focus()
        assert "is-selected" in (await card.get_attribute("class"))
        await card.click()
        await page.wait_for_url(base_url + "/projects/formal-proofs")
        await page.evaluate("document.fonts.ready")

        catalog_text = await page.locator("main").inner_text()
        assert "@" not in catalog_text
        assert "OEIS A278847" in catalog_text
        assert "WOWII Conjecture 399c" in catalog_text
        assert "Verified in Lean 4 (kernel-checked, comparator-audited)" in catalog_text
        assert "Registered on Palomar" in catalog_text
        assert "PALOMAR-2026-12-13-000030" in catalog_text
        assert "10.5281/zenodo.25149401" in catalog_text
        assert "PR #10437 open (under review)" in catalog_text
        assert "Registration pending" in catalog_text

        # Catalog heading hover stays --ink, uses a 1px underline, and suppresses reading-page h2::after
        title_link = page.locator('.proof-entry h2 a.proof-title-link').first
        await title_link.hover()
        await page.wait_for_timeout(80)
        hover_check = await page.evaluate('''() => {
            const a = document.querySelector('.proof-entry h2 a.proof-title-link');
            const h2 = a.closest('h2');
            const bodyInk = getComputedStyle(document.body).getPropertyValue('--ink').trim();
            const probe = document.createElement('span');
            probe.style.color = bodyInk;
            document.body.appendChild(probe);
            const expectedInk = getComputedStyle(probe).color;
            probe.remove();
            const sa = getComputedStyle(a);
            const afterContent = getComputedStyle(h2, '::after').content;
            return {
                color: sa.color,
                expectedInk,
                line: sa.textDecorationLine,
                thickness: sa.textDecorationThickness,
                afterContent,
            };
        }''')
        assert hover_check["color"] == hover_check["expectedInk"], hover_check
        assert hover_check["line"] == "underline", hover_check
        assert hover_check["thickness"] == "1px", hover_check
        assert hover_check["afterContent"] == "none", hover_check

        # 2. Navigate into OEIS A278847 proof page and exercise interactive permanent explorer
        await page.locator('a[href="/projects/oeis-a278847"]').first.click()
        await page.wait_for_url(base_url + "/projects/oeis-a278847")
        await page.evaluate("document.fonts.ready")
        main_text = await page.locator("main").inner_text()
        assert "@" not in main_text
        assert "Zhi-Wei Sun" in main_text
        assert "OeisA278847.evenPowMatrix_permanent_dvd_of_composite" in main_text

        # Default n = 4 (m = 9) on A278847: 620,964 == 0 (mod 9)
        assert await page.locator("#permValOut").inner_text() == "620,964"
        assert await page.locator("#permVerdictOut").get_attribute("data-valid") == "true"

        # Prime order n = 3 (m = 7): 3,176 == 5 (mod 7)
        await page.locator('[data-perm-n="3"]').click()
        assert await page.locator("#permValOut").inner_text() == "3,176"
        assert await page.locator("#permVerdictOut").get_attribute("data-valid") == "false"
        assert "5" in (await page.locator("#permResOut").inner_text())

        # Composite order n = 7 (m = 15) on generalized i^4 + 2j^4: divisible by 15
        await page.locator('[data-perm-preset="fourth"]').click()
        await page.locator('[data-perm-n="7"]').click()
        assert await page.locator("#permVerdictOut").get_attribute("data-valid") == "true"
        assert "0 (15 divides" in (await page.locator("#permResOut").inner_text())

        # Odd-exponent boundary counterexample k = 1, d = 1 at n = 4: 12,052 == 1 (mod 9)
        await page.locator('[data-perm-preset="odd"]').click()
        assert await page.locator("#permValOut").inner_text() == "12,052"
        assert await page.locator("#permVerdictOut").get_attribute("data-valid") == "false"

        # Zero-exponent boundary counterexample 2r = 0, d = 1 at n = 4: 384 == 6 (mod 9)
        await page.locator('[data-perm-preset="zero"]').click()
        assert await page.locator("#permValOut").inner_text() == "384"
        assert await page.locator("#permVerdictOut").get_attribute("data-valid") == "false"

        # Empty permanent order n = 0 (m = 1): per(M) = 1 == 0 (mod 1)
        await page.locator('[data-perm-preset="sun"]').click()
        await page.locator('[data-perm-n="0"]').click()
        assert await page.locator("#permValOut").inner_text() == "1"
        assert await page.locator("#permVerdictOut").get_attribute("data-valid") == "true"

        # Read-only sequence table rows do not pretend to be mouse-only buttons
        row_cursor = await page.evaluate("getComputedStyle(document.querySelector('#permSeqBody tr')).cursor")
        assert row_cursor != "pointer", row_cursor

        # 3. Responsive, touch-target & theme checks across /projects/formal-proofs and /projects/oeis-a278847 at 320, 390, 768, 1440px
        for route in ("/projects/formal-proofs", "/projects/oeis-a278847"):
            await page.goto(base_url + route)
            await page.evaluate("document.fonts.ready")
            back_box = await page.locator(".reading-page .back-link").bounding_box()
            assert back_box["height"] >= 44, (route, back_box)
            for width in (320, 390, 768, 1440):
                await page.set_viewport_size({"width": width, "height": 900})
                for theme in ("oled", "forest"):
                    await page.evaluate("(t) => { document.body.dataset.theme = t; }", theme)
                    await page.wait_for_timeout(80)
                    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, width, theme)

        # 4. No-JS resilience
        nojs = await browser.new_page(viewport={"width": 1200, "height": 900}, java_script_enabled=False)
        await nojs.goto(base_url + "/projects/oeis-a278847")
        assert await nojs.locator("#permSeqTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/oeis-a278847.pdf"]').first.is_visible()
        await nojs.close()

        assert not errors, errors
        await browser.close()
        print("PASS: Formal Proofs catalog, OEIS A278847 permanent workbench & boundary checks, 320-1440px OLED/forest, and no-JS fallback.")


def main():
    with tempfile.TemporaryDirectory() as tmp:
        srv = subprocess.Popen(
            [sys.executable, "scripts/serve.py", "--port", "49291", "--database", str(Path(tmp) / "visits.sqlite3")],
            cwd=str(ROOT),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(0.7)
        try:
            asyncio.run(run_checks("http://127.0.0.1:49291"))
        finally:
            srv.terminate()
            srv.wait(timeout=5)


if __name__ == "__main__":
    main()
