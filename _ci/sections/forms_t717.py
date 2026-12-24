"""n717 · Forms against the HIG: Buttons, Context menus, Dock menus (round 18 of Forms' own pass).
Forms on the fake Firebase with the synthetic test PDF from forms_t700 and a synthetic signed form (fictional names only)."""
import json as _json
from core import *
from forms_t700 import forms700, add700, U700
from forms_t706 import confirm_all

# writes to form_templates/<id> and reads of visit_docs parts wait while window.__hold is set, until window.__go() (or fail with __failSave)
HOLD717 = """(()=>{const D=Object.getPrototypeOf(firebase.firestore().doc('form_templates/x'));if(D.__n717)return 1;D.__n717=1;const os=D.set,og=D.get;window.__waits=0;
 const gate=()=>new Promise(r=>{window.__waits++;const o=window.__go;window.__go=()=>{o&&o();r()}});
 D.set=function(d,opt){const p=String(this.path),me=p.indexOf('form_templates/')===0&&p.split('/').length===2;
   if(me&&window.__failSave)return Promise.reject({code:'permission-denied'});if(me&&window.__hold)return gate().then(()=>os.call(this,d,opt));return os.call(this,d,opt)};
 D.get=function(){const p=String(this.path);if(window.__hold&&/^visit_docs\\/[^/]+\\/parts\\//.test(p))return gate().then(()=>og.call(this));return og.apply(this,arguments)};return 1})()"""
BTN = "(s=>{const b=document.querySelector(s);return b?[b.textContent.trim(),b.disabled,b.getAttribute('aria-busy'),!!b.querySelector('.spin')]:null})"
SEED = """(async()=>{const fs=firebase.firestore();const bytes=new TextEncoder().encode('%PDF-1.4 synthetic signed copy for Pravix tests');
 const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 await fs.collection('visit_docs').doc('vd717').collection('parts').doc('0').set({data:btoa(String.fromCharCode(...bytes)),i:0,n:1});
 await fs.collection('visit_docs').doc('vd717').set({tenant_id:'shoreline',title:'Test consent (synthetic)',signed_by:'Pat Example',signed_at:'2026-12-01T15:00:00Z',pages:1,parts:1,sha256:h});
 window.__dl=0;const c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){window.__dl++;return}return c.call(this)};return 1})()"""


@section(id='t717', title='n717 · Forms: Buttons, Context menus, Dock menus (buttons that wait say what they\'re doing, repeated buttons name their row, ellipses on buttons that open a view, press states, Find a form and Signed forms from the Dock)',
         apps=['forms'], topics=['buttons', 'feedback', 'accessibility', 'manifest'], engines=('chromium', 'webkit'))
