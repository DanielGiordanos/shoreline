"""n605 · Grid against the HIG: Collaboration and sharing, Drag and drop, Entering data (round 6 of Grid's own pass)."""
from core import *
from helpers import *
from grid_ask import ask_on
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
# an earlier week's commitments, so Owner has something to suggest
MORE = """(function(){ window.__fs['grid_config/commitments']={weeks:{'2026-10-05':[{said:'Second triage nurse on Saturdays',owner:'Ops',saw:'',status:'Done'},{said:'Start rounds at 7:30',owner:'Dr. Okafor',saw:'',status:'New'}]}}; })();"""
ROWS = "[...document.querySelectorAll('#rp-recip [data-k=email]')].map(i=>i.value)"
SAID = "[...document.querySelectorAll('#rp-commit [data-k=said]')].map(i=>i.value)"
DIRTY = "[...document.querySelectorAll('#rp .rp-dirty')].map(d=>!d.hidden && d.getClientRects().length>0)"
TOAST = "(()=>{const t=document.getElementById('rp-toast'); return [!t.hidden, t.getAttribute('role'), t.querySelector('span').textContent]})()"
DRAG = """([sel, name, type, kind])=>{ const el=document.querySelector(sel), dt=new DataTransfer();
  if(kind==='text') dt.setData('text/plain', name); else dt.items.add(new File(['Name,Count\\nA,1\\n'], name, {type}));
  const out={}; for(const t of ['dragover','drop']){ const e=new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt}); el.dispatchEvent(e); out[t]=e.defaultPrevented; } return out; }"""
PASTE = """([sel, text])=>{ const el=document.querySelector(sel); el.focus(); const dt=new DataTransfer(); dt.setData('text/plain', text);
  let e; try{ e=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}); }catch(x){ e=null; }
  if(!e || !e.clipboardData){ e=new Event('paste',{bubbles:true,cancelable:true}); Object.defineProperty(e,'clipboardData',{value:dt}); }
  el.dispatchEvent(e); return e.defaultPrevented; }"""


async def g605(br, hash='#report/2026-10-12', vp=(1440, 900), touch=False, dark=False, engine=False):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=dark, seed=False, touch=touch)
    await ctx.add_init_script(SEED600); await ctx.add_init_script(MORE)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash)
    if engine: await until(pg, "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'", 90000)
    await until(pg, "!!document.getElementById('rp-pill') && !document.getElementById('rp-pill').hidden", 8000)
    if hash: await until(pg, OPEN, 6000)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await until(pg, OPEN, 4000); await pg.wait_for_timeout(350)


@section(id='t605', title='n605 · Grid: Collaboration and sharing, Drag and drop, Entering data (typing survives a service switch, rows appear as they are needed, pasted addresses become rows, labels on the commitments, who the report goes to beside the button that sends it, a dropped file never makes the browser leave Grid)',
         apps=['grid'], topics=['sharing', 'drag-and-drop', 'entering-data', 'hig'], engines=('chromium', 'webkit'))
