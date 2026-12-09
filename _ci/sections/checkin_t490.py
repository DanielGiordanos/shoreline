"""Client Check-In — the n490 build's own checks (Dec 7 2026): HIG Sliders, Steppers, Text fields.
Only Breed had a Clear button; at 200 % text the two-column fields cut their hints mid-word ("e.g. Labrador Retr",
"name@example.co", "Seleccione el sex")."""
from core import *
from helpers import *

CLR = """(id)=>{const f=document.getElementById(id),b=f.parentElement.querySelector('.ci-fclear'),fr=f.getBoundingClientRect();if(!b)return {none:true,focus:document.activeElement.id,val:f.value};const r=b.getBoundingClientRect();
return {show:b.classList.contains('show')&&getComputedStyle(b).display!=='none',w:Math.round(r.width),h:Math.round(r.height),fh:Math.round(fr.height),name:b.getAttribute('aria-label'),
side:(r.left+r.width/2)>(fr.left+fr.width/2)?'end':'start',inside:r.top>=fr.top-1&&r.bottom<=fr.bottom+1,val:f.value,focus:document.activeElement.id,tab:b.tabIndex}}"""
CUT = """()=>{const c=document.createElement('canvas').getContext('2d');return [...document.querySelectorAll('.step.active input:not([type=hidden]):not([type=radio])')].filter(e=>e.getClientRects().length&&e.placeholder).filter(e=>{const cs=getComputedStyle(e);c.font=cs.fontStyle+' '+cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;return c.measureText(e.placeholder).width>e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)+1}).map(e=>e.id)}"""
COLS = "(()=>[...document.querySelectorAll('.step.active .grid')].map(g=>getComputedStyle(g).gridTemplateColumns.split(' ').length))()"


async def ci(br, path, big=False, lang=None, dark=True):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True, dark=dark)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
    if big: await pg.evaluate("document.documentElement.style.fontSize='200%';dispatchEvent(new Event('resize'))")
    if lang:
        await pg.locator('#langTrigger').tap(); await pg.wait_for_timeout(300); await pg.locator(f'.lang-option[data-lang="{lang}"]').tap(); await pg.wait_for_timeout(400)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


async def tapc(pg, id):
    bb = await pg.evaluate("(id)=>{const r=document.getElementById(id).parentElement.querySelector('.ci-fclear').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}", id)
    await pg.touchscreen.tap(bb[0], bb[1]); await pg.wait_for_timeout(350)


@section(id='c490', title='n490 · Check-In · Text fields: Clear buttons while editing name, phone and email; hints read in full at large text',
         apps=['checkin'], topics=['text-fields', 'touch', 'text-size'], engines=('chromium', 'webkit'))
async def s_c490(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path)
        empty = await pg.evaluate(CLR, 'petName')
        await pg.locator('#petName').tap(); await pg.keyboard.type('Lunaa'); await pg.wait_for_timeout(250)
        typed = await pg.evaluate(CLR, 'petName')
        ok(f'Text fields · {path}: Pet’s name shows a Clear button at its trailing end while edited with text (it had none): 44 pt, inside the field, “Clear: Pet’s name”, out of the Tab order',
           not empty.get('none') and not empty['show'] and typed['show'] and typed['side'] == 'end' and typed['w'] >= 44 and typed['h'] >= 44 and typed['inside'] and typed['name'] == 'Clear: Pet’s name' and typed['tab'] == -1, [empty, typed])
        await tapc(pg, 'petName')
        after = await pg.evaluate(CLR, 'petName')
        ok(f'Text fields · {path}: tapping it empties the field and keeps the keyboard there', after['val'] == '' and after['focus'] == 'petName' and not after['show'], after)
        await pg.keyboard.type('Luna'); await pg.locator('#species').tap(); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape')
        away = await pg.evaluate(CLR, 'petName')
        ok(f'Text fields · {path}: it hides once the owner moves on (shown while editing, as on iOS)', not away['show'] and away['val'] == 'Luna', away)
        cols = await pg.evaluate(COLS)
        ok(f'Text fields · {path}: at the usual text size the fields stay two to a row', cols and cols[0] == 2, cols)
        await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(300)
        res = []
        for fid, txt in (('first', 'Alexx'), ('last', 'Riveraa'), ('phone', '2035550134'), ('email', 'alex.rivera@gmial.com')):
            await pg.locator('#' + fid).tap(); await pg.keyboard.type(txt); await pg.wait_for_timeout(200)
            s = await pg.evaluate(CLR, fid); await tapc(pg, fid); a = await pg.evaluate(CLR, fid)
            res.append([fid, s['show'], a['val'], a['focus']])
        ok(f'Text fields · {path}: First name, Last name, Phone and Email each clear with one tap and keep focus', all(r[1] and r[2] == '' and r[3] == r[0] for r in res), res)
        errs += e; await ctx.close()
        # Spanish names; Arabic side
        ctx, pg, e = await ci(br, path, lang='Español')
        await pg.locator('#petName').tap(); await pg.keyboard.type('Luna'); await pg.wait_for_timeout(200)
        s = await pg.evaluate(CLR, 'petName')
        ok(f'Text fields · {path}: in Spanish it’s named “Borrar: Nombre de su mascota”', s['name'] == 'Borrar: Nombre de su mascota', s)
        errs += e; await ctx.close()
        ctx, pg, e = await ci(br, path, lang='العربية', dark=False)
        await pg.locator('#petName').tap(); await pg.keyboard.type('Luna'); await pg.wait_for_timeout(200)
        s = await pg.evaluate(CLR, 'petName')
        ok(f'Text fields · {path}: in Arabic it sits at the left, the trailing end', s['show'] and s['side'] == 'start' and s['inside'], s)
        errs += e; await ctx.close()
        # 200 % text
        ctx, pg, e = await ci(br, path, big=True, lang='Español')
        c1 = await pg.evaluate(CUT); k1 = await pg.evaluate(COLS)
        await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(500)
        c2 = await pg.evaluate(CUT)
        ok(f'Text fields · {path}: at 200 % in Spanish no hint is cut on steps 1 and 2: the rows that can\'t fit two fields hold one (“Seleccione la espe”, “p. ej., Labrador Re”, “name@example.co” before)',
           not c1 and not c2 and k1 and k1[0] == 1, [c1, k1, c2])
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
