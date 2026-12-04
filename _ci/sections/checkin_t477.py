"""Client Check-In — the n477 build's own checks (Dec 3 2026): HIG Column views, Disclosure controls, Labels, and Daniel's
decisions after n476. The consent summary's "Review" wasn't a disclosure control (no state, couldn't fold again, 26 pt, focus
lost to the page when the consent folded) and its words were English in every language; a missing answer on the review looked
like an answer; the poison-control panel showed to everyone; list options were 34 pt on touch; the light language menu let a
trace of the form through; the header didn't mirror in Arabic."""
from core import *
from helpers import *

BTN = """(()=>{const b=document.getElementById('consentEdit'),r=b.getBoundingClientRect();return {exp:b.getAttribute('aria-expanded'),ctl:b.getAttribute('aria-controls'),
name:b.getAttribute('aria-label'),text:b.textContent.trim(),w:Math.round(r.width),h:Math.round(r.height),collapsed:document.getElementById('consentDetail').classList.contains('collapsed'),
focus:document.activeElement===b}})()"""
SHOWN = "getComputedStyle(document.getElementById('toxinCard')).display!=='none'"
SET = """t=>{['toxMedication','toxStrength','toxAmount','toxTime'].forEach(i=>document.getElementById(i).value='');const r=document.getElementById('reason');r.value=t;
r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('blur'));const u=document.getElementById('urgentInterrupt');if(u&&u.classList.contains('show')){u.classList.remove('show');document.querySelector('.shell').removeAttribute('inert')}}"""


async def ci(br, touch=True, dark=True, path='checkin/'):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=touch, dark=dark)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def lang(pg, name):
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click(f'.lang-option[data-lang="{name}"]'); await pg.wait_for_timeout(400)


@section(id='c477', title='n477 · Check-In · Column views, Disclosure controls, Labels: the consent summary is a disclosure button in the page’s language; missing answers read as secondary; the poison-control panel when mentioned; 44 pt list options; a solid light menu; the Arabic header mirrors',
         apps=['checkin'], topics=['disclosure', 'labels', 'localization', 'rtl'], engines=('chromium', 'webkit'))
