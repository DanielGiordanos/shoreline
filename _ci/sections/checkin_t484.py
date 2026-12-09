"""Client Check-In — the n484 build's own checks (Dec 6 2026): HIG Search fields, Sidebars, Tab bars.
Breed, the form's one search field, looked like the text fields beside it: no Search icon and no Clear button, so changing a
typed breed on the iPad meant deleting it a letter at a time."""
from core import *
from helpers import *

ST = """()=>{const i=document.getElementById('breed'),b=document.querySelector('.ci-clear'),s=getComputedStyle(i),r=b?b.getBoundingClientRect():null,ir=i.getBoundingClientRect();
return {icon:s.backgroundImage.includes('svg'),pos:s.backgroundPosition,clear:!!b&&b.classList.contains('show')&&getComputedStyle(b).display!=='none',
name:b&&b.getAttribute('aria-label'),w:r&&Math.round(r.width),h:r&&Math.round(r.height),side:r?(r.left-ir.left>ir.width/2?'end':'start'):null,
val:i.value,focus:document.activeElement.id,open:document.getElementById('breedPanel').classList.contains('open'),n:document.querySelectorAll('#breedPanel .bc-opt').length}}"""


async def ci(br, path='checkin/', touch=True, dark=True):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=touch, dark=dark)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def species(pg, i, touch=True):
    if touch:
        await pg.tap('#species'); await pg.wait_for_timeout(350)
        bb = await pg.locator('#speciesPanel .bc-opt').nth(i).bounding_box()
        await pg.touchscreen.tap(bb['x'] + 30, bb['y'] + bb['height'] / 2)
    else:
        await pg.click('#species'); await pg.wait_for_timeout(300); await pg.locator('#speciesPanel .bc-opt').nth(i).click()
    await pg.wait_for_timeout(450)


@section(id='c484', title='n484 · Check-In · Search fields, Sidebars, Tab bars: Breed shows a Search icon and, with text, a Clear button that empties it and keeps the keyboard',
         apps=['checkin'], topics=['search-fields', 'touch'], engines=('chromium', 'webkit'))
async def s_c484(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path)
        empty = await pg.evaluate(ST)
        await species(pg, 0)
        await pg.keyboard.type('golden'); await pg.wait_for_timeout(400)
        typed = await pg.evaluate(ST)
        ok(f'Search fields · {path}: Breed shows a Search icon at its leading edge, and a Clear button only while it has text (it had neither)',
           empty['icon'] and empty['pos'].startswith('13px') and not empty['clear'] and typed['icon'] and typed['clear'] and typed['side'] == 'end', [empty, typed])
        ok(f'Search fields · {path}: the Clear button is 44 pt on touch and named “Clear breed” for VoiceOver', (typed['w'] or 0) >= 44 and (typed['h'] or 0) >= 44 and typed['name'] == 'Clear breed', typed)
        bb = await pg.locator('.ci-clear').bounding_box()
        await pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(450)
        after = await pg.evaluate(ST)
        ok(f'Search fields · {path}: tapping Clear empties Breed, keeps focus there (the keyboard stays) and shows the full list again',
           after['val'] == '' and after['focus'] == 'breed' and after['open'] and after['n'] > 20 and not after['clear'], after)
        # a chosen breed can be cleared too, and the choice is forgotten
        await pg.keyboard.type('lab'); await pg.wait_for_timeout(300); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        chosen = await pg.evaluate("[document.getElementById('breed').value, document.querySelector('.ci-clear').classList.contains('show')]")
        await pg.locator('.ci-clear').click(); await pg.wait_for_timeout(300)
        gone = await pg.evaluate("[document.getElementById('breed').value, breedCanonicalId]")
        ok(f'Search fields · {path}: a breed chosen from the list shows Clear too, and clearing forgets it', chosen[0] and chosen[1] and gone == ['', ''], [chosen, gone])
        # Other: a plain text field
        await pg.mouse.click(5, 1100); await species(pg, 2)
        await pg.fill('#breed', 'Rabbit'); await pg.wait_for_timeout(300)
        o = await pg.evaluate(ST)
        ok(f'Search fields · {path}: with Other, “Kind of animal” has no Search icon (it isn’t a search) but keeps Clear, named “Clear”', not o['icon'] and o['clear'] and o['name'] == 'Clear', o)
        # Spanish and Arabic
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
        await species(pg, 0); await pg.fill('#breed', 'pastor'); await pg.wait_for_timeout(300)
        es = await pg.evaluate(ST)
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="العربية"]'); await pg.wait_for_timeout(400)
        ar = await pg.evaluate(ST)
        ok(f'Search fields · {path}: in Spanish Clear is “Borrar la raza”; in Arabic the icon and Clear swap sides',
           es['name'] == 'Borrar la raza' and ar['side'] == 'start' and ar['pos'].startswith('calc(100%') and ar['name'] == 'مسح السلالة', [es, ar])
        errs += e; await ctx.close()
        # with a mouse, Clear works and focus stays in the field
        ctx, pg, e = await ci(br, path, touch=False, dark=False)
        await species(pg, 1, touch=False); await pg.fill('#breed', 'siam'); await pg.wait_for_timeout(300)
        stroke = await pg.evaluate("getComputedStyle(document.querySelector('.ci-clear svg path')).stroke")
        await pg.click('.ci-clear'); await pg.wait_for_timeout(300)
        m = await pg.evaluate(ST)
        ok(f'Search fields · {path}: with a mouse in light, Clear (a white ✕) empties the field and focus stays in it', m['val'] == '' and m['focus'] == 'breed' and stroke in ('rgb(255, 255, 255)', '#ffffff', '#FFFFFF'), [m, stroke])
        errs += e; await ctx.close()
    ok('No page errors (n484)', not errs, errs)
