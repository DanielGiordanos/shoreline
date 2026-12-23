"""SGVP — the n563 build's own checks (Dec 22 2026): HIG Page controls, Panels, Popovers, Scroll views. The page moved behind an
open sheet, an intern's rotations sat in a scroller inside the page with the current one cut, tables that scroll sideways
showed no sign of it, and hover cards repeated what was beside them for a mouse only."""
from core import *
from helpers import *
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
KRISTI = '{"uid":"u7","email":"kristi.wenger@vca.com","displayName":"Kristi Wenger"}'
ME = 'sgvp/interns/kristi-wenger/'
REQ = "(()=>{toSaveAll([{id:'t1',requestType:'Vacation',status:'Pending',startDate:'2027-02-08',endDate:'2027-02-12',reason:'Family visit',submittedAt:'2026-12-20T10:00',internFacingNote:'We will confirm by Friday',adminNote:'ZZINTERNAL'}]);renderTimeOff();document.getElementById('toPill').scrollIntoView({block:'center',behavior:'instant'})})()"


async def page(br, path, user, vp=(1440, 900), touch=False):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=True, touch=touch)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s563', title='n563 · SGVP · Scroll views: a sheet holds the page still, nothing scrolls inside the page, edges show there’s more; Popovers: time-off details by click, key or tap',
         apps=['sgvp'], topics=['scroll views', 'popovers'], engines=('chromium', 'webkit'))
