"""n525 · Directory against the HIG: Color wells, Combo boxes, Digit entry views."""
from core import *
from helpers import *

U525 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir525(br, vp, touch=False, dark=True):
    ctx, pg, errs = await new_page(br, user=U525, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


LIST = """(sel)=>{const i=document.querySelector(sel); if(!i) return null; const id=i.getAttribute('aria-controls'); const l=id&&document.getElementById(id);
  if(!l||l.hidden) return {open:false, exp:i.getAttribute('aria-expanded')};
  const r=l.getBoundingClientRect(), f=i.getBoundingClientRect(); const os=[...l.querySelectorAll('[role=option]')];
  const top=document.elementFromPoint(r.x+r.width/2, r.y+Math.min(30,r.height/2));
  return {open:true, exp:i.getAttribute('aria-expanded'), heads:[...l.querySelectorAll('.n525-h')].map(h=>h.textContent), opts:os.map(o=>o.textContent),
    lw:Math.round(r.width), fw:Math.round(f.width), lx:Math.round(r.x), fx:Math.round(f.x), top:Math.round(r.top), bottom:Math.round(r.bottom), vh:innerHeight,
    onTop:!!(top&&l.contains(top)), wrap:os.length?getComputedStyle(os[0]).whiteSpace:'', minH:os.length?Math.round(Math.min(...os.map(o=>o.getBoundingClientRect().height))):0,
    act:i.getAttribute('aria-activedescendant'), focus:document.activeElement===i}}"""


@section(id='t525', title='n525 · Directory: Reports to, Specialty and Language are combo boxes — the likely choices first under headings (the department’s usual, then the Directory’s own values), a chevron on a Mac, the list at the field’s width, typed values kept; the language rows are named; Add team member’s buttons reach the sheet’s edge and an iPhone sheet is solid',
         apps=['directory'], topics=['combo-boxes', 'entering-data', 'sheets'], engines=('chromium', 'webkit'))
async def s_t525(br):
    # ── Mac ──
    ctx, pg, errs = await dir525(br, (1440, 900))
    await pg.evaluate("dirEditMode=true; openAddModal()"); await pg.wait_for_timeout(800)
    a = await pg.evaluate("(()=>{const i=document.getElementById('f-reportsTo'); const l=document.getElementById(i.getAttribute('aria-controls')||'x'); return [i.getAttribute('role'), i.hasAttribute('list'), i.getAttribute('aria-expanded'), l&&l.getAttribute('role')]})()")
    ok('Mac: Reports to is a combo box (combobox with its own listbox, not the browser’s suggestion list)', a == ['combobox', False, 'false', 'listbox'], a)
    ch = await pg.evaluate("(()=>{const i=document.getElementById('f-reportsTo'), b=i.parentNode.querySelector('.n525-chev'); if(!b||!b.getClientRects().length) return null; const r=b.getBoundingClientRect(), f=i.getBoundingClientRect(); return [b.getAttribute('aria-label'), b.tabIndex, r.right<=f.right && r.left>f.right-40 && r.top>=f.top && r.bottom<=f.bottom]})()")
    ok('Mac: a pull-down chevron at the end of the field, “Show names”, out of the Tab order', ch == ['Show names', -1, True], ch)
    await pg.click('#f-reportsTo ~ .n525-chev'); await pg.wait_for_timeout(400)
    L = await pg.evaluate(LIST, '#f-reportsTo')
    dept = await pg.evaluate("(()=>{const s=document.getElementById('f-dept'); return [s.value, s.options[s.selectedIndex].textContent.trim()]})()")
    usual = await pg.evaluate("""(d)=>{const c={}; EMPLOYEES.filter(e=>e&&e.name&&!e._fixture&&e.dept===d&&e.reportsTo).forEach(e=>c[e.reportsTo]=(c[e.reportsTo]||0)+1); return Object.keys(c).sort((a,b)=>(c[b]-c[a])||a.localeCompare(b))[0]||null}""", dept[0])
    ok('Mac: the chevron opens the list with the cursor kept in the field', L and L['open'] and L['exp'] == 'true' and L['focus'], L and {k: L[k] for k in ('open', 'exp', 'focus')})
    ok('Mac: likely choices first, under headings: the department’s usual, then the Directory’s own, then everyone', L and L['heads'] == ['Usual for ' + dept[1], 'Used in the Directory', 'Everyone'], L and L['heads'])
    ok('Mac: the first choice is what most of the department reports to (' + str(usual) + ')', L and usual and L['opts'][0] == usual, L and L['opts'][:3])
    ok('Mac: each choice once, the pairs and groups people really report to included', L and len(L['opts']) == len(set(L['opts'])) and any(' & ' in o for o in L['opts']), L and len(L['opts']))
    ok('Mac: the list is the field’s width, on top, inside the window, and its choices wrap', L and L['lw'] == L['fw'] and L['lx'] == L['fx'] and L['onTop'] and L['top'] >= 0 and L['bottom'] <= L['vh'] and L['wrap'] == 'normal', L and {k: L[k] for k in ('lw', 'fw', 'lx', 'fx', 'onTop', 'top', 'bottom', 'wrap')})
    await pg.click('#f-reportsTo ~ .n525-chev'); await pg.wait_for_timeout(300)
    ok('Mac: the chevron closes it again', not (await pg.evaluate(LIST, '#f-reportsTo'))['open'], None)
    await pg.focus('#f-reportsTo'); await pg.keyboard.type('grego', delay=25); await pg.wait_for_timeout(300)
    L = await pg.evaluate(LIST, '#f-reportsTo')
    ok('Mac: typing narrows the list to matching names', L and L['open'] and L['opts'] and all('greg' in o.lower() for o in L['opts']), L and L['opts'])
    await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(150)
    L2 = await pg.evaluate(LIST, '#f-reportsTo')
    ok('Mac: ↓ marks the first choice (aria-activedescendant)', L2 and L2['act'], L2 and L2['act'])
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    st = await pg.evaluate("[document.getElementById('f-reportsTo').value, document.getElementById('addModalOverlay').classList.contains('show')]")
    ok('Mac: Return chooses it, and the sheet stays open (Return didn’t add the contact)', L and st == [L['opts'][0], True], (st, L and L['opts'][:1]))
    await pg.fill('#f-reportsTo', ''); await pg.keyboard.type('Pat Example', delay=20); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(300)
    v = await pg.evaluate("document.getElementById('f-reportsTo').value")
    await pg.focus('#f-reportsTo'); await pg.fill('#f-reportsTo', ''); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(300)
    L = await pg.evaluate(LIST, '#f-reportsTo')
    ok('Mac: a typed name is kept as typed and isn’t added to the list', v == 'Pat Example' and L['open'] and 'Pat Example' not in L['opts'], (v, L and len(L['opts'])))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    st = await pg.evaluate("[!!document.querySelector('.n525-list:not([hidden])'), document.getElementById('addModalOverlay').classList.contains('show')]")
    ok('Mac: Esc closes the list only, not the sheet', st == [False, True], st)
    await pg.click('#f-specialty ~ .n525-chev'); await pg.wait_for_timeout(400)
    L = await pg.evaluate(LIST, '#f-specialty')
    sp = await pg.evaluate("[...new Set(EMPLOYEES.filter(e=>e&&!e._fixture&&e.specialty).map(e=>e.specialty.trim()))].length")
    ok('Specialty offers the Directory’s ' + str(sp) + ' specialties, the department’s usual first', L and L['open'] and L['heads'] and L['heads'][-1] == 'Used in the Directory' and len(L['opts']) == sp, L and (L['heads'], len(L['opts'])))
    await pg.click('#f-specialty ~ .n525-chev'); await pg.wait_for_timeout(200)
    f = await pg.evaluate("(()=>{const s=document.querySelector('#addModalOverlay .add-modal'); s.scrollTop=0; const f=s.querySelector('.modal-actions'); return [Math.round(s.getBoundingClientRect().bottom), Math.round(f.getBoundingClientRect().bottom), s.scrollHeight>s.clientHeight+1]})()")
    ok('Mac: Add team member’s buttons reach the sheet’s bottom edge (no fields showing below them)', abs(f[0] - f[1]) <= 2, f)
    ok('no page errors (Mac, Add team member)', not errs, errs)
    await ctx.close()

    # the language editor
    ctx, pg, errs = await dir525(br, (1440, 900))
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture&&!(empLangs(e)||[]).length).id")
    await pg.evaluate(f"dirEditMode=true; openDrawer({pid})"); await pg.wait_for_timeout(900)
    h = await pg.evaluate("(()=>{const h=document.querySelector('#langEditor .n525-lhead'), i=document.querySelector('#langRows .le-name'); return [h&&h.getClientRects().length?h.innerText.replace(/\\s+/g,' ').trim():null, i&&i.placeholder, i&&i.getAttribute('aria-label'), i&&i.getAttribute('role')]})()")
    ok('Languages: the rows are named above them (Language, Proficiency); the field’s example is an example', h == ['Language Proficiency', 'e.g. Spanish', 'Language', 'combobox'], h)
    await pg.evaluate("document.querySelector('#langRows .le-name').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
    fit = await pg.evaluate("""(()=>{const s=document.querySelector('#langRows .le-level'); const cs=getComputedStyle(s); const m=document.createElement('span'); m.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;font:'+cs.font; m.textContent=s.options[s.selectedIndex].textContent; document.body.appendChild(m); const need=m.getBoundingClientRect().width+parseFloat(cs.paddingLeft)+24; m.remove(); return [Math.round(s.getBoundingClientRect().width), Math.round(need)]})()""")
    ok('Languages: the proficiency pop-up shows its whole value (“Not specified” was cut to “Not spe”)', fit[0] >= fit[1], fit)
    await pg.click('#langRows .n525-chev'); await pg.wait_for_timeout(400)
    L = await pg.evaluate(LIST, '#langRows .le-name')
    ok('Languages: the chevron lists the languages, Spanish first, each wrapping inside the field’s width', L and L['open'] and L['heads'][-1] == 'Languages' and L['opts'][0] == 'Spanish' and L['lw'] == L['fw'] and L['wrap'] == 'normal', L and (L['heads'], L['opts'][:2], L['lw'], L['fw']))
    await pg.click('.n525-list [role=option][data-v="Spanish"]'); await pg.wait_for_timeout(500)
    saved = await pg.evaluate(f"(empLangs(EMPLOYEES.find(e=>e.id=={pid}))||[]).map(l=>l.name)")
    ok('Languages: choosing Spanish saves it, as typing would', saved == ['Spanish'], saved)
    await pg.evaluate("langAddRow()"); await pg.wait_for_timeout(400)
    foc = await pg.evaluate("(()=>{const xs=document.querySelectorAll('#langRows .le-name'); return document.activeElement===xs[xs.length-1]})()")
    ok('Languages: Add language still puts the cursor in the new row', foc, None)
    await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(300)
    L = await pg.evaluate("(()=>{const xs=document.querySelectorAll('#langRows .le-name'); const l=document.getElementById(xs[xs.length-1].getAttribute('aria-controls')); return l&&!l.hidden?[...l.querySelectorAll('[role=option]')].map(o=>o.textContent):null})()")
    ok('Languages: a language already on the list isn’t offered again', L and 'Spanish' not in L and 'Portuguese' in L, L and L[:3])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('Languages: Esc closes the list and leaves the profile open', await pg.evaluate("document.getElementById('drawer').classList.contains('open') && !document.querySelector('.n525-list:not([hidden])')"), None)
    ok('no page errors (Mac, Languages)', not errs, errs)
    await ctx.close()

    # ── iPhone (touch): no chevron, tapping opens the list ──
    ctx, pg, errs = await dir525(br, (390, 844), touch=True)
    await pg.evaluate("dirEditMode=true; openAddModal()"); await pg.wait_for_timeout(900)
    ok('iPhone: no chevron (combo boxes’ pull-down is a Mac control)', await pg.evaluate("!document.querySelector('#f-reportsTo ~ .n525-chev').getClientRects().length"), None)
    await pg.tap('#f-reportsTo'); await pg.wait_for_timeout(500)
    L = await pg.evaluate(LIST, '#f-reportsTo')
    ok('iPhone: tapping the empty field opens the list, inside the screen, choices 44 pt tall', L and L['open'] and L['top'] >= 0 and L['bottom'] <= L['vh'] and L['minH'] >= 44 and L['onTop'], L and {k: L[k] for k in ('top', 'bottom', 'minH', 'onTop')})
    first = L and L['opts'][0]
    await pg.tap('.n525-list [role=option]'); await pg.wait_for_timeout(400)
    ok('iPhone: tapping a choice puts it in the field', await pg.evaluate("document.getElementById('f-reportsTo').value") == first, first)
    bg = await pg.evaluate("getComputedStyle(document.querySelector('#addModalOverlay .add-modal')).backgroundColor")
    ok('iPhone: the full-screen sheet is solid, so nothing behind shows through', bg == 'rgb(18, 28, 48)', bg)
    ok('no page errors (iPhone)', not errs, errs)
    await ctx.close()
