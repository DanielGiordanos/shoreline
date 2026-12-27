"""n624 · Grid against the HIG: Scroll views, Sheets, Windows (round 25 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600
from grid_t608 import OPEN, TOAST, report
from grid_t621 import SEED621, LONG

FIRST = """(()=>{const p=document.getElementById('rp'); const li=[...p.querySelectorAll('#rp-recs > li')].find(l=>!l.hidden); if(!li) return null;
  const b=p.querySelector('.rp-b'); const sc=(b&&b.scrollHeight>b.clientHeight+1&&/(auto|scroll)/.test(getComputedStyle(b).overflowY))?b:document.getElementById('rp-in');
  const bar=p.querySelector('.rp-qbar'); const top=Math.max(sc.getBoundingClientRect().top, bar&&sc.contains(bar)?bar.getBoundingClientRect().bottom:0);
  const r=li.getBoundingClientRect(), s=sc.getBoundingClientRect();
  return {pet: li.querySelector('.nm').firstChild.textContent.trim(), seen: r.top>=top-1 && r.bottom<=s.bottom+1, st: Math.round(sc.scrollTop)}})()"""
SC = "(()=>{const b=document.querySelector('#rp .rp-b'); return (b&&b.scrollHeight>b.clientHeight+1&&/(auto|scroll)/.test(getComputedStyle(b).overflowY))?b:document.getElementById('rp-in')})()"
ST = "[document.getElementById('rp').hidden, document.getElementById('rp').style.transform, document.getElementById('rp-scrim').style.opacity]"
# a swipe as the page sees it: touch events with their touches, the same in every engine
SWIPE = """async ([sel, x, y0, y1, steps, ms]) => {
  const el = document.querySelector(sel); const mk = (type, y) => { const e = new Event(type, {bubbles: true, cancelable: true});
    const t = [{clientX: x, clientY: y, identifier: 1, target: el}]; Object.defineProperty(e, 'touches', {value: type === 'touchend' ? [] : t});
    Object.defineProperty(e, 'changedTouches', {value: t}); return e; };
  el.dispatchEvent(mk('touchstart', y0)); let blocked = false;
  for (let i = 1; i <= steps; i++) { const e = mk('touchmove', y0 + (y1 - y0) * i / steps); el.dispatchEvent(e); blocked = blocked || e.defaultPrevented; await new Promise(r => setTimeout(r, ms)); }
  const mid = document.getElementById('rp').style.transform; el.dispatchEvent(mk('touchend', y1)); return [mid, blocked]; }"""


@section(id='t624', title='n624 · Grid: Scroll views, Sheets, Windows (a search brings its first match into view; on an iPhone the report closes with a swipe down; an installed Grid says "window")',
         apps=['grid'], topics=['scroll-views', 'sheets', 'windows', 'search', 'hig'], engines=('chromium', 'webkit'))
async def s_t624(br):
    # ── Scroll views: searching a scrolled list ──
    for vp, touch, lt in (((1440, 900), False, False), ((390, 844), True, False), ((1024, 768), False, True)):
        where = 'at large text' if lt else ('on an iPhone' if touch else 'on a Mac')
        ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=False, seed=False, touch=touch)
        await ctx.add_init_script(SEED621)
        await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + LONG); await until(pg, "!!document.querySelector('#rp #rp-q')", 15000); await pg.wait_for_timeout(400)
        if lt:
            await pg.evaluate("document.documentElement.classList.add('pvx-text-l'); document.documentElement.style.fontSize='150%'; 0"); await pg.wait_for_timeout(300)
        await pg.evaluate(SC + ".scrollTop = 99999"); await pg.wait_for_timeout(200)
        await pg.fill('#rp-q', 'canine'); await pg.wait_for_timeout(250)
        a = await pg.evaluate(FIRST)
        ok(f'n624 (HIG Scroll views): {where}, searching a list scrolled to its end brings the first match into view (it was out of sight above)',
           a and a['pet'] == 'Biscuit' and a['seen'], a)
        await pg.fill('#rp-q', ''); await pg.wait_for_timeout(200)
        await pg.evaluate(SC + ".scrollTop = 0"); await pg.wait_for_timeout(150)
        await pg.fill('#rp-q', 'juniper'); await pg.wait_for_timeout(250)
        b = await pg.evaluate(FIRST)
        ok(f'n624: {where}, a match that is already in view stays where it is (no scroll it doesn\'t need)', b and b['pet'] == 'Juniper' and b['seen'] and b['st'] == 0, b)
        ob = await pg.evaluate("getComputedStyle(" + SC + ").overscrollBehaviorY")
        ok(f'n624: {where}, the drawer\'s scroll stops at its ends instead of moving the page behind', ob == 'contain', ob)
        ok(f'n624: no page errors (search, {where})', not errs, errs)
        await ctx.close()

    # ── Sheets: swipe down to close on an iPhone ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(390, 844), dark=False, seed=False, touch=True)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 15000); await pg.wait_for_timeout(700)
    s1 = await pg.evaluate(SWIPE, ['#rp .rp-b', 200, 400, 460, 6, 30]); await pg.wait_for_timeout(400)
    st1 = await pg.evaluate(ST)
    ok('n624 (HIG Sheets): on an iPhone, a short swipe down on the report takes it with the finger and springs back',
       s1[0] == 'translateY(60px)' and s1[1] and st1 == [False, '', ''], (s1, st1))
    await pg.evaluate(SC + ".scrollTop = 400"); await pg.wait_for_timeout(100)
    s2 = await pg.evaluate(SWIPE, ['#rp .rp-b', 200, 300, 600, 8, 20]); await pg.wait_for_timeout(400)
    st2 = await pg.evaluate(ST)
    ok('n624: a swipe down on the report while it is scrolled is left to scroll it and doesn\'t close it', s2 == ['', False] and st2[0] is False, (s2, st2))
    s3 = await pg.evaluate(SWIPE, ['#rp .rp-h', 150, 40, 400, 8, 20]); await pg.wait_for_timeout(500)
    st3 = await pg.evaluate(ST)
    fo = await pg.evaluate("document.activeElement && document.activeElement.id")
    ok('n624: a long swipe down from the heading closes the report (even scrolled), and the focus goes back to the Weekly report button (it could only be closed with its X)',
       s3[1] and st3 == [True, '', ''] and fo == 'rp-pill', (s3, st3, fo))
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 8000); await pg.wait_for_timeout(500)
    s4 = await pg.evaluate(SWIPE, ['#rp .rp-b', 200, 600, 300, 8, 20]); await pg.wait_for_timeout(300)
    ok('n624: a swipe up is left to scroll the report, as before', s4 == ['', False] and await pg.evaluate("document.getElementById('rp').hidden") is False, s4)
    if br.browser_type.name == 'chromium':
        cdp = await ctx.new_cdp_session(pg)
        await pg.evaluate(SC + ".scrollTop = 0"); await pg.wait_for_timeout(100)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 200, 'y': 300}]})
        for i in range(1, 11):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 200, 'y': 300 + 30 * i}]}); await pg.wait_for_timeout(16)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(500)
        ok('n624: with a real finger (Chromium\'s touch), a swipe down from the top of the report closes it', await pg.evaluate("document.getElementById('rp').hidden") is True)
    ok('n624: no page errors (swipe)', not errs, errs)
    await ctx.close()

    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False, touch=True)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 15000); await pg.wait_for_timeout(600)
    s5 = await pg.evaluate(SWIPE, ['#rp .rp-h', 1100, 40, 600, 8, 20]); await pg.wait_for_timeout(400)
    ok('n624: on an iPad or a Mac the floating drawer doesn\'t swipe away (it isn\'t a full-screen sheet there)', s5 == ['', False] and await pg.evaluate("document.getElementById('rp').hidden") is False, s5)
    await ctx.close()

    # ── Windows: an installed Grid says window ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await ctx.add_init_script("(function(){const m=window.matchMedia.bind(window); window.matchMedia=q=>/display-mode:\\s*standalone/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:m(q);})();")
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 15000); await pg.wait_for_timeout(600)
    pg2 = await report(ctx); await pg2.wait_for_timeout(700)
    w = await pg2.evaluate(TOAST)
    ok('n624 (HIG Windows): an installed Grid says "Grid is open in another window too … edit in one window at a time" (it said tab; an installed app has windows)',
       w == [True, 'Grid is open in another window too. Each workbook keeps one draft on this device, so edit in one window at a time.'], w)
    ok('n624: no page errors (windows)', not errs, errs)
    await ctx.close()
