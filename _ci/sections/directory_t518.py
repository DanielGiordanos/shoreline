"""n518 · Directory against the HIG: Edit menus, Home Screen quick actions, Menus."""
from core import *
from helpers import *

U518 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
LANGS518 = "(()=>{EMPLOYEES[0].languages=[{name:'Spanish'}];EMPLOYEES[2].languages=[{name:'Spanish'}];EMPLOYEES[1].languages=[{name:'Portuguese'}];buildLangMenu();})()"


async def dir518(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U518, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


async def menu518(pg, which):
    sel = '.lang-menu' if which == 'lang' else '.dept-menu:not(.lang-menu)'
    return await pg.evaluate("""(sel=>{const d=document.querySelector('details'+sel),p=d.querySelector('.dept-menu-popover');
      const a=document.activeElement;
      return {open:d.open,role:p.getAttribute('role'),name:p.getAttribute('aria-label'),
        items:[...p.children].map(c=>c.getAttribute('role')==='separator'?'—':[(c.getAttribute('aria-label')||c.textContent).trim(),c.getAttribute('role'),c.getAttribute('aria-checked'),c.getAttribute('aria-pressed')]),
        focus:a===d.querySelector('summary')?'summary':(p.contains(a)?(a.getAttribute('aria-label')||a.textContent).trim():(a&&a.outerHTML.slice(0,90))),
        check:[...p.querySelectorAll('[aria-checked=true]')].map(c=>getComputedStyle(c,'::after').content)}})""", sel)


@section(id='t518', title='n518 · Directory: Departments and Languages are menus you can use from the keyboard, with All first and a checkmark; one at a time; touch and hold on contact words selects them; copying skips control labels',
         apps=['directory'], topics=['menus', 'edit-menus', 'quick-actions'], engines=('chromium', 'webkit'))
async def s_t518(br):
    ctx, pg, errs = await dir518(br)
    # ── Menus: Departments ──
    m = await menu518(pg, 'dept')
    ok('Departments is a menu named "Departments" (it was a disclosure holding pressed buttons)', m['role'] == 'menu' and m['name'] == 'Departments', m)
    ok('its items are choices (menuitemradio, no aria-pressed), "All departments" first and chosen, then a separator',
       m['items'][0][:3] == ['All departments', 'menuitemradio', 'true'] and m['items'][1] == '—' and all(i == '—' or (i[1] == 'menuitemradio' and i[3] is None) for i in m['items']), m['items'][:4])
    sel0 = await pg.evaluate("dirSel")
    await pg.focus('.dept-menu:not(.lang-menu)>summary'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(250)
    m = await menu518(pg, 'dept')
    ok('↓ on the button opens the menu at the chosen item', m['open'] and m['focus'] == 'All departments', m['focus'])
    await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(120); a = (await menu518(pg, 'dept'))['focus']
    await pg.keyboard.press('End'); await pg.wait_for_timeout(120); b = (await menu518(pg, 'dept'))['focus']
    await pg.keyboard.press('Home'); await pg.wait_for_timeout(120); c = (await menu518(pg, 'dept'))['focus']
    await pg.keyboard.press('o'); await pg.wait_for_timeout(120); d = (await menu518(pg, 'dept'))['focus']
    ok('↓, End, Home and a typed letter move through the items', (a, b, c, d) == ('Emergency Medicine', 'Administration', 'All departments', 'Oncology'), (a, b, c, d))
    ok('…and the keys stay in the menu: the card selection behind it doesn’t move (↓ moved it)', await pg.evaluate("dirSel") == sel0, sel0)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    m = await menu518(pg, 'dept'); f = await pg.evaluate("activeFilter")
    ok('Return chooses: the filter is Oncology, the menu closes, focus is back on its button, Oncology has the checkmark',
       f == 'Oncology' and not m['open'] and m['focus'] == 'summary' and [i[0] for i in m['items'] if i != '—' and i[2] == 'true'] == ['Oncology'], (f, m['open'], m['focus']))
    ok('the checkmark is drawn for the chosen item', m['check'] and all(x not in ('none', 'normal', '') for x in m['check']), m['check'])
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    m = await menu518(pg, 'dept')
    ok('Return on the button opens the menu at the chosen item (Oncology)', m['open'] and m['focus'] == 'Oncology', m['focus'])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    m = await menu518(pg, 'dept')
    ok('Esc closes the menu and puts focus back on its button (it stayed open)', not m['open'] and m['focus'] == 'summary', m)
    await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(200)
    await pg.keyboard.press('Control+.' if ENGINE != 'webkit' else 'Meta+.'); await pg.wait_for_timeout(250)
    m = await menu518(pg, 'dept')
    ok('⌘. (Ctrl+. off a Mac) closes it too', not m['open'] and m['focus'] == 'summary', m['open'])
    await pg.evaluate("document.querySelector('.dept-menu:not(.lang-menu) .n518-all').click()"); await pg.wait_for_timeout(400)
    ok('All departments puts back everyone', await pg.evaluate("activeFilter") == 'all')
    # Doctors chosen outside the menu: All departments is the menu's state, and choosing it doesn't undo Doctors
    await pg.evaluate("setFilter('Doctors',document.querySelector('#filterChips>.chip[data-filter=Doctors]'))"); await pg.wait_for_timeout(300)
    m = await menu518(pg, 'dept')
    ok('with Doctors chosen, the menu shows All departments as its choice', [i[0] for i in m['items'] if i != '—' and i[2] == 'true'] == ['All departments'], m['items'][:3])
    await pg.evaluate("document.querySelector('.dept-menu:not(.lang-menu) .n518-all').click()"); await pg.wait_for_timeout(300)
    ok('…and choosing it leaves Doctors as it was', await pg.evaluate("activeFilter") == 'Doctors')
    await pg.evaluate("setFilter('all',document.querySelector('#filterChips>.chip[data-filter=all]'))"); await pg.wait_for_timeout(300)
    # ── one at a time; a click elsewhere ──
    await pg.click('.dept-menu:not(.lang-menu)>summary'); await pg.wait_for_timeout(250)
    await pg.click('.lang-menu>summary'); await pg.wait_for_timeout(250)
    st = await pg.evaluate("[...document.querySelectorAll('details.dept-menu')].map(d=>d.open)")
    ok('opening Languages closes Departments: one menu at a time (both stayed open)', st == [False, True], st)
    await pg.mouse.click(1300, 150); await pg.wait_for_timeout(250)
    st = await pg.evaluate("[...document.querySelectorAll('details.dept-menu')].map(d=>d.open)")
    ok('a click elsewhere closes the open menu (it stayed open)', st == [False, False], st)
    # ── Languages ──
    await pg.evaluate(LANGS518); await pg.wait_for_timeout(200)
    m = await menu518(pg, 'lang')
    ok('Languages is named, starts with All languages (chosen) and a separator; VoiceOver hears "Spanish, 2 people", not "Spanish2"',
       m['name'] == 'Languages' and m['items'][0][:3] == ['All languages', 'menuitemradio', 'true'] and m['items'][1] == '—' and ['Spanish, 2 people', 'menuitemradio', 'false', None] in m['items'], m['items'])
    await pg.focus('#langSummary'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    await pg.keyboard.press('s'); await pg.wait_for_timeout(120); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(450)
    m = await menu518(pg, 'lang')
    ok('from the keyboard, Spanish is chosen and gets the checkmark (Languages had none); the menu closes on its button',
       await pg.evaluate("activeLang") == 'Spanish' and not m['open'] and m['focus'] == 'summary' and [i[0] for i in m['items'] if i != '—' and i[2] == 'true'] == ['Spanish, 2 people'] and m['check'] and m['check'][0] not in ('none', 'normal'), m)
    ok('no "Clear language filter" item: All languages takes its place', not any(i != '—' and 'Clear' in i[0] for i in m['items']), m['items'])
    await pg.focus('#langSummary'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    await pg.keyboard.press('Home'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    ok('All languages clears it', await pg.evaluate("activeLang") == '')
    ok('choosing a language no longer throws', not errs, errs)
    ok('Return on a language chooses it and nothing else: no profile opens behind the menu', not await pg.evaluate("document.getElementById('drawer').classList.contains('open')"))
    # ── Edit menus: copying skips control labels ──
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(700)
    cp = await pg.evaluate("(()=>{const d=document.getElementById('drawer');const r=document.createRange();r.selectNodeContents(d);getSelection().removeAllRanges();getSelection().addRange(r);const s=getSelection().toString().replace(/\\s+/g,' ');getSelection().removeAllRanges();return s})()")
    ok('copying a profile gives its content, not control labels or initials ("HG", "+23 more in Organization", "Find in organization")',
       'Heather Galano' in cp and '(475) 342-8546' in cp and 'Find in organization' not in cp and 'more in Organization' not in cp and not cp.strip().startswith('HG'), cp[:160])
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)
    # the person menu's label has no article
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelector('#empGrid .emp-card').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:300,clientY:300}))"); await pg.wait_for_timeout(400)
    it = await pg.evaluate("[...document.querySelectorAll('.pvx-cx [role=menuitem]')].map(b=>b.textContent.trim())")
    ok('the person menu says "Remove from directory" (no article)', 'Remove from directory' in it and 'Remove from the directory' not in it, it)
    await pg.keyboard.press('Escape'); await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(300)
    await ctx.close()
    # ── Edit menus: touch and hold on contact words ──
    ctx, pg, errs = await dir518(br, vp=(390, 844), touch=True)
    b = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('#empGrid .emp-card')].find(c=>c.querySelector('.emp-contact-item'));c.scrollIntoView({block:'center'});const r=c.querySelector('.emp-contact-item').getBoundingClientRect(),v=c.querySelector('.emp-visual').getBoundingClientRect();return {x:r.left+Math.min(20,r.width/2),y:r.top+r.height/2,vx:v.left+v.width/2,vy:v.top+v.height-6}})()")
    hold = "(([x,y])=>{const t=document.elementFromPoint(x,y);t.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:x,clientY:y,isPrimary:true}));return t.className})"
    t1 = await pg.evaluate(hold, [b['x'], b['y']]); await pg.wait_for_timeout(750)
    o1 = await pg.evaluate("PvxCtx.isOpen()")
    await pg.evaluate("document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch'}))")
    ok('touch and hold on a card’s phone number leaves it to the system’s selection and edit menu (the person menu took it)', not o1, (t1, o1))
    t2 = await pg.evaluate(hold, [b['vx'], b['vy']]); await pg.wait_for_timeout(750)
    o2 = await pg.evaluate("PvxCtx.isOpen()")
    ok('touch and hold elsewhere on the card still opens the person menu', o2, t2)
    await ctx.close()
