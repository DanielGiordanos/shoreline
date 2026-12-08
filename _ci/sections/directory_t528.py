"""n528 · Directory against the HIG: Toggles, Virtual keyboards, Activity rings."""
from core import *
from helpers import *

U528 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'

RADIOS = """[...document.querySelectorAll('#filterChips>.chip[role=radio]')].filter(r=>r.getClientRects().length).map(r=>[r.dataset.filter, r.getAttribute('aria-checked'), r.tabIndex, r.getAttribute('aria-posinset')+'/'+r.getAttribute('aria-setsize'), r.hasAttribute('aria-pressed')])"""


BANNER = """(()=>{const i=document.getElementById('searchInput'), f=i.closest('.fs-search'), b=document.getElementById('editBanner'); const r=i.getBoundingClientRect(), fb=f.getBoundingClientRect(), bb=b.getBoundingClientRect();
  const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return {hit:h===i||i.contains(h), gap:Math.round(fb.top-bb.bottom), glass:getComputedStyle(f,'::before').opacity==='1', cls:f.className, st:(document.getElementById('n521Sentinel')||{getBoundingClientRect(){return{top:null}}}).getBoundingClientRect().top, bt:getComputedStyle(document.documentElement).getPropertyValue('--n528-bt')}})()"""


async def dir528(br, vp, touch=False, dark=True):
    ctx, pg, errs = await new_page(br, user=U528, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20 && window.pvxN528", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t528', title='n528 · Directory: a favorite keeps one name and says pressed; All, Doctors, Interns and Favorites are one choice (radio buttons, one Tab stop, arrows); a chart card is current, not pressed; on touch the on/off settings are switches and Service lead for is toggle buttons; Return does what its key says; nothing autocorrects a name',
         apps=['directory'], topics=['toggles', 'virtual-keyboards'], engines=('chromium', 'webkit'))
