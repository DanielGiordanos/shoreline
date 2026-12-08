"""n521 · Directory against the HIG: Search fields, Sidebars, Tab bars."""
from core import *
from helpers import *

U521 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir521(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U521, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


async def tap(pg, sel):
    # press the tab where it is on screen, as a person does (pg.click would first scroll it into view)
    b = await pg.locator(sel).bounding_box()
    await pg.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)


async def jump(pg, y):
    await pg.evaluate(f"document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,{y})"); await pg.wait_for_timeout(450)


SRCH = """(()=>{const i=document.getElementById('searchInput').getBoundingClientRect(),f=document.querySelector('.apple-search-wrap .fs-search');
  const at=document.elementFromPoint(i.left+i.width/2,i.top+i.height/2);
  return {top:Math.round(i.top),bottom:Math.round(i.bottom),stuck:f.classList.contains('n521-stuck'),hit:!!at&&(at===document.getElementById('searchInput')||f.contains(at))}})()"""


@section(id='t521', title='n521 · Directory: the search field stays above the list as it scrolls; each section keeps its place; on an iPhone the sections are a tab bar at the bottom',
         apps=['directory'], topics=['search-fields', 'sidebars', 'tab-bars'], engines=('chromium', 'webkit'))
async def s_t521(br):
    for vp, touch in (((1440, 900), False), ((820, 1180), True)):
        ctx, pg, errs = await dir521(br, vp=vp, touch=touch)
        a = await pg.evaluate(SRCH)
        await jump(pg, 2200)
        b = await pg.evaluate(SRCH)
        ok(f'{vp[0]} pt: 2,200 pt down the list the search field is still in view at the top and can be used (it had scrolled away)', not a['stuck'] and 0 <= b['top'] <= 40 and b['hit'] and b['stuck'], (a, b))
        await pg.click('#searchInput'); await pg.keyboard.type('galano'); await pg.wait_for_timeout(600)
        c = await pg.evaluate("[document.activeElement.id, document.querySelector('#empGrid .emp-card h3, #favGrid .emp-card h3')?.textContent]")
        ok(f'{vp[0]} pt: typing there searches the list below it', c[0] == 'searchInput' and c[1] == 'Heather Galano', c)
        await pg.fill('#searchInput', ''); await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(400)
        await jump(pg, 0)
        await until(pg, "!document.querySelector('.apple-search-wrap .fs-search').classList.contains('n521-stuck')", 2000)
        d = await pg.evaluate(SRCH)
        ok(f'{vp[0]} pt: at the top it sits in the page again, with no band behind it', not d['stuck'], d)

        # ── each section keeps its place ──
        await jump(pg, 2200)
        await tap(pg,'#viewTabOrg'); await pg.wait_for_timeout(900)
        y1 = await pg.evaluate("Math.round(scrollY)")
        await pg.evaluate("(()=>{const v=document.querySelector('#orgView .oc-viewport');v.scrollLeft=300;v.scrollTop=120})()")
        await jump(pg, 350)
        await tap(pg,'#viewTabDir'); await pg.wait_for_timeout(900)
        y2 = await pg.evaluate("Math.round(scrollY)")
        await tap(pg,'#viewTabOrg'); await pg.wait_for_timeout(900)
        y3 = await pg.evaluate("[Math.round(scrollY),Math.round(document.querySelector('#orgView .oc-viewport').scrollLeft),Math.round(document.querySelector('#orgView .oc-viewport').scrollTop)]")
        ok(f'{vp[0]} pt: Organization opens at its top; Directory comes back where it was (2,200 pt, it went to 400) and Organization too, chart and all',
           y1 == 0 and abs(y2 - 2200) <= 2 and abs(y3[0] - 350) <= 2 and y3[1] == 300 and y3[2] == 120, (y1, y2, y3))
        await tap(pg,'#viewTabOrg'); await pg.wait_for_timeout(500)
        ok(f'{vp[0]} pt: choosing the section you’re on takes it to its top', await pg.evaluate("Math.round(scrollY)") == 0, await pg.evaluate("Math.round(scrollY)"))
        await tap(pg,'#viewTabDir'); await pg.wait_for_timeout(600)
        ok(f'{vp[0]} pt: …which is remembered as its place', await pg.evaluate("Math.round(scrollY)") == 2200, await pg.evaluate("Math.round(scrollY)"))
        if not touch:
            # Esc with the shortcuts card over a profile closes only the card, however often it's opened (n520's promise;
            # the shared overlay layer sometimes took the profile for the top layer and closed it too)
            kept = []
            for w in (50, 150, 300, 50, 0, 150, 300, 50):
                await pg.evaluate("openDrawer(1)"); await until(pg, "document.getElementById('drawer').classList.contains('open')", 3000)
                await pg.wait_for_timeout(500); await pg.evaluate("document.activeElement.blur()")
                await pg.keyboard.press('?'); await pg.wait_for_timeout(w)
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
                kept.append(await pg.evaluate("[document.getElementById('shortcutsOverlay').classList.contains('show'),document.getElementById('drawer').classList.contains('open')]"))
                await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(500)
            ok(f'{vp[0]} pt: Esc with the shortcuts card over a profile closes only the card, every time (under load the profile closed too, about half the time)', all(k == [False, True] for k in kept), kept)
        ok(f'{vp[0]} pt: no page errors', not errs, errs)
        await ctx.close()

    # ── iPhone: the tab bar ──
    for dark in (True, False):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await dir521(br, vp=(390, 844), touch=True, dark=dark)
        TB = """(()=>{const s=document.getElementById('viewSeg'),r=s.getBoundingClientRect(),b=[...s.querySelectorAll('.seg-btn')];
          return {pos:getComputedStyle(s).position,top:Math.round(r.top),bottom:Math.round(r.bottom),w:Math.round(r.width),vh:innerHeight,
            stack:b.map(x=>{const i=x.querySelector('svg').getBoundingClientRect(),t=x.getBoundingClientRect();return Math.round(i.bottom)<=Math.round(t.top+t.height*0.65)}),
            h:b.map(x=>Math.round(x.getBoundingClientRect().height)),col:b.map(x=>getComputedStyle(x).color),sel:b.map(x=>x.getAttribute('aria-selected'))}})()"""
        t0 = await pg.evaluate(TB)
        ok(f'iPhone ({look}): Directory | Organization is a tab bar along the bottom, full width, symbol over label, 44 pt or more (it was a small control mid-page)',
           t0['pos'] == 'fixed' and t0['bottom'] == t0['vh'] and t0['w'] == 390 and all(t0['stack']) and min(t0['h']) >= 44, t0)
        ok(f'iPhone ({look}): the chosen tab has its own colour', t0['col'][0] != t0['col'][1] and t0['sel'] == ['true', 'false'], t0['col'])
        await jump(pg, 2400)
        t1 = await pg.evaluate(TB)
        ok(f'iPhone ({look}): it stays as the list scrolls, and so does the search field', t1['bottom'] == t1['vh'] and (await pg.evaluate(SRCH))['hit'], t1)
        await pg.tap('#viewTabOrg'); await pg.wait_for_timeout(900)
        ok(f'iPhone ({look}): tapping Organization opens it', await pg.evaluate("dirView") == 'org', None)
        await pg.tap('#viewTabDir'); await pg.wait_for_timeout(900)
        ok(f'iPhone ({look}): back on Directory, the list is where it was', abs(await pg.evaluate("Math.round(scrollY)") - 2400) <= 2, await pg.evaluate("Math.round(scrollY)"))
        await pg.tap('#searchInput'); await pg.wait_for_timeout(400)
        ok(f'iPhone ({look}): while typing, the tab bar steps aside for the keyboard', await pg.evaluate("!document.getElementById('viewSeg').getClientRects().length"), None)
        await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(300)
        ok(f'iPhone ({look}): and comes back after', await pg.evaluate("document.getElementById('viewSeg').getClientRects().length>0"), None)
        await pg.evaluate("showToast('Test message')"); await pg.wait_for_timeout(500)
        tb = await pg.evaluate("[Math.round(document.getElementById('toast').getBoundingClientRect().bottom),Math.round(document.getElementById('viewSeg').getBoundingClientRect().top)]")
        ok(f'iPhone ({look}): a message sits above the tab bar, not under it', tb[0] <= tb[1], tb)
        await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(700)
        cov = await pg.evaluate("(()=>{const t=document.getElementById('viewTabDir').getBoundingClientRect();const e=document.elementFromPoint(t.left+t.width/2,t.top+t.height/2);return !!e&&!!e.closest('#drawer')})()")
        ok(f'iPhone ({look}): an open profile covers the tab bar (a modal view may)', cov, None)
        ok(f'iPhone ({look}): no page errors', not errs, errs)
        await ctx.close()