async def s_t605(br):
    ctx, pg, errs = await g605(br)
    said, mail = '#rp-commit .rp-row:nth-of-type(1) [data-k=said]', '#rp-recip .rp-row:nth-of-type(2) [data-k=email]'

    # ── Entering data: labels, hints, suggestions ──
    lab = await pg.evaluate("""(()=>{ const r=document.querySelector('#rp-commit .rp-row'); return [...r.querySelectorAll('input,select')].map(i=>{ const l=i.closest('label'), s=l&&l.querySelector('span');
      return [s?s.textContent:'', !!s && s.getClientRects().length>0 && parseFloat(getComputedStyle(s).fontSize)>=11, i.placeholder||'']; }); })()""")
    ok('n605: each of a commitment\'s fields has its label above it ("We said", "Owner", "This week we saw", "Status"), and the hints are hints (the fields had hints only, so once filled nothing said which was which)',
       [x[0] for x in lab] == ['We said', 'Owner', 'This week we saw', 'Status'] and all(x[1] for x in lab) and lab[0][2] != 'We said…', lab)
    await pg.focus('#rp-commit [data-k=owner]'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(200)   # n625: Owner is a Pravix combo box
    own = await pg.evaluate("(()=>{ const l=document.getElementById('rp-cbl'); return l?[...l.querySelectorAll('[role=option]')].map(o=>o.dataset.v).sort():null })()")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
    ok('n605: Owner suggests the owners used in earlier weeks ("Dr. Okafor", "Ops"); it was typed from nothing every time', own == ['Dr. Okafor', 'Ops'], own)

    # ── Entering data: rows appear as they are needed ──
    n0 = await pg.evaluate("[document.querySelectorAll('#rp-commit .rp-row').length, document.querySelectorAll('#rp-recip .rp-row').length]")
    await pg.fill(said, 'Try a second triage nurse'); await pg.fill(mail, 'ann@vca.com'); await pg.wait_for_timeout(150)
    n1 = await pg.evaluate("[document.querySelectorAll('#rp-commit .rp-row').length, document.querySelectorAll('#rp-recip .rp-row').length]")
    for i in (2, 3, 4): await pg.fill(f'#rp-commit .rp-row:nth-of-type({i}) [data-k=said]', f'Commitment {i}')
    n2 = await pg.evaluate("document.querySelectorAll('#rp-commit .rp-row').length")
    for i in (2, 3, 4): await pg.fill(f'#rp-commit .rp-row:nth-of-type({i}) [data-k=said]', '')
    ok('n605: a new empty row appears as soon as the last one is used, for a commitment (up to four) and for a recipient (there was one empty row, and no new one until the report was reopened)', n0 == [1, 2] and n1 == [2, 3] and n2 == 4, (n0, n1, n2))
    d1 = await pg.evaluate(DIRTY)
    ok('n605: "Not saved yet" shows beside Save commitments and Save recipients once something is typed', d1 == [True, True], d1)

    # ── Entering data: typing survives a service switch, and closing and reopening the report ──
    await pg.click('#rp .rp-seg button[data-svc=ICU]'); await pg.wait_for_timeout(500)
    a = await pg.evaluate(f"[{SAID}[0], {ROWS}[1], {DIRTY}]")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await go(pg, '#report/2026-10-12')
    b = await pg.evaluate(f"[{SAID}[0], {ROWS}[1], {DIRTY}]")
    ok('n605: what was typed in both forms is still there after switching to ICU, and after closing and reopening the report, still marked "Not saved yet" (both threw it away without a word)',
       a == ['Try a second triage nurse', 'ann@vca.com', [True, True]] and b == a, (a, b))
    bu = await pg.evaluate("(()=>{ const e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented })()")
    ok('n605: leaving the page with unsaved typing asks first', bu is True, bu)

    # ── Entering data: an email is checked when its field is left; a half-filled commitment is marked, not dropped ──
    await pg.fill(mail, 'ann@vca'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(200)
    e1 = await pg.evaluate("[[...document.querySelectorAll('#rp-recip .rp-err')].map(e=>e.textContent), document.querySelectorAll('#rp-recip [data-k=email]')[1].getAttribute('aria-invalid'), !!window.__fs['grid_config/recipients']]")
    ok('n605: a mistyped email is marked as soon as its field is left, before Save ("Enter the full email address, like name@vca.com.")', e1 == [['Enter the full email address, like name@vca.com.'], 'true', False], e1)
    await pg.fill(mail, 'ann@vca.com')
    await pg.evaluate("document.querySelectorAll('#rp-recip .rp-row')[1].querySelector('[data-s=ICU]').click()")
    await pg.fill('#rp-commit .rp-row:nth-of-type(2) [data-k=owner]', 'Ops'); await pg.click('[data-save="commit"]'); await pg.wait_for_timeout(400)
    c1 = await pg.evaluate("[[...document.querySelectorAll('#rp-commit .rp-err')].map(e=>e.textContent), document.activeElement.dataset.k, ((window.__fs['grid_config/commitments'].weeks||{})['2026-10-12']||null)]")
    ok('n605: a commitment with an owner but no "We said" is marked in place with the focus on it, and nothing is saved (the row was dropped without a word)', c1 == [['Add what the team said, or clear this row.'], 'said', None], c1)
    await pg.fill('#rp-commit .rp-row:nth-of-type(2) [data-k=owner]', ''); await pg.click('[data-save="commit"]'); await pg.wait_for_timeout(500)
    c2 = await pg.evaluate(f"[(window.__fs['grid_config/commitments'].weeks['2026-10-12']||[]).map(x=>x.said), {SAID}, {DIRTY}[0], (document.activeElement.dataset||{{}}).save, Object.keys(window.__fs['grid_config/commitments'].weeks).length]")
    ok('n605: once it is right the commitment saves beside the earlier weeks\', the form is redrawn from what was saved with one empty row, "Not saved yet" goes, and the focus is back on Save commitments',
       c2 == [['Try a second triage nurse'], ['Try a second triage nurse', ''], False, 'commit', 2], c2)

    # ── Collaboration and sharing: who the report goes to, beside the button that sends it ──
    t0 = await pg.evaluate("(document.querySelector('#rp-to span')||{}).textContent||''")
    dialogs = await ask_on(pg, True)   # n622: Grid's own alert
    await pg.click('#rp [data-act=review]'); await pg.wait_for_timeout(500)
    g = await pg.evaluate(f"[{TOAST}, window.__fs['grid_reports/2026-10-12'].status]")
    ok('n605: under the report\'s buttons it says "No recipients are saved yet, so every copy comes to daniel.giordano@pravix.app." (nothing near Mark reviewed said who the report goes to)', t0 == 'No recipients are saved yet, so every copy comes to daniel.giordano@pravix.app.', t0)
    ok('n605: Mark reviewed waits while the list of recipients has unsaved changes: an alert says to save it first, no question is asked and the week stays "ready" (the report would have gone to the old list)',
       dialogs == [] and g[0][:2] == [True, 'alert'] and g[0][2].startswith('Save who gets the report first') and g[1] == 'ready', (dialogs, g))
    await pg.evaluate("document.querySelector('#rp-toast button').click()")
    await pg.click('[data-save="recip"]'); await pg.wait_for_timeout(500)
    r1 = await pg.evaluate(f"[((window.__fs['grid_config/recipients']||{{}}).list||[]).map(x=>x.email+':'+x.services.join('+')), {ROWS}, {DIRTY}[1], (document.activeElement.dataset||{{}}).save, document.querySelector('#rp-to span').textContent]")
    ok('n605: after Save recipients there is a new empty row at once, the focus is on Save recipients, and the line under the buttons reads "Goes to 2 people: daniel.giordano@pravix.app, ann@vca.com."',
       r1 == [['daniel.giordano@pravix.app:ER+ICU+Surgery', 'ann@vca.com:ICU'], ['daniel.giordano@pravix.app', 'ann@vca.com', ''], False, 'recip', 'Goes to 2 people: daniel.giordano@pravix.app, ann@vca.com.'], r1)
    await pg.click('#rp [data-act=who]'); await pg.wait_for_timeout(300)
    w1 = await pg.evaluate("[document.activeElement===document.querySelector('#rp-recip [data-k=email]'), document.querySelector('#rp [data-act=who]').getAttribute('aria-label'), (()=>{const r=document.activeElement.getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight})()]")
    ok('n605: "Change" beside that line (named "Change who gets the report") goes to the list, with the first address in focus and in view', w1 == [True, 'Change who gets the report', True], w1)

    # ── Entering data: several addresses pasted into a field become a row each ──
    last = "#rp-recip .rp-row:nth-of-type(3) [data-k=email]"
    await pg.evaluate("document.querySelectorAll('#rp-recip .rp-row')[2].querySelector('[data-s=Surgery]').click()")
    pv = await pg.evaluate(PASTE, [last, 'Bea Ito <bea@vca.com>; carl@vca.com, ANN@vca.com\nnot-an-address'])
    await pg.wait_for_timeout(300)
    p1 = await pg.evaluate(f"[{ROWS}, [...document.querySelectorAll('#rp-recip .rp-row')].slice(2,4).map(r=>[...r.querySelectorAll('[data-s]')].filter(c=>c.checked).map(c=>c.dataset.s).join('+')), {TOAST}]")
    ok('n605: a pasted list ("Bea Ito <bea@vca.com>; carl@vca.com, ANN@vca.com …") becomes one row per new address, with the services of the row it was pasted into, skipping the one already on the list; a message says to check and save (it stayed one unusable string)',
       pv is True and p1[0] == ['daniel.giordano@pravix.app', 'ann@vca.com', 'bea@vca.com', 'carl@vca.com', ''] and p1[1] == ['Surgery', 'Surgery'] and p1[2][1] == 'status' and p1[2][2].startswith('2 addresses added'), (pv, p1))
    one = await pg.evaluate(PASTE, ['#rp-recip .rp-row:nth-of-type(5) [data-k=email]', 'dee@vca.com'])
    ok('n605: a single pasted address is left to the browser', one is False, one)
    await pg.click('[data-save="recip"]'); await pg.wait_for_timeout(500)

    # ── Collaboration and sharing: the question and the confirmation say who gets it ──
    await pg.click('#rp [data-act=review]'); await pg.wait_for_timeout(700)
    rv = await pg.evaluate(f"[{TOAST}, window.__fs['grid_reports/2026-10-12'].status, (document.querySelector('#rp-to span')||{{}}).textContent]")
    ok('n605: with the list saved, the review question says "Grid emails 4 people their copy within about 15 minutes" and the confirmation "Reviewed. 4 people get their copy…" (both said "each director", whoever was on the list)',
       len(dialogs) == 1 and 'Grid emails 4 people their copy' in dialogs[0] and rv[0][1] == 'status' and rv[0][2].startswith('Reviewed. 4 people get their copy') and rv[1] == 'reviewed' and rv[2].startswith('Goes to 4 people: daniel.giordano@pravix.app, ann@vca.com, bea@vca.com and 1 more.'), (dialogs, rv))

    # ── Entering data: signing out forgets what was typed; a clipped field shows all of it on hover ──
    long = 'Move the second triage nurse to Saturdays from noon to eight and review the waits again in two weeks'
    await pg.fill('#rp-commit .rp-row:nth-of-type(2) [data-k=said]', long); await pg.hover('#rp-commit .rp-row:nth-of-type(2) [data-k=said]'); await pg.wait_for_timeout(150)
    tip = await pg.evaluate("[document.querySelectorAll('#rp-commit [data-k=said]')[1].title, document.querySelectorAll('#rp-commit [data-k=said]')[0].title]")
    ok('n605 (Mac): a field too narrow for what it holds shows all of it on hover; one that fits shows no tooltip', tip == [long, ''], tip)
    ok('n605: no page errors (report and forms)', not errs, errs[:3])
    await ctx.close()

    # ── Drag and drop: a dropped file never makes the browser leave Grid ──
    ctx, pg, errs = await g605(br, engine=True)
    d = {}
    d['drawer-png'] = await pg.evaluate(DRAG, ['#rp .rp-b', 'photo.png', 'image/png', 'file']); await pg.wait_for_timeout(200)
    t1 = await pg.evaluate(f"[{TOAST}, !document.getElementById('rp').hidden]")
    ok('n605: a picture dropped on the report is refused: the browser stays in Grid, the report stays open, and an alert says "Grid can’t open that file. Drop an .xlsx or .csv file." (the browser left Grid to show the file)',
       d['drawer-png'] == {'dragover': True, 'drop': True} and t1[0][:2] == [True, 'alert'] and t1[0][2] == 'Grid can’t open that file. Drop an .xlsx or .csv file.' and t1[1], (d, t1))
    await pg.evaluate("document.querySelector('#rp-toast button').click()")
    d['field-text'] = await pg.evaluate(DRAG, ['#rp-commit [data-k=said]', 'some words', '', 'text'])
    ok('n605: text dragged into a field is left to the browser', d['field-text']['dragover'] is False and d['field-text']['drop'] is False, d['field-text'])
    d['drawer-csv'] = await pg.evaluate(DRAG, ['#rp .rp-h', 'list.csv', 'text/csv', 'file'])
    await until(pg, "document.getElementById('rp').hidden", 4000); await pg.wait_for_timeout(1500)
    t2 = await pg.evaluate(f"[{TOAST}, document.getElementById('rp').hidden, window.__gridOpen==null, location.pathname]")
    ok('n605: a workbook dropped on the report opens in Grid like one dropped on the sheet: the report closes, a message says "Opening list.csv in Grid…", and the engine takes the file',
       d['drawer-csv']['drop'] is True and t2[0][2] == 'Opening list.csv in Grid…' and t2[0][1] == 'status' and t2[1] and t2[2] and t2[3] == '/grid/', (d['drawer-csv'], t2))
    d['pill'] = await pg.evaluate("(sel)=>{ const el=document.querySelector(sel), dt=new DataTransfer(); dt.items.add(new File(['x'],'a.csv',{type:'text/csv'})); const e=new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}); el.dispatchEvent(e); return e.defaultPrevented }", '#rp-pill')
    d['sheet'] = await pg.evaluate("(sel)=>{ const el=document.querySelector(sel), dt=new DataTransfer(); dt.items.add(new File(['x'],'a.csv',{type:'text/csv'})); const e=new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}); el.dispatchEvent(e); return e.defaultPrevented }", '#gridcraft_canvas')
    ok('n605: the Weekly report button takes a dropped workbook too, and the sheet\'s own drop handling is untouched', d['pill'] is True and d['sheet'] is True, (d['pill'], d['sheet']))
    await pg.evaluate("firebase.auth().signOut()"); await pg.wait_for_timeout(500)
    d['gate'] = await pg.evaluate(DRAG, ['.gate-card', 'list.csv', 'text/csv', 'file']); await pg.wait_for_timeout(300)
    gt = await pg.evaluate("[location.pathname, document.getElementById('gate').classList.contains('on'), window.__gridOpen==null]")
    ok('n605: on the sign-in card a dropped file does nothing: the browser stays on the card and no file is handed to Grid', d['gate'] == {'dragover': True, 'drop': True} and gt == ['/grid/', True, True], (d['gate'], gt))
    at = await pg.evaluate("['gate-email','gate-pass'].map(i=>{const e=document.getElementById(i); return [e.getAttribute('autocapitalize'), e.getAttribute('spellcheck'), e.getAttribute('enterkeyhint'), e.autocomplete, e.value]})")
    ok('n605: the gate\'s email field doesn\'t capitalise or spell-check, Return says Next then Go, and the password field is empty', at == [['none', 'false', 'next', 'username', ''], [None, None, 'go', 'current-password', '']], at)
    ok('n605: no page errors (drops)', not errs, errs[:3])
    await ctx.close()

    # ── Entering data: signing out forgets what was typed (the same person, so the page isn't reloaded) ──
    same = '{"uid":"u-daniel.giordano@pravix.app","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
    ctx, pg, errs = await new_page(br, user=same, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(400)
    await pg.fill('#rp-commit [data-k=said]', 'Typed, not saved'); await pg.fill('#rp-recip .rp-row:nth-of-type(2) [data-k=email]', 'ann@vca.com')
    await pg.evaluate("window.__n605=1; firebase.auth().signOut()"); await pg.wait_for_timeout(400)
    bu = await pg.evaluate("(()=>{ const e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented })()")
    await pg.evaluate("firebase.auth().signInWithEmailAndPassword('daniel.giordano@pravix.app','right-password')"); await pg.wait_for_timeout(900); await go(pg, '#report/2026-10-12')
    so = await pg.evaluate(f"[window.__n605===1, {SAID}, {ROWS}, {DIRTY}]")
    ok('n605: signing out forgets the unsaved typing (n603), and leaving no longer asks: the same person, signed in again on the same page, finds the forms as they were saved',
       bu is False and so == [True, [''], ['daniel.giordano@pravix.app', ''], [False, False]], (bu, so))
    await ctx.close()

    # ── iPhone: the new controls on touch ──
    ctx, pg, errs = await g605(br, vp=(390, 844), touch=True)
    ip = await pg.evaluate("""(()=>{ const b=document.querySelector('#rp [data-act=who]').getBoundingClientRect(), f=document.querySelector('#rp-commit [data-k=said]').getBoundingClientRect(), o=document.querySelector('#rp-commit [data-k=owner]').getBoundingClientRect(), sc=document.querySelector('#rp .rp-b');
      return [Math.round(b.height)>=44 && Math.round(b.width)>=44, Math.round(f.height)>=44, o.top>f.bottom-1, sc.scrollWidth-sc.clientWidth]; })()""")
    ok('n605 (iPhone): "Change" is 44 pt, a commitment\'s fields stack one under the other with their labels, and nothing scrolls sideways', ip == [True, True, True, 0], ip)
    await ctx.close()
