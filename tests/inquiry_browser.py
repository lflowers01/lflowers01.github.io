"""Website interest form: success message, and the email fallback when sending fails. Needs scripts/serve.py on 49280."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

CHROME = Path(__file__).resolve().parents[1] / '.local/chrome-for-testing/chrome-win64/chrome.exe'


async def fill(page):
    await page.goto('http://127.0.0.1:49280/websites.html', wait_until='networkidle')
    await page.fill('input[name=name]', 'Ada')
    await page.fill('input[name=email]', 'ada@example.com')
    for name in ('writing', 'photos', 'maintenance'):
        await page.locator(f'input[name={name}]').first.check()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=str(CHROME) if CHROME.exists() else None)
        page = await browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.route('**/api/visits', lambda r: r.fulfill(json={'visits': 1}))
        # Missing required answers: nothing is sent.
        calls = []
        async def count(route):
            calls.append(1); await route.fulfill(json={'ok': True})
        await page.route('**/api/inquiry', count)
        await page.goto('http://127.0.0.1:49280/websites.html', wait_until='networkidle')
        await page.click('#inquiry-form button[type=submit]')
        assert not calls, 'incomplete form must not send'
        # Failure: answers offered as an email.
        await page.unroute('**/api/inquiry')
        await page.route('**/api/inquiry', lambda r: r.fulfill(status=503, json={'error': 'x'}))
        await fill(page)
        await page.click('#inquiry-form button[type=submit]')
        link = page.locator('#inquiry-status a')
        await link.wait_for()
        href = await link.get_attribute('href')
        assert href.startswith('mailto:lucas@lucasflowers.net') and 'Ada' in href and 'website' not in href.lower().split('body=')[1], href
        assert await page.locator('#inquiry-form button[type=submit]').is_enabled()
        # Success: one request, thank-you message.
        await page.unroute('**/api/inquiry')
        sent = []
        async def record(route):
            sent.append(route.request.post_data_json); await route.fulfill(json={'ok': True})
        await page.route('**/api/inquiry', record)
        await fill(page)
        await page.click('#inquiry-form button[type=submit]')
        await page.wait_for_function("document.getElementById('inquiry-status').textContent.includes('Thanks')")
        assert len(sent) == 1 and sent[0]['email'] == 'ada@example.com' and sent[0]['website'] == '', sent
        assert not errors, errors
        await browser.close()
    print('PASS: interest form validates, sends once, thanks on success, and offers a filled-in email on failure.')

asyncio.run(main())