async def s_t717(br):
    allerrs = []
    # 1 · Archive and Take it out of Flow say what they're doing while they save, can't be pressed twice, and come back if the save fails
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(400); await pg.evaluate(HOLD717)
    await confirm_all(pg)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=do-publish]').click()"); await pg.wait_for_timeout(800)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("window.__hold=1;document.querySelector('[data-act=unpublish]').click()"); await pg.wait_for_timeout(200)
    un = await pg.evaluate(BTN + "('[data-act=unpublish]')")
    await pg.evaluate("document.querySelector('[data-act=unpublish]').click()"); await pg.wait_for_timeout(200)
    w1 = await pg.evaluate("window.__waits")
    await pg.evaluate("window.__hold=0;window.__go()"); await pg.wait_for_timeout(600)
    ok('n717: Take it out of Flow shows a spinner and "Taking it out…" while it saves, and a second press does nothing (it looked untouched and could be pressed again)',
       un == ['Taking it out…', True, 'true', True] and w1 == 1, (un, w1))
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("window.__failSave=1;document.querySelector('[data-act=archive]').click()"); await pg.wait_for_timeout(500)
    fa = await pg.evaluate(BTN + "('[data-act=archive]')")
    await pg.evaluate("window.__failSave=0;window.__hold=1;window.__waits=0;document.querySelector('[data-act=archive]').click()"); await pg.wait_for_timeout(200)
    ar = await pg.evaluate(BTN + "('[data-act=archive]')")
    ar_op = await pg.evaluate("getComputedStyle(document.querySelector('[data-act=archive]')).opacity")
    await pg.evaluate("window.__hold=0;window.__go()"); await pg.wait_for_timeout(900)
    lib = await pg.evaluate("[!!document.querySelector('details.arch'),document.querySelectorAll('[data-restore]').length]")
    ok('n717: a button at work stays readable (full opacity); only an unavailable button is dimmed', ar_op == '1', ar_op)
    ok('n717: Archive form shows "Archiving…" while it saves; when the save fails it comes back ready to press again',
       ar == ['Archiving…', True, 'true', True] and fa == ['Archive form', False, None, False] and lib == [True, 1], (ar, fa, lib))
    # Restore names its form, and says "Restoring…"
    await pg.evaluate("document.querySelector('details.arch').open=true"); await pg.wait_for_timeout(200)
    rd = await pg.evaluate("(b=>[b.getAttribute('aria-describedby'),(document.getElementById(b.getAttribute('aria-describedby'))||{}).textContent])(document.querySelector('[data-restore]'))")
    await pg.evaluate("window.__hold=1;window.__waits=0;document.querySelector('[data-restore]').click()"); await pg.wait_for_timeout(200)
    rs = await pg.evaluate(BTN + "('[data-restore]')")
    await pg.evaluate("window.__hold=0;window.__go()"); await pg.wait_for_timeout(700)
    gone = await pg.evaluate("document.querySelectorAll('[data-restore]').length")
    ok('n717: Restore is described by its form\'s name and shows "Restoring…" until the form is back',
       rd[1] == 'Pvx t700 test consent' and rs == ['Restoring…', True, 'true', True] and gone == 0, (rd, rs, gone))
    allerrs += errs; await ctx.close()

    # 2 · Signed: each Download names its form and says "Downloading…" while the copy is fetched and checked
    ctx, pg, errs = await forms700(br, dark=False)
    await pg.evaluate(HOLD717); await pg.evaluate(SEED)
    await pg.evaluate("document.querySelector('[data-tab=signed]').click()")
    await until(pg, "!!document.querySelector('[data-dl]')", 6000)
    dd = await pg.evaluate("(b=>[b.getAttribute('aria-describedby'),(document.getElementById(b.getAttribute('aria-describedby'))||{}).textContent])(document.querySelector('[data-dl]'))")
    await pg.evaluate("window.__hold=1;document.querySelector('[data-dl]').click()"); await pg.wait_for_timeout(200)
    db = await pg.evaluate(BTN + "('[data-dl]')")
    await pg.evaluate("document.querySelector('[data-dl]').click()"); await pg.wait_for_timeout(100)
    await pg.evaluate("window.__hold=0;window.__go()"); await pg.wait_for_timeout(900)
    da = await pg.evaluate(BTN + "('[data-dl]')"); n = await pg.evaluate("window.__dl")
    ok('n717: a signed form\'s Download is described by the form\'s title (VoiceOver heard "Download" alone, once per row)', dd[1] == 'Test consent (synthetic)', dd)
    ok('n717: Download shows "Downloading…" while the copy is fetched and checked, downloads once, then comes back', db == ['Downloading…', True, 'true', True] and da[0] == 'Download' and da[1] is False and n == 1, (db, da, n))
    allerrs += errs; await ctx.close()

    # 3 · an ellipsis on buttons that open another view; press states on every custom button
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(500)
    pr = await pg.evaluate("document.querySelector('.insp [data-act=print]').textContent.trim()")
    css = await pg.evaluate("""[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules].map(r=>r.cssText)}catch(e){return []}}).filter(t=>/:active/.test(t)&&/howlink/.test(t)&&/bcrop/.test(t)).length""")
    allerrs += errs; await ctx.close()
    ok('n717: Print field map… carries an ellipsis, as it opens the print dialog', pr == 'Print field map…', pr)
    ok('n717: How Forms works and the crop of a box have a press state (they had none)', css >= 1, css)

    # 4 · Dock menus: the manifest offers Find a form and Signed forms; #find opens the library with the search focused
    man = _json.load(open(os.path.join(BUILD, 'forms', 'manifest.webmanifest'), encoding='utf-8'))
    sc = [(x['name'], x['url'], x['icons'][0]['src']) for x in man.get('shortcuts', [])]
    files = all(os.path.exists(os.path.join(BUILD, 'forms', s[2].split('/')[-1])) for s in sc)
    ctx, pg, errs = await new_page(br, user=U700, vp=(1440, 900), dark=True)
    await ctx.add_init_script("try{localStorage.setItem('pvx_forms_welcome1','1')}catch(e){}")
    await pg.goto(f'http://127.0.0.1:{PORT}/forms/#find')
    await until(pg, "document.activeElement&&document.activeElement.id==='fsearch'", 8000)
    fo = await pg.evaluate("[document.activeElement.id,location.hash]")
    allerrs += errs; await ctx.close()
    ok('n717: an installed Forms has Find a form and Signed forms in its Dock menu, with their icons',
       sc == [('Find a form', '/forms/#find', '/forms/sc-find.png'), ('Signed forms', '/forms/#signed', '/forms/sc-signed.png')] and files, (sc, files))
    ok('n717: Find a form opens the library with the search field focused, and the address goes back to /forms/', fo == ['fsearch', ''], fo)
    ok('n717: no page errors', not allerrs, allerrs[:3])
