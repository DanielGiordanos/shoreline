"""n608 · Grid against the HIG: Managing notifications, Modality, Multitasking (round 9 of Grid's own pass)."""
from core import *
from helpers import *
from grid_ask import ask_on
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
READY = "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'"
JOB = "([id, upd])=>firebase.firestore().collection('grid_reports').doc(id).update(upd)"   # what the Monday job writes
BASE620 = 'Weekly report, Oct 12–18 · Grid · Pravix'   # n620: the report names the window
HIDE = """(h)=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>h}); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'}); document.dispatchEvent(new Event('visibilitychange')); }"""
TOAST = "(()=>{const t=document.getElementById('rp-toast'); return [!t.hidden, t.querySelector('span').textContent]})()"
TWO = 'Grid is open in another tab too. Each workbook keeps one draft on this device, so edit in one tab at a time.'


async def report(ctx):
    pg = await ctx.new_page()
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(400)
    return pg


@section(id='t608', title='n608 · Grid: Managing notifications, Modality, Multitasking (a send that ends while Grid is in a background tab waits to be seen and shows in the tab title; a second Grid tab says the draft is shared; the report stays a simple dialog that keeps keys from the sheet)',
         apps=['grid'], topics=['notifications', 'modality', 'multitasking', 'hig'], engines=('chromium', 'webkit'))
