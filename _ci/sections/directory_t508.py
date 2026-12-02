"""n508 · Directory against the HIG: Managing notifications, Modality, Multitasking."""
from core import *
from helpers import *

U508 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
TOP508 = "(()=>{const o=[];for(const s of ['#addModalOverlay.show','#drawer.open','#shareScrim.show','#reportScrim.show','#schedScrim.show'])if(document.querySelector(s))o.push(s.split('.')[0].slice(1));return o})()"
ACT508 = "(()=>{const a=document.activeElement;return (a.id||a.className||a.tagName)+''})()"
ASK508 = "(()=>{const q=document.querySelector('.n508-ask-q');return q?q.textContent:null})()"


async def dir508(br, vp=(1440, 900), path='/directory/', touch=False, dark=True):
    ctx, pg, errs = await new_page(br, user=U508, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}{path}')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


async def inside(pg, scrim, n=20):
    seen = set()
    for _ in range(n):
        await pg.keyboard.press('Tab'); seen.add(await pg.evaluate(f"document.getElementById('{scrim}').contains(document.activeElement)"))
    return seen


@section(id='t508', title='n508 · Directory: one sheet at a time, asks before throwing typing away, and keeps drafts through a reload',
         apps=['directory'], topics=['modality', 'multitasking', 'notifications'], engines=('chromium', 'webkit'))
