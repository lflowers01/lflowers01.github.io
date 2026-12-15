"""Study sculpture selection, fixed-grid decoding, drag/ripple and touch behavior."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:49280'
MONOTONE_ROUTES = ('/', '/home-study.html', '/websites', '/ai')
MONOTONE_THEMES = ('oled', 'forest')
FORBIDDEN_COPPER_STYLES = {
    '#b08e70',
    '#d3ac85',
    '#c87d55',
    'rgb(176,142,112)',
    'rgb(211,172,133)',
    'rgb(200,125,85)',
}


def _normalize_style(value: str) -> str:
    return ''.join(value.strip().lower().split())


async def assert_monotone_ascii(browser):
    page = await browser.new_page(viewport={'width': 1440, 'height': 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    await page.route('**/api/visits', lambda r: r.fulfill(json={'visits': 9}))
    try:
        for route in MONOTONE_ROUTES:
            await page.goto(BASE + route)
            await page.evaluate('document.fonts.ready')
            await page.wait_for_function(
                "() => { const f = typeof fields !== 'undefined' && fields.find(x => x.spins); "
                "return Boolean(f && f.objectGeometry && f.canvas.width > 0 && f.canvas.height > 0); }"
            )
            for theme in MONOTONE_THEMES:
                result = await page.evaluate('''(theme) => {
                  document.documentElement.dataset.theme = theme;
                  document.body.dataset.theme = theme;
                  if (typeof syncThemeColors === 'function') syncThemeColors();
                  const field = fields.find(f => f.spins);
                  const ctx = field.ctx;
                  const g = field.objectGeometry;
                  const prevEvents = field.events.slice();
                  const prevMarks = new Map(field.marks);
                  const prevActiveUntil = field.activeUntil;
                  const origFillText = ctx.fillText;
                  const origFill = ctx.fill;
                  const origStroke = ctx.stroke;
                  const styles = new Set();
                  try {
                    const now = performance.now();
                    field.pulse(g.cx, g.cy);
                    field.marks.set('10,10', { x: 10, y: 10, expires: now + 2000 });
                    field.events.push({ x: g.cx + 20, y: g.cy, time: now, type: 'scatter' });
                    ctx.fillText = function(...args) {
                      if (typeof this.fillStyle === 'string') styles.add(this.fillStyle);
                      return origFillText.apply(this, args);
                    };
                    ctx.fill = function(...args) {
                      if (typeof this.fillStyle === 'string') styles.add(this.fillStyle);
                      return origFill.apply(this, args);
                    };
                    ctx.stroke = function(...args) {
                      if (typeof this.strokeStyle === 'string') styles.add(this.strokeStyle);
                      return origStroke.apply(this, args);
                    };
                    field.draw(now + 60);
                    const { data } = ctx.getImageData(0, 0, field.canvas.width, field.canvas.height);
                    let litPixels = 0;
                    let orangePixels = 0;
                    for (let i = 0; i < data.length; i += 4) {
                      const r = data[i], gCh = data[i + 1], a = data[i + 3];
                      if (a >= 40) {
                        litPixels++;
                        if (r - gCh > 14) orangePixels++;
                      }
                    }
                    const computedCopper = getComputedStyle(document.body).getPropertyValue('--copper').trim();
                    return {
                      styles: [...styles],
                      litPixels,
                      orangePixels,
                      computedCopper,
                    };
                  } finally {
                    ctx.fillText = origFillText;
                    ctx.fill = origFill;
                    ctx.stroke = origStroke;
                    field.events = prevEvents;
                    field.marks = prevMarks;
                    field.activeUntil = prevActiveUntil;
                    field.draw(performance.now());
                  }
                }''', theme)
                styles = result['styles']
                assert styles, (route, theme, 'empty recorded style set')
                forbidden = set(FORBIDDEN_COPPER_STYLES)
                if result['computedCopper']:
                    forbidden.add(_normalize_style(result['computedCopper']))
                copper_hits = [s for s in styles if _normalize_style(s) in forbidden]
                assert not copper_hits, (route, theme, copper_hits, styles)
                assert result['litPixels'] > 200, (route, theme, result['litPixels'])
                assert result['orangePixels'] == 0, (route, theme, result['orangePixels'], result['litPixels'])
        assert not errors, errors
    finally:
        await page.close()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=str(ROOT/'.local/chrome-for-testing/chrome-win64/chrome.exe'),headless=True)
        signatures = set()
        for index in range(4):
            page = await browser.new_page(viewport={'width':1440,'height':1000})
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            await page.add_init_script(f'Math.random=()=>{(index+.1)/4}')
            await page.route('**/api/visits',lambda r:r.fulfill(json={'visits':9}))
            await page.goto(BASE+'/home-study.html')
            await page.evaluate('document.fonts.ready')
            await page.wait_for_timeout(250)
            assert await page.locator('#hero-art').get_attribute('data-object-form')==str(index)
            for width in [390,1440]:
                await page.set_viewport_size({'width':width,'height':1000})
                await page.wait_for_timeout(120)
                data=await page.evaluate('''()=>{
                  const f=fields.find(f=>f.spins),g=f.objectField(performance.now(),7),points=[];
                  for(let i=0;i<g.light.length;i++)if(g.light[i]>.1)points.push([i%g.cols,Math.floor(i/g.cols)]);
                  return {count:points.length,inside:points.every(([x,y])=>x>0&&x<g.cols-1&&y>0&&y<Math.floor(f.height/7)-1),signature:points.slice(0,150).join('|')};
                }''')
                assert data['count']>150 and data['inside'],(index,width,data['count'])
                if width==1440:signatures.add(data['signature'])
            await page.locator('#hero-art').screenshot(path=str(ROOT/f'.git/sculpture-{index}.png'))
            point=await page.evaluate('''()=>{const f=fields.find(f=>f.spins),r=f.canvas.getBoundingClientRect();return{x:r.left+f.objectGeometry.cx,y:r.top+f.objectGeometry.cy}}''')
            await page.mouse.click(point['x'],point['y'])
            assert await page.evaluate('!!fields.find(f=>f.spins).objectTransition')
            # Rapid center clicks do not restart the transition.
            start=await page.evaluate('fields.find(f=>f.spins).objectTransition.start')
            await page.mouse.click(point['x'],point['y'])
            assert await page.evaluate('fields.find(f=>f.spins).objectTransition.start')==start
            grid=await page.evaluate('''()=>{
              const f=fields.find(f=>f.spins),draw=f.ctx.fillText,calls=[];
              f.ctx.fillText=function(text,x,y){calls.push({text,x,y});return draw.call(this,text,x,y)};
              f.draw(f.objectTransition.start+400);f.ctx.fillText=draw;
              return {scrambled:calls.some(p=>'01<>/+=:*#%'.includes(p.text)),fixed:calls.every(p=>Math.abs((p.x-3.5)/7-Math.round((p.x-3.5)/7))<.001&&Math.abs((p.y-3.5)/7-Math.round((p.y-3.5)/7))<.001)};
            }''')
            assert grid['scrambled'] and grid['fixed'],grid
            await page.wait_for_function('!fields.find(f=>f.spins).objectTransition')
            selected=await page.locator('#hero-art').get_attribute('data-object-form')
            assert selected!=str(index)
            await page.mouse.move(point['x'],point['y']);await page.mouse.down();await page.mouse.move(point['x']+60,point['y']+25,steps=6);await page.mouse.up()
            assert await page.locator('#hero-art').get_attribute('data-object-form')==selected
            assert await page.evaluate('fields.find(f=>f.spins).objectRotation.yaw>.4')
            await page.evaluate('''()=>{const f=fields.find(f=>f.spins);f.pointer=null;f.events=[];}''')
            outer=await page.evaluate('''()=>{const f=fields.find(f=>f.spins),r=f.canvas.getBoundingClientRect(),g=f.objectGeometry;return{x:r.left+g.cx+g.size*.7,y:r.top+g.cy}}''')
            await page.mouse.click(outer['x'],outer['y'])
            assert await page.evaluate('fields.find(f=>f.spins).events.length>0')
            assert await page.locator('#hero-art').get_attribute('data-object-form')==selected
            await page.emulate_media(reduced_motion='reduce');await page.locator('#hero-art').press('Enter')
            assert await page.locator('#hero-art').get_attribute('data-object-form')!=selected
            assert not await page.evaluate('fields.find(f=>f.spins).objectTransition')
            await page.emulate_media(reduced_motion='no-preference')
            await page.locator('#hero-art').press('Enter')
            assert await page.evaluate('!!fields.find(f=>f.spins).objectTransition')
            await page.emulate_media(reduced_motion='reduce')
            await page.wait_for_function('!fields.find(f=>f.spins).objectTransition')
            assert not errors,errors
            await page.close()
            print(f'Form {index}: fits desktop/mobile, scrambles on-grid, resolves, drags and ripples.',flush=True)
        assert len(signatures)==4
        touch=await browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
        await touch.goto(BASE+'/home-study.html');await touch.wait_for_timeout(250)
        canvas=touch.locator('#hero-art');await canvas.scroll_into_view_if_needed()
        point=await touch.evaluate('''()=>{const f=fields.find(f=>f.spins),r=f.canvas.getBoundingClientRect();return{x:r.left+f.objectGeometry.cx,y:r.top+f.objectGeometry.cy}}''')
        old=await canvas.get_attribute('data-object-form');await touch.touchscreen.tap(point['x'],point['y'])
        assert await canvas.get_attribute('data-object-form')!=old
        await touch.goto(BASE+'/');assert await touch.evaluate('fields.find(f=>f.spins).multiForm===false')
        await touch.close()
        locked = await browser.new_page(viewport={'width':1440,'height':900}, reduced_motion='reduce')
        for route in ['/ai', '/websites']:
            await locked.goto(BASE+route)
            await locked.wait_for_function("fields.find(f=>f.spins).objectGeometry")
            point = await locked.evaluate('''()=>{
              const field=fields.find(f=>f.spins), rect=field.canvas.getBoundingClientRect(), g=field.objectGeometry;
              return {x:Math.round(rect.left+g.cx+g.size*.15),y:Math.round(rect.top+g.cy-g.size*.1)};
            }''')
            await locked.mouse.click(point['x'], point['y'])
            pulse = await locked.evaluate('''()=>{
              const field=fields.find(f=>f.spins), rect=field.canvas.getBoundingClientRect(), last=field.events.at(-1);
              return last && {x:rect.left+last.x,y:rect.top+last.y};
            }''')
            assert pulse == point, (route, point, pulse)
        await locked.close()
        await assert_monotone_ascii(browser)
        await browser.close()
        print('All four silhouettes differ; touch selection works; main homepage keeps its torus; locked artwork ripples at the click; ASCII art stays monotone across routes and themes.')


asyncio.run(main())
