"""n616 · Grid against the HIG: Split views, Tab views, Activity views (round 17 of Grid's own pass)."""
import copy, json
from core import *
from helpers import *
from grid_t600 import U600, W600

W1 = copy.deepcopy(W600)
W1["services"]["ICU"] = {"name": "Intensive care unit", "stats": [["9", "ICU patients", 0], ["80%", "ICU occupancy, 7 AM", 0], ["2.1 d", "Average stay", 0], ["3", "Moved to the ward", 0]]}
W1["services"]["Surgery"] = {"name": "Surgery", "stats": [["18", "Surgeries", 0], ["71%", "First case on time", 0], ["2", "Started 30+ min late", 0], ["34 min", "Room turnover", 0]]}
W1["drill"]["icu-occupancy"] = [{"pet": "Pepper", "species": "Canine", "code": "V-1003", "when": "2026-10-14T11:00:00Z", "tri": "P1", "value": "ICU", "sub": "3 days"}]
SEED616 = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": W1})
SEED_ER = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": W600})

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
TOP = "document.querySelector('#rp .rp-b').scrollTop"
STATS = "[...document.querySelectorAll('#rp .rp-stat')].map(a=>[a.querySelector('span').textContent, a.tagName==='A' ? a.getAttribute('href').split('/').pop() : null])"


async def report(br, seed=SEED616, dark=False, hash='#report/2026-10-12'):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=dark, seed=False)
    await ctx.add_init_script(seed)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash); await until(pg, OPEN, 8000); await pg.wait_for_timeout(600)
    return ctx, pg, errs


@section(id='t616', title='n616 · Grid: Split views, Tab views, Activity views (the ER · ICU · Surgery switch sits on the edge of the card it changes; switching keeps the place and the focus; a stat opens its own list, never ER\'s by position)',
         apps=['grid'], topics=['tabs', 'segmented', 'hig'], engines=('chromium', 'webkit'))
async def s_t616(br):
    ctx, pg, errs = await report(br)
    where = await pg.evaluate("""(()=>{ const s=document.querySelector('#rp .rp-seg'), c=s.closest('section'); const h=c && document.getElementById(c.getAttribute('aria-labelledby'));
      return [c && c.id, s.parentElement.className, [...s.querySelectorAll('button')].map(b=>b.getAttribute('aria-controls')), h && h.textContent,
              Math.round(c.getBoundingClientRect().top) <= Math.round(s.getBoundingClientRect().top)]; })()""")
    ok('n616 (HIG Tab views): the ER · ICU · Surgery switch sits in the top edge of the service card it changes (it sat above the card, as if it switched the whole report), and each button names that card',
       where == ['rp-svc-card', 'rp-svc-top', ['rp-svc-card'] * 3, 'Emergency & Critical Care', True], where)
    er = await pg.evaluate(STATS)
    ok("n616: ER's four stats open their lists as before", [x[1] for x in er] == ['patients', 'door-to-doctor', 'er-visit-length', 'admitted'], er)

    # ── switching keeps the place and the focus ──
    rest0 = await pg.evaluate("[document.querySelector('#rp .rp-flag').textContent, document.querySelector('#rp .rp-trends').textContent]")
    await pg.evaluate("document.querySelector('#rp .rp-b').scrollTop=90"); await pg.wait_for_timeout(150)
    y0 = await pg.evaluate(TOP)
    await pg.locator('#rp .rp-seg button[data-svc=ICU]').focus(); await pg.keyboard.press('Enter')
    await until(pg, "location.hash.endsWith('/ICU')", 4000); await pg.wait_for_timeout(500)
    y1 = await pg.evaluate(TOP)
    f = await pg.evaluate("[document.activeElement.dataset.svc, document.activeElement.getAttribute('aria-pressed'), document.getElementById('rp-svc-h').textContent]")
    ok('n616: switching to ICU by keyboard keeps the report where it was and the focus on ICU (it went to the top and to "Open in Grid")',
       y0 >= 80 and abs(y1 - y0) <= 2 and f == ['ICU', 'true', 'Intensive care unit'], (y0, y1, f))
    rest1 = await pg.evaluate("[document.querySelector('#rp .rp-flag').textContent, document.querySelector('#rp .rp-trends').textContent]")
    ok('n616: only the card changes; the flag line and the trends are the whole hospital\'s', rest0 == rest1, (rest0[0], rest1[0]))

    # ── a stat opens its own list ──
    icu = await pg.evaluate(STATS)
    ok('n616: in ICU, occupancy opens the ICU list and a stat with no list of its own is not a link (occupancy opened "Longest waits for a doctor")',
       icu == [['ICU patients', 'icu-occupancy'], ['ICU occupancy, 7 AM', 'icu-occupancy'], ['Average stay', None], ['Moved to the ward', None]], icu)
    await pg.locator('#rp a.rp-stat').nth(1).click(); await until(pg, "location.hash.startsWith('#visits/')", 4000); await pg.wait_for_timeout(500)
    h = await pg.evaluate("document.querySelector('#rp h2').textContent")
    ok('n616: the ICU occupancy stat opens "In the ICU this week"', h == 'In the ICU this week', h)
    await pg.click('#rp a.rp-back'); await until(pg, "location.hash.startsWith('#report/')", 4000); await pg.wait_for_timeout(500)
    await pg.click('#rp .rp-seg button[data-svc=Surgery]'); await until(pg, "location.hash.endsWith('/Surgery')", 4000); await pg.wait_for_timeout(500)
    sg = await pg.evaluate(STATS)
    ok('n616: in Surgery, each stat opens the surgery lists (late starts on their own)',
       sg == [['Surgeries', 'surgeries'], ['First case on time', 'surgeries'], ['Started 30+ min late', 'late-starts'], ['Room turnover', 'surgeries']], sg)
    ok('n616: no page errors', not errs, errs[:3])
    await ctx.close()

    # ── a service with no figures that week ──
    ctx, pg, errs = await report(br, seed=SEED_ER, hash='#report/2026-10-12/ICU')
    c = await pg.evaluate("(()=>{ const c=document.getElementById('rp-svc-card'); return c ? [c.querySelector('h3').textContent, c.querySelector('.rp-note') && c.querySelector('.rp-note').textContent, !!c.querySelector('.rp-seg')] : null })()")
    ok('n616: a service with no figures that week says so inside its card, with the switch still there',
       c == ['Intensive care unit', 'No figures for Intensive care unit this week.', True], c)
    await ctx.close()

    # ── dark: the chosen service stands out from the track ──
    ctx, pg, errs = await report(br, dark=True)
    d = await pg.evaluate("""(()=>{ const cv=document.createElement('canvas').getContext('2d');
      function px(c){ cv.clearRect(0,0,1,1); cv.fillStyle='#000'; cv.fillStyle=c; cv.fillRect(0,0,1,1); return [...cv.getImageData(0,0,1,1).data]; }
      const on=document.querySelector('#rp .rp-seg [aria-pressed=true]'), off=document.querySelector('#rp .rp-seg [aria-pressed=false]'), card=document.getElementById('rp-svc-card');
      return [px(getComputedStyle(on).backgroundColor), getComputedStyle(off).backgroundColor, px(getComputedStyle(card).backgroundColor)]; })()""")
    ok('n616: in dark, the chosen service has a lighter fill than the card around it (it was the card\'s own colour)',
       d[0][3] > 0 and sum(d[0][:3]) > sum(d[2][:3]) + 40, d)
    await ctx.close()