async def s_c477(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path=path)
        await pg.evaluate("document.getElementById('first').value='Alex';document.getElementById('last').value='Synthetic'")
        await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(250)
        await pg.check('input[name=cpr][value=CPR]'); await pg.focus('#sig1'); await pg.keyboard.press('Enter')
        await pg.check('input[name=stab][value=AUTHORIZED]'); await pg.focus('#sig2'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
        b0 = await pg.evaluate(BTN)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400); b1 = await pg.evaluate(BTN)
        await pg.click('#consentEdit'); await pg.wait_for_timeout(400); b2 = await pg.evaluate(BTN)
        ok(f'Disclosure controls · {path}: when the consent folds after the second signature, focus moves to its button (it fell to the page); the button says it’s collapsed and controls the consent, “Review consent”, 44 pt',
           b0['collapsed'] and b0['focus'] and b0['exp'] == 'false' and b0['ctl'] == 'consentDetail' and b0['name'] == 'Review consent' and b0['h'] >= 44 and b0['w'] >= 44, b0)
        ok(f'Disclosure controls · {path}: it opens the consent (“Hide”, expanded) and folds it again (it could only open)',
           not b1['collapsed'] and b1['exp'] == 'true' and b1['name'] == 'Hide consent' and b1['text'] == 'Hide' and b2['collapsed'] and b2['exp'] == 'false' and b2['text'] == 'Review', [b1, b2])
        line = await pg.evaluate("[document.getElementById('consentCompleteLine').textContent,document.getElementById('consentCompleteMeta').textContent]")
        await lang(pg, 'Español')
        es = await pg.evaluate("[document.getElementById('consentCompleteLine').textContent,document.getElementById('consentCompleteMeta').textContent,document.getElementById('consentEdit').textContent.trim(),document.getElementById('consentEdit').getAttribute('aria-label')]")
        ok(f'Labels · {path}: the summary is in sentence case and in the page’s language (it was English Title Case in every language)',
           line[0].startswith('Resuscitate · Stabilization authorized · Signed ') and line[1] == 'CPR and emergency consent complete'
           and es[0].startswith('Reanimar · Estabilización autorizada · Firmado a las ') and es[1] == 'Consentimiento de RCP y de emergencia completo' and es[2] == 'Revisar' and es[3] == 'Revisar el consentimiento', [line, es])
        await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(300)
        rv = await pg.evaluate("[...document.querySelectorAll('#review .review-row')].map(r=>{const b=r.querySelector('b');return [b.textContent,b.classList.contains('ci-empty'),getComputedStyle(b).color,+getComputedStyle(b).fontWeight]})")
        none = [x for x in rv if x[0] == 'Ninguno agregado']; real = [x for x in rv if x[0] in ('Reanimar', 'Alex Synthetic')]
        ok(f'Labels · {path}: on the review a missing answer (“Ninguno agregado”) reads in the secondary colour and regular weight; real answers keep the primary colour',
           none and none[0][1] and none[0][3] <= 500 and len(real) == 2 and all(not x[1] and x[2] != none[0][2] for x in real), rv)
        errs += e; await ctx.close()
    # the poison-control panel, when mentioned (Daniel, after n476)
    ctx, pg, e = await ci(br)
    await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(250)
    seen = {}
    for t in ('My dog has been vomiting since this morning', 'won’t eat or drink, pale gums', 'no come y está decaído', '食べないし吐いています',
              'She chewed on a lily', 'ate ibuprofen', 'se comió chocolate', 'il a avalé des médicaments', '误食了老鼠药', 'собака съела шоколад',
              '강아지가 초콜릿을 먹었어요', 'أكل كلبي شوكولاتة', '犬がチョコレートを食べました', 'meu cachorro comeu chocolate'):
        await pg.evaluate(SET, t); await pg.wait_for_timeout(200); seen[t] = await pg.evaluate(SHOWN)
    hid = [t for t in list(seen)[:4] if seen[t]]; miss = [t for t in list(seen)[4:] if not seen[t]]
    ok('Daniel · the poison-control panel shows only when a toxin or a medication is mentioned, in all nine languages (it showed to every owner; its own detection missed “lily”, “ibuprofen” and most other languages)',
       not hid and not miss, {'shown without a mention': hid, 'missed': miss})
    await pg.evaluate(SET, 'ate ibuprofen'); await pg.wait_for_timeout(200); await pg.fill('#toxAmount', 'two tablets')
    await pg.evaluate("t=>{const r=document.getElementById('reason');r.value=t;r.dispatchEvent(new Event('input',{bubbles:true}))}", 'vomiting'); await pg.wait_for_timeout(200)
    kept = await pg.evaluate(SHOWN)
    ok('Daniel · once a poison-control field has text the panel stays, even if the reason changes', kept, kept)
    errs += e; await ctx.close()
    # 44 pt options on touch; the light menu solid; the Arabic header mirrors
    ctx, pg, e = await ci(br, dark=False)
    await pg.click('#species'); await pg.wait_for_timeout(300)
    hs = await pg.evaluate("[...document.querySelectorAll('#speciesPanel .bc-opt')].map(o=>Math.round(o.getBoundingClientRect().height))")
    await pg.keyboard.press('Escape'); await pg.click('#sex'); await pg.wait_for_timeout(300)
    hs += await pg.evaluate("[...document.querySelectorAll('#sexPanel .bc-opt')].map(o=>Math.round(o.getBoundingClientRect().height))")
    await pg.keyboard.press('Escape')
    ok('Daniel · on touch the species and sex lists’ options are 44 pt (they were 34)', len(hs) >= 8 and min(hs) >= 44, hs)
    bg = await pg.evaluate("[getComputedStyle(document.getElementById('langMenu')).backgroundColor,getComputedStyle(document.getElementById('emailSuggestions')).backgroundColor]")
    ok('Daniel · in light, the language menu and the email suggestions are solid (97 % let a trace of the form through)', bg == ['rgb(255, 255, 255)', 'rgb(255, 255, 255)'], bg)
    await lang(pg, 'العربية')
    hd = await pg.evaluate("(()=>{const h=document.querySelector('header.top'),x=e=>e&&e.getBoundingClientRect();const v=x(h.querySelector('img.vca')),l=x(document.getElementById('langTrigger')),s=x(h.querySelector('.secure'));return [Math.round(v.left),Math.round(l.left),Math.round(s.left),innerWidth]})()")
    await pg.click('#langTrigger'); await pg.wait_for_timeout(350)
    mn = await pg.evaluate("(()=>{const m=document.getElementById('langMenu').getBoundingClientRect(),t=document.getElementById('langTrigger').getBoundingClientRect();return [Math.round(m.left),Math.round(t.left),Math.round(m.right)]})()")
    ok('Daniel · in Arabic the header mirrors: the logos on the right, the language and “Secure check-in” on the left, and the menu opens under the language button inside the window',
       hd[0] > hd[3] / 2 and hd[1] < hd[3] / 2 and hd[2] < hd[1] and abs(mn[0] - mn[1]) <= 2 and mn[2] <= hd[3], [hd, mn])
    await pg.keyboard.press('Escape'); await lang(pg, 'English')
    en = await pg.evaluate("(()=>{const h=document.querySelector('header.top');return [Math.round(h.querySelector('img.vca').getBoundingClientRect().left),Math.round(document.getElementById('langTrigger').getBoundingClientRect().left)]})()")
    ok('…and back in English the logos are on the left again', en[0] < en[1], en)
    errs += e; await ctx.close()
    ok('No page errors (n477)', not errs, errs)
