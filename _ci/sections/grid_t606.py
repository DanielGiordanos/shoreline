"""n606 · Grid against the HIG: Feedback, File management, Going full screen (round 7 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
TOAST = "(()=>{const t=document.getElementById('rp-toast'); return [!t.hidden, t.getAttribute('role'), t.querySelector('span').textContent]})()"
STATE = """(()=>{ const p=document.getElementById('rp-pill'), s=document.querySelector('#rp .rp-status b'), e=[...document.querySelectorAll('#rp .rp-status span')].map(x=>x.textContent);
  return {pill:p?p.querySelector('span').textContent:'', status:s?s.textContent:'', acts:[...document.querySelectorAll('#rp #rp-state [data-act]')].map(b=>b.dataset.act), notes:e}; })()"""
JOB = "([id, upd])=>firebase.firestore().collection('grid_reports').doc(id).update(upd)"   # what the Monday job writes
WK = '2026-10-12'


async def g606(br, hash='#report/2026-10-12', vp=(1440, 900), engine=False):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash)
    if engine: await until(pg, "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'", 90000)
    await until(pg, "!!document.getElementById('rp-pill') && !document.getElementById('rp-pill').hidden", 8000)
    if hash: await until(pg, OPEN, 6000)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


async def close_toast(pg):
    await pg.evaluate("(()=>{const t=document.getElementById('rp-toast'); t.hidden=true})()")


@section(id='t606', title='n606 · Grid: Feedback, File management, Going full screen (the report follows the Monday job, a review can\'t be undone once it has gone, a download says so, opening over an edited workbook asks first, full-screen keys left alone)',
         apps=['grid'], topics=['feedback', 'files', 'full-screen', 'hig'], engines=('chromium', 'webkit'))
async def s_t606(br):
    # ── Feedback: the report follows what the job does ──
    ctx, pg, errs = await g606(br)
    dialogs = []
    async def on_dialog(d): dialogs.append(d.message); await d.accept()
    pg.on('dialog', on_dialog)
    await pg.click('#rp [data-act=review]'); await pg.wait_for_timeout(600)
    r0 = await pg.evaluate(STATE); t0 = await pg.evaluate(TOAST); await close_toast(pg)
    await pg.evaluate(JOB, [WK, {'status': 'sending'}]); await pg.wait_for_timeout(500)
    r1 = await pg.evaluate(STATE); t1 = await pg.evaluate(TOAST)
    ok('n606: when the job claims the send, the open report and the Weekly report button say "Sending…", Undo review goes, and a status says "Sending the report now." (both kept "Reviewed · sending soon" until a reload)',
       r0['status'] == 'Reviewed · sending soon' and 'unreview' in r0['acts'] and t0[2].startswith('Reviewed.') and
       r1['status'] == 'Sending…' and r1['pill'].endswith('· Sending…') and 'unreview' not in r1['acts'] and 'review' not in r1['acts'] and t1 == [True, 'status', 'Sending the report now.'], (r0, t0, r1, t1))
    await pg.evaluate(JOB, [WK, {'status': 'reviewed'}]); await pg.wait_for_timeout(500)
    r2 = await pg.evaluate(STATE); t2 = await pg.evaluate(TOAST)
    ok('n606: if the send fails and the job puts the week back to reviewed, an alert says it didn\'t go out and will be tried again, and Undo review is back',
       r2['status'] == 'Reviewed · sending soon' and 'unreview' in r2['acts'] and t2 == [True, 'alert', 'The report didn’t go out. Grid tries again at the next send run.'], (r2, t2))
    await close_toast(pg)
    await pg.evaluate(JOB, [WK, {'status': 'sending'}]); await pg.wait_for_timeout(300)
    await pg.evaluate(JOB, [WK, {'status': 'sent', 'sent': {'at': '2026-10-19T14:41:00Z', 'emails': ['a', 'b', 'c', 'd']}}]); await pg.wait_for_timeout(500)
    r3 = await pg.evaluate(STATE); t3 = await pg.evaluate(TOAST)
    tm = await pg.evaluate("new Date('2026-10-19T14:41:00Z').toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})")
    ok('n606: when it has gone out, the report says "Sent" with when and "4 emails", offers the three services\' PDFs, drops "Goes to…", and a status says "Sent. 4 emails went out at …"',
       r3['status'] == 'Sent' and r3['pill'].endswith('· Sent') and any('4 emails' in n for n in r3['notes']) and r3['acts'] == ['open', 'xlsx', 'pdf', 'pdf', 'pdf', 'print'] and t3 == [True, 'status', f'Sent. 4 emails went out at {tm}.'], (r3, t3))
    ok('n606: the person\'s own review is confirmed once, and the job\'s changes are each said once (no question was asked again)', len(dialogs) == 1, dialogs)
    await ctx.close()

    # ── Feedback: a review that the job has overtaken isn't written ──
    ctx, pg, errs = await g606(br)
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.click('#rp [data-act=review]'); await pg.wait_for_timeout(600); await close_toast(pg)
    # the job claims the send while this page isn't told (a sleeping laptop, a dropped connection)
    await pg.evaluate("window.__fs['grid_reports/2026-10-12'].status='sending'")
    before = await pg.evaluate(STATE)
    await pg.click('#rp [data-act=unreview]'); await pg.wait_for_timeout(500)
    u = await pg.evaluate(f"[{TOAST}, window.__fs['grid_reports/2026-10-12'].status, (window.__fs['grid_reports/2026-10-12'].review||{{}}).by||null]")
    after = await pg.evaluate(STATE)
    ok('n606: Undo review on a report the job is already sending writes nothing, says "The report is going out now, so the review can’t be changed." as an alert (it blamed unpublished database rules), and the buttons catch up',
       'unreview' in before['acts'] and u[0] == [True, 'alert', 'The report is going out now, so the review can’t be changed.'] and u[1] == 'sending' and u[2] == 'Daniel Giordano' and
       'unreview' not in after['acts'] and after['status'] == 'Sending…', (before, u, after))
    await ctx.close()

    # ── Feedback: a download says so on its button ──
    ctx, pg, errs = await g606(br)
    d = await pg.evaluate("""(()=>{ const b=document.querySelector('#rp [data-act=xlsx]'); b.focus(); b.click(); return [b.textContent, b.getAttribute('aria-busy'), b.getAttribute('aria-disabled')]; })()""")
    await pg.wait_for_timeout(500)
    d2 = await pg.evaluate(f"(()=>{{ const b=document.querySelector('#rp [data-act=xlsx]'); return [b.textContent, b.getAttribute('aria-busy'), document.activeElement===b, {TOAST}[2]]; }})()")
    ok('n606: Download .xlsx says "Downloading…" (busy, not pressable twice) while the file comes down, then its own name again with the focus kept on it (it showed nothing)',
       d == ['Downloading…', 'true', 'true'] and d2[:3] == ['Download .xlsx', None, True] and d2[3] == 'That file isn’t ready yet.', (d, d2))
    ok('n606: no page errors (status and downloads)', not errs, errs[:3])
    await ctx.close()

    # ── Feedback and File management: opening over an edited workbook asks first ──
    ctx, pg, errs = await g606(br, hash='', engine=True)
    dialogs = []
    async def dismiss(dl): dialogs.append(dl.message); await dl.dismiss()
    pg.on('dialog', dismiss)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 4000); await pg.wait_for_timeout(300)
    await pg.click('#rp [data-act=open]'); await pg.wait_for_timeout(600)
    clean = list(dialogs); await close_toast(pg); await pg.evaluate("window.__rpClose()"); await pg.wait_for_timeout(300)
    await pg.mouse.click(140, 140); await pg.keyboard.type('Changed'); await pg.keyboard.press('Enter')
    await until(pg, "window.__gridDirty===true", 5000)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 4000); await pg.wait_for_timeout(300)
    await pg.click('#rp [data-act=open]'); await pg.wait_for_timeout(500)
    o = await pg.evaluate("[document.querySelector('#rp [data-act=open]').textContent, document.getElementById('rp').hidden, window.__gridOpen==null]")
    ok('n606: with nothing edited, Open in Grid asks nothing', clean == [], clean)
    ok('n606: with changes that haven\'t been downloaded, Open in Grid asks "Open this week’s report in place of the workbook you’re editing?" and says the draft is kept; Cancel leaves everything as it was (it replaced the workbook without a word)',
       len(dialogs) == 1 and dialogs[0].startswith('Open this week’s report in place of the workbook you’re editing?') and 'keeps a draft' in dialogs[0] and o == ['Open in Grid', False, True], (dialogs, o))
    dr = await pg.evaluate("""(()=>{ const el=document.querySelector('#rp .rp-h'), dt=new DataTransfer(); dt.items.add(new File(['Name,Count\\nA,1\\n'],'list.csv',{type:'text/csv'}));
      el.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt})); const e=new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}); el.dispatchEvent(e); return e.defaultPrevented; })()""")
    await pg.wait_for_timeout(600)
    o2 = await pg.evaluate("[document.getElementById('rp').hidden, window.__gridOpen==null, document.getElementById('rp-toast').hidden]")
    ok('n606: a workbook dropped on the report asks the same ("Open “list.csv” in place of …"), and Cancel opens nothing', dr is True and len(dialogs) == 2 and dialogs[1].startswith('Open “list.csv” in place of the workbook you’re editing?') and o2 == [False, True, True], (dialogs, o2))

    # ── Going full screen: the keys are the system's ──
    await pg.evaluate("window.__rpClose()"); await pg.wait_for_timeout(300); await pg.mouse.click(400, 300)
    K = """(k)=>{ const t=document.activeElement||document.body, e=new KeyboardEvent('keydown',Object.assign({bubbles:true,cancelable:true},k)); t.dispatchEvent(e); return e.defaultPrevented; }"""
    keys = [await pg.evaluate(K, k) for k in ({'key': 'F11', 'code': 'F11'}, {'key': 'f', 'code': 'KeyF', 'ctrlKey': True, 'metaKey': True})]
    src = open(os.path.join(BUILD, 'grid', 'index.html'), encoding='utf-8').read() + open(os.path.join(BUILD, 'grid', 'reports.js'), encoding='utf-8').read()
    ok('n606 (Going full screen): the sheet leaves F11 and Control-Command-F to the browser and the system, and nothing in Grid\'s page goes full screen by itself', keys == [False, False] and 'requestFullscreen' not in src, keys)
    ok('n606: no page errors (engine)', not errs, errs[:3])
    await ctx.close()

    # ── Going full screen: the layout uses a full screen ──
    ctx, pg, errs = await g606(br, vp=(1920, 1080))
    f = await pg.evaluate("""(()=>{ const r=document.getElementById('rp').getBoundingClientRect(), b=document.querySelector('#rp .rp-b'); return [Math.round(innerWidth-r.right), Math.round(r.top), Math.round(innerHeight-r.bottom), b.scrollWidth-b.clientWidth]; })()""")
    ok('n606 (Going full screen): at 1920 × 1080 the report floats 12 pt from the edges, full height, with nothing scrolling sideways', f == [12, 12, 12, 0], f)
    await ctx.close()
