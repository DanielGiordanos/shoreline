"""n727 · Forms against the HIG: Sliders, Steppers, Text fields; Pravix on the printed field map (round 28 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF and the drawn four-page PDF; no names."""
import re, tempfile
from core import *
from forms_t700 import forms700, add700
from forms_t723 import _open4

PICK = "(t=>{const e=[...document.querySelectorAll('.bitem')].find(x=>x.textContent.includes(t));if(e)e.click();return !!e})"
NAME = "(async()=>{const q=await firebase.firestore().collection('form_templates').get();const n=[];q.forEach(d=>n.push(d.data().name));const i=document.querySelector('#tname');return {field:i.value,saved:n,title:document.title,on:document.activeElement===i,said:[...document.querySelectorAll('.toast,#pstatus .mtoast')].map(t=>t.textContent).join('|')}})()"
SAY = "(id=>(document.querySelector(id)||{textContent:''}).textContent)"
CLR = """(id=>{const i=document.querySelector(id),b=[...i.parentNode.querySelectorAll('.tclr')][0];if(!b)return null;const r=b.getBoundingClientRect(),f=i.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),in:r.width>0&&(id==='#tname'||r.right<=f.right+1),name:b.getAttribute('aria-label')}})"""


async def ask(pg):
    """the tick box becomes a question with several answers"""
    await pg.evaluate(PICK, 'Agree'); await pg.wait_for_timeout(300)
    await pg.evaluate("(document.querySelector('[data-act=change]')||{click(){}}).click()"); await pg.wait_for_timeout(200)
    await pg.evaluate("document.querySelector('[data-src=\"family.choice\"]').click()"); await pg.wait_for_timeout(400)


async def tap_clear(pg, sel):
    """press the field's Clear button, where there is one"""
    await pg.evaluate("(s=>{const b=document.querySelector(s).parentNode.querySelector('.tclr');if(b)b.click()})", sel); await pg.wait_for_timeout(300)


@section(id='t727', title='n727 · Forms: Sliders, Steppers, Text fields (a name never blank, Clear on touch, whole words on hover, missing Spanish listed, an email checked as it\'s left; Pravix\'s bar on every printed page)',
         apps=['forms'], topics=['controls', 'touch', 'entering-data', 'printing', 'managing-accounts'], engines=('chromium', 'webkit'))