async def s_t608(br):
    # ── Multitasking and Managing notifications: a send that ends while the tab is in the background ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(400)
    await ask_on(pg, True)   # n622: Grid's own alert
    await pg.click('#rp [data-act=review]'); await pg.wait_for_timeout(600)
    await pg.evaluate("document.getElementById('rp-toast').hidden=true")
    t0 = await pg.evaluate("document.title")
    await pg.evaluate(HIDE, True)
    await pg.evaluate(JOB, ['2026-10-12', {'status': 'sending'}]); await pg.wait_for_timeout(300)
    t1 = await pg.evaluate("document.title")
    await pg.evaluate(JOB, ['2026-10-12', {'status': 'sent', 'sent': {'at': '2026-10-12T15:15:00Z', 'emails': ['a@vca.com', 'b@vca.com']}}]); await pg.wait_for_timeout(300)
    t2 = await pg.evaluate("document.title")
    await pg.wait_for_timeout(4800)
    m = await pg.evaluate(TOAST)
    ok('n608 (HIG Multitasking): "Sent. 2 emails went out at 8:15 AM." waits while Grid is in a background tab (it timed out after 4 s unseen)',
       m[0] and m[1].startswith('Sent. 2 emails went out at '), m)
    ok('n608 (HIG Managing notifications): meanwhile the tab title says "Sending… · Grid · Pravix", then "Sent · Grid · Pravix"; no system notification',
       [t0, t1, t2] in (['Grid · Pravix', 'Sending… · Grid · Pravix', 'Sent · Grid · Pravix'], [BASE620, 'Sending… · Grid · Pravix', 'Sent · Grid · Pravix']), [t0, t1, t2])
    await pg.evaluate(HIDE, False); await pg.wait_for_timeout(300)
    back = [await pg.evaluate("document.title"), (await pg.evaluate(TOAST))[0]]
    await pg.wait_for_timeout(4300)
    back.append((await pg.evaluate(TOAST))[0])
    ok('n608: back in the tab, the title is the view’s own again (n620: "Weekly report, Oct 12–18 · Grid · Pravix"; "Grid · Pravix" before) and the message goes 4 s later', back in (['Grid · Pravix', True, False], [BASE620, True, False]), back)
    # a failed send while away
    await pg.evaluate(HIDE, True)
    await pg.evaluate(JOB, ['2026-10-12', {'status': 'sending'}]); await pg.wait_for_timeout(250)
    await pg.evaluate(JOB, ['2026-10-12', {'status': 'reviewed'}]); await pg.wait_for_timeout(300)
    f = [await pg.evaluate("document.title"), await pg.evaluate("document.getElementById('rp-toast').getAttribute('role')")]
    await pg.evaluate(HIDE, False); await pg.wait_for_timeout(200)
    f.append(await pg.evaluate("document.title"))
    ok('n608: a send that fails while away says "Not sent · Grid · Pravix", and the alert stays until closed', f in (['Not sent · Grid · Pravix', 'alert', 'Grid · Pravix'], ['Not sent · Grid · Pravix', 'alert', BASE620]), f)
    src = open(os.path.join(BUILD, 'grid', 'reports.js'), encoding='utf-8').read() + open(os.path.join(BUILD, 'grid', 'index.html'), encoding='utf-8').read()
    ok('n608 (HIG Managing notifications): Grid asks for no notification permission and sends none', 'Notification' not in src and 'PushManager' not in src)
    ok('n608: no page errors (away)', not errs, errs[:3])
    await ctx.close()

    # ── Multitasking: a second Grid tab ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(600)
    solo = await pg.evaluate(TOAST)
    pg2 = await report(ctx); await pg2.wait_for_timeout(600)
    a, b = await pg.evaluate(TOAST), await pg2.evaluate(TOAST)
    ok('n608 (HIG Multitasking): one Grid tab says nothing about tabs', not solo[0], solo)
    ok(f'n608: when a second Grid tab opens, both say "{TWO}" (the second offered the first tab\'s live draft without a word)', a == [True, TWO] and b == [True, TWO], (a, b))
    await pg2.wait_for_timeout(4500)
    kept = [(await pg2.evaluate(TOAST))[0], await pg2.evaluate("getComputedStyle(document.querySelector('#rp-toast .rp-tx')).display!=='none'")]
    await pg2.click('#rp-toast .rp-tx'); await pg2.wait_for_timeout(200)
    kept.append((await pg2.evaluate(TOAST))[0])
    await pg2.evaluate("window.__rpSay('Saved.', 'ok')"); await pg2.wait_for_timeout(4500)
    kept.append((await pg2.evaluate(TOAST))[0])
    ok('n608: the note stays until Close; after it, a plain message goes after 4 s again', kept == [True, True, False, False], kept)
    ok('n608: no page errors (tabs)', not errs, errs[:3])
    await ctx.close()

    # ── Modality: the report keeps keys from the sheet, and is titled with one way back ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, READY, 90000); await pg.wait_for_timeout(600)
    await pg.mouse.click(140, 140); await pg.wait_for_timeout(200)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 5000); await pg.wait_for_timeout(400)
    fld = await pg.query_selector('#rp #rp-recip [data-k=email]') or await pg.query_selector('#rp input')
    await fld.click(); await pg.keyboard.type('zz'); await pg.keyboard.press('Enter')
    await pg.evaluate("document.querySelector('#rp h2').setAttribute('tabindex','-1'); document.querySelector('#rp h2').focus()")
    await pg.keyboard.type('qq'); await pg.keyboard.press('Delete'); await pg.keyboard.press('Enter')
    chooser = []
    pg.on('filechooser', lambda fc: chooser.append(1))
    await pg.keyboard.press('Control+o'); await pg.wait_for_timeout(700)
    md = [await pg.evaluate("window.__gridDirty===true"), len(chooser), await pg.evaluate("document.querySelector('main.stage').inert")]
    ok('n608 (HIG Modality): while the report is open, keys typed in it never reach the sheet, Ctrl+O opens nothing, and the sheet behind is inert', md == [False, 0, True], md)
    views = []
    for h in ['#visits/2026-10-12/door-to-doctor', '#trend/door-to-doctor']:
        await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(700)
        views.append(await pg.evaluate("""(()=>{ const p=document.getElementById('rp'); return [p.getAttribute('role'), p.getAttribute('aria-modal'), !!(p.querySelector('#rp-title')||{}).textContent,
          [...p.querySelectorAll('.rp-h button')].map(b=>b.getAttribute('aria-label')), [...p.querySelectorAll('.rp-back')].map(a=>a.textContent.trim())]; })()"""))
    ok('n608 (HIG Modality): the visits and trend views are titled, keep Close in the header, and have one way back ("The whole report")',
       all(v == ['dialog', 'true', True, ['Close'], ['The whole report']] for v in views), views)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    ok('n608 (HIG Modality): Escape closes the report from any of its views', await pg.evaluate("document.getElementById('rp').hidden"))
    ok('n608: no page errors (modality)', not errs, errs[:3])
    await ctx.close()