async def s_t508(br):
    ctx, pg, errs = await dir508(br)
    ok('no notifications: Directory asks for no permission and sends none', 'requestPermission' not in await pg.content(), '')
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(300)
    # ── Add team member ──
    await pg.focus('[onclick="openAddModal()"]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    d = await pg.evaluate("(()=>{const p=document.querySelector('#addModalOverlay .add-modal');return {role:p.getAttribute('role'),modal:p.getAttribute('aria-modal'),name:document.getElementById(p.getAttribute('aria-labelledby')||'x')?.textContent}})()")
    ok('Add team member is a dialog named for its task (it had no role or name)', d == {'role': 'dialog', 'modal': 'true', 'name': 'Add team member'}, d)
    ok('Tab stays inside Add team member (it walked out to the page behind)', await inside(pg, 'addModalOverlay', 25) == {True}, '')
    await pg.focus('#f-firstName'); await pg.keyboard.type('Zed'); await pg.keyboard.press('Tab'); await pg.keyboard.type('Quill'); await pg.wait_for_timeout(400)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    a = {'top': await pg.evaluate(TOP508), 'ask': await pg.evaluate(ASK508), 'focus': await pg.evaluate(ACT508)}
    ok('typing, then Esc, asks “Discard this team member?” with Keep editing focused (it threw the typing away)', a['top'] == ['addModalOverlay'] and a['ask'] == 'Discard this team member?' and 'n508-keep' in a['focus'], a)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    k = {'ask': await pg.evaluate(ASK508), 'focus': await pg.evaluate(ACT508), 'v': await pg.evaluate("document.getElementById('f-lastName').value")}
    ok('a second Esc keeps editing, back in the field, with the typing intact', k == {'ask': None, 'focus': 'f-lastName', 'v': 'Quill'}, k)
    await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(200)
    ok('⌘K / Ctrl+K doesn’t reach the search behind the open form (it did)', await pg.evaluate(ACT508) == 'f-lastName', await pg.evaluate(ACT508))
    # multitasking: the page reloads (an iPad reclaiming the tab) and the typing comes back
    await pg.reload(); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(200)
    await pg.click('[onclick="openAddModal()"]'); await pg.wait_for_timeout(400)
    r = await pg.evaluate("[document.getElementById('f-firstName').value,document.getElementById('f-lastName').value,document.getElementById('f-email').value,(document.querySelector('.n508-restored')||{}).textContent,document.getElementById('n505Add').getAttribute('aria-disabled')]")
    ok('after a reload Add team member comes back as it was typed, saying “Draft restored”, ready to add', r == ['Zed', 'Quill', 'Zed.Quill@vca.com', 'Draft restored', None], r)
    await pg.mouse.click(10, 450); await pg.wait_for_timeout(250)
    ok('a click outside asks too, and the form stays', await pg.evaluate(TOP508) == ['addModalOverlay'] and await pg.evaluate(ASK508) == 'Discard this team member?', await pg.evaluate(TOP508))
    await pg.click('.n508-discard'); await pg.wait_for_timeout(300)
    g = {'top': await pg.evaluate(TOP508), 'focus': await pg.evaluate(ACT508), 'draft': await pg.evaluate("sessionStorage.getItem('dir_draft_add:v1')")}
    ok('Discard closes it, forgets the draft, and focus goes back to Add team member (it fell to the page)', g == {'top': [], 'focus': 'addContactBtn', 'draft': None}, g)
    await pg.click('[onclick="openAddModal()"]'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    ok('with nothing typed, Esc just closes', await pg.evaluate(TOP508) == [] and await pg.evaluate(ASK508) is None, '')
    # ── Edit schedule over the profile ──
    await pg.evaluate("openDrawer(3)"); await pg.wait_for_timeout(500)
    await pg.click('#drawer [onclick^="schedOpen"]'); await pg.wait_for_timeout(400)
    s = await pg.evaluate("(()=>{const p=document.querySelector('.sched-panel');return {role:p.getAttribute('role'),name:document.getElementById(p.getAttribute('aria-labelledby')||'x')?.textContent,inert:document.getElementById('drawer').inert}})()")
    ok('Edit schedule is a dialog named for its task, and the profile under it is out of reach (it had neither)', s == {'role': 'dialog', 'name': 'Edit schedule · Alexa Marucci', 'inert': True}, s)
    ok('Tab stays inside Edit schedule (it walked out to the top bar behind)', await inside(pg, 'schedScrim') == {True}, '')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    e = {'top': await pg.evaluate(TOP508), 'focus': await pg.evaluate(ACT508)}
    ok('Esc closes Edit schedule only; the profile stays, focus back on Edit schedule (Esc closed the profile and left the schedule open)', e['top'] == ['drawer'] and 'dw-edit' in e['focus'], e)
    await pg.click('#drawer [onclick^="schedOpen"]'); await pg.wait_for_timeout(400)
    await pg.click('#schedRows .se-work >> nth=0'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    ok('a changed schedule asks “Discard the schedule changes?”', await pg.evaluate(ASK508) == 'Discard the schedule changes?' and await pg.evaluate(TOP508) == ['drawer', 'schedScrim'], await pg.evaluate(TOP508))
    await pg.click('.n508-discard'); await pg.wait_for_timeout(300)
    # ── Report a problem ──
    await pg.click('#drawer [onclick^="openReport"]'); await pg.wait_for_timeout(400)
    ok('Report a problem over the profile: the profile is out of reach', await pg.evaluate("document.getElementById('drawer').inert") is True, '')
    await pg.fill('#rp-why', 'Desk moved'); await pg.wait_for_timeout(400)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    ok('typing in a report, then Esc, asks “Discard this report?” and the profile stays (it threw the report away)', await pg.evaluate(ASK508) == 'Discard this report?' and await pg.evaluate(TOP508) == ['drawer', 'reportScrim'], await pg.evaluate(TOP508))
    await pg.click('.n508-keep'); await pg.wait_for_timeout(150)
    await pg.reload(); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(1200)
    if not await pg.evaluate("document.getElementById('drawer').classList.contains('open')"):
        await pg.evaluate("openDrawer(3)"); await pg.wait_for_timeout(400)
    await pg.click('#drawer [onclick^="openReport"]'); await pg.wait_for_timeout(400)
    rp = await pg.evaluate("[document.getElementById('rp-why').value,(document.querySelector('.n508-restored')||{}).textContent]")
    ok('after a reload the report comes back with “Draft restored”', rp == ['Desk moved', 'Draft restored'], rp)
    await pg.evaluate("dxClose('reportScrim',true)"); await pg.wait_for_timeout(300)
    ok('closing the report gives the profile back', await pg.evaluate("document.getElementById('drawer').inert") is False and await pg.evaluate(TOP508) == ['drawer'], '')
    await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(300)
    q = {'top': await pg.evaluate(TOP508), 'focus': await pg.evaluate(ACT508)}
    ok('⌘K / Ctrl+K on a profile closes it first, then goes to the search (it focused the search behind the profile)', q == {'top': [], 'focus': 'searchInput'}, q)
    await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('?'); await pg.wait_for_timeout(300)
    kb = await pg.evaluate("(()=>{const d=document.querySelector('#shortcutsOverlay [role=dialog]');return [d&&document.getElementById(d.getAttribute('aria-labelledby')||'x')?.textContent, document.querySelector('#shortcutsOverlay .kbd-hint').textContent]})()")
    ok('the shortcuts card is a dialog named “Keyboard shortcuts”, in sentence case', kb == ['Keyboard shortcuts', 'Press any key to close'], kb)
    await pg.keyboard.press('Escape')
    # going to the background saves the place at once
    await pg.evaluate("localStorage.removeItem('dir_place:v1');window.scrollTo(0,300)")
    await pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    sv = await pg.evaluate("JSON.parse(localStorage.getItem('dir_place:v1')||'null')")
    ok('switching away saves the place at once (only pagehide did, which iPad and iPhone don’t always send)', bool(sv) and abs(sv['y'] - 300) <= 40, sv)
    ok('no page errors', not errs, errs)
    await ctx.close()
    # ── iPhone: a sheet from the profile takes its place, and gives it back ──
    ctx, pg, errs = await dir508(br, vp=(390, 844), path='/directory/?profile=3', touch=True, dark=False)
    await pg.click('#drawer [onclick^="openShare"]'); await pg.wait_for_timeout(400)
    v1 = await pg.evaluate("getComputedStyle(document.getElementById('drawer')).visibility")
    await pg.click('#shareScrim .dx-foot button'); await pg.wait_for_timeout(400)
    v2 = await pg.evaluate("[getComputedStyle(document.getElementById('drawer')).visibility, document.activeElement.getAttribute('aria-label')]")
    ok('on iPhone, Share takes the profile’s place, then the profile comes back with focus on Share (two layers were stacked)', v1 == 'hidden' and v2 == ['visible', 'Share profile'], [v1, v2])
    ok('no page errors on iPhone', not errs, errs)
    await ctx.close()
