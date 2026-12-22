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

        # 1a. Compact collapsed initial state at 1440x960: toolbar visible, all drawers closed, ~75-85% shorter than expanded
        assert page.viewport_size == {"width": 1440, "height": 960}, page.viewport_size
        assert await page.locator("[data-proofs-toolbar]").is_visible()
        total_entries = await page.locator(".proof-entry").count()
        assert total_entries == 13, total_entries
        assert await page.locator(".proof-entry > details.proof-entry-drawer[open]").count() == 0
        collapsed_main_box = await page.locator("main").bounding_box()
        wl_box = await page.locator("#witness-lab").bounding_box()
        assert wl_box is not None and 170 <= wl_box["height"] <= 340, wl_box
        assert collapsed_main_box is not None and 0 < collapsed_main_box["height"] < 1850, collapsed_main_box
        first_row_box = await page.locator(".proof-entry").first.bounding_box()
        assert first_row_box is not None and 60 <= first_row_box["height"] <= 96, first_row_box

        # 1b. Individual <summary> drawer toggle (unboxed right arrow, no extra PDF button clutter)
        assert await page.locator(".proof-pdf-pill").count() == 0
        first_drawer = page.locator(".proof-entry > details.proof-entry-drawer").first
        sum_style = await first_drawer.locator("> summary").evaluate('''s => {
            const st = getComputedStyle(s);
            const r = s.getBoundingClientRect();
            return { border: st.borderTopWidth, bg: st.backgroundColor, w: r.width, h: r.height };
        }''')
        assert sum_style["border"] == "0px" and sum_style["bg"] == "rgba(0, 0, 0, 0)", sum_style
        assert sum_style["w"] >= 44 and sum_style["h"] >= 44, sum_style
        await first_drawer.locator("> summary").click()
        assert await first_drawer.evaluate("d => d.open")
        open_style = await first_drawer.locator("> summary").evaluate('''s => {
            const st = getComputedStyle(s);
            return { border: st.borderTopWidth, bg: st.backgroundColor };
        }''')
        assert open_style["border"] == "0px" and open_style["bg"] == "rgba(0, 0, 0, 0)", open_style
        assert await first_drawer.locator(".proof-details").is_visible()
        await first_drawer.locator("> summary").click()
        assert not await first_drawer.evaluate("d => d.open")

        # 1c. Area & Registered filter pills + live count
        await page.locator('[data-proof-filter="Number theory"]').click()
        nt_visible = await page.locator(".proof-entry:visible").count()
        assert nt_visible >= 4
        assert f"{nt_visible} of {total_entries} shown" == (await page.locator("[data-proofs-count]").inner_text())
        await page.locator('[data-proof-filter="registered"]').click()
        reg_visible = await page.locator(".proof-entry:visible").count()
        assert reg_visible == 13, reg_visible
        for reg_slug in (
            "cycles-weight-divisible-by-k", "oeis-a278847", "karpov-karabekyan-scoring-range",
            "oeis-a355350", "oeis-a161800", "oeis-a377979", "oeis-a289315", "non-nested-matching",
            "bipartite-strong-edge-ore", "turning-codes-spanning-paths",
            "kalai-meagher-triangulations", "periodic-costas", "wowii-399c",
        ):
            assert await page.locator(f"#{reg_slug}").is_visible(), reg_slug

        # 1d. Quick-jump <select> resets active filter if needed, scrolls, opens drawer, and focuses summary
        await page.locator("#proofs-jump").select_option("oeis-a377979")
        assert await page.locator("#oeis-a377979").is_visible()
        assert await page.locator("#oeis-a377979 > details.proof-entry-drawer").evaluate("d => d.open")
        assert await page.evaluate("document.activeElement === document.querySelector('#oeis-a377979 > details.proof-entry-drawer > summary')")
        await page.evaluate("window.scrollTo(0, 0)")

        # 1e. Expand all -> verify full catalog text, no dates on card tops, and height reduction -> Collapse all
        expand_btn = page.locator("[data-proofs-expand]")
        await expand_btn.click()
        assert await expand_btn.get_attribute("aria-expanded") == "true"
        assert (await expand_btn.inner_text()) == "Collapse all"
        assert await page.locator(".proof-entry > details.proof-entry-drawer[open]").count() == total_entries
        expanded_main_box = await page.locator("main").bounding_box()
        assert collapsed_main_box["height"] < expanded_main_box["height"] * 0.35, (collapsed_main_box["height"], expanded_main_box["height"])

        catalog_text = await page.locator("main").inner_text()
        assert "@" not in catalog_text
        assert "OEIS A355350" in catalog_text
        assert "Ordered Non-Nested Matching Ramsey Numbers" in catalog_text
        assert "Scoring Rule Weak-Order Ranges" in catalog_text
        assert "OEIS A161800" in catalog_text
        assert "OEIS A377979" in catalog_text
        assert "OEIS A289315" in catalog_text
        assert "Mechanical preflight passed" not in catalog_text
        assert "Submitted to Palomar" not in catalog_text
        assert "Palomar submission pending" not in catalog_text
        assert "OEIS A278847" in catalog_text
        assert "WOWII Conjecture 399c" in catalog_text
        assert "Kalai\u2013Meagher Polygon Triangulations" in catalog_text
        assert "Singly Periodic Costas Permutations" in catalog_text
        assert "Cycles of Weight Divisible by 3" in catalog_text
        assert "Turning Codes of Planar Spanning Paths" in catalog_text
        assert "automated multi-agent research and verification pipeline" in catalog_text
        for meta_txt in await page.locator(".proof-entry .tool-meta").all_inner_texts():
            assert "2026-" not in meta_txt, meta_txt
        assert "Verified in Lean 4 (kernel-checked, comparator-audited)" in catalog_text
        assert "Registered on Palomar" in catalog_text
        for pid, doi in (
            ("PALOMAR-2026-12-13-000030", "10.5281/zenodo.25149401"),
            ("PALOMAR-2026-12-15-000049", "10.5281/zenodo.25248546"),
            ("PALOMAR-2026-12-16-000057", "10.5281/zenodo.25349437"),
            ("PALOMAR-2026-12-18-000001", "10.5281/zenodo.25518655"),
            ("PALOMAR-2026-12-18-000008", "10.5281/zenodo.25518335"),
            ("PALOMAR-2026-12-18-000013", "10.5281/zenodo.25518319"),
            ("PALOMAR-2026-12-18-000015", "10.5281/zenodo.25518687"),
            ("PALOMAR-2026-12-18-000035", "10.5281/zenodo.25518680"),
            ("PALOMAR-2026-12-18-000056", "10.5281/zenodo.25518321"),
            ("PALOMAR-2026-12-18-000062", "10.5281/zenodo.25518350"),
            ("PALOMAR-2026-12-18-000100", "10.5281/zenodo.25518532"),
            ("PALOMAR-2026-12-19-000048", "10.5281/zenodo.25518545"),
            ("PALOMAR-2026-12-22-000040", "10.5281/zenodo.25518660"),
        ):
            assert pid in catalog_text, pid
            assert doi in catalog_text, doi
        assert "PR #10437 open (under review)" in catalog_text
        assert "Registration pending" not in catalog_text

        await expand_btn.click()
        assert await expand_btn.get_attribute("aria-expanded") == "false"
        assert await page.locator(".proof-entry > details.proof-entry-drawer[open]").count() == 0
        recollapsed_main_box = await page.locator("main").bounding_box()
        assert recollapsed_main_box is not None and recollapsed_main_box["height"] < 1850, recollapsed_main_box

        # 1f. Live Witness & Counterexample Lab (#witness-lab) tabs, pills, dataset hydration, and keyboard navigation
        async def read_wl_pill_focus():
            return await page.evaluate('''() => {
                const el = document.activeElement;
                return {
                    tag: el ? el.tagName : null,
                    isPill: Boolean(el && el.classList.contains('wl-pill') && el.closest('#witness-lab [data-wl-pills]')),
                    pressed: el ? el.getAttribute('aria-pressed') : null,
                    dataset: el && el.dataset ? Object.assign({}, el.dataset) : {},
                };
            }''')

        wl_stage = page.locator("#wl-stage")
        assert await wl_stage.get_attribute("aria-labelledby") == "wl-tab-sun"
        wl_verdict = page.locator("#witness-lab .wl-verdict-box")
        assert await wl_verdict.get_attribute("data-valid") == "true"
        assert "620,964 mod 9 = 0" in (await page.locator("#wlSummary").inner_text())
        n3_pill = page.locator('#witness-lab button.wl-pill[data-wl-n="3"]')
        await n3_pill.focus()
        await page.keyboard.press("Enter")
        focus_after_enter = await read_wl_pill_focus()
        assert focus_after_enter["tag"] != "BODY" and focus_after_enter["isPill"], focus_after_enter
        assert focus_after_enter["dataset"].get("wlN") == "3" and focus_after_enter["pressed"] == "true", focus_after_enter
        assert await wl_verdict.get_attribute("data-valid") == "false"
        assert "mod 7 =" in (await page.locator("#wlSummary").inner_text())

        await page.keyboard.press("ArrowRight")
        focus_after_right = await read_wl_pill_focus()
        assert focus_after_right["tag"] != "BODY" and focus_after_right["isPill"], focus_after_right
        assert focus_after_right["dataset"].get("wlN") == "4", (
            f"ArrowRight from n=3 expected wlN='4', got {focus_after_right} "
            "(check duplicate keydown listeners on [data-wl-pills] in assets/formal-proofs.js)"
        )
        await page.keyboard.press("Enter")
        focus_n4_enter = await read_wl_pill_focus()
        assert focus_n4_enter["tag"] != "BODY" and focus_n4_enter["isPill"], focus_n4_enter
        assert focus_n4_enter["dataset"].get("wlN") == "4" and focus_n4_enter["pressed"] == "true", focus_n4_enter
        assert await wl_verdict.get_attribute("data-valid") == "true"

        await page.locator('#witness-lab button.wl-pill[data-wl-n="7"]').focus()
        await page.keyboard.press("ArrowRight")
        focus_wrap = await read_wl_pill_focus()
        assert focus_wrap["tag"] != "BODY" and focus_wrap["isPill"] and focus_wrap["dataset"].get("wlN") == "1", focus_wrap
        await page.keyboard.press("ArrowLeft")
        focus_back = await read_wl_pill_focus()
        assert focus_back["tag"] != "BODY" and focus_back["isPill"] and focus_back["dataset"].get("wlN") == "7", focus_back

        sun_tab = page.locator("#wl-tab-sun")
        await sun_tab.focus()
        await page.keyboard.press("ArrowRight")
        assert await page.locator("#wl-tab-g11").get_attribute("aria-selected") == "true"
        assert await wl_stage.get_attribute("aria-labelledby") == "wl-tab-g11"
        assert await wl_verdict.get_attribute("data-valid") == "true"
        assert "5 > 14/3" in (await page.locator("#wlSummary").inner_text())
        await page.locator('#witness-lab button.wl-pill[data-wl-preset="witness"]').focus()
        await page.keyboard.press("ArrowRight")
        focus_g11_right = await read_wl_pill_focus()
        assert focus_g11_right["tag"] != "BODY" and focus_g11_right["isPill"] and focus_g11_right["dataset"].get("wlPreset") == "four", focus_g11_right
        await page.keyboard.press("Enter")
        focus_g11_enter = await read_wl_pill_focus()
        assert focus_g11_enter["tag"] != "BODY" and focus_g11_enter["isPill"] and focus_g11_enter["dataset"].get("wlPreset") == "four", focus_g11_enter
        assert await wl_verdict.get_attribute("data-valid") == "false"
        assert "Fails 2-domination" in (await page.locator("#wlSummary").inner_text())
        await page.locator("#wl-tab-costas").click()
        assert await wl_stage.get_attribute("aria-labelledby") == "wl-tab-costas"
        assert await wl_verdict.get_attribute("data-valid") == "true"
        await page.locator('#witness-lab [data-wl-costas="7"]').click()
        assert await wl_verdict.get_attribute("data-valid") == "false"
        assert "Odd-order step-sum obstruction" in (await page.locator("#wlSummary").inner_text())
        await page.locator("#wl-tab-poly").click()
        assert await wl_stage.get_attribute("aria-labelledby") == "wl-tab-poly"
        assert await wl_verdict.get_attribute("data-valid") == "true"
        assert "HM(8) = 32 < 42" in (await page.locator("#wlSummary").inner_text())
        await page.locator('#witness-lab button.wl-pill[data-wl-poly="hm8"]').focus()
        await page.keyboard.press("ArrowRight")
        focus_poly_right = await read_wl_pill_focus()
        assert focus_poly_right["tag"] != "BODY" and focus_poly_right["isPill"] and focus_poly_right["dataset"].get("wlPoly") == "gray6", focus_poly_right
        await page.keyboard.press("Enter")
        focus_poly_enter = await read_wl_pill_focus()
        assert focus_poly_enter["tag"] != "BODY" and focus_poly_enter["isPill"] and focus_poly_enter["dataset"].get("wlPoly") == "gray6", focus_poly_enter
        assert await wl_verdict.get_attribute("data-valid") == "true"
        assert "64/64" in (await page.locator("#wlGridOut").inner_text())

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
        assert "Registered on Palomar (PALOMAR-2026-12-15-000049)" in main_text
        assert "10.5281/zenodo.25248546" in main_text
        assert "Submitted to Palomar" not in main_text
        assert "Registration pending" not in main_text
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

        # 2b. Navigate into OEIS A355350 proof page and exercise interactive triangle & defect workbench
        await page.goto(base_url + "/projects/oeis-a355350")
        await page.evaluate("document.fonts.ready")
        a355_text = await page.locator("main").inner_text()
        assert "@" not in a355_text
        assert "Paul D. Hanna" in a355_text
        assert "Registered on Palomar (PALOMAR-2026-12-16-000057)" in a355_text
        assert "10.5281/zenodo.25349437" in a355_text
        assert "Submitted to Palomar" not in a355_text
        assert "12 comparator-audited declarations" in a355_text
        await page.locator(".proof-decls details summary").click()
        assert "OeisA355350.hanna_column_5_sigma1" in (await page.locator("main").inner_text())

        # Default cell (n=4, k=3) at r=0: T(4,3) = 10 vs p_9(1) = 9 (+1 above pure-partition count)
        assert await page.locator("#hannaValOut").inner_text() == "10"
        assert await page.locator("#hannaPartOut").inner_text() == "9"
        assert "1 more than the pure-partition count" in (await page.locator("#hannaVerdictOut").inner_text())
        assert await page.locator("#hannaVerdictOut").get_attribute("data-valid") == "false"

        # Conjecture C.1 spot (4,1): T(4,1) = p_3(3) = 22
        await page.locator('[data-hanna-spot="0,4,1"]').click()
        assert await page.locator("#hannaValOut").inner_text() == "22"
        assert await page.locator("#hannaPartOut").inner_text() == "22"
        assert await page.locator("#hannaVerdictOut").get_attribute("data-valid") == "true"

        # Conjecture C.2 spot (5,2): T(5,2) = p_6(3) = 98
        await page.locator('[data-hanna-spot="0,5,2"]').click()
        assert await page.locator("#hannaValOut").inner_text() == "98"
        assert await page.locator("#hannaVerdictOut").get_attribute("data-valid") == "true"

        # Switch parameter to r = 1 (OEIS A355360): T_1(5,2) = 2 * p_6(3) = 196
        await page.locator('[data-hanna-r="1"]').click()
        assert await page.locator("#hannaValOut").inner_text() == "196"
        assert await page.locator("#hannaPartOut").inner_text() == "196"

        # Switch parameter to r = -1: Column 2 vanishes identically, T_{-1}(5,2) = 0
        await page.locator('[data-hanna-r="-1"]').click()
        assert await page.locator("#hannaValOut").inner_text() == "0"
        assert await page.locator("#hannaPartOut").inner_text() == "0"

        # Column 5 spot (7,5) at r = 0: T(7,5) = 246 vs p_15(2) = 135 (+111 defect) and keyboard arrow navigation
        await page.locator('[data-hanna-spot="0,7,5"]').click()
        assert await page.locator("#hannaValOut").inner_text() == "246"
        assert await page.locator("#hannaPartOut").inner_text() == "135"
        assert await page.locator("#hannaVerdictOut").get_attribute("data-valid") == "false"
        cell_7_5 = page.locator('.a355350-cell[data-cell-n="7"][data-cell-k="5"]')
        await cell_7_5.focus()
        await page.keyboard.press("ArrowLeft")
        assert await page.locator("#hannaValOut").inner_text() == "910"

        # 2c. Navigate into non-nested-matching proof page and exercise 3-mode chord explorer
        await page.goto(base_url + "/projects/non-nested-matching")
        await page.evaluate("document.fonts.ready")
        nnm_text = await page.locator("main").inner_text()
        assert "@" not in nnm_text
        assert "J\u00e1nos Bar\u00e1t" in nnm_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000001)" in nnm_text
        assert "10.5281/zenodo.25518655" in nnm_text
        assert "Submitted to Palomar" not in nnm_text
        assert "6 comparator-audited declarations" in nnm_text
        await page.locator(".proof-decls details summary").click()
        assert "NonNestedMatching.ramsey_non_nested_offdiag_five" in (await page.locator("main").inner_text())

        # Mode 1 (K7 single-hole prefix): default Branch 1 (hole p=5), Branch 2 (red 5-matching), Branch 7 (hole p=4)
        assert await page.locator("#nnmCol1Out").inner_text() == "Safe (2, 2)-prefix S"
        assert await page.locator("#nnmVerdictOut").get_attribute("data-valid") == "true"
        await page.locator('[data-nnm-preset="k7-b2"]').click()
        assert await page.locator("#nnmCol1Out").inner_text() == "Direct red 5-matching"
        await page.locator('[data-nnm-preset="k7-b7"]').click()
        assert "hole p = 4" in (await page.locator("#nnmStateOut").inner_text())

        # Mode 2 (K5 5-cycle vs K4 Cockayne-Lorimer lower-bound blocker)
        await page.locator('[data-nnm-mode="k5"]').click()
        assert "forced" in (await page.locator("#nnmStateOut").inner_text())
        assert await page.locator("#nnmVerdictOut").get_attribute("data-valid") == "true"
        await page.locator('[data-nnm-preset="k4-block"]').click()
        assert await page.locator("#nnmVerdictOut").get_attribute("data-valid") == "false"

        # Mode 3 (G_polar(4) safe-horizon barrier across |S|=2, |S|=5, |S|=7)
        await page.locator('[data-nnm-mode="polar"]').click()
        assert await page.locator("#nnmVerdictOut").get_attribute("data-valid") == "false"
        assert "2(a + b) = 0" in (await page.locator("#nnmVerdictOut").inner_text())
        await page.locator('[data-nnm-preset="p-h5-viol"]').click()
        assert await page.locator("#nnmCol2Out").inner_text() == "6 vs 5"
        await page.locator('[data-nnm-preset="p-h7-qual"]').click()
        assert await page.locator("#nnmVerdictOut").get_attribute("data-valid") == "true"

        # 2d. Navigate into karpov-karabekyan-scoring-range proof page and exercise voting explorer
        await page.goto(base_url + "/projects/karpov-karabekyan-scoring-range")
        await page.evaluate("document.fonts.ready")
        sr_text = await page.locator("main").inner_text()
        assert "@" not in sr_text
        assert "Alexander Karpov" in sr_text
        assert "Daniel Karabekyan" in sr_text
        assert "Ruben Karabekyan" not in sr_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000008)" in sr_text
        assert "10.5281/zenodo.25518335" in sr_text
        assert "Submitted to Palomar" not in sr_text
        assert "14 comparator-audited declarations" in sr_text
        await page.locator(".proof-decls details summary").click()
        assert "ScoringRange.pluralityWithVeto_attainable_iff" in (await page.locator("main").inner_text())

        # Default Plurality (m=3, k=1) at n=3 on [1, 2]: Frobenius obstruction (blocked), n=2 and n=4 attainable
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "false"
        await page.locator('[data-sr-n="2"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "true"
        assert await page.locator(".sr-ballot-table").is_visible()
        await page.locator('[data-sr-n="4"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "true"

        # Reversal duality between Plurality (m=4, k=1) and Veto (m=4, k=3) at n=2
        await page.locator('[data-sr-rule="plur4"]').click()
        await page.locator('[data-sr-n="2"]').click()
        await page.locator('[data-sr-pat="3,1"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "true"
        await page.locator('[data-sr-rule="veto4"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "false"
        await page.locator('[data-sr-pat="1,3"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "true"

        # Best-worst (0, 1, 1, 2) on m=4: n=1 realizes only [1, 2, 1]; strict [1, 1, 1, 1] unlocks at n=3
        await page.locator('[data-sr-rule="bw4"]').click()
        await page.locator('[data-sr-n="1"]').click()
        await page.locator('[data-sr-pat="1,2,1"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "true"
        await page.locator('[data-sr-pat="1,1,1,1"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "false"
        await page.locator('[data-sr-n="3"]').click()
        assert await page.locator("#srVerdictOut").get_attribute("data-valid") == "true"

        # 2e. Navigate into oeis-a161800 proof page and exercise 2-adic/3-adic dissection explorer
        await page.goto(base_url + "/projects/oeis-a161800")
        await page.evaluate("document.fonts.ready")
        a161_text = await page.locator("main").inner_text()
        assert "@" not in a161_text
        assert "Paul D. Hanna" in a161_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000013)" in a161_text
        assert "10.5281/zenodo.25518319" in a161_text
        assert "Submitted to Palomar" not in a161_text
        assert "14 comparator-audited declarations" in a161_text
        await page.locator(".proof-decls details summary").click()
        assert "OeisA161800.universal_p_adic_hanna_transform" in (await page.locator("main").inner_text())

        # Default Hanna (2, 4, 8): integer series, Q2=Q3=0, Q1/Q0 matches A127392
        assert await page.locator("#a161VerdictOut").get_attribute("data-valid") == "true"
        targ_ratio = await page.locator("#a161TargRatio").inner_text()
        assert await page.locator("#a161CompRatio").inner_text() == targ_ratio

        # Truncated integer (2, 4, 0): Q0/Q1 change yet Q1/Q0 stays locked to A127392
        await page.locator('[data-a161-preset="trunc"]').click()
        assert await page.locator("#a161VerdictOut").get_attribute("data-valid") == "true"
        assert await page.locator("#a161CompRatio").inner_text() == targ_ratio

        # Non-integral Dold break (2, 4, 2): fractions appear, yet Q1/Q0 still matches A127392!
        await page.locator('[data-a161-preset="dold"]').click()
        assert await page.locator("#a161VerdictOut").get_attribute("data-valid") == "false"
        assert "fractions" in (await page.locator("#a161K3V").inner_text())
        assert await page.locator("#a161CompRatio").inner_text() == targ_ratio

        # Base psi (1, 1, 1): mod-4 vanishing fails
        await page.locator('[data-a161-preset="psi"]').click()
        assert "Fails" in (await page.locator("#a161K1V").inner_text())

        # Sister A161803 and 3-adic A161804 modes
        await page.locator('[data-a161-mode="a161803"]').click()
        assert "a(3) = -2" in (await page.locator("#a161K2V").inner_text())
        await page.locator('[data-a161-mode="p3"]').click()
        assert "3 / 3 conjectures proved" in (await page.locator("#a161K3V").inner_text())
        assert "A132977" in (await page.locator("#a161RatioBox").inner_text())

        # 2f. Navigate into kalai-meagher-triangulations proof page and exercise polygon chord explorer
        await page.goto(base_url + "/projects/kalai-meagher-triangulations")
        await page.evaluate("document.fonts.ready")
        km_text = await page.locator("main").inner_text()
        assert "@" not in km_text
        assert "Gil Kalai" in km_text
        assert "Karen Meagher" in km_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000035)" in km_text
        assert "10.5281/zenodo.25518680" in km_text
        assert "Palomar submission pending" not in km_text
        assert "Submitted to Palomar" not in km_text
        assert "6 comparator-audited declarations" in km_text
        await page.locator(".proof-decls details summary").click()
        assert "KalaiMeagher.kalai_triangulations_le_ten" in (await page.locator("main").inner_text())

        # Default HM mode at n=8: HM(8) = 32 > 31 near-star, Member A/B/C & n=7 near-star (HM(7) = 11)
        assert await page.locator("#kmVerdictOut").get_attribute("data-valid") == "true"
        assert "32" in (await page.locator("#kmK3V").inner_text())
        await page.locator('[data-km-pick="omit46"]').click()
        assert "blocks (4, 6) via (5, 7)" in (await page.locator("#kmRightBadge").inner_text())
        await page.locator('[data-km-pick="near8"]').click()
        assert await page.locator("#kmVerdictOut").get_attribute("data-valid") == "true"
        assert "32" in (await page.locator("#kmRightBadge").inner_text())
        await page.locator('[data-km-n="7"]').click()
        assert "11" in (await page.locator("#kmK3V").inner_text())

        # Single-chord star mode: ear (0, 2) attains bound vs deeper diagonal (0, 4) < bound, plus decagon n=10
        await page.locator('[data-km-mode="star"]').click()
        await page.locator('[data-km-n="8"]').click()
        await page.locator('[data-km-pick="0,2"]').click()
        assert await page.locator("#kmVerdictOut").get_attribute("data-valid") == "true"
        assert "42" in (await page.locator("#kmK2V").inner_text())
        await page.locator('[data-km-pick="0,4"]').click()
        assert await page.locator("#kmVerdictOut").get_attribute("data-valid") == "false"
        assert "25" in (await page.locator("#kmK2V").inner_text())
        await page.locator('[data-km-n="10"]').click()
        await page.locator('[data-km-pick="0,2"]').click()
        assert "429" in (await page.locator("#kmK2V").inner_text())
        assert "942" in (await page.locator("#kmK3V").inner_text())

        # Fractional-clique LP mode + keyboard ArrowRight navigation
        await page.locator('[data-km-mode="lp"]').click()
        await page.locator('[data-km-n="8"]').click()
        assert "133/3" in (await page.locator("#kmK2V").inner_text())
        assert "63" in (await page.locator("#kmK3V").inner_text())
        n8_btn = page.locator('#kmOrders [data-km-n="8"]')
        await n8_btn.focus()
        await page.keyboard.press("ArrowRight")
        assert "1" in (await page.locator("#kmK2V").inner_text())

        # 2g. Navigate into periodic-costas proof page and exercise toroidal Costas explorer
        await page.goto(base_url + "/projects/periodic-costas")
        await page.evaluate("document.fonts.ready")
        pc_text = await page.locator("main").inner_text()
        assert "@" not in pc_text
        assert "Solomon W. Golomb" in pc_text
        assert "Herbert Taylor" in pc_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000015)" in pc_text
        assert "10.5281/zenodo.25518687" in pc_text
        assert "Submitted to Palomar" not in pc_text
        assert "7 comparator-audited declarations" in pc_text
        await page.locator(".proof-decls details summary").click()
        assert "PeriodicCostas.golomb_taylor_upto_fifteen" in (await page.locator("main").inner_text())

        # Default n=6 Welch: all shifts stay Costas, C_d empty
        assert await page.locator("#pcVerdictOut").get_attribute("data-valid") == "true"
        assert "Costas (15 pairs ok)" in (await page.locator("#pcK1V").inner_text())
        await page.locator('[data-pc-s="3"]').click()
        assert await page.locator("#pcVerdictOut").get_attribute("data-valid") == "true"
        assert "Costas (15 pairs ok)" in (await page.locator("#pcK1V").inner_text())

        # n=4 Welch preset
        await page.locator('[data-pc-preset="w4"]').click()
        assert await page.locator("#pcVerdictOut").get_attribute("data-valid") == "true"
        assert "Costas (6 pairs ok)" in (await page.locator("#pcK1V").inner_text())

        # n=5 odd obstruction: s=0 is Costas, s=1 collides
        await page.locator('[data-pc-preset="odd5"]').click()
        assert await page.locator("#pcVerdictOut").get_attribute("data-valid") == "false"
        assert "Costas (10 pairs ok)" in (await page.locator("#pcK1V").inner_text())
        await page.locator('[data-pc-s="1"]').click()
        assert "Fails" in (await page.locator("#pcK1V").inner_text())

        # n=8 step-bijective Costas: s=0 has bijective steps, s=1 collides, plus ArrowRight on lags
        await page.locator('[data-pc-preset="c8"]').click()
        assert "steps bij." in (await page.locator("#pcK3V").inner_text())
        await page.locator('[data-pc-s="1"]').click()
        assert "Fails" in (await page.locator("#pcK1V").inner_text())
        d1_btn = page.locator('#pcLags [data-pc-d="1"]')
        await d1_btn.focus()
        await page.keyboard.press("ArrowRight")
        assert "Lag d = 2" in (await page.locator("#pcK2L").inner_text())

        # 2h. Navigate into cycles-weight-divisible-by-k proof page and exercise Z/3Z cycle explorer
        await page.goto(base_url + "/projects/cycles-weight-divisible-by-k")
        await page.evaluate("document.fonts.ready")
        cw_text = await page.locator("main").inner_text()
        assert "@" not in cw_text
        assert "Ajit A. Diwan" in cw_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000100)" in cw_text
        assert "10.5281/zenodo.25518532" in cw_text
        assert "verification in progress" not in cw_text
        assert "Submitted to Palomar" not in cw_text
        assert "6 comparator-audited declarations" in cw_text
        await page.locator(".proof-decls details summary").click()
        assert "Arxiv2407_01198.exists_cycle_weight_dvd_three" in (await page.locator("main").inner_text())

        # Default K5: every w(0, 1) in {1, 2, 0} forces a 0 (mod 3) simple cycle
        assert await page.locator("#cwVerdictOut").get_attribute("data-valid") == "true"
        for _ in range(3):
            await page.locator('[data-cw-edge="0"]').click()
            assert await page.locator("#cwVerdictOut").get_attribute("data-valid") == "true"

        # K5 - e: zero-cycle-free witness (0 of 22), perturbing edge 0 creates a 0 (mod 3) cycle
        await page.locator('[data-cw-preset="k5e"]').click()
        assert await page.locator("#cwVerdictOut").get_attribute("data-valid") == "false"
        assert "0 of 22" in (await page.locator("#cwK1V").inner_text())
        await page.locator('[data-cw-edge="0"]').click()
        assert await page.locator("#cwVerdictOut").get_attribute("data-valid") == "true"

        # Escaping cores C^, C~, D]w + ArrowRight navigation
        await page.locator('[data-cw-preset="chat"]').click()
        assert await page.locator("#cwVerdictOut").get_attribute("data-valid") == "false"
        assert "0 of 3" in (await page.locator("#cwK1V").inner_text())
        chat_btn = page.locator('[data-cw-preset="chat"]')
        await chat_btn.focus()
        await page.keyboard.press("ArrowRight")
        assert "0 of 7" in (await page.locator("#cwK1V").inner_text())
        assert "m0 = (1, 1, 1, 1)" in (await page.locator("#cwK3V").inner_text())
        await page.keyboard.press("ArrowRight")
        assert "0 of 7" in (await page.locator("#cwK1V").inner_text())
        assert "m0 = (1, 1, 2, 1, 1)" in (await page.locator("#cwK3V").inner_text())

        # 2i. Navigate into oeis-a289315 proof page and exercise Stieltjes CF & Hankel explorer
        await page.goto(base_url + "/projects/oeis-a289315")
        await page.evaluate("document.fonts.ready")
        a289_text = await page.locator("main").inner_text()
        assert "@" not in a289_text
        assert "Peter Bala" in a289_text
        assert "Registered on Palomar (PALOMAR-2026-12-22-000040)" in a289_text
        assert "10.5281/zenodo.25518660" in a289_text
        assert "Mechanical preflight passed" not in a289_text
        assert "Submitted to Palomar" not in a289_text
        assert "9 comparator-audited declarations" in a289_text
        await page.locator(".proof-decls details summary").click()
        assert "OeisA289315.fishburn_hankel_det" in (await page.locator("main").inner_text())

        # Default q=4, CF1, depth n=2: +1,620 lead remainder, det H_3(4) = 9,841,500
        assert await page.locator("#a289VerdictOut").get_attribute("data-valid") == "true"
        assert "+1,620" in (await page.locator("#a289K2V").inner_text())
        assert "9,841,500" in (await page.locator("#a289K3V").inner_text())

        # Switch to CF2 at n=2 (even contraction matches CF1) then n=1 (+36 remainder)
        await page.locator('[data-a289-mode="cf2"]').click()
        assert "+1,620" in (await page.locator("#a289K2V").inner_text())
        await page.locator('[data-a289-n="1"]').click()
        assert "+36" in (await page.locator("#a289K2V").inner_text())

        # Switch to q=2 (A005321): det H_3(2) = 54, and q=0 at n=2: 0 remainder
        await page.locator('[data-a289-q="2"]').click()
        assert "54" in (await page.locator("#a289K3V").inner_text())
        await page.locator('[data-a289-q="0"]').click()
        await page.locator('[data-a289-n="2"]').click()
        assert "+0" in (await page.locator("#a289K2V").inner_text())

        # Switch to Hankel L D L^T mode at q=4, m=3 -> 9,841,500, ArrowRight -> m=4
        await page.locator('[data-a289-q="4"]').click()
        await page.locator('[data-a289-mode="hankel"]').click()
        await page.locator('[data-a289-n="3"]').click()
        assert "9,841,500" in (await page.locator("#a289K3V").inner_text())
        m3_btn = page.locator('#a289Depths [data-a289-n="3"]')
        await m3_btn.focus()
        await page.keyboard.press("ArrowRight")
        assert "4 x 4" in (await page.locator("#a289K1V").inner_text())

        # 2j. Navigate into turning-codes-spanning-paths proof page and exercise turning-code explorer
        await page.goto(base_url + "/projects/turning-codes-spanning-paths")
        await page.evaluate("document.fonts.ready")
        tc_text = await page.locator("main").inner_text()
        assert "@" not in tc_text
        assert "Mahmoud Elashmawi" in tc_text
        assert "Jelena Gli\u0161i\u0107" in tc_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000062)" in tc_text
        assert "10.5281/zenodo.25518350" in tc_text
        assert "Mechanical preflight passed" not in tc_text
        assert "Submitted to Palomar" not in tc_text
        assert "33 comparator-audited declarations" in tc_text
        await page.locator(".proof-decls details summary").click()
        assert "TurningCodes.gpCoveredBy_convex_n_log_n" in (await page.locator("main").inner_text())

        # Default decomp mode: K8 LLRRRR C-I-C (28/28), K6 LLRR (15/15), K6 LRRL unsat
        assert await page.locator("#tcVerdictOut").get_attribute("data-valid") == "true"
        assert "LLRRRR" in (await page.locator("#tcK1V").inner_text())
        assert "28 / 28" in (await page.locator("#tcK2V").inner_text())
        await page.locator('[data-tc-preset="k6_llrr"]').click()
        assert "15 / 15" in (await page.locator("#tcK2V").inner_text())
        await page.locator('[data-tc-preset="k6_lrrl"]').click()
        assert await page.locator("#tcVerdictOut").get_attribute("data-valid") == "false"
        assert "Unsat" in (await page.locator("#tcK2V").inner_text())

        # Walsh mode: n=8 witnessS8 (72 != 68) vs n=7 exact equality
        await page.locator('[data-tc-mode="walsh"]').click()
        assert await page.locator("#tcVerdictOut").get_attribute("data-valid") == "false"
        assert "72" in (await page.locator("#tcK1V").inner_text())
        assert "68" in (await page.locator("#tcK2V").inner_text())
        await page.locator('[data-tc-preset="s7"]').click()
        assert await page.locator("#tcVerdictOut").get_attribute("data-valid") == "true"

        # Universal 4-block bounds mode + ArrowRight navigation
        await page.locator('[data-tc-mode="bounds"]').click()
        assert "4,200" in (await page.locator("#tcK1V").inner_text())
        b8_btn = page.locator('#tcPresets [data-tc-preset="b8"]')
        await b8_btn.focus()
        await page.keyboard.press("ArrowRight")
        assert "157,500" in (await page.locator("#tcK1V").inner_text())

        # 2k. Navigate into oeis-a377979 proof page and exercise false-theta & mod-48 explorer
        await page.goto(base_url + "/projects/oeis-a377979")
        await page.evaluate("document.fonts.ready")
        a377_text = await page.locator("main").inner_text()
        assert "@" not in a377_text
        assert "Peter Bala" in a377_text
        assert "Registered on Palomar (PALOMAR-2026-12-18-000056)" in a377_text
        assert "10.5281/zenodo.25518321" in a377_text
        assert "verification in progress" not in a377_text
        assert "Mechanical preflight passed" not in a377_text
        assert "Submitted to Palomar" not in a377_text
        assert "12 comparator-audited declarations" in a377_text
        await page.locator(".proof-decls details summary").click()
        assert "OeisA377979.parametric_odd_false_theta_dichotomy" in (await page.locator("main").inner_text())

        # Default twin mode at d=1: sole collision S=-2 vs R=0 (49 = 7^2, 25 = 5^2)
        assert await page.locator("#a377VerdictOut").get_attribute("data-valid") == "false"
        assert "S: -2 / R: 0" in (await page.locator("#a377K2V").inner_text())
        assert "49" in (await page.locator("#a377K3V").inner_text())
        await page.locator('[data-a377-pick="4"]').click()
        assert await page.locator("#a377VerdictOut").get_attribute("data-valid") == "true"
        assert "S: +1 / R: -1" in (await page.locator("#a377K2V").inner_text())
        await page.locator('[data-a377-pick="2"]').click()
        assert "S: 0 / R: 0" in (await page.locator("#a377K2V").inner_text())

        # Odd-denominator companion R_{3,1}(q) mode
        await page.locator('[data-a377-mode="r31"]').click()
        assert await page.locator("#a377VerdictOut").get_attribute("data-valid") == "true"
        await page.locator('[data-a377-pick="5"]').click()
        assert "-1" in (await page.locator("#a377K2V").inner_text())
        await page.locator('[data-a377-pick="3"]').click()
        assert "0 (in {-1, 0, 1})" in (await page.locator("#a377K2V").inner_text())

        # Parametric R_{a,0}(q) dichotomy mode + ArrowRight navigation (a=9 -> a=2)
        await page.locator('[data-a377-mode="param"]').click()
        assert await page.locator("#a377VerdictOut").get_attribute("data-valid") == "true"
        a9_btn = page.locator('#a377Picks [data-a377-pick="9"]')
        await a9_btn.click()
        assert await page.locator("#a377VerdictOut").get_attribute("data-valid") == "false"
        assert "[q67] = 2" in (await page.locator("#a377K2V").inner_text())
        await a9_btn.focus()
        await page.keyboard.press("ArrowRight")
        assert "556" in (await page.locator("#a377K3V").inner_text())

        # 2l. Navigate into bipartite-strong-edge-ore proof page and exercise star Hall peel, 1-swap, and G_oct explorer
        await page.goto(base_url + "/projects/bipartite-strong-edge-ore")
        await page.evaluate("document.fonts.ready")
        bse_text = await page.locator("main").inner_text()
        assert "@" not in bse_text
        assert "Eshal Adnan" in bse_text and "I-Wei Tseng" in bse_text
        assert "Registered on Palomar (PALOMAR-2026-12-19-000048)" in bse_text
        assert "10.5281/zenodo.25518545" in bse_text
        assert "Mechanical preflight passed" not in bse_text
        assert "Submitted to Palomar" not in bse_text
        assert "BipartiteStrongEdge.adnan_wang_of_min_part_maxDegree_le_three_main" in bse_text

        assert await page.locator("#bseVerdictOut").get_attribute("data-valid") == "true"
        assert "cf(e) = 13 > 12" in (await page.locator("#bseK2V").inner_text())
        await page.locator('#bsePicks [data-bse-pick="1"]').click()
        assert "13 conflicting edges highlighted" in (await page.locator("#bseVerdictOut").inner_text())
        assert "{0, 2, 4, 6}" in (await page.locator("#bseK2V").inner_text())

        await page.locator('[data-bse-mode="swap"]').click()
        await page.locator('#bsePicks [data-bse-pick="2"]').click()
        assert "0 conflicts" in (await page.locator("#bseK3V").inner_text())

        await page.locator('[data-bse-mode="core"]').click()
        assert await page.locator("#bseVerdictOut").get_attribute("data-valid") == "true"
        assert "cf(e) = 16 > 12" in (await page.locator("#bseK2V").inner_text())
        goct_btn = page.locator('#bsePicks [data-bse-pick="0"]')
        await goct_btn.focus()
        await page.keyboard.press("ArrowRight")
        assert "cf(e) = 19 > 16" in (await page.locator("#bseK2V").inner_text())
        await page.keyboard.press("ArrowRight")
        assert await page.locator("#bseVerdictOut").get_attribute("data-valid") == "false"
        assert "cf(e) = 11" in (await page.locator("#bseK2V").inner_text())

        # 3. Responsive, touch-target & theme checks across Formal Proofs pages at 320, 390, 768, 1440px
        for route in ("/projects/formal-proofs", "/projects/wowii-399c", "/projects/cycles-weight-divisible-by-k", "/projects/oeis-a278847", "/projects/oeis-a161800", "/projects/oeis-a377979", "/projects/oeis-a355350", "/projects/oeis-a289315", "/projects/non-nested-matching", "/projects/bipartite-strong-edge-ore", "/projects/turning-codes-spanning-paths", "/projects/karpov-karabekyan-scoring-range", "/projects/kalai-meagher-triangulations", "/projects/periodic-costas"):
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
                    if width == 390:
                        h1_box = await page.locator("h1").first.bounding_box()
                        assert h1_box is not None and h1_box["height"] <= 150, (route, width, theme, h1_box)

        # 4. No-JS resilience
        nojs = await browser.new_page(viewport={"width": 1200, "height": 900}, java_script_enabled=False)
        await nojs.goto(base_url + "/projects/formal-proofs")
        assert await nojs.locator("[data-proofs-toolbar]").is_hidden()
        assert await nojs.locator(".proof-entry h2 a.proof-title-link").count() >= 13
        nojs_drawer = nojs.locator(".proof-entry > details.proof-entry-drawer").first
        await nojs_drawer.locator("> summary").click()
        assert await nojs_drawer.locator(".proof-details").is_visible()
        await nojs.goto(base_url + "/projects/oeis-a278847")
        assert await nojs.locator("#permSeqTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/oeis-a278847.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/oeis-a355350")
        assert await nojs.locator("#hannaStaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/oeis-a355350.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/non-nested-matching")
        assert await nojs.locator("#nnmArcSvg").is_visible()
        assert await nojs.locator('a[href="/assets/projects/non-nested-matching.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/karpov-karabekyan-scoring-range")
        assert await nojs.locator("#srStaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/karpov-karabekyan-scoring-range.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/oeis-a161800")
        assert await nojs.locator("#a161StaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/oeis-a161800.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/kalai-meagher-triangulations")
        assert await nojs.locator("#kmLeftSvg").is_visible()
        assert await nojs.locator("#kmRightSvg").is_visible()
        assert await nojs.locator("#kmStaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/kalai-meagher-triangulations.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/periodic-costas")
        assert await nojs.locator("#pcBoardSvg").is_visible()
        assert await nojs.locator("#pcDiffSvg").is_visible()
        assert await nojs.locator("#pcStaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/periodic-costas.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/cycles-weight-divisible-by-k")
        assert await nojs.locator("#cwMainSvg").is_visible()
        assert await nojs.locator("#cwSideSvg").is_visible()
        assert await nojs.locator("#cwStaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/cycles-weight-divisible-by-3.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/oeis-a289315")
        assert await nojs.locator("#a289LadderSvg").is_visible()
        assert await nojs.locator("#a289SeriesSvg").is_visible()
        assert await nojs.locator("#a289StaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/oeis-a289315.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/turning-codes-spanning-paths")
        assert await nojs.locator("#tcLeftSvg").is_visible()
        assert await nojs.locator("#tcRightSvg").is_visible()
        assert await nojs.locator("#tcStaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/turning-codes-spanning-paths.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/oeis-a377979")
        assert await nojs.locator("#a377RibbonSvg").is_visible()
        assert await nojs.locator("#a377DiscSvg").is_visible()
        assert await nojs.locator("#a377StaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/oeis-a377979.pdf"]').first.is_visible()
        await nojs.goto(base_url + "/projects/bipartite-strong-edge-ore")
        assert await nojs.locator("#bseLeftSvg").is_visible()
        assert await nojs.locator("#bseRightSvg").is_visible()
        assert await nojs.locator("#bseStaticTable").is_visible()
        assert await nojs.locator('a[href="/assets/projects/bipartite-strong-edge-ore.pdf"]').first.is_visible()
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