async def s_s563(br):
    errs, bad = [], []
    for path, op, sc in (('sgvp/', "openSvcDrawer('em2')", '#svcDrawerBody'), ('sgvp/mentors/', "document.querySelector('.read-bio').click()", '#drawerBody'), (ME, 'fxOpen(null)', ''), (ME, 'openMentorBio()', ''), (ME + 'curriculum/', "openSvcDrawer('em2')", '#svcDrawerBody')):
        ctx, pg, e = await page(br, path, ADMIN, (390, 844)); await pg.evaluate("scrollTo({top:300,behavior:'instant'})"); await pg.wait_for_timeout(200)
        await pg.evaluate(op); await pg.wait_for_timeout(900); y = await pg.evaluate('scrollY')
        await pg.mouse.move(195, 600)
        for _ in range(6): await pg.mouse.wheel(0, 600); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(400); t = [await pg.evaluate('scrollY') - y]
        if sc:
            t.append(await pg.evaluate(f"(()=>{{const e=document.querySelector('{sc}');const r=e.scrollTop>50&&!e.classList.contains('pvx-more-d');e.scrollTop=0;return r}})()")); await pg.wait_for_timeout(200)
            t.append(await pg.evaluate(f"document.querySelector('{sc}').classList.contains('pvx-more-d')")); await pg.keyboard.press('PageDown'); await pg.wait_for_timeout(400)
            t.append(await pg.evaluate(f"[document.querySelector('{sc}').scrollTop>50,scrollY-{y}]"))
        if t not in ([0], [0, True, True, [True, 0]]): bad.append((path, op, t))
        errs += e; await ctx.close()
    ok('Scroll views · with a sheet open the page behind stays put, to the wheel and Page Down; the sheet scrolls, and its bottom edge fades while there’s more', not bad, bad)
    ctx, pg, e = await page(br, 'sgvp/mentors/', ADMIN); await pg.evaluate("scrollTo({top:200,behavior:'instant'});document.querySelector('.read-bio').click()"); await pg.wait_for_timeout(900); y = await pg.evaluate('scrollY')
    b = await pg.evaluate("(()=>{const r=document.querySelector('#drawerBody').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); await pg.mouse.move(*b)
    for _ in range(8): await pg.mouse.wheel(0, 500); await pg.wait_for_timeout(60)
    await pg.wait_for_timeout(300); y1 = await pg.evaluate('scrollY'); await pg.mouse.move(300, 600); await pg.mouse.wheel(0, 200); await pg.wait_for_timeout(500); y2 = await pg.evaluate('scrollY')
    ok('Scroll views · on a wide window the pane keeps its own scroll, and the page beside it still scrolls', y1 == y and y2 > y, [y, y1, y2]); errs += e; await ctx.close()
    bad = []
    for vp, cols in (((1440, 900), 2), ((390, 844), 1)):
        ctx, pg, e = await page(br, ME, KRISTI, vp)
        t = await pg.evaluate("(()=>{const b=document.querySelector('#timelineContainer'),i=[...b.querySelectorAll('.timeline-item')],r=b.getBoundingClientRect();return [getComputedStyle(b).overflowY,b.scrollHeight<=b.clientHeight+6,i.length>=8&&i.every(x=>{const q=x.querySelector('.tl-badge').getBoundingClientRect();return q.height>0&&q.bottom<=r.bottom+2}),new Set(i.map(x=>Math.round(x.getBoundingClientRect().left))).size,document.documentElement.scrollWidth<=innerWidth,getComputedStyle(i[0].querySelector('.tl-dot'),'::after').webkitMaskImage]})()")
        if t != ['visible', True, True, cols, True, 'none']: bad.append((vp, t))
        errs += e; await ctx.close()
    ok('Scroll views · an intern’s profile shows every rotation whole, in two columns or one on iPhone; finished ones have a whole check', not bad, bad)
    ctx, pg, e = await page(br, 'sgvp/shadow-schedule/', KRISTI, (390, 844))
    t = await pg.evaluate("(async()=>{const w=[...document.querySelectorAll('.tbl-wrap')].filter(e=>e.offsetWidth),a=w.map(e=>[e.tabIndex,e.getAttribute('role'),e.getAttribute('aria-label').length>5&&e.getAttribute('aria-label')!=='Table',e.classList.contains('pvx-more-r')]);w[0].scrollLeft=9999;const s=document.querySelector('#pvxSubnav .switcher'),m=s.className;await new Promise(r=>setTimeout(r,300));return [a,w[0].classList.contains('pvx-more-r'),w[0].classList.contains('pvx-more-l'),new Set(w.map(e=>e.getAttribute('aria-label'))).size===w.length,/pvx-more-[lr]/.test(m)]})()")
    ok('Scroll views · the Shadow schedule’s tables on iPhone fade where there’s more, take the keyboard’s focus and have names; so does the section bar', t == [[[0, 'region', True, True]] * 2, False, True, True, True], t); errs += e; await ctx.close()
    ctx, pg, e = await page(br, ME, KRISTI); await pg.hover('.prog-ring'); await pg.wait_for_timeout(900); none = await pg.evaluate("!document.querySelector('.ap-pop')")
    await pg.mouse.move(2, 2); await pg.evaluate(REQ); await pg.wait_for_timeout(300)
    S = "(()=>{const p=document.querySelector('.to-pop.show'),b=document.getElementById('toPill');return p?[b.getAttribute('aria-expanded'),/Family visit/.test(p.textContent)&&!/ZZINTERNAL/.test(p.innerHTML),Math.round(p.getBoundingClientRect().top-b.getBoundingClientRect().bottom)]:b.getAttribute('aria-expanded')})()"
    await pg.focus('#toPill'); await pg.wait_for_timeout(700); r = [await pg.evaluate(S)]
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300); r.append(await pg.evaluate(S)); await pg.evaluate("scrollBy({top:60,behavior:'instant'})"); await pg.wait_for_timeout(300); r.append(await pg.evaluate(S))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); r.append([await pg.evaluate(S), await pg.evaluate("document.activeElement.id")])
    await pg.click('#toPill'); await pg.mouse.move(2, 2); await pg.wait_for_timeout(300); r.append(await pg.evaluate(S)); await pg.mouse.click(700, 60); await pg.wait_for_timeout(300); r.append(await pg.evaluate(S))
    op = ['true', True, 9]
    ok('Popovers · nothing repeats itself on hover; a pending request’s details open with a click or Return, stay beside the button as the page scrolls, and close with Esc or a click outside', none and r == ['false', op, op, ['false', 'toPill'], op, 'false'], [none, r]); errs += e; await ctx.close()
    ctx, pg, e = await page(br, ME, KRISTI, (390, 844), True); await pg.evaluate(REQ); await pg.wait_for_timeout(300); await pg.tap('#toPill'); await pg.wait_for_timeout(600)
    r = [await pg.evaluate("(()=>{const p=document.querySelector('.to-pop.show').getBoundingClientRect(),d=document.activeElement;return [p.left,p.right,Math.round(p.bottom),d.textContent,d.offsetHeight>=44,getComputedStyle(document.documentElement).overflowY]})()")]
    await pg.tap('.pvx-tp-done'); await pg.wait_for_timeout(300); r.append(await pg.evaluate(S)); await pg.tap('#toPill'); await pg.wait_for_timeout(400); await pg.touchscreen.tap(195, 120); await pg.wait_for_timeout(400); r.append(await pg.evaluate(S))
    ok('Popovers · on iPhone it’s a sheet from the bottom with Done; a tap outside closes it too', r == [[0, 390, 844, 'Done', True, 'hidden'], 'false', 'false'], r)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
