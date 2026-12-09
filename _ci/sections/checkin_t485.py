"""Client Check-In — the n485 build's own checks (Dec 6 2026): HIG Token fields, Action sheets, Alerts.
Escape did nothing on "Still checking in?"; at large text on a phone held sideways the urgent alert ran off the screen and
couldn't scroll, so "I notified reception" couldn't be reached; the privacy alert's buttons broke ragged; both alerts were left to right in Arabic; and the English
banner and alert used two wordings."""
from core import *
from helpers import *

BOX = """(sel)=>{const b=document.querySelector(sel),r=b.getBoundingClientRect(),s=getComputedStyle(b);
return {top:Math.round(r.top),bottom:Math.round(r.bottom),vh:innerHeight,sh:b.scrollHeight,ch:b.clientHeight,ov:s.overflowY,
btns:[...b.querySelectorAll('button')].map(x=>{const q=x.getBoundingClientRect();return {id:x.id,l:Math.round(q.left),r:Math.round(q.right),t:Math.round(q.top),w:Math.round(q.width)}})}}"""
IDLE = "[document.getElementById('ciIdle').classList.contains('show'), document.querySelector('.shell').hasAttribute('inert'), document.activeElement.id, document.getElementById('petName').value]"


async def ci(br, path, vp=(820, 1180), big=False, idle=1200, touch=False, dark=True):
    ctx, pg, errs = await new_page(br, vp=vp, touch=touch, dark=dark)
    await ctx.add_init_script(f"window.__ciIdleMs=[{idle},9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(900)
    if big: await pg.add_style_tag(content='html{font-size:200%!important}')
    return ctx, pg, errs


async def ask(pg):
    await pg.fill('#petName', 'Luna'); await pg.locator('#petName').focus()
    await pg.wait_for_function("document.getElementById('ciIdle').classList.contains('show')", timeout=6000)
    await pg.evaluate("window.__ciIdleMs=[9e9,9e9,9e9]"); await pg.wait_for_timeout(150)


async def urgent(pg):
    await pg.evaluate("document.getElementById('ciIdle').classList.remove('show');document.querySelector('.shell').removeAttribute('inert');window.__ciIdleMs=[9e9,9e9,9e9];current=3;update()")
    await pg.wait_for_timeout(300)
    await pg.fill('#reason', 'He collapsed and is not breathing'); await pg.locator('#reason').blur()
    await pg.wait_for_function("document.getElementById('urgentInterrupt').classList.contains('show')", timeout=4000); await pg.wait_for_timeout(250)


@section(id='c485', title='n485 · Check-In · Alerts: Escape answers “Still checking in?”; both alerts fit and scroll at any text size; one wording for the urgent notice',
         apps=['checkin'], topics=['alerts', 'keyboard', 'text-size'], engines=('chromium', 'webkit'))
async def s_c485(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        # Escape and Command-period press Continue
        ctx, pg, e = await ci(br, path)
        await ask(pg)
        shown = await pg.evaluate(IDLE)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
        esc = await pg.evaluate(IDLE)
        ok(f'Alerts · {path}: Escape on “Still checking in?” presses Continue: the alert closes, the form comes back with what was typed, focus where it was (Escape did nothing)',
           shown[0] and shown[1] and esc == [False, False, 'petName', 'Luna'], [shown, esc])
        await pg.evaluate("window.__ciIdleMs=[600,9e9,9e9]"); await pg.keyboard.type('x'); await pg.wait_for_function("document.getElementById('ciIdle').classList.contains('show')", timeout=6000)
        await pg.evaluate("window.__ciIdleMs=[9e9,9e9,9e9]"); await pg.keyboard.press('Meta+Period'); await pg.wait_for_timeout(250)
        cmd = await pg.evaluate(IDLE)
        ok(f'Alerts · {path}: Command-period on an iPad keyboard does the same', cmd[:3] == [False, False, 'petName'] and cmd[3] == 'Lunax', cmd)
        # the iPad alert's buttons share the row; Continue trailing
        await pg.evaluate("window.__ciIdleMs=[600,9e9,9e9]"); await pg.keyboard.type('y'); await pg.wait_for_function("document.getElementById('ciIdle').classList.contains('show')", timeout=6000)
        await pg.evaluate("window.__ciIdleMs=[9e9,9e9,9e9]")
        row = await pg.evaluate(BOX, '.ci-idle-box'); a, b = row['btns']
        ok(f'Alerts · {path}: on the iPad the two buttons share the row equally, Start over leading and Continue trailing',
           a['id'] == 'ciIdleOver' and b['id'] == 'ciIdleGo' and a['t'] == b['t'] and abs(a['w'] - b['w']) <= 2 and b['l'] > a['r'] and a['w'] > 150, row)
        # Escape doesn't close the urgent alert: it must be tapped
        await urgent(pg)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        u = await pg.evaluate("[document.getElementById('urgentInterrupt').classList.contains('show'), document.getElementById('urgentTitle').textContent, document.getElementById('interruptTitle').textContent]")
        ok(f'Alerts · {path}: the urgent alert stays until “I notified reception” is pressed (Escape and Return don’t hide it), and the banner uses its wording, “Please notify reception now”',
           u[0] and u[1] == u[2] == 'Please notify reception now', u)
        await pg.click('#langTrigger', force=True)
        await pg.evaluate("document.getElementById('urgentAck').click()"); await pg.wait_for_timeout(200)
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
        es = await pg.evaluate("[document.getElementById('urgentTitle').textContent, document.getElementById('interruptTitle').textContent]")
        ok(f'Alerts · {path}: in Spanish the banner and the alert match too', es[0] == es[1] == 'Avise a recepción ahora', es)
        errs += e; await ctx.close()
        # Arabic: right to left, Continue trailing (on the left)
        ctx, pg, e = await ci(br, path, idle=9e9)
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="العربية"]'); await pg.wait_for_timeout(400)
        await pg.evaluate("window.__ciIdleMs=[600,9e9,9e9]"); await ask(pg)
        ar = await pg.evaluate("(()=>{const b=document.querySelector('.ci-idle-box'),o=document.getElementById('ciIdleOver').getBoundingClientRect(),g=document.getElementById('ciIdleGo').getBoundingClientRect();return {dir:getComputedStyle(b).direction,align:getComputedStyle(document.getElementById('ciIdleP')).textAlign,goLeft:g.right<=o.left,urg:getComputedStyle(document.querySelector('.urgent-modal')).direction}})()")
        ok(f'Alerts · {path}: in Arabic both alerts read right to left, with Continue on the trailing side, the left (they were laid out left to right)',
           ar['dir'] == 'rtl' and ar['align'] in ('right', 'start') and ar['goLeft'] and ar['urg'] == 'rtl', ar)
        errs += e; await ctx.close()
        # large text, phone upright: the buttons stack at full width, Continue at the bottom
        ctx, pg, e = await ci(br, path, vp=(375, 667), big=True, touch=True, dark=False)
        await ask(pg)
        st = await pg.evaluate(BOX, '.ci-idle-box'); a, b = st['btns']
        ok(f'Alerts · {path}: at large text the buttons stack, each the full width, Continue at the bottom (they broke ragged at the right)',
           b['t'] > a['t'] and a['l'] == b['l'] and abs(a['w'] - b['w']) <= 1 and a['w'] > 250, st)
        errs += e; await ctx.close()
        # large text, phone sideways: both alerts stay on screen and scroll; the urgent button can be reached and pressed
        ctx, pg, e = await ci(br, path, vp=(568, 320), big=True, touch=True, dark=False)
        await ask(pg)
        i = await pg.evaluate(BOX, '.ci-idle-box')
        ok(f'Alerts · {path}: at large text on a phone held sideways “Still checking in?” stays inside the screen', i['top'] >= 0 and i['bottom'] <= i['vh'], i)
        await urgent(pg)
        u = await pg.evaluate(BOX, '.urgent-modal')
        ok(f'Alerts · {path}: … and the urgent alert stays inside the screen, scrolling inside when taller (it ran off both edges, with no way to scroll)',
           u['top'] >= 0 and u['bottom'] <= u['vh'] and u['ov'] in ('auto', 'scroll'), u)
        await pg.locator('#urgentAck').scroll_into_view_if_needed(); await pg.wait_for_timeout(200)
        bb = await pg.locator('#urgentAck').bounding_box()
        inside = bb and bb['y'] >= 0 and bb['y'] + bb['height'] <= 320
        if inside: await pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(300)
        gone = await pg.evaluate("!document.getElementById('urgentInterrupt').classList.contains('show')")
        ok(f'Alerts · {path}: … so “I notified reception” can be scrolled to and tapped', inside and gone, [bb, gone])
        errs += e; await ctx.close()
    ok('no page errors', not errs, errs)