async def s_t528(br):
    # ── Mac ──
    ctx, pg, errs = await dir528(br, (1440, 900))
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture && !isFav(e.id)).id")
    nm = await pg.evaluate(f"EMPLOYEES.find(e=>e.id==={pid}).name")
    S = f"document.querySelector('#empGrid .emp-card[data-id=\"{pid}\"] .star-btn')"
    a = await pg.evaluate(f"[{S}.getAttribute('aria-label'), {S}.getAttribute('aria-pressed'), {S}.title]")
    await pg.evaluate(f"{S}.click()"); await pg.wait_for_timeout(400)
    b = await pg.evaluate(f"[{S}.getAttribute('aria-label'), {S}.getAttribute('aria-pressed'), {S}.title]")
    ok('a card’s star keeps one name (“Favorite <name>”) and says pressed when on; its tooltip says what a click does',
       a == ['Favorite ' + nm, 'false', 'Add to favorites'] and b == ['Favorite ' + nm, 'true', 'Remove from favorites'], [a, b])
    await pg.evaluate(f"openDrawer({pid})"); await pg.wait_for_timeout(800)
    P = "document.querySelector('#drawer [onclick^=\"toggleFav\"]')"
    d1 = await pg.evaluate(f"[{P}.getAttribute('aria-label'), {P}.getAttribute('aria-pressed'), {P}.title]")
    await pg.evaluate(f"{P}.click()"); await pg.wait_for_timeout(400)
    d2 = await pg.evaluate(f"[{P}.getAttribute('aria-label'), {P}.getAttribute('aria-pressed'), {P}.title]")
    ok('the profile’s star too (its name said “Remove from favorites” while pressed)',
       d1 == ['Favorite ' + nm, 'true', 'Remove from favorites'] and d2 == ['Favorite ' + nm, 'false', 'Add to favorites'], [d1, d2])
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)
    await pg.evaluate(f"toggleFav({pid})"); await pg.wait_for_timeout(500)   # a favorite, so the Favorites chip shows

    r = await pg.evaluate(RADIOS)
    ok('All, Doctors, Interns and Favorites are radio buttons, side by side: one checked, one Tab stop, “1 of 4” (they were toggles that couldn’t be switched off)',
       [x[0] for x in r] == ['all', 'Doctors', 'Interns', 'Favorites'] and [x[1] for x in r] == ['true', 'false', 'false', 'false'] and [x[2] for x in r] == [0, -1, -1, -1]
       and r[0][3] == '1/4' and r[3][3] == '4/4' and not any(x[4] for x in r), r)
    await pg.focus('#filterChips>.chip[data-filter="all"]'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
    k1 = await pg.evaluate("[activeFilter, document.activeElement.dataset.filter, document.activeElement.getAttribute('aria-checked'), document.activeElement.tabIndex]")
    await pg.keyboard.press('End'); await pg.wait_for_timeout(300)
    k2 = await pg.evaluate("[activeFilter, document.activeElement.dataset.filter]")
    await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
    k3 = await pg.evaluate("activeFilter")
    ok('→ chooses the next one and keeps the focus on it, End the last, and → wraps round to All',
       k1 == ['Doctors', 'Doctors', 'true', 0] and k2 == ['Favorites', 'Favorites'] and k3 == 'all', [k1, k2, k3])
    await pg.evaluate("setFilter('Oncology',document.querySelector('.dept-menu .chip[data-filter=Oncology]'))"); await pg.wait_for_timeout(300)
    r2 = await pg.evaluate(RADIOS)
    ok('choosing a department leaves none of the four checked, and All keeps the Tab stop', [x[1] for x in r2] == ['false'] * 4 and r2[0][2] == 0, r2)
    await pg.evaluate("setFilter('all',document.querySelector('#filterChips>.chip[data-filter=all]'))"); await pg.wait_for_timeout(200)

    kb = await pg.evaluate("""(()=>{const g=s=>document.querySelector(s); const at=(s,k)=>g(s)&&g(s).getAttribute(k);
      return {search:[at('#searchInput','enterkeyhint'),at('#searchInput','autocorrect'),at('#searchInput','spellcheck')]}})()""")
    ok('the search field’s Return key says Search, and it doesn’t autocorrect a name', kb['search'] == ['search', 'off', 'false'], kb)
    await pg.evaluate(f"openReport({pid})"); await pg.wait_for_timeout(800)
    await pg.focus('#rp-suggest'); await pg.keyboard.type('312'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    mr = await pg.evaluate("[document.activeElement.id, document.getElementById('reportScrim').classList.contains('show')]")
    ok('Mac, Report a problem: Return in Suggested correction goes on to What happened (it does nothing or sends from the first field)', mr == ['rp-why', True], mr)
    await pg.evaluate("document.getElementById('rp-suggest').value=''; dxClose('reportScrim')"); await pg.wait_for_timeout(400)
    if await pg.evaluate("!!document.querySelector('#reportScrim.show')"):
        await pg.click('#reportScrim button:has-text("Discard")'); await pg.wait_for_timeout(400)
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(500)
    ek = await pg.evaluate("""(()=>{const f=[...document.querySelectorAll('.edit-field')].filter(i=>i.getClientRects().length).slice(0,8);
      return [...new Set(f.map(i=>i.dataset.field+':'+i.getAttribute('enterkeyhint')+':'+(i.dataset.field==='phone'?'-':i.getAttribute('autocorrect'))))]})()""")
    ok('a card’s fields: Return says Done, and name, title and email don’t autocorrect', sorted(ek) == ['email:done:off', 'name:done:off', 'phone:done:-', 'title:done:off'], ek)
    tf = await pg.evaluate(f"(()=>{{const i=document.querySelector('.edit-field[data-field=title][data-id=\"{pid}\"]'); return i?1:0}})()")
    if tf:
        await pg.click(f'.edit-field[data-field=title][data-id="{pid}"]', click_count=3); await pg.keyboard.type('Charge Nurse'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        rt = await pg.evaluate(f"[document.activeElement&&document.activeElement.classList.contains('edit-field'), EMPLOYEES.find(e=>e.id==={pid}).title]")
        ok('Return in a card’s field keeps the change and leaves the field (it did nothing)', rt == [False, 'Charge Nurse'], rt)
    sc = await pg.evaluate("(schedOpen(EMPLOYEES[0].name), [...document.querySelectorAll('#schedRows .se-work')].map(c=>c.getAttribute('role')+':'+c.type+':'+Math.round(c.getBoundingClientRect().width)))")
    ok('Mac: Edit schedule keeps its checkboxes (a switch is for touch)', len(sc) == 7 and all(x.startswith('null:checkbox:') and int(x.split(':')[2]) < 20 for x in sc), sc)
    await pg.evaluate("schedClose()")
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(800)
    await pg.click('.oc-card[data-oc]'); await pg.wait_for_timeout(500)
    oc = await pg.evaluate("[document.querySelectorAll('.oc-card[aria-pressed]').length, [...document.querySelectorAll('.oc-card[aria-current=true]')].map(c=>c.classList.contains('selected'))]")
    ok('a chart card is current when chosen, never pressed (it was a toggle)', oc[0] == 0 and oc[1] == [True], oc)
    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(600)
    await pg.evaluate("window.scrollTo(0,3000)"); await pg.wait_for_timeout(300)
    await until(pg, "getComputedStyle(document.querySelector('.apple-search-wrap .fs-search'),'::before').opacity==='1'", 3000)
    bn = await pg.evaluate(BANNER)
    ok('Mac, editing: the stuck search field sits below the editing banner, on its glass (it slid under the banner)', bn['hit'] and bn['gap'] >= 0 and bn['glass'], bn)
    ok('no ring-like progress element (no Activity rings)', await pg.evaluate("!document.querySelector('[role=progressbar],[role=meter],progress,meter')"), None)
    ok('no page errors (Mac)', not errs, errs)
    await ctx.close()

    # ── iPhone (touch) ──
    ctx, pg, errs = await dir528(br, (390, 844), touch=True)
    await pg.evaluate("enterDirEdit(); render(); schedOpen(EMPLOYEES[0].name)"); await pg.wait_for_timeout(700)
    sw = await pg.evaluate("""[...document.querySelectorAll('#schedRows .se-row')].map(r=>{const c=r.querySelector('.se-work'),l=r.querySelector('.se-on'),s=r.querySelector('.se-start');const a=c.getBoundingClientRect(),b=l.getBoundingClientRect();
      return [c.getAttribute('role'), c.getAttribute('aria-label'), Math.round(a.width)+'x'+Math.round(a.height), Math.round(b.height)>=44, a.left>b.left+b.width/2, l.textContent.trim(), c.checked, !!s.getClientRects().length]})""")
    ok('iPhone: each day of Edit schedule is a switch (51 × 31) at the end of a 44 pt row named for the day (13 pt checkboxes beside “SUN”)',
       len(sw) == 7 and all(x[0] == 'switch' and x[1].startswith('Works on ') and x[2] == '51x31' and x[3] and x[4] for x in sw) and sw[1][5] == 'Monday', sw[:2])
    ok('a day off shows no hours; a day worked shows them', all(x[7] == x[6] for x in sw), [[x[6], x[7]] for x in sw])
    await pg.click('#schedRows .se-row:nth-child(2) .se-on'); await pg.wait_for_timeout(300)
    on = await pg.evaluate("(()=>{const r=document.querySelectorAll('#schedRows .se-row')[1]; const c=r.querySelector('.se-work'); return [c.checked, !!r.querySelector('.se-start').getClientRects().length, getComputedStyle(c).backgroundColor, getComputedStyle(c,'::before').transform!=='none']})()")
    ok('tapping the row switches it on: the knob moves, the track turns green, the hours appear', on[0] and on[1] and on[3] and on[2] in ('rgb(48, 209, 88)', 'rgb(52, 199, 89)'), on)
    await pg.evaluate("schedClose()"); await pg.wait_for_timeout(300)
    if await pg.evaluate("!!document.querySelector('#schedScrim.show')"):   # it asks before throwing the change away (n508)
        await pg.click('#schedScrim button:has-text("Discard")'); await pg.wait_for_timeout(400)
    ok('the schedule sheet closes (after Discard)', await pg.evaluate("!document.querySelector('#schedScrim.show')"), None)
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture).id")
    await pg.evaluate(f"openDrawer({pid})"); await pg.wait_for_timeout(900)
    dr = await pg.evaluate("""(()=>{const sw=[...document.querySelectorAll('#drawer #ie-published, #drawer .le-help')].map(c=>[c.getAttribute('role'),Math.round(c.getBoundingClientRect().width),Math.round(c.closest('label').getBoundingClientRect().height)>=44,parseFloat(getComputedStyle(c.closest('label')).fontSize)]);
      const ch=[...document.querySelectorAll('#relEditor .chip-wrap>label.dx-check')].map(l=>Math.round(l.getBoundingClientRect().height));
      const sel=document.querySelector('#langRows .le-level'); const cs=getComputedStyle(sel); const cv=document.createElement('canvas').getContext('2d'); cv.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
      const txt=sel.options[sel.selectedIndex].text, w=cv.measureText(txt).width, room=sel.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
      return {sw, ch:[Math.min(...ch), ch.length], fits:[txt, Math.round(w), Math.round(room)]}})()""")
    ok('Published and Can help are switches in 44 pt rows at 16 pt', len(dr['sw']) >= 2 and all(x[0] == 'switch' and x[1] == 51 and x[2] and x[3] >= 16 for x in dr['sw']), dr['sw'])
    ok('Service lead for: ten toggle buttons 44 pt tall (15 pt checkboxes)', dr['ch'][1] == 10 and dr['ch'][0] >= 44, dr['ch'])
    await pg.evaluate("document.querySelector('#relEditor .rel-lead').click()"); await pg.wait_for_timeout(200)
    lc = await pg.evaluate("(()=>{const l=document.querySelector('#relEditor .chip-wrap>label.dx-check'); return [l.querySelector('input').checked, getComputedStyle(l,'::before').content!=='none', getComputedStyle(l).backgroundColor]})()")
    ok('a chosen one shows a checkmark and a tint, not only a colour', lc[0] and lc[1], lc)
    await pg.evaluate("document.querySelector('#relEditor .rel-lead').click()")
    ok('a language’s Proficiency shows “Not specified” whole at 16 pt (n527 cut it to “Not specifie”)', dr['fits'][0] == 'Not specified' and dr['fits'][1] <= dr['fits'][2] - 18, dr['fits'])
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)

    n0 = await pg.evaluate("EMPLOYEES.length")
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(800)
    await pg.tap('#f-firstName'); await pg.keyboard.type('Rowan'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    a1 = await pg.evaluate("[document.activeElement.id, EMPLOYEES.length, document.getElementById('f-firstName').getAttribute('enterkeyhint')]")
    ok('iPhone, Add team member: Return in First name goes to Last name, as its “next” key says (it added the person)', a1 == ['f-lastName', n0, 'next'], a1)
    await pg.keyboard.type('Quill'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    a2 = await pg.evaluate("document.activeElement.id")
    ok('… and from Last name to Job title', a2 == 'f-title', a2)
    kb = await pg.evaluate("['f-title','f-specialty','f-reportsTo','f-intro'].map(id=>{const i=document.getElementById(id); return id+':'+i.getAttribute('enterkeyhint')+':'+i.getAttribute('autocorrect')+':'+i.autocapitalize})")
    ok('job title and specialty capitalize each word and don’t autocorrect; the last field’s key says Done', kb == ['f-title:next:off:words', 'f-specialty:next:off:words', 'f-reportsTo:next:off:words', 'f-intro:done:null:'], kb)
    await pg.focus('#f-intro'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700)
    a3 = await pg.evaluate("EMPLOYEES.length")
    ok('Return in the last field adds the person', a3 == n0 + 1, [n0, a3])
    await pg.evaluate("document.getElementById('addModalOverlay').classList.contains('show') && closeAddModal && closeAddModal()"); await pg.wait_for_timeout(300)

    await pg.evaluate("window.scrollTo(0,3000)"); await pg.wait_for_timeout(500)
    bn = await pg.evaluate(BANNER)
    ok('iPhone, editing: the stuck search field sits below the editing banner and can be tapped (it slid under the banner)', bn['hit'] and bn['gap'] >= 0, bn)
    await pg.tap('#searchInput'); await pg.keyboard.type('galano'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    se = await pg.evaluate("[document.activeElement && document.activeElement.id, document.getElementById('searchInput').value]")
    ok('iPhone: Return in search puts the keyboard away and keeps the search (it did nothing)', se[0] != 'searchInput' and se[1] == 'galano', se)
    await pg.evaluate("(()=>{const i=document.getElementById('searchInput'); i.value=''; i.dispatchEvent(new Event('input',{bubbles:true}))})()")
    await pg.evaluate(f"openReport({pid})"); await pg.wait_for_timeout(800)
    await pg.focus('#rp-suggest'); await pg.keyboard.type('312'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    rp = await pg.evaluate("[document.activeElement.id, document.getElementById('reportScrim').classList.contains('show'), document.getElementById('rp-reporter').getAttribute('enterkeyhint')]")
    ok('Report a problem: Return in Suggested correction goes on to What happened; Your name’s key says Send', rp == ['rp-why', True, 'send'], rp)
    ok('no page errors (iPhone)', not errs, errs)
    await ctx.close()
