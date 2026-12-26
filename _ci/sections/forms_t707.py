"""n707 · Forms against the HIG: Launching, Loading, Managing accounts (round 8 of Forms' own pass).
Forms on the fake Firebase, with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700, U700

WELCOME = "try{localStorage.setItem('pvx_forms_welcome1','1')}catch(e){}"
SLOWAUTH = """(()=>{const a=firebase.auth();const o=a.onAuthStateChanged;a.onAuthStateChanged=function(cb){return o.call(this,u=>setTimeout(()=>cb(u),1500))}})()"""
SLOWLIST = """(()=>{const fs=firebase.firestore();const P=Object.getPrototypeOf(fs.collection('form_templates').where('a','==',1));const g=P.get;
 P.get=function(){const s=this;return new Promise(r=>setTimeout(()=>r(g.call(s)),1800))}})()"""
FAILONCE = """(()=>{const fs=firebase.firestore();const P=Object.getPrototypeOf(fs.collection('form_templates').where('a','==',1));const g=P.get;let n=0;
 P.get=function(){return n++?g.call(this):Promise.reject({code:'unavailable'})}})()"""
SLOWDOC = """(()=>{const D=Object.getPrototypeOf(firebase.firestore().doc('x/y'));const g=D.get;D.get=function(){const s=this;return new Promise(r=>setTimeout(()=>r(g.call(s)),1800))}})()"""
# the fake store lives in the page; this keeps it across a reload, as Firestore would
KEEP = """(()=>{try{const k=sessionStorage.getItem('fs707');if(k)Object.assign(window.__fs,JSON.parse(k))}catch(e){}})()"""
SAVE = "sessionStorage.setItem('fs707',JSON.stringify(window.__fs))"


async def page707(br, *scripts, user=U700):
    ctx, pg, errs = await new_page(br, user=user)
    await ctx.add_init_script(WELCOME)
    for s in scripts: await ctx.add_init_script(s)
    return ctx, pg, errs


@section(id='t707', title='n707 · Forms: Launching, Loading, Managing accounts (no splash card, the library at once while it loads, Try again, the PDF says it\'s loading, a reload comes back to the same place, a sign-in that says why and what went wrong)',
         apps=['forms'], topics=['launching', 'loading', 'accounts'], engines=('chromium', 'webkit'))
async def s_t707(br):
    url = f'http://127.0.0.1:{PORT}/forms/'
    allerrs = []
    # 1 · launching: before the first screen, the page's own background with no card or text, and a spinner only after a moment
    ctx, pg, errs = await page707(br, SLOWAUTH); await pg.goto(url); await pg.wait_for_timeout(250)
    early = await pg.evaluate("(()=>{const a=document.querySelector('#app'),s=a.querySelector('.spin');return {card:!!a.querySelector('.box2,form,h1'),text:[...a.querySelectorAll('*')].filter(e=>!e.closest('.vh707')&&e.children.length===0&&e.textContent.trim()).map(e=>e.textContent.trim()),op:s?+getComputedStyle(s).opacity:null,busy:(a.firstElementChild||{}).getAttribute&&a.firstElementChild.getAttribute('aria-busy')}})()")
    await pg.wait_for_timeout(900)
    later = await pg.evaluate("(()=>{const s=document.querySelector('#app .gate.launch .spin');return s?+getComputedStyle(s).opacity:null})()")
    allerrs += errs; await ctx.close()
    ok('n707: before Forms is ready there\'s no "Forms / Loading…" card, just the page\'s background (busy for VoiceOver), and a spinner appears only after a moment (a card with text flashed away into a different screen)',
       not early['card'] and not early['text'] and early['op'] == 0 and early['busy'] == 'true' and later and later > 0.5, (early, later))
    # 2 · loading the library: the library at once with placeholder tiles and Add a form… ready; the forms replace them
    ctx, pg, errs = await page707(br, SLOWLIST); await pg.goto(url); await pg.wait_for_timeout(500)
    a = await pg.evaluate("({add:!!document.querySelector('main [data-act=upload]:not([disabled])'),ph:document.querySelectorAll('.tile.ph707').length,busy:!!document.querySelector('main [aria-busy=true]'),slots:document.querySelectorAll('.slot').length,status:(document.querySelector('main [role=status]')||{}).textContent})")
    await pg.wait_for_timeout(2000)
    b = await pg.evaluate("({ph:document.querySelectorAll('.tile.ph707').length,slots:document.querySelectorAll('.slot').length})")
    allerrs += errs; await ctx.close()
    ok('n707: while the forms load, the library shows at once with placeholder tiles, says "Getting your forms…" (since n729) and Add a form… works; then the forms take their place (it showed "Loading…" until everything had arrived)',
       a['add'] and a['ph'] == 3 and a['busy'] and a['slots'] == 0 and a['status'] == 'Getting your forms…' and b['ph'] == 0 and b['slots'] > 0, (a, b))
    # 3 · the forms can't load: said in place, with Try again, instead of an empty library that offers to add everything again
    ctx, pg, errs = await page707(br, FAILONCE); await pg.goto(url); await pg.wait_for_timeout(800)
    f1 = await pg.evaluate("({txt:(document.querySelector('main [role=alert]')||{}).textContent||'',slots:document.querySelectorAll('.slot').length,retry:!!document.querySelector('[data-act=retry-list]')})")
    if f1['retry']: await pg.click('[data-act=retry-list]'); await pg.wait_for_timeout(600)
    f2 = await pg.evaluate("({alert:!!document.querySelector('main [role=alert]'),slots:document.querySelectorAll('.slot').length})")
    allerrs += errs; await ctx.close()
    ok('n707: when the forms can\'t load, the library says so with Try again, and Try again loads them (it showed "Flow is ready for these" as if nothing was on file)',
       'Couldn’t load the forms' in f1['txt'] and f1['slots'] == 0 and f1['retry'] and not f2['alert'] and f2['slots'] > 0, (f1, f2))
    # 4 · loading a form's PDF says so; 5 · a reload comes back to the same form, box and zoom, and to Signed
    ctx, pg, errs = await page707(br, KEEP); await pg.goto(url)
    await until(pg, "!!document.querySelector('main [data-act=\"upload\"]')", 8000); await pg.wait_for_timeout(300)
    await add700(pg); await pg.wait_for_timeout(500)
    await pg.click('.paper .box >> nth=1'); await pg.wait_for_timeout(250); await pg.click('[data-zoom="1"]'); await pg.wait_for_timeout(300)
    before = await pg.evaluate("({box:(document.querySelector('.paper .box.on')||{dataset:{}}).dataset.box,z:document.querySelector('.zoom .z').textContent})")
    await pg.evaluate(SAVE); await pg.reload(); await until(pg, "!!document.querySelector('.paper .box.on')", 8000); await pg.wait_for_timeout(500)
    after = await pg.evaluate("({box:(document.querySelector('.paper .box.on')||{dataset:{}}).dataset.box,z:(document.querySelector('.zoom .z')||{}).textContent})")
    await ctx.add_init_script(SLOWDOC); await pg.evaluate(SAVE); await pg.reload(); await pg.wait_for_timeout(700)
    wait = await pg.evaluate("(document.querySelector('.pgwait')||{}).textContent||''")
    await until(pg, "!!document.querySelector('.page canvas')", 8000); await pg.wait_for_timeout(300)
    gone = await pg.evaluate("!document.querySelector('.pgwait')")
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelector('[data-tab=signed]').click()"); await pg.wait_for_timeout(300)
    await pg.reload(); await until(pg, "!!document.querySelector('main h1')", 8000); await pg.wait_for_timeout(2500)
    sg = await pg.evaluate("document.querySelector('main h1').textContent")
    allerrs += errs; await ctx.close()
    ok('n707: a form\'s page says "Getting the PDF…" (since n729) until its PDF arrives, then the page replaces it (a blank page with boxes looked finished)', 'Getting the PDF' in wait and gone, (wait, gone))
    ok('n707: reloading comes back to where people were: the same form with the same box selected at the same zoom, and Signed stays Signed (the box and zoom were lost, and Signed went back to the library)',
       before['box'] and after == before and before['z'] == '125%' and sg == 'Signed', (before, after, sg))
    # 6 · sign-in: why there's an account, that it's working, and what went wrong
    ctx, pg, errs = await page707(br, user='null'); await pg.goto(url); await until(pg, "!!document.querySelector('#gf')", 8000); await pg.wait_for_timeout(800)
    why = await pg.evaluate("document.querySelector('.gate').innerText")
    await pg.evaluate("(()=>{firebase.auth().signInWithEmailAndPassword=()=>new Promise((r,j)=>setTimeout(()=>j({code:'auth/network-request-failed'}),1500))})()")
    await pg.fill('#ge', 'sample.admin@pravix.app'); await pg.fill('#gp', 'not-it'); await pg.click('#gf [type=submit]'); await until(pg, "document.querySelector('#gf [type=submit]').disabled", 1200)
    busy = await pg.evaluate("(b=>[b.disabled,b.textContent.trim()])(document.querySelector('#gf [type=submit]'))")
    await until(pg, "!!document.querySelector('#gerr').textContent", 4000); await pg.wait_for_timeout(100)
    net = await pg.evaluate("[document.querySelector('#gerr').textContent,document.querySelector('#gf [type=submit]').disabled]")
    await pg.evaluate("(()=>{firebase.auth().signInWithEmailAndPassword=()=>Promise.reject({code:'auth/too-many-requests'})})()")
    await pg.evaluate("document.querySelector('#gerr').textContent=''"); await pg.click('#gf [type=submit]'); await until(pg, "!!document.querySelector('#gerr').textContent", 4000)
    many = await pg.evaluate("document.querySelector('#gerr').textContent")
    await pg.evaluate("(()=>{firebase.auth().signInWithEmailAndPassword=()=>Promise.reject({code:'auth/invalid-credential'})})()")
    await pg.evaluate("document.querySelector('#gerr').textContent=''"); await pg.click('#gf [type=submit]'); await until(pg, "!!document.querySelector('#gerr').textContent", 4000)
    wrong = await pg.evaluate("document.querySelector('#gerr').textContent")
    allerrs += errs; await ctx.close()
    ctx, pg, errs = await page707(br, user='{"uid":"x1","email":"sample.vet@pravix.app","displayName":"Dr. Sample"}'); await pg.goto(url); await pg.wait_for_timeout(1200)
    no = await pg.evaluate("(document.querySelector('.gate')||{}).innerText||''")
    allerrs += errs; await ctx.close()
    ok('n707: the sign-in says why Forms needs an account, and Sign in shows "Signing in…" and can\'t be pressed twice while it works (nothing changed until the answer came)',
       'open to Pravix admins only' in why and busy == [True, 'Signing in…'] and net[1] is False, (why, busy))
    ok('n707: a failed sign-in says what went wrong: no connection, too many tries, or a wrong password (every failure said the email and password didn\'t match); an account that can\'t open Forms is named',
       net[0].startswith('Couldn’t reach Pravix') and many.startswith('Too many tries') and wrong == 'That email and password didn’t match.' and 'Signed in as sample.vet@pravix.app' in no, (net, many, wrong, no))
    ok('n707: no errors on the page', not allerrs, allerrs[:3])
