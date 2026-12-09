"""n504 · Directory against the HIG: Typography, Writing, Charting data."""
from core import *
from helpers import *

U504 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir504(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U504, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(700)
    return ctx, pg, errs

# every visible text outside the shared top bar: weight, size, tracking
TYPE504 = r"""(()=>{const o={w:{},tight:[],min:99};for(const e of document.querySelectorAll('body *')){if(e.closest('nav.topnav,#pvxTopnav,#pvxSubnav,script,style,svg'))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;
  if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;const s=getComputedStyle(e);if(s.visibility==='hidden')continue;const fs=parseFloat(s.fontSize);o.w[s.fontWeight]=1;o.min=Math.min(o.min,fs);
  if(fs<=13&&parseFloat(s.letterSpacing)<0)o.tight.push((e.className||e.tagName).toString().split(' ')[0])}return {w:Object.keys(o.w).sort(),tight:[...new Set(o.tight)],min:o.min}})()"""
# words a staff page shouldn't show: typed symbols, shouting, the wrong device's verb
BAD504 = r"""(t)=>{const b=[];if(/[✓✔⚠＋]/.test(t))b.push('typed symbol');if(/\bclick\b/i.test(t))b.push('click');if(/\bplease\b/i.test(t))b.push('please');if(/EDIT MODE/.test(t))b.push('shouting');if(/\|/.test(t))b.push('bar');return b}"""


@section(id='t504', title='n504 · Directory: readable on touch, five weights, sentence case, messages in words, the page named for what it is',
         apps=['directory'], topics=['typography', 'writing'], engines=('chromium', 'webkit'))
async def s_t504(br):
    # ── Typography ──
    ctx, pg, errs = await dir504(br)
    await pg.evaluate("openDrawer(EMPLOYEES.find(e=>e.ext).id)"); await pg.wait_for_timeout(800)
    ty = await pg.evaluate(TYPE504)
    ok('Mac: text uses the suite’s five weights (there were 520, 650 and 750 too)', set(ty['w']) <= {'400', '500', '600', '700', '800'}, ty['w'])
    ok('Mac: no text of 13 pt or less is tightened, and nothing is under 11 pt', not ty['tight'] and ty['min'] >= 11, ty)
    nums = await pg.evaluate("['.chip-count','.emp-contact-item','.emp-ext','.emp-status'].map(s=>{const e=document.querySelector(s);return e?getComputedStyle(e).fontVariantNumeric:'-'})")
    ok('counts, phone numbers, extensions and schedule times use tabular digits', all('tabular-nums' in x for x in nums), nums)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)
    title = await pg.title()
    foot = await pg.evaluate("(document.querySelector('.site-footer')||{innerText:''}).innerText+' '+document.querySelector('.version-bar').innerText")
    ok('the window and the footer name the hospital’s staff directory, not the Graduate Veterinarian Program’s portal', title in ('Directory · VCA Shoreline', 'All team members') and 'Graduate Veterinarian' not in foot and 'SGVP' not in foot and 'v1.0' not in foot and 'Staff directory' in foot, [title, foot[-120:]])
    # ── Writing: sentence case ──
    lab = await pg.evaluate("""(()=>{const st=[...new Set([...document.querySelectorAll('.emp-status')].map(e=>e.innerText.trim().split(' · ')[0]))];
      return {all:document.getElementById('allLabel').textContent.trim(),status:st,add:document.querySelector('.add-modal h3').textContent.trim(),btn:document.querySelector('.add-modal .modal-btn.primary').textContent.trim(),
        fields:[...document.querySelectorAll('.add-modal .form-label')].map(e=>e.textContent.trim())}})()""")
    title_case = [x for x in [lab['all'], lab['add'], lab['btn']] + lab['status'] + lab['fields'] if __import__('re').search(r'^[A-Z][a-z]+ [A-Z][a-z]', x)]
    ok('labels are in sentence case: All team members, On today, Add team member, First name… (they mixed Title Case and sentence case)', lab['all'] == 'All team members' and 'On today' in lab['status'] and lab['add'] == 'Add team member' and lab['btn'] == 'Add contact' and not title_case, [lab, title_case])
    # ── Writing: editing ──
    await pg.evaluate("toggleDirEditModal()"); await pg.wait_for_timeout(700)
    ed = await pg.evaluate("(f)=>{const bad=eval(f);const b=document.getElementById('editBanner'),t=document.getElementById('toast');const bt=(b.querySelector('.n504-banner')||b).textContent.trim();return {on:document.body.classList.contains('dir-edit'),banner:bt,bbad:bad(bt),upper:getComputedStyle(b).textTransform,toast:t.innerText.trim(),tbad:bad(t.innerText),btn:document.getElementById('dirEditBtn').innerText.trim()}}", BAD504)
    ok('editing: the banner is a sentence that works on touch too (it shouted “EDIT MODE — Click…” with “|” between parts)', ed['on'] and ed['banner'].startswith('Editing.') and not ed['bbad'] and ed['upper'] == 'none', ed)
    bp = await pg.evaluate("(()=>{const b=document.getElementById('editBanner'),r=b.getBoundingClientRect();const bt=b.querySelector('.banner-btn').getBoundingClientRect();return {top:Math.round(r.top),h:Math.round(r.height),btn:bt.top>0&&bt.bottom<innerHeight,vh:innerHeight}})()")
    ok('editing: the banner and its Review problem reports button are on screen (they were 9,800 pt down, after the last person)', 0 <= bp['top'] < 300 and bp['btn'], bp)
    ok('editing: the message and the button are in plain words (“Done editing”, no “click”)', not ed['tbad'] and ed['toast'].startswith('Editing is on') and ed['btn'] == 'Done editing', ed)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(500)
    plus = await pg.evaluate("(()=>{const b=document.querySelector('[onclick=\"openAddModal()\"]');return b?{typed:/\\uFF0B|\\+/.test(b.textContent),svg:!!b.querySelector('svg'),text:b.innerText.trim()}:null})()")
    ok('the Add team member tile uses a plus symbol, not a typed “＋”', plus and plus['svg'] and not plus['typed'] and plus['text'].rstrip('…') == 'Add team member', plus)
    await pg.evaluate("submitAddContact()"); await pg.wait_for_timeout(500)
    er = await pg.evaluate("(f)=>{const bad=eval(f);const t=document.getElementById('toast');return {text:(t.querySelector('.toast-msg')||t).textContent.trim(),role:t.getAttribute('role'),bad:bad(t.innerText),x:!!t.querySelector('.toast-x'),focus:document.activeElement&&document.activeElement.id}}", BAD504)
    ok('Add contact with no name says what to enter, as an alert that stays, and puts the cursor in First name (it said “⚠ Please enter a name”)', er['text'] == 'Enter a first or last name.' and er['role'] == 'alert' and er['x'] and not er['bad'] and er['focus'] == 'f-firstName', er)
    await pg.evaluate("(document.querySelector('#toast .toast-x')||{click(){}}).click();document.getElementById('f-firstName').value='Test';document.getElementById('f-lastName').value='Person T504';submitAddContact()"); await pg.wait_for_timeout(600)
    sv = await pg.evaluate("(f)=>{const bad=eval(f);const t=document.getElementById('toast');return {text:t.innerText.trim(),bad:bad(t.innerText)}}", BAD504)
    ok('a saved contact is confirmed in words, with no typed check mark', 'Test Person T504 added to the directory' in sv['text'] and not sv['bad'], sv)
    await pg.evaluate("toggleDirEditModal()"); await pg.wait_for_timeout(500)
    sd = await pg.evaluate("(f)=>{const bad=eval(f);const t=document.getElementById('toast');return {text:t.innerText.trim(),bad:bad(t.innerText),btn:document.getElementById('dirEditBtn').innerText.trim()}}", BAD504)
    ok('leaving editing: “Directory saved” in words, and the button reads Edit again', sd['text'].startswith('Directory saved') and not sd['bad'] and sd['btn'] == 'Edit', sd)
    # Report a problem
    await pg.evaluate("openDrawer(EMPLOYEES.find(e=>e.ext).id)"); await pg.wait_for_timeout(700)
    await pg.evaluate("openReport(EMPLOYEES.find(e=>e.ext).id)"); await until(pg, "!!document.getElementById('rp-reporter')", 3000)
    rp = await pg.evaluate("(f)=>{const bad=eval(f);const s=document.getElementById('reportScrim').innerText;return {signin:/sign-in/i.test(s),bad:bad(s),hint:/Don.t include patient or client information\\./.test(s)}}", BAD504)
    ok('Report a problem doesn’t talk about sign-in, and asks plainly to leave out patient and client information', not rp['signin'] and not rp['bad'] and rp['hint'], rp)
    ok('no page errors (Mac)', not errs, errs[:2]); await ctx.close()

    # ── Typography on touch ──
    for nm, vp in (('iPhone', (390, 844)), ('iPad', (820, 1180))):
        ctx, pg, errs = await dir504(br, vp=vp, touch=True)
        t = await pg.evaluate("""(()=>{const g=s=>{const e=document.querySelector('.emp-card '+s);return e?parseFloat(getComputedStyle(e).fontSize):0};const c=[...document.querySelectorAll('.emp-contact-item,.emp-visual-kicker,.emp-visual-role')].filter(e=>e.scrollWidth>e.clientWidth+1).length;
          return {phone:g('.emp-contact-item'),role:g('.emp-visual-role'),status:g('.emp-status'),ext:g('.emp-ext'),name:g('.emp-name'),cut:c,side:document.documentElement.scrollWidth-document.documentElement.clientWidth}})()""")
        ok(f'{nm}: a card’s phone, address, role, schedule and extension read at 13 pt (they were 11 pt, the floor), with nothing cut or scrolling sideways', min(t['phone'], t['role'], t['status'] or 13, t['ext'] or 13) >= 13 and t['name'] >= 16 and t['cut'] == 0 and t['side'] <= 0, t)
        await ctx.close()
