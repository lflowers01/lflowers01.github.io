"""Runtime checks for lazy 3D meshes, buffered portrait reveal, batched ambient canvas, and native sticky-note text."""
import asyncio
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]


async def run_checks(base: str):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        errors = []

        # 1. Mobile /websites (#hero-art display:none) must not eagerly compute 3D meshes on load.
        mobile = await browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        mobile.on("pageerror", lambda e: errors.append(str(e)))
        await mobile.add_init_script("""(() => {
            window.__hypotDuringObjects = 0;
            const origHypot = Math.hypot;
            let tracking = true;
            Math.hypot = function(...args) {
                if (tracking) window.__hypotDuringObjects++;
                return origHypot.apply(this, args);
            };
            document.addEventListener('DOMContentLoaded', () => { tracking = false; });
        })()""")
        await mobile.route("**/api/visits", lambda r: r.fulfill(json={"visits": 42}))
        await mobile.goto(base + "/websites", wait_until="networkidle")
        hypot_calls = await mobile.evaluate("window.__hypotDuringObjects")
        assert hypot_calls < 50, f"Expected lazy mesh init on mobile /websites, got {hypot_calls} Math.hypot calls"
        await mobile.close()

        # 2. Desktop /ai builds only the locked brain form and renders it onto the grid.
        desktop = await browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        desktop.on("pageerror", lambda e: errors.append(str(e)))
        await desktop.route("**/api/visits", lambda r: r.fulfill(json={"visits": 42}))
        flower_before_load = []
        desktop.on("request", lambda req: flower_before_load.append(req.url) if "flower-grow.gif" in req.url else None)
        await desktop.goto(base + "/about", wait_until="domcontentloaded")
        assert not flower_before_load, f"flower-grow.gif fetched before window load: {flower_before_load}"

        await desktop.goto(base + "/", wait_until="networkidle")
        await desktop.evaluate("document.fonts.ready")
        await desktop.wait_for_function("typeof photoDither !== 'undefined' && Boolean(photoDither)")

        # 3. Portrait mid-transition uses ImageData buffer compositing (0 per-cell drawImage calls).
        draw_image_calls = await desktop.evaluate("""() => {
            let calls = 0;
            const orig = photoContext.drawImage;
            photoContext.drawImage = function(...args) { calls++; return orig.apply(this, args); };
            try {
                photoHover = false;
                photoProgress = 0.55;
                drawPhoto();
            } finally {
                photoContext.drawImage = orig;
                photoProgress = 0;
                drawPhoto();
            }
            return calls;
        }""")
        assert draw_image_calls == 0, f"Expected 0 drawImage calls at progress=0.55, got {draw_image_calls}"

        # 4. Resting #ambient-art batches crosses into <= 2 stroke() calls per frame.
        stroke_calls = await desktop.evaluate("""() => {
            const amb = fields.find(f => f.ambient);
            amb.pointer = null; amb.pointerTarget = 0; amb.pointerStrength = 0;
            let strokes = 0;
            const orig = amb.ctx.stroke;
            amb.ctx.stroke = function(...args) { strokes++; return orig.apply(this, args); };
            try { amb.draw(performance.now()); } finally { amb.ctx.stroke = orig; }
            return strokes;
        }""")
        assert 1 <= stroke_calls <= 2, f"Expected 1-2 batched ambient stroke() calls, got {stroke_calls}"

        # 5. Sticky notes render native DOM glyphs directly (0 canvas bitmaps and 0 Range character layout calls).
        await desktop.locator("#note-board").scroll_into_view_if_needed()
        await desktop.wait_for_timeout(300)
        assert await desktop.locator("#note-board .handwriting-bitmap").count() == 0
        range_calls = await desktop.evaluate("""() => {
            const card = document.querySelector('#note-board .sticky');
            card.dispatchEvent(new PointerEvent('pointerenter'));
            let ranges = 0;
            const orig = document.createRange;
            document.createRange = function(...args) { ranges++; return orig.apply(this, args); };
            try {
                card.dispatchEvent(new PointerEvent('pointerleave'));
                card.dispatchEvent(new PointerEvent('pointerenter'));
            } finally {
                document.createRange = orig;
            }
            return ranges;
        }""")
        assert range_calls == 0, f"Expected 0 createRange calls on unchanged note hover, got {range_calls}"
        assert not errors, errors
        await browser.close()


def main():
    with tempfile.TemporaryDirectory() as tmp:
        db = Path(tmp) / "visits.sqlite3"
        proc = subprocess.Popen(
            [sys.executable, "scripts/serve.py", "--port", "49289", "--database", str(db)],
            cwd=str(ROOT),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        try:
            time.sleep(0.8)
            asyncio.run(run_checks("http://127.0.0.1:49289"))
            print("PASS: lazy meshes, buffered portrait reveal, batched ambient art, deferred flower GIF, and native sticky-note text.")
        finally:
            proc.terminate()
            proc.wait(timeout=5)


if __name__ == "__main__":
    main()
