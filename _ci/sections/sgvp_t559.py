"""SGVP — the n559 build's own checks (Dec 22 2026): HIG Dock menus, Edit menus, Home Screen quick actions, Menus. The app's icon
had no actions of its own."""
import json, os
from core import *
from helpers import *
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'


async def page(br, path, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=INTERN, vp=vp, dark=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(3000)
    return ctx, pg, errs


@section(id='s559', title='n559 · SGVP · the app icon’s actions; selected text keeps the browser’s menu; menus follow the keyboard',
         apps=['sgvp'], topics=['menus', 'shortcuts'], engines=('chromium', 'webkit'))
async def s_s559(br):
    site, errs = os.environ['PVX_SITE'], []
    m = json.load(open(os.path.join(site, 'sgvp/manifest.webmanifest'))); sc = m.get('shortcuts', [])
    ok('Dock and quick actions · four, each inside SGVP, with a 96 pt symbol that exists; they reuse the open window', [x['name'] for x in sc] == ['Rotation plan', 'Ask a question', 'Mentors', 'Shadow schedule'] and all(x['url'].startswith('/sgvp/') and os.path.exists(site + x['icons'][0]['src']) for x in sc) and m['launch_handler']['client_mode'][0] == 'navigate-existing', sc)
    for vp in ((1440, 900), (390, 844)):
        for h, i in (('ask', 'pvxAskIn'), ('plan', 'pvxPlanScroll')):
            ctx, pg, e = await page(br, f'sgvp/#{h}', vp)
            r = await pg.evaluate("(()=>{const a=document.activeElement,b=a.getBoundingClientRect();return [a.id,location.hash,b.top>=0&&b.top<innerHeight]})()")
            ok(f'Quick actions · #{h} at {vp[0]}: lands on it with the focus there, and tidies the address', r == [i, '', True], r)
            errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/')
    await pg.evaluate("location.hash='#ask'"); await pg.wait_for_timeout(400)
    ok('Quick actions · it works in a window that’s already open', await pg.evaluate("document.activeElement.id") == 'pvxAskIn')
    b = pg.locator('#pvxCalBtn'); await b.focus(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    seen = []
    for k in ('End', 'ArrowDown', 'ArrowUp', 'Home'):
        await pg.keyboard.press(k); seen.append(await pg.evaluate("document.activeElement.textContent.trim()"))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    r = await pg.evaluate("[document.activeElement.id,document.getElementById('pvxCalBtn').getAttribute('aria-expanded')]")
    ok('Menus · Add to calendar: End, Home and the arrows move through it and wrap; Esc closes it and goes back to the button', seen == ['Copy link', 'Apple Calendar', 'Copy link', 'Apple Calendar'] and r == ['pvxCalBtn', 'false'], [seen, r])
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/')
    b = await pg.locator('#pair-HG .mentor-certs').bounding_box()
    await pg.mouse.move(b['x'] + 1, b['y'] + b['height'] / 2); await pg.mouse.down(); await pg.mouse.move(b['x'] + 70, b['y'] + b['height'] / 2, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(400)
    r = await pg.evaluate("[String(getSelection()).length>3,document.getElementById('drawer').classList.contains('open')]")
    p = await pg.evaluate("(()=>{const e=new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:300,clientY:300});document.querySelector('#pair-HG .mentor-certs').dispatchEvent(e);return [e.defaultPrevented,document.querySelectorAll('.pvx-cx').length]})()")
    ok('Edit menus · text on a mentor’s card can be selected without opening the biography, and keeps the browser’s own menu (Copy, Look Up)', r == [True, False] and p == [False, 0], [r, p])
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