async def s_t727(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(900); n0 = await pg.evaluate(NAME)
    # 1 · the form's name
    await pg.click('#tname'); await pg.fill('#tname', '   '); await pg.wait_for_timeout(1100); mid = await pg.evaluate(NAME)
    await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(1000); n1 = await pg.evaluate(NAME)
    ok('n727: a form\'s name is never saved blank, and leaving the field empty puts the name back and says so',
       n0['field'] in mid['saved'] and '   ' not in mid['saved'] and n1['field'] == n0['field'] and n1['saved'] == n0['saved'] and 'needs a name' in n1['said'], (n0, mid, n1))
    await pg.click('#tname'); await pg.fill('#tname', 'Changed by mistake'); await pg.wait_for_timeout(900); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1000); n2 = await pg.evaluate(NAME)
    await pg.click('#tname'); await pg.fill('#tname', '  Consent, renamed '); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1000); n3 = await pg.evaluate(NAME)
    ok('n727: Escape puts the old name back, Return finishes, and stray spaces aren\'t kept',
       n2['field'] == n0['field'] == n2['title'] and n2['saved'] == n0['saved'] and not n2['on'] and n3['field'] == 'Consent, renamed' and n3['saved'] == ['Consent, renamed'] and not n3['on'], (n2, n3))
    # 2 · the wording: whole on hover, no stray spaces, the same answer twice
    await ask(pg); long = 'Do you want us to start CPR if the heart stops during the visit?'
    await pg.fill('#bgroup', long); await pg.fill('#blabel', 'Yes'); await pg.fill('#blabeles', '  Sí,  RCP '); await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(300)
    await pg.hover('#bgroup'); t1 = await pg.evaluate("document.querySelector('#bgroup').title"); await pg.hover('#blabel'); t2 = await pg.evaluate("document.querySelector('#blabel').title")
    es = await pg.evaluate("document.querySelector('#blabeles').value")
    ok('n727: a question too long for its field shows whole in a tooltip, one that fits has none, and stray spaces go', t1 == long and t2 == '' and es == 'Sí, RCP', (t1, t2, es))
    await pg.evaluate("document.querySelector('.page .box.on').focus()")
    await pg.evaluate("(()=>{const d=new DataTransfer();const f=k=>document.activeElement.dispatchEvent(new ClipboardEvent(k,{bubbles:true,cancelable:true,clipboardData:d}));f('copy');f('paste')})()"); await pg.wait_for_timeout(500)
    w1 = await pg.evaluate(SAY, '#ltwice'); await pg.fill('#blabel', 'No'); await pg.wait_for_timeout(200); w2 = await pg.evaluate(SAY, '#ltwice')
    ok('n727: two boxes of one question with the same answer say so under the answer, until it changes', 'see it twice' in w1 and w2 == '' and await pg.evaluate("!!document.querySelector('#ltwice')"), (w1, w2))
    # 3 · Publish lists a question without its Spanish once, and Add goes to the field
    await pg.evaluate("document.activeElement.blur();document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(500)
    c1 = await pg.evaluate("(document.querySelector('.checks')||{textContent:''}).textContent")
    await pg.evaluate("(document.querySelector('[data-act=add-es]')||{click(){}}).click()"); await pg.wait_for_timeout(600)
    at = await pg.evaluate("[document.activeElement.id,!!document.querySelector('.scrim')]")
    if at[1]: await pg.keyboard.press('Escape')
    if await pg.evaluate("!!document.querySelector('#bgroupes')"):
        await pg.fill('#bgroupes', '¿Iniciamos RCP?'); await pg.evaluate(PICK, 'No'); await pg.wait_for_timeout(300); await pg.fill('#blabeles', 'No'); await pg.evaluate("document.activeElement.blur()")
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(500); c2 = await pg.evaluate("(document.querySelector('.checks')||{textContent:''}).textContent")
    ok('n727: Publish lists a question missing its Spanish, once and optional; Add opens the empty field, and the line goes when it\'s filled',
       'Spanish missing on 1 question (optional)' in c1 and at == ['bgroupes', False] and 'Spanish' not in c2, (c1, at, c2))
    allerrs += errs; await ctx.close()

    # 4 · touch
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    await add700(pg); await pg.wait_for_timeout(500); await ask(pg)
    size = await pg.evaluate("['#bq','#bgroup','#bgroupes','#blabel','#blabeles'].map(s=>{const e=document.querySelector(s);if(!e)return 0;return Math.round((e.id==='bq'?e.closest('.search'):e).getBoundingClientRect().height)})")
    res = {}
    for f in ('#bgroup', '#bgroupes', '#blabel', '#blabeles', '#tname'):
        await pg.focus(f); await pg.fill(f, 'Something typed'); await pg.wait_for_timeout(150); c = await pg.evaluate(CLR, f)
        await tap_clear(pg, f); res[f] = (c, await pg.evaluate("(s=>[document.querySelector(s).value,document.activeElement.id===s.slice(1)])", f))
    ok('n727: on an iPhone every field is 44 pt tall and has a 44 pt Clear button while it\'s being typed in, which empties it and keeps the keyboard up',
       size and all(h >= 44 for h in size) and all(c and c['w'] >= 44 and c['h'] >= 44 and c['in'] and c['name'] and a == ['', True] for c, a in res.values()), (size, res))
    await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(200)
    rest = await pg.evaluate("[...document.querySelectorAll('.tclr')].filter(b=>b.getBoundingClientRect().width).length"); wide = await pg.evaluate("document.documentElement.scrollWidth<=innerWidth")
    ok('n727: no Clear button shows on a field nobody is typing in, and nothing runs off the side', rest == 0 and wide and await pg.evaluate("!!document.querySelector('.tclr')"), (rest, wide))
    allerrs += errs; await ctx.close()

    # 5 · sign-in
    ctx, pg, errs = await new_page(br, user='null', vp=(390, 844), dark=True, touch=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/forms/'); await until(pg, "!!document.querySelector('#gf')", 8000); await pg.wait_for_timeout(700)
    lab = await pg.evaluate("[...document.querySelectorAll('#gf input')].map(i=>[i.labels.length?i.labels[0].textContent:'',parseFloat(getComputedStyle(i).fontSize)])")
    pw = await pg.evaluate("(e=>e?[e.getAttribute('aria-label'),[...e.querySelectorAll('img')].filter(i=>i.getBoundingClientRect().width&&i.naturalWidth).map(i=>i.src.split('/').pop())]:null)(document.querySelector('.gpow'))")
    ok('n727: the sign-in, which has no top bar, ends with Powered by Pravix, in the logo for the look in use', pw == ['Powered by Pravix', ['pvx-icon-dark.png', 'pvx-mark-dark.png']], pw)
    await pg.fill('#ge', 'sample.admin'); await pg.focus('#gp'); await pg.wait_for_timeout(150); m1 = await pg.evaluate(SAY, '#gemsg')
    await pg.fill('#ge', 'sample.admin@pravix.app'); m2 = await pg.evaluate(SAY, '#gemsg'); await pg.click('#gf [type=submit]'); await pg.wait_for_timeout(200)
    m3 = await pg.evaluate("[(document.querySelector('#gpmsg')||{}).textContent,document.activeElement.id]")
    ok('n727: the sign-in\'s fields keep their labels at 16 px on touch; an email is checked as it\'s left, and a missing password says so in its place',
       lab == [['Email', 16], ['Password', 16]] and 'whole email' in m1 and m2 == '' and m3 == ['Enter your password.', 'gp'], (lab, m1, m2, m3))
    await pg.fill('#gp', 'not-it'); eye = await pg.query_selector('#geye'); t = [await pg.evaluate("document.querySelector('#gp').type")]
    if eye: await eye.click(); t.append(await pg.evaluate("document.querySelector('#gp').type")); await pg.evaluate("(()=>{firebase.auth().signInWithEmailAndPassword=()=>Promise.reject({code:'auth/invalid-credential'})})()")
    await pg.click('#gf [type=submit]'); await pg.wait_for_timeout(500); t.append(await pg.evaluate("[document.querySelector('#gp').type,document.activeElement.id,document.querySelector('#gerr').textContent]"))
    allerrs += errs; await ctx.close()
    ok('n727: the password is hidden until Show is pressed and hidden again on Sign in; a wrong one leaves the cursor in it', t == ['password', 'text', ['password', 'gp', 'That email and password didn’t match.']], t)

    # 6 · paper
    ctx, pg, errs = await forms700(br, dark=True)
    await _open4(pg); await pg.emulate_media(media='print'); await pg.evaluate("dispatchEvent(new Event('beforeprint'))"); await pg.wait_for_timeout(900)
    bars = await pg.evaluate("""[...document.querySelectorAll('.map .page')].map(p=>{const b=p.querySelector('.pbar');if(!b)return null;const r=b.getBoundingClientRect(),q=p.getBoundingClientRect();return {t:b.innerText.replace(/\\s+/g,' ').trim(),gap:Math.round(r.top-q.bottom),h:Math.round(r.height),tall:Math.round(r.bottom-q.top),w:Math.round(r.width),bg:getComputedStyle(b).backgroundColor,img:[...b.querySelectorAll('img')].map(i=>i.naturalWidth>0&&i.src.split('/').pop())}})""")
    sweep = await pg.evaluate("(()=>{const p=document.querySelector('.paper');p.classList.add('finding');const d=getComputedStyle(p.querySelector('.page'),'::after').display;p.classList.remove('finding');return d})()")
    ok('n727: printing while Pravix is still finding the boxes leaves its moving highlight off the paper (it hid the heading)', sweep == 'none', sweep)
    good = len(bars) == 4 and all(b and b['bg'] == 'rgb(243, 245, 249)' and b['h'] == 26 and b['w'] <= 720 and b['gap'] >= 6 and b['tall'] <= 900 and b['img'] == ['pvx-icon-light.png', 'pvx-mark-light.png'] and b['t'].startswith('Forms') and 'Page %d of 4' % (i + 1) in b['t'] for i, b in enumerate(bars))
    await pg.evaluate("dispatchEvent(new Event('afterprint'))"); await pg.emulate_media(media='screen'); await pg.wait_for_timeout(500); left = await pg.evaluate("document.querySelectorAll('.pbar').length")
    await pg.evaluate("window.pvxPrint={}"); await pg.evaluate("dispatchEvent(new Event('beforeprint'))"); await pg.wait_for_timeout(300); two = await pg.evaluate("document.querySelectorAll('.pbar').length"); await pg.evaluate("dispatchEvent(new Event('afterprint'))")
    ok('n727: every printed page ends with Pravix\'s bar (logo, Forms, Page 1 of 4), only on paper, and it steps aside when the suite\'s own bar is there', good and left == 0 and two == 0, (bars, left, two))
    allerrs += errs; await ctx.close()
    if ENGINE == 'chromium':
        async def sheets(add):
            c, g, e = await forms700(br, dark=True); await add(g); await g.wait_for_timeout(700); b = await g.pdf(prefer_css_page_size=True); await c.close(); return len(re.findall(rb'/Type\s*/Page\b(?!s)', b)), e
        a, e1 = await sheets(add700); b, e2 = await sheets(_open4); allerrs += e1 + e2
        ok('n727: a one-page form prints on one sheet and a four-page form on four (each had a blank sheet after it)', (a, b) == (1, 4), (a, b))
    ok('n727: no page errors', not allerrs, allerrs[:3])
