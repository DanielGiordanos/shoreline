"""n615 · Grid against the HIG: Lists and tables, Lockups, Outline views (round 16 of Grid's own pass)."""
import copy, json
from core import *
from helpers import *
from grid_t600 import U600, W600

W1 = copy.deepcopy(W600)
W1["services"]["ICU"] = {"name": "Intensive care", "stats": [["18", "ICU patients", 0], ["80%", "Occupancy", 0], ["2.1 d", "Stay", 0], ["3", "Moved to the ward", 0]]}
W1["history"]["door-to-doctor"] = [15, 17, None, 18, 14, 16, 17]
W2 = copy.deepcopy(W600); W2.update({"week_id": "2026-10-05", "status": "sent", "labels": {"short": "Oct 5–11", "long": "Week of Oct 5–11, 2026"}})
W3 = copy.deepcopy(W600); W3.update({"week_id": "2026-09-28", "status": "sent", "labels": {"short": "Sep 28–Oct 4", "long": "Week of Sep 28–Oct 4, 2026"}})
SEED615 = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps(
    {"grid_reports/2026-10-12": W1, "grid_reports/2026-10-05": W2, "grid_reports/2026-09-28": W3})

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
TOP = "document.querySelector('#rp .rp-b').scrollTop"
ACT = "(()=>{ const a=document.activeElement; return a ? [a.getAttribute('href'), a.classList.contains('rp-was')] : null })()"


async def report(br, vp=(1440, 900), hash='#report/2026-10-12'):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=False, seed=False)
    await ctx.add_init_script(SEED615)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash); await until(pg, OPEN, 8000); await pg.wait_for_timeout(600)
    return ctx, pg, errs


@section(id='t615', title='n615 · Grid: Lists and tables, Lockups, Outline views (a visits list is a list; the way back lands where you left, with the service, the focus and a brief mark; earlier weeks drill in with a chevron; lists keep their role in Safari; a missing week reads "No figure")',
         apps=['grid'], topics=['lists', 'tables', 'hig'], engines=('chromium', 'webkit'))
