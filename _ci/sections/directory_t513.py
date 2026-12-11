"""n513 · Directory against the HIG: Web views, Boxes, Collections."""
from core import *
from helpers import *

U513 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
V513 = """window.__fs=window.__fs||{};window.__fs['visits/vis-t513']={tenant_id:'shoreline',patient_name:'Test Patient Pepe',visit_code:'T-513',is_active:true,status:'Treatment',arrival_time:new Date(Date.now()-7200e3).toISOString(),care_team:{assignments:[{staff_id:'shoreline-staff-1',role:'primary',start_at:new Date(Date.now()-3600e3).toISOString(),status:'current',updated_by:'Test'}]}};"""


async def dir513(br, vp=(1440, 900), dark=True, reduce=False):
    ctx, pg, errs = await new_page(br, user=U513, vp=vp, dark=dark)
    await ctx.add_init_script(PINJS); await ctx.add_init_script(V513)
    if reduce: await pg.emulate_media(reduced_motion='reduce')
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t513', title='n513 · Directory: encounters open in Flow (not a missing page); no box inside a box; the people are lists to VoiceOver; an added person is shown, a removed one fades',
         apps=['directory'], topics=['web-views', 'boxes', 'collections'], engines=('chromium', 'webkit'))
async def s_t513(br):
    ctx, pg, errs = await dir513(br)

    # ── Web views: Patient assignments leads somewhere that exists ──
    await pg.evaluate("openDrawer(1)"); await until(pg, "document.querySelector('#pv-log a,#pv-log p')", 4000); await pg.wait_for_timeout(300)
    lk = await pg.evaluate("(()=>{const l=document.getElementById('pv-log');return l&&[[...l.querySelectorAll('a')].map(a=>a.getAttribute('href')),(document.getElementById('pa-num')||{}).textContent+' '+(document.getElementById('pa-say')||{}).textContent,/Flow\\.integrated/.test(l.innerHTML)]})()")
    ok('an encounter in Patient assignments opens that patient in Flow (/#open=…); it linked to Flow.integrated.html, a page that isn’t on the site',
       lk and lk[0] == ['/#open=vis-t513'] and not lk[2], lk)
    ok('the count is the section’s number, not a link to a missing page (since n535: “1 in the hospital now”; it was “1 matching encounters”)', lk and lk[1] == '1 in the hospital now', lk and lk[1])

    # ── Boxes ──
    pa = await pg.evaluate("(()=>{const s=document.querySelector('.pvx-assign .pv-activity');if(!s)return null;const c=getComputedStyle(s);return [c.backgroundColor,c.borderTopWidth,c.borderRadius]})()")
    ok('Patient assignments is one box: what’s inside it has no fill, border or corners of its own (it was a box in a box)',
       pa and pa[0] in ('rgba(0, 0, 0, 0)', 'transparent') and pa[1] == '0px' and pa[2] == '0px', pa)
    tt = await pg.evaluate("[...document.querySelectorAll('.pvx-assign summary, .pvx-assign .pv-activity>strong')].filter(e=>e.getClientRects().length).map(e=>e.textContent.trim())")
    ok('its title is said once, by the disclosure (“Patient assignments” was repeated inside the box)', tt == ['Patient assignments'], tt)
    rt = await pg.evaluate("[...document.querySelectorAll('#drawer .d-cell')].map(c=>c.textContent.trim()).filter(t=>/^Reports to/i.test(t)).length")
    rr = await pg.evaluate("(document.getElementById('drawer').innerText.match(/Reports to/gi)||[]).length")
    ok('“Reports to” is said once, under Reporting (it was also a Contact tile, which could disagree with it)', rt == 0 and rr == 1, (rt, rr))
    ws = await pg.evaluate("[...document.querySelectorAll('#drawer .drawer-section-title')].map(e=>e.textContent.trim()).filter(t=>/weekly/i.test(t))")
    ok('box titles are sentence case: “Weekly schedule”', ws and all(t == 'Weekly schedule' for t in ws), ws)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)

    cb = await pg.evaluate("""(()=>{const c=document.querySelector('#empGrid .emp-card'),v=c.querySelector('.emp-visual');const cr=c.getBoundingClientRect(),vr=v.getBoundingClientRect(),cs=getComputedStyle(c),vs=getComputedStyle(v);
      const bw=parseFloat(cs.borderLeftWidth)||0;return [Math.round(vr.left-cr.left-bw),Math.round(vr.top-cr.top-(parseFloat(cs.borderTopWidth)||0)),Math.round(cr.right-vr.right-(parseFloat(cs.borderRightWidth)||0)),vs.marginTop,parseFloat(vs.borderTopLeftRadius),parseFloat(cs.borderTopLeftRadius),vs.borderBottomLeftRadius]})()""")
    ok('a card’s top (photo, department, role) is the card’s own band, edge to edge with its corners, not a rounded box inset 7 pt inside the card',
       cb and abs(cb[0]) <= 1 and abs(cb[1]) <= 1 and abs(cb[2]) <= 1 and cb[3] == '0px' and abs(cb[4] - cb[5]) <= 1.5 and cb[6] == '0px', cb)
    sh = await pg.evaluate("(()=>{const s=document.querySelector('.fs-search .fs-shell');if(!s)return 'none';const c=getComputedStyle(s);return [c.borderTopWidth,c.backgroundColor,c.paddingTop]})()")
    ok('the search field stands alone: no second box (border, fill, padding) around it', sh == 'none' or (sh[0] == '0px' and sh[1] in ('rgba(0, 0, 0, 0)', 'transparent') and sh[2] == '0px'), sh)

    # ── Collections: lists to VoiceOver ──
    g = await pg.evaluate("""(()=>{const g=document.getElementById('empGrid');const cs=[...g.querySelectorAll(':scope>.emp-card')];return [g.getAttribute('role'),(document.getElementById(g.getAttribute('aria-labelledby'))||{}).textContent,cs.length,cs.filter(c=>c.getAttribute('role')==='listitem').length]})()""")
    ok('All team members is a list to VoiceOver, named by its title, every card an item (“list, 104 items”); it was a run of unnamed groups',
       g and g[0] == 'list' and (g[1] or '').strip() == 'All team members' and g[2] > 20 and g[3] == g[2], g)
    await pg.click('.chip[data-filter="Doctors"]'); await pg.wait_for_timeout(500)
    g2 = await pg.evaluate("(()=>{const g=document.getElementById('empGrid');const cs=[...g.querySelectorAll(':scope>.emp-card:not(.search-hidden)')];return [g.getAttribute('role'),cs.length,cs.filter(c=>c.getAttribute('role')==='listitem').length]})()")
    ok('it stays a list after the list is redrawn (filtered to Doctors)', g2[0] == 'list' and g2[1] == g2[2] and g2[1] > 0, g2)
    await pg.click('.chip[data-filter="all"]'); await pg.wait_for_timeout(400)
    await pg.evaluate("toggleFav(3,{stopPropagation(){}})"); await pg.wait_for_timeout(500)
    f = await pg.evaluate("(()=>{const g=document.getElementById('favGrid');return [g.getAttribute('role'),(document.getElementById(g.getAttribute('aria-labelledby'))||{}).textContent,[...g.children].filter(c=>c.classList.contains('emp-card')).every(c=>c.getAttribute('role')==='listitem')]})()")
    ok('Favorites is a list named Favorites', f[0] == 'list' and (f[1] or '').strip() == 'Favorites' and f[2], f)
    await pg.evaluate("toggleFav(3,{stopPropagation(){}})"); await pg.wait_for_timeout(300)
    await pg.evaluate("(()=>{const e=EMPLOYEES.find(x=>x.id===5);e.startDate=hospDayKey();e.intro={text:'Hello from the ICU.',published:true};render()})()"); await pg.wait_for_timeout(500)
    nc = await pg.evaluate("(()=>{const b=document.querySelector('.new-grid .new-card');return b&&[b.tagName,b.getAttribute('role'),b.parentElement.getAttribute('role'),b.closest('[role=list]')&&b.closest('[role=list]').className]})()")
    ok('a New to Shoreline card is still a button VoiceOver can press, inside its list item (it was a button given the role of a list item)',
       nc and nc[0] == 'BUTTON' and nc[1] is None and nc[2] == 'listitem' and nc[3] == 'new-grid', nc)

    # ── Collections: inserts and deletes give feedback ──
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(500)
    await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(200)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(400)
    await pg.fill('#f-firstName', 'Zelda'); await pg.fill('#f-lastName', 'Testperson')
    await pg.evaluate("submitAddContact()"); await pg.wait_for_timeout(300)
    seen = await until(pg, """(()=>{const e=EMPLOYEES.find(x=>x.name==='Zelda Testperson');const c=e&&document.querySelector('#empGrid .emp-card[data-id="'+e.id+'"]');if(!c)return false;const r=c.getBoundingClientRect();return c.classList.contains('n511-flash')&&r.top<innerHeight&&r.bottom>0})()""", 3000)
    ok('after Add, the new person’s card is brought into view and lit up, so you can see where it went (it went to the end of the list, out of sight)', seen, '')
    await pg.wait_for_timeout(1700)
    zid = await pg.evaluate("EMPLOYEES.find(e=>e.name==='Zelda Testperson').id")
    await pg.evaluate(f"deleteContact({zid},{{stopPropagation(){{}}}})")
    mid = await pg.evaluate(f"(()=>{{const c=document.querySelector('#empGrid .emp-card[data-id=\"{zid}\"]');return c?[c.classList.contains('n513-out'),EMPLOYEES.some(e=>e.id==={zid})]:null}})()")
    await pg.wait_for_timeout(400)
    gone = await pg.evaluate(f"[!!document.querySelector('#empGrid .emp-card[data-id=\"{zid}\"]'),EMPLOYEES.some(e=>e.id==={zid})]")
    ok('Remove fades the card out, then the list closes up and the person is removed (the card vanished at once)', mid == [True, True] and gone == [False, False], (mid, gone))
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(300)
    ok('no page errors', not errs, errs)
    await ctx.close()

    # ── Reduce Motion: no fade, removed at once ──
    ctx, pg, errs = await dir513(br, reduce=True)
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(400)
    await pg.evaluate("deleteContact(4,{stopPropagation(){}})")
    rm = await pg.evaluate("[!!document.querySelector('#empGrid .emp-card[data-id=\"4\"]'),EMPLOYEES.some(e=>e.id===4)]")
    ok('with Reduce Motion the card is removed at once, with no fade', rm == [False, False], rm)
    await pg.evaluate("exitDirEdit()")
    await ctx.close()
