"""n728 · Forms against the HIG: Toggles, Virtual keyboards, Activity rings (round 29 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF; no names. The keyboard is a shorter visual viewport, as Safari reports it."""
from core import *
from forms_t700 import forms700, add700
from forms_t706 import confirm_all

PICK = "(t=>{const e=[...document.querySelectorAll('.bitem')].find(x=>x.textContent.includes(t));if(e)e.click();return !!e})"
SRC = "(k=>{(document.querySelector('[data-act=change]')||{click(){}}).click();const b=document.querySelector('[data-src=\"'+k+'\"]');if(b)b.click();return !!b})"
REQ = """(()=>{const i=document.querySelector('#breq');if(!i)return null;const r=i.getBoundingClientRect(),l=i.closest('label'),t=l.querySelector('span').getBoundingClientRect(),c=getComputedStyle(i);
  return {on:i.checked,role:i.getAttribute('role'),w:Math.round(r.width),h:Math.round(r.height),row:Math.round(l.getBoundingClientRect().height),first:r.left<t.left,says:((document.getElementById(i.getAttribute('aria-describedby'))||{}).textContent||''),bg:c.backgroundColor}})()"""
ASKED = """(async()=>{const q=await firebase.firestore().collection('form_templates').get();let t=null;q.forEach(d=>t=d.data());return PvxForms.questions(t).map(x=>[x.kind,x.title.en,x.required])})()"""
KB = """(h=>{const v=window.visualViewport;for(const [k,f] of [['height',()=>innerHeight-h],['offsetTop',()=>0],['scale',()=>1]])Object.defineProperty(v,k,{configurable:true,get:f});v.dispatchEvent(new Event('resize'))})"""


async def copy_box(pg):
    await pg.evaluate("document.querySelector('.page .box.on').focus()")
    await pg.evaluate("(()=>{const d=new DataTransfer();const f=k=>document.activeElement.dispatchEvent(new ClipboardEvent(k,{bubbles:true,cancelable:true,clipboardData:d}));f('copy');f('paste')})()"); await pg.wait_for_timeout(500)


@section(id='t728', title='n728 · Forms: Toggles, Virtual keyboards, Activity rings (Required only where it works and for the whole question, a switch on touch, Return keys that do what they say, fields and lists above the keyboard)',
         apps=['forms'], topics=['controls', 'touch', 'entering-data', 'voiceover'], engines=('chromium', 'webkit'))