async def s_t615(br):
    ctx, pg, errs = await report(br)

    # ── the report's lists ──
    uls = await pg.evaluate("[...document.querySelectorAll('#rp .rp-b ul')].map(u=>[u.className, u.getAttribute('role')])")
    ok('n615 (HIG Lists and tables): every list in the report keeps role=list, which Safari drops from lists drawn without bullets',
       len(uls) >= 4 and all(r == 'list' for _, r in uls), uls)
    wk = await pg.evaluate("""[...document.querySelectorAll('#rp .rp-weeks a')].map(a=>{ const c=a.querySelector('svg.rp-chev'), s=a.querySelector('span');
      return [a.textContent.trim(), !!c && c.getAttribute('aria-hidden'), c && s ? Math.round(c.getBoundingClientRect().left - s.getBoundingClientRect().right) : null,
              c ? Math.round(a.getBoundingClientRect().right - c.getBoundingClientRect().right) : null]; })""")
    ok('n615: each earlier week, a row that opens another report, ends with a chevron after its status, hidden from VoiceOver',
       len(wk) == 2 and all(x[1] == 'true' and x[2] is not None and 0 <= x[2] <= 16 and x[3] <= 2 for x in wk), wk)

    # ── trend card → The whole report ──
    t = pg.locator('#rp a.rp-tt[href^="#trend/door-to-doctor"]')
    await t.evaluate("e=>e.scrollIntoView({block:'start'})"); await pg.wait_for_timeout(200)
    y0 = await pg.evaluate(TOP)
    await t.click(); await until(pg, "location.hash.startsWith('#trend/')", 4000); await pg.wait_for_timeout(500)
    cells = await pg.evaluate("[...document.querySelectorAll('#rp .rp-tbl tbody td:last-child')].map(td=>[...td.childNodes].filter(n=>!(n.classList&&n.classList.contains('rp-vh'))).map(n=>n.textContent).join('').trim())")
    snap = await pg.locator('#rp .rp-tbl').aria_snapshot()
    ok('n615: a week with no figure in the trend table reads "No figure" to VoiceOver, and shows a dash',
       cells.count('—') == 1 and 'No figure' in snap and '"—"' not in snap, (cells[:3], snap[:400]))
    await pg.click('#rp a.rp-back'); await until(pg, "location.hash.startsWith('#report/')", 4000); await pg.wait_for_timeout(500)
    y1, a1 = await pg.evaluate(TOP), await pg.evaluate(ACT)
    ok('n615: from a trend, "The whole report" opens the report where it was, with the focus on the card you opened and a brief mark on it',
       y0 > 100 and abs(y1 - y0) <= 2 and a1 == ['#trend/door-to-doctor/2026-10-12', True], (y0, y1, a1))
    await pg.wait_for_timeout(1600)
    ok('n615: the mark goes after a moment', (await pg.evaluate(ACT))[1] is False, await pg.evaluate(ACT))

    # ── a stat's visits list, then the browser's Back ──
    s = pg.locator('#rp a.rp-stat[href$="/door-to-doctor"]')
    await s.evaluate("e=>e.scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
    y2 = await pg.evaluate(TOP)
    await s.click(); await until(pg, "location.hash.startsWith('#visits/')", 4000); await pg.wait_for_timeout(500)
    vl = await pg.evaluate("(()=>{ const u=document.querySelector('#rp ul.rp-recs'); return u ? [u.getAttribute('role'), [...u.children].map(li=>li.tagName+'.'+li.className)] : null })()")
    snap = await pg.locator('#rp').aria_snapshot()
    ok('n615 (HIG Lists and tables): a visits list is a list, one item per visit (it reached VoiceOver as one run of text)',
       vl == ['list', ['LI.rp-rec', 'LI.rp-rec']] and snap.count('- listitem:') >= 2 and 'Biscuit' in snap, (vl, snap[:600]))
    await pg.go_back(); await until(pg, "location.hash.startsWith('#report/')", 4000); await pg.wait_for_timeout(500)
    y3, a3 = await pg.evaluate(TOP), await pg.evaluate(ACT)
    ok("n615: the browser's Back from a visits list lands on the stat you opened, at the same place",
       abs(y3 - y2) <= 2 and a3 and a3[0] == '#visits/2026-10-12/door-to-doctor', (y2, y3, a3))

    # ── an earlier week, then Back ──
    e = pg.locator('#rp .rp-weeks a').first
    href = await e.get_attribute('href')
    await e.evaluate("e=>e.scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
    y4 = await pg.evaluate(TOP)
    await e.click(); await until(pg, "location.hash===%r" % href, 4000); await pg.wait_for_timeout(500)
    await pg.go_back(); await until(pg, "location.hash==='#report/2026-10-12'", 4000); await pg.wait_for_timeout(500)
    y5, a5 = await pg.evaluate(TOP), await pg.evaluate(ACT)
    ok('n615: Back from an earlier week returns to that row, far down the report, with the focus on it',
       y4 > 500 and abs(y5 - y4) <= 2 and a5 and a5[0] == href, (y4, y5, a5))

    # ── the service is kept ──
    await pg.click('#rp .rp-seg button[data-svc=ICU]'); await until(pg, "location.hash.endsWith('/ICU')", 4000); await pg.wait_for_timeout(500)
    await pg.locator('#rp a.rp-stat').first.click(); await until(pg, "location.hash.startsWith('#visits/')", 4000); await pg.wait_for_timeout(400)
    await pg.click('#rp a.rp-back'); await until(pg, "location.hash.startsWith('#report/')", 4000); await pg.wait_for_timeout(500)
    svc = await pg.evaluate("document.querySelector('#rp .rp-seg [aria-pressed=true]').dataset.svc")
    ok('n615: "The whole report" keeps the service you were reading (ICU went back to ER)', svc == 'ICU', svc)

    # ── closing forgets the place ──
    t = pg.locator('#rp a.rp-tt').first
    await t.evaluate("e=>e.scrollIntoView({block:'start'})"); await t.click(); await until(pg, "location.hash.startsWith('#trend/')", 4000); await pg.wait_for_timeout(300)
    await pg.keyboard.press('Escape'); await until(pg, "document.getElementById('rp').hidden", 4000); await pg.wait_for_timeout(300)
    await pg.click('#rp-pill'); await until(pg, OPEN, 4000); await pg.wait_for_timeout(500)
    y6, a6 = await pg.evaluate(TOP), await pg.evaluate(ACT)
    ok('n615: once the report is closed, the Weekly report button opens it at the top as before', y6 == 0 and not (a6 and a6[1]), (y6, a6))
    ok('n615: no page errors', not errs, errs[:3])
    await ctx.close()

    # ── Reduce Motion: the mark holds still ──
    ctx, pg, errs = await report(br)
    await pg.emulate_media(reduced_motion='reduce')
    await pg.locator('#rp a.rp-tt').first.click(); await until(pg, "location.hash.startsWith('#trend/')", 4000); await pg.wait_for_timeout(400)
    await pg.click('#rp a.rp-back'); await until(pg, "location.hash.startsWith('#report/')", 4000); await pg.wait_for_timeout(300)
    m = await pg.evaluate("(()=>{ const a=document.querySelector('#rp .rp-was'); if(!a) return null; const c=getComputedStyle(a); return [c.animationName, c.boxShadow] })()")
    ok('n615: with Reduce Motion the mark is a still ring, not a fade', m and m[0] == 'none' and m[1] not in ('none', ''), m)
    await ctx.close()
