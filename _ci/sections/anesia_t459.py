"""Anesia — the n459 build's own checks (Nov 29 2026): HIG App Shortcuts and Notifications (Status bars: nothing to change).
The Home Screen icon's "All records" opened the case under way; reminders were live regions re-said each minute."""
from core import *
from helpers import *

OBS = """(()=>{window.__said=[];const go=()=>{const el=document.getElementById('anSr');if(!el)return setTimeout(go,20);
  new MutationObserver(()=>{if(el.textContent)window.__said.push(el.textContent)}).observe(el,{childList:true,characterData:true,subtree:true});};
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go();})()"""
PILL = "(sel=>{const p=document.querySelector(sel);return p&&[p.innerText.trim(),!!p.closest('[aria-live],[role=status],[role=alert],[role=log]')]})"
SAID = "window.__said.filter(x=>/due/i.test(x))"


@section(id='a459', title='n459 · Anesia · App Shortcuts and Notifications: the icon’s “All records” opens the list even with a case under way; Vitals due and Check due are said once, not every minute',
         apps=['anesia'], topics=['shortcuts', 'notifications'], engines=('chromium', 'webkit'))
async def s_a459(br):
    errs = []
    origin = URL.split('/anesia/')[0]
    # App Shortcuts
    ctx, pg, e = await new_page(br, vp=(390, 844), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(700)
    mf = await pg.evaluate("fetch('/anesia/manifest.webmanifest').then(r=>r.json())")
    sc = {s['name']: s['url'] for s in mf['shortcuts']}
    await pg.goto('about:blank'); await pg.goto(origin + sc['All records']); await pg.wait_for_timeout(2500)
    a = await pg.evaluate("[location.pathname+location.hash, document.title, !!document.querySelector('.an-chart'), document.querySelectorAll('[data-open]').length]")
    ok('App Shortcuts · with a case under way, the icon’s “All records” opens the list, at /anesia/ (it opened /anesia/, the icon’s own address, so it went back to the case)',
       a[0] == '/anesia/' and a[1] == 'Records' and not a[2] and a[3] > 0, [sc, a])
    await pg.goto('about:blank'); await pg.goto(origin + sc['New training record']); await pg.wait_for_timeout(2500)
    b = await pg.evaluate("[location.pathname+location.hash, document.querySelector('#anSheet')?.getAttribute('aria-label')||document.querySelector('#anSheet h2')?.innerText]")
    ok('…“New training record” still opens the new record sheet, first in the list', list(sc)[0] == 'New training record' and b[0] == '/anesia/' and b[1] and 'New' in b[1], b)
    errs += list(e); await ctx.close()

    # Notifications: Vitals due
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await ctx.add_init_script(OBS)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(1200)
    p0 = await pg.evaluate(PILL + "('.an-nh .an-pill.warn.due')"); s0 = await pg.evaluate(SAID)
    await pg.evaluate("window.__anSkip=(window.__anSkip||0)+61000"); await pg.wait_for_timeout(15800)
    p1 = await pg.evaluate(PILL + "('.an-nh .an-pill.warn.due')")
    await pg.click('#anInsp'); await pg.wait_for_timeout(500); await pg.click('#anInsp'); await pg.wait_for_timeout(500)
    s1 = await pg.evaluate(SAID)
    ok('Notifications · “Vitals due” is said once when it falls due; the pill’s minutes change without being said again (it was a live region rewritten every minute)',
       p0 and p1 and not p0[1] and not p1[1] and p0[0] != p1[0] and s0 == ['Vitals due'] and s1 == ['Vitals due'], [p0, p1, s0, s1])
    await pg.click('[data-act=vitals]'); await pg.fill('#nv_hr', '84'); await pg.click('#anVForm [type=submit]'); await pg.wait_for_timeout(500)
    gone = await pg.evaluate(PILL + "('.an-nh .an-pill.warn.due')")
    await pg.evaluate("window.__anSkip=(window.__anSkip||0)+5*60000+5000"); await pg.wait_for_timeout(15800)
    s2 = await pg.evaluate(SAID)
    ok('…after the next reading it’s said again only when vitals fall due again', gone is None and s2 == ['Vitals due', 'Vitals due'], [gone, s2])
    # Recovery's Check due
    await pg.click('#anEnd'); await pg.click('[data-ok]'); await pg.wait_for_selector('.an-rec'); await pg.wait_for_timeout(400)
    await pg.evaluate("window.__anSkip=(window.__anSkip||0)+16*60000"); await pg.click('#anInsp'); await pg.wait_for_timeout(500)
    await pg.click('#anInsp'); await pg.wait_for_timeout(500)
    r = await pg.evaluate(PILL + "('.an-rec .an-pill.warn.due')"); s3 = await pg.evaluate(SAID)
    ok('…Recovery’s “Check due” the same: said once (“Recovery check due”), the pill not a live region',
       r and 'Check due' in r[0] and not r[1] and s3.count('Recovery check due') == 1, [r, s3])
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
