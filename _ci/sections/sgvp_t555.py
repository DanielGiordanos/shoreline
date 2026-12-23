"""SGVP — the n555 build's own checks (Dec 22 2026): HIG Boxes, Collections, Column views. Assessment and Assets left out.
Card titles on the profiles and the Shadow schedule were in capitals (the Overview's weren't) and cards weren't named groups.
On Mentors a card was one button with Email, Phone, Schedule and Read bio inside it (hidden from VoiceOver); interns' cards
lifted and pointed though nothing opens; a reorder jumped."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
SLUGS = ['alexa-vander-ploeg', 'benjamin-kerns', 'jordan-hanson', 'kristi-wenger', 'marissa-peck', 'rachel-eberle', 'sarah-herron']
BOX = """(()=>[...document.querySelectorAll('.glass-card,.table-card,.card')].filter(c=>c.offsetParent).map(c=>{const t=document.getElementById(c.getAttribute('aria-labelledby')||'-'); const s=t&&getComputedStyle(t);
  return t&&c.contains(t)&&c.getAttribute('role')==='group'&&t.getAttribute('role')==='heading'&&s.textTransform==='none'&&s.fontSize==='13px'&&!/[.:]$/.test(t.textContent.trim())?'':c.className+' '+(t?t.textContent:'no title')}))()"""


async def page(br, path, user=INTERN):
    ctx, pg, errs = await new_page(br, user=user)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s555', title='n555 · SGVP · Boxes and Collections: cards have sentence-case titles and are named groups; Mentors’ cards open their buttons to VoiceOver, and a reorder slides',
         apps=['sgvp'], topics=['boxes', 'collections'], engines=('chromium', 'webkit'))
async def s_s555(br):
    errs, bad = [], []
    for path, n in [(f'sgvp/interns/{s}/', 7) for s in SLUGS] + [('sgvp/shadow-schedule/', 4)]:
        ctx, pg, e = await page(br, path)
        r = await pg.evaluate(BOX)
        if len(r) < n or any(r): bad.append((path, r))
        errs += e; await ctx.close()
    ok('Boxes · 7 profiles and the Shadow schedule: every card has a sentence-case heading and is a group named by it', not bad, bad)

    ctx, pg, e = await page(br, 'sgvp/mentors/')
    r = await pg.evaluate("""(()=>{const g=document.getElementById('pairsGrid'),c=[...document.querySelectorAll('.mentor-card')];
      return {nested:[...document.querySelectorAll('[role=button],[role=link],button,a')].filter(b=>b.querySelector('a[href],button,[role=button]')).length,
        roles:c.map(x=>x.getAttribute('role')+'|'+(x.getAttribute('aria-label')===x.querySelector('.mentor-name').textContent.trim())+'|'+x.hasAttribute('tabindex')).filter((v,i,a)=>a.indexOf(v)===i),
        list:[g.getAttribute('role'),[...g.children].filter(x=>x.getAttribute('role')==='listitem').length,g.children.length],
        intern:document.querySelector('.intern-card').getAttribute('aria-label')}})()""")
    ok('Collections · Mentors: a card is a named group, so its Email, Phone, Schedule and Read bio aren’t inside a button; the pairs are a list of 7',
       r == {'nested': 0, 'roles': ['group|true|false'], 'list': ['list', 7, 7], 'intern': 'Sarah Herron'}, r)
    await pg.locator('.intern-card').first.hover(); await pg.wait_for_timeout(400)
    h = await pg.evaluate("(()=>{const c=getComputedStyle(document.querySelector('.intern-card'));return [c.cursor,c.transform]})()")
    ok('Collections · an intern’s card doesn’t lift or point (nothing opens)', h[0] != 'pointer' and h[1] in ('none', 'matrix(1, 0, 0, 1, 0, 0)'), h)
    await pg.locator('.mentor-card .mentor-specialty').nth(1).click(); await pg.wait_for_timeout(500)
    o = await pg.evaluate("document.getElementById('drawer')?document.getElementById('drawer').classList.contains('open'):document.querySelector('.drawer').classList.contains('open')")
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)
    f = await pg.evaluate("[document.activeElement.className, (document.activeElement.closest('.pair-row')||{}).id===document.querySelectorAll('.pair-row')[1].id]")
    ok('Collections · a click anywhere on a mentor’s card still opens the bio, and closing it goes back to that pair', o and f == ['read-bio', True], (o, f))
    await pg.fill('#searchInput', 'zzz'); await pg.wait_for_timeout(300)
    z = await pg.evaluate("document.getElementById('pairsGrid').getAttribute('role')")
    ok('Collections · with no match there’s no empty list', z is None, z)
    errs += e; await ctx.close()

    MOVE = """(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)); enterEdit(); await W(300); const b=[...document.querySelectorAll('.pvx-mv-r')].filter(x=>x.offsetParent&&!x.disabled)[0];
      b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); b.click(); await W(40); return document.getAnimations().filter(a=>a.id==='pvxReorder').length})()"""
    ctx, pg, e = await page(br, 'sgvp/mentors/', ADMIN)
    n = await pg.evaluate(MOVE); ok('Collections · reordering slides the two pairs to their new places', n == 2, n)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/', ADMIN); await pg.emulate_media(reduced_motion='reduce')
    n = await pg.evaluate(MOVE); ok('Collections · with Reduce Motion nothing slides', n == 0, n)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