async def s_t728(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(500)
    seen = {}
    for n in ('Pet · name', 'Owner signature', 'Owner · phone', 'Owner · full name'):
        await pg.evaluate(PICK, n); await pg.wait_for_timeout(250); seen[n] = await pg.evaluate(REQ)
    ok('n728: Required shows only on what the family answers; on the pet\'s name or a signature it did nothing',
       seen['Pet · name'] is None and seen['Owner signature'] is None and seen['Owner · phone'] and seen['Owner · full name'] and seen['Owner · full name']['on'], seen)
    m = seen['Owner · phone'] or {}
    ok('n728: on a Mac it\'s a checkbox before its name, and says what it does', m.get('first') and m.get('role') is None and m.get('w', 99) <= 24 and 'must answer' in m.get('says', ''), m)
    # one question, two boxes: the switch is the question's
    await pg.evaluate(PICK, 'Agree'); await pg.wait_for_timeout(200); await pg.evaluate(SRC, 'family.choice'); await pg.wait_for_timeout(300)
    await pg.fill('#bgroup', 'CPR if the heart stops'); await pg.fill('#blabel', 'Yes'); await copy_box(pg); await pg.fill('#blabel', 'No'); await pg.wait_for_timeout(200)
    await pg.evaluate("document.activeElement.blur()"); vis = await pg.evaluate(REQ); fw = await pg.evaluate("(document.querySelector('.insp .chosen b')||{}).textContent")
    ok('n728: on a question\'s box the Required row keeps its height (it was squeezed to a line), and Fills with follows the answer', vis and vis['row'] >= 44 and await pg.evaluate("document.querySelector('.grp').getBoundingClientRect().height>=44") and fw == 'No', (vis, fw))
    await pg.evaluate("document.querySelector('#breq').scrollIntoView({block:'center'});document.querySelector('#breq').click()"); await pg.wait_for_timeout(1100); a1 = await pg.evaluate(ASKED); low = await pg.evaluate(REQ)
    await pg.evaluate(PICK, 'Yes'); await pg.wait_for_timeout(250); top = await pg.evaluate(REQ)
    ok('n728: Required set on the second box of a question reaches Flow and shows on the first (only the top box counted)',
       ['choice', 'CPR if the heart stops', True] in a1 and low and low['on'] and top and top['on'], (a1, low, top))
    await pg.evaluate("(()=>{const e=document.querySelector('#bq')||document.body;e.blur&&e.blur()})()"); await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('ControlOrMeta+z'); await pg.wait_for_timeout(1100); a2 = await pg.evaluate(ASKED)
    ok('n728: one Undo takes it off both', ['choice', 'CPR if the heart stops', False] in a2, a2)
    await pg.evaluate(PICK, 'No'); await pg.wait_for_timeout(200); await pg.evaluate("document.querySelector('#breq')&&document.querySelector('#breq').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate(PICK, 'Visit number'); await pg.wait_for_timeout(200); await pg.evaluate("document.querySelector('.insp [data-type=check]').click()"); await pg.wait_for_timeout(300); await pg.evaluate(SRC, 'family.choice'); await pg.wait_for_timeout(300)
    await pg.fill('#bgroup', 'CPR if the heart stops'); await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(1000); j = await pg.evaluate(REQ); a3 = await pg.evaluate(ASKED)
    ok('n728: a box that joins a question takes its Required, wherever it sits on the page', j and j['on'] and [x for x in a3 if x[1].startswith('CPR')] == [['choice', 'CPR if the heart stops', True]], (j, a3))
    await pg.evaluate(SRC, 'family.check'); await pg.wait_for_timeout(300); c = await pg.evaluate(REQ)
    ok('n728: for a yes / no box it says the family must tick it', c and 'tick it' in c['says'], c)
    # chosen, not pressed
    await pg.evaluate("(document.querySelector('[data-act=change]')||{click(){}}).click()"); await pg.wait_for_timeout(200)
    pr = await pg.evaluate("({press:document.querySelectorAll('.srcs [aria-pressed],.page [aria-pressed]').length,cur:[...document.querySelectorAll('.srcs [aria-current=true]')].map(e=>e.dataset.src),box:document.querySelectorAll('.page .box[aria-current=true]').length})")
    ok('n728: the chosen field and the selected box are current, not pressed toggles that can\'t be switched off', pr == {'press': 0, 'cur': ['family.check'], 'box': 1}, pr)
    allerrs += errs; await ctx.close()

    # a live form: why Employee form can't be chosen
    ctx, pg, errs = await forms700(br, dark=False)
    await add700(pg); await pg.wait_for_timeout(300); await confirm_all(pg); await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelector('[data-act=do-publish]').click()"); await pg.wait_for_timeout(900)
    if not await pg.evaluate("!!document.querySelector('.scrim')"): await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(500)
    why = await pg.evaluate("(i=>i?[i.disabled,i.closest('label').innerText,getComputedStyle(i.closest('label')).opacity]:null)(document.querySelector('input[name=where][value=staff]'))"); allerrs += errs; await ctx.close()
    ok('n728: Employee form, unavailable while a form is in Flow, says what to do first', why and why[0] and 'Take it out of Flow first' in why[1] and why[2] == '1', why)

    # touch
    for dark, green in ((True, 'rgb(48, 209, 88)'), (False, 'rgb(52, 199, 89)')):
        ctx, pg, errs = await forms700(br, vp=(390, 844), dark=dark, touch=True)
        await add700(pg); await pg.wait_for_timeout(500); await pg.evaluate(PICK, 'Owner · phone'); await pg.wait_for_timeout(900)
        r0 = await pg.evaluate(REQ); await pg.evaluate("document.querySelector('#breq').closest('label').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
        await pg.tap('label:has(> #breq)'); await pg.wait_for_timeout(500); r1 = await pg.evaluate(REQ)
        ok('n728: on an iPhone in %s it\'s a 51 × 31 switch at the end of a 44 pt row, green when on, and the whole row turns it' % ('dark' if dark else 'light'),
           (r0['w'], r0['h'], r0['role'], r0['first'], r0['on']) == (51, 31, 'switch', False, False) and r0['row'] >= 44 and r1['on'] and r1['bg'] == green, (r0, r1))
        if dark:
            await pg.evaluate("document.querySelector('.bitem')&&0"); await pg.evaluate(PICK, 'Agree'); await pg.wait_for_timeout(900); await pg.evaluate(SRC, 'family.choice'); await pg.wait_for_timeout(400)
            hint = await pg.evaluate("['bgroup','bgroupes','blabel','blabeles'].map(i=>{const e=document.getElementById(i);return [e.getAttribute('enterkeyhint'),e.lang?e.getAttribute('autocorrect'):'']})")
            await pg.focus('#bgroup'); await pg.fill('#bgroup', 'CPR'); path = []
            for _ in range(4): await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150); path.append(await pg.evaluate("document.activeElement.id"))
            ok('n728: Next on the keyboard goes to the next wording and Done closes it; the Spanish isn\'t autocorrected',
               hint == [['next', ''], ['next', 'off'], ['next', ''], ['done', 'off']] and path == ['bgroupes', 'blabel', 'blabeles', ''], (hint, path))
            # the keyboard comes up over the last field with a list
            await pg.evaluate("(()=>{const r=document.querySelector('#blabel').getBoundingClientRect();window.scrollBy(0,r.bottom-innerHeight+40)})()"); await pg.wait_for_timeout(200)
            await pg.evaluate("document.querySelector('#blabel').focus({preventScroll:true})"); await pg.fill('#blabel', ''); await pg.evaluate(KB, 336); await pg.wait_for_timeout(300)
            k = await pg.evaluate("(()=>{const i=document.querySelector('#blabel').getBoundingClientRect(),l=document.querySelector('#blabel-list'),r=l.getBoundingClientRect(),n=document.querySelector('#pvxTopnav').getBoundingClientRect().bottom;return {field:[Math.round(i.top),Math.round(i.bottom)],list:l.hidden?null:[Math.round(r.top),Math.round(r.bottom)],nav:Math.round(n),kb:innerHeight-336}})()")
            ok('n728: when the keyboard comes up, the field and its list sit above it (the list was behind it)', k['field'][0] >= 0 and k['list'] and k['list'][1] <= k['kb'] and k['list'][1] - k['list'][0] >= 100, k)
            t = await pg.evaluate("(()=>{const e=document.createElement('div');e.className='toast';e.textContent='Test';document.body.appendChild(e);const b=e.getBoundingClientRect().bottom;e.remove();return Math.round(b)})()")
            await pg.evaluate(KB, 0); await pg.wait_for_timeout(200); t2 = await pg.evaluate("[getComputedStyle(document.documentElement).getPropertyValue('--kb').trim(),document.body.classList.contains('kbup')]")
            ok('n728: a notice sits above the keyboard, and everything goes back when it closes', t <= k['kb'] and t2 == ['0px', False], (t, t2))
        allerrs += errs; await ctx.close()

    # sign-in: Next goes to the password
    ctx, pg, errs = await new_page(br, user='null', vp=(390, 844), dark=True, touch=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/forms/'); await until(pg, "!!document.querySelector('#gf')", 8000); await pg.wait_for_timeout(700)
    await pg.fill('#ge', 'sample.admin@pravix.app'); await pg.press('#ge', 'Enter'); await pg.wait_for_timeout(200)
    g = await pg.evaluate("[document.activeElement.id,(document.querySelector('#gpmsg')||{}).textContent,document.querySelector('#geye')?document.querySelector('#geye').hasAttribute('aria-pressed'):null]"); allerrs += errs; await ctx.close()
    ok('n728: Next in the sign-in\'s email goes to the password, without a warning', g == ['gp', '', False], g)
    ok('n728: no page errors', not allerrs, allerrs[:3])
