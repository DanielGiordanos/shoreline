"""n730 · Forms against the HIG: App Shortcuts, Notifications, Status bars (round 31 of Forms' own pass).
Forms on the fake Firebase with synthetic forms and signed copies (fictional names only)."""
import json, os
from core import *
from forms_t700 import forms700, add700, U700
from forms_t729 import page729
from forms_t717 import SEED

MAC = "window.__pvxDisplayMode='standalone';"
UA = lambda s: "Object.defineProperty(navigator,'userAgent',{get:()=>%s});Object.defineProperty(navigator,'maxTouchPoints',{get:()=>0});" % json.dumps(s)
U_MAC = UA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'); U_WIN = UA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/149.0 Safari/537.36')
AT = "[(document.querySelector('main h1')||{}).textContent||(document.querySelector('.map')?'map':''),document.activeElement.id||document.activeElement.dataset.tab||'',document.querySelectorAll('.scrim').length]"
NEW = """(([id,who,at,title])=>firebase.firestore().collection('visit_docs').doc(id).set({tenant_id:'shoreline',title:title||'Second consent (synthetic)',signed_by:who,signed_at:at,pages:1,parts:1,sha256:'0'.repeat(64)}))"""
BARC = "[document.querySelector('meta[name=theme-color]')?.content,getComputedStyle(document.querySelector('#pvxTopnav')||document.body).backgroundColor]"


@section(id='t730', title='n730 · Forms: App Shortcuts, Notifications, Status bars (shortcuts work while Forms is open and after signing in, and can be found; a newly signed form joins the list; the status bar takes the top bar\'s colour)',
         apps=['forms'], topics=['shortcuts', 'notifications', 'status bar', 'live'], engines=('chromium', 'webkit'))
async def s_t730(br):
    allerrs = []
    # 1 · status bars
    ctx, pg, errs = await page729(br); d = await pg.evaluate(BARC); await pg.evaluate("document.querySelector('[data-act=theme]').click()"); await pg.wait_for_timeout(700); l = await pg.evaluate(BARC)
    st = await pg.evaluate("document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]')?.content"); allerrs += errs; await ctx.close()
    ok('n730: the status bar takes the top bar\'s colour in dark and in light, and follows the switch (Forms never said)', d == ['#0D1730', 'rgb(13, 23, 48)'] and l[0] == '#FFFFFF' and '255, 255, 255' in l[1] and st == 'default', (d, l, st))
    m = json.loads(open(os.path.join(BUILD, 'forms/manifest.webmanifest'), encoding='utf-8').read())
    ok('n730: an installed Forms opens in that colour, is named "Forms · Pravix", and a shortcut uses the open window', m['theme_color'] == '#0D1730' and m['name'] == 'Forms · Pravix' and m['short_name'] == 'Forms' and (m.get('launch_handler') or {}).get('client_mode', [''])[0] == 'navigate-existing', m)
    # 2 · shortcuts while Forms is open
    ctx, pg, errs = await page729(br); await pg.evaluate(SEED); go = lambda h: pg.evaluate("h=>{location.hash=h}", h)
    await go('#signed'); await pg.wait_for_timeout(600); a = await pg.evaluate(AT)
    await go('#find'); await pg.wait_for_timeout(600); b = await pg.evaluate(AT)
    ok('n730: Signed forms and Find a form work while Forms is already open (nothing happened)', a == ['Signed', 'signed', 0] and b == ['Forms', 'fsearch', 0], (a, b))
    await pg.evaluate("document.querySelector('[data-act=how]').click()"); await pg.wait_for_timeout(200); await go('#signed'); await pg.wait_for_timeout(600); c = await pg.evaluate(AT)
    ok('n730: a shortcut closes an open sheet first', c == ['Signed', 'signed', 0], c)
    await pg.evaluate("document.querySelector('[data-tab=lib]').click()"); await add700(pg); await pg.evaluate("(()=>{const n=document.querySelector('#tname');n.value='Renamed before the shortcut';n.dispatchEvent(new Event('input',{bubbles:true}));})()")
    tid = await pg.evaluate("__forms.state.tpl.id"); await go('#find'); await pg.wait_for_timeout(1200); e1 = await pg.evaluate(AT); nm = await pg.evaluate("id=>firebase.firestore().collection('form_templates').doc(id).get().then(d=>d.data().name)", tid)
    ok('n730: from an open form, a shortcut saves the form, then goes', e1 == ['Forms', 'fsearch', 0] and nm == 'Renamed before the shortcut', (e1, nm))
    await go('#tpl=' + tid); await pg.wait_for_timeout(900); f1 = await pg.evaluate("[!!document.querySelector('.map'),__forms.state.tpl&&__forms.state.tpl.id]")
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(700); await go('#tpl=nosuchform'); await pg.wait_for_timeout(700); f2 = await pg.evaluate("[document.querySelector('main h1').textContent,(document.querySelector('.toast.err')||{}).textContent||'']")
    ok('n730: a form\'s own address opens it in an open Forms, and one that isn\'t there says so', f1 == [True, tid] and f2[0] == 'Forms' and 'Couldn’t find that form' in f2[1], (f1, f2)); allerrs += errs; await ctx.close()
    # 3 · a shortcut opened while signed out is kept for after signing in; signing out keeps nothing
    IN = "firebase.auth().signInWithEmailAndPassword('daniel.giordano@pravix.app','right-password')"
    ctx, pg, errs = await new_page(br, user='null'); await ctx.add_init_script("try{localStorage.setItem('pvx_forms_welcome1','1')}catch(e){}"); await pg.goto(f'http://127.0.0.1:{PORT}/forms/#signed'); await until(pg, "!!document.querySelector('.gate')", 8000)
    g0 = await pg.evaluate("[document.querySelector('meta[name=theme-color]')?.content,getComputedStyle(document.body).backgroundColor]")
    await pg.evaluate(IN); await pg.wait_for_timeout(900); g1 = await pg.evaluate(AT)
    await pg.evaluate("firebase.auth().signOut()"); await pg.wait_for_timeout(300); g2 = await pg.evaluate("location.hash"); await pg.evaluate(IN); await pg.wait_for_timeout(900); g3 = await pg.evaluate(AT)
    await pg.evaluate("firebase.auth().signOut()"); await pg.wait_for_timeout(300); await pg.evaluate("location.hash='#find'"); await pg.wait_for_timeout(200); await pg.evaluate(IN); await pg.wait_for_timeout(900); g4 = await pg.evaluate(AT); allerrs += errs; await ctx.close()
    ok('n730: a shortcut opened while signed out goes there after signing in (it was forgotten)', g1[0] == 'Signed' and g4[:2] == ['Forms', 'fsearch'], (g1, g4))
    ok('n730: signing out still forgets where the last person was', g2 == '' and g3[0] == 'Forms', (g2, g3))
    ok('n730: on the sign-in the status bar takes the page\'s colour', g0 == ['#080E1A', 'rgb(8, 14, 26)'], g0)
    # 4 · Signed is live
    ctx, pg, errs = await page729(br, "window.__asked=0;try{const N=window.Notification;if(N){const o=N.requestPermission;N.requestPermission=function(){__asked++;return Promise.resolve('denied')}}}catch(e){};navigator.setAppBadge=()=>{__asked++;return Promise.resolve()};", vp=(1440, 700)); await pg.evaluate(SEED)
    await pg.evaluate("Promise.all([...Array(30)].map((_,i)=>firebase.firestore().collection('visit_docs').doc('vo'+i).set({tenant_id:'shoreline',title:'Older consent '+i,signed_by:'Pat Example',signed_at:'2026-11-'+String(i%28+1).padStart(2,'0')+'T15:00:00Z',pages:1,parts:1,sha256:'0'.repeat(64)})))")
    await pg.evaluate("document.querySelector('[data-tab=signed]').click()"); await until(pg, "document.querySelectorAll('.srow').length===31", 5000); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('.srow [data-dl]').focus()"); await pg.evaluate(NEW, ['vn1', 'Sam Sample', '2026-12-26T15:00:00Z', None]); await pg.wait_for_timeout(800)
    n1 = await pg.evaluate("[document.querySelectorAll('.srow').length,document.querySelector('.srow b').textContent,document.querySelector('.srow').classList.contains('new'),document.activeElement.dataset.dl,document.querySelectorAll('.toast').length,document.querySelector('#sgsay').textContent]")
    ic = "[...document.querySelectorAll('svg')].filter(s=>!s.firstElementChild).map(s=>(s.parentElement.textContent||s.parentElement.className).trim().slice(0,30))"; bare = await pg.evaluate(ic)
    ok('n730: a form signed while Signed is open joins the list at once, first, tinted; the focus stays and nothing pops up (it never came)', n1[:5] == [32, 'Second consent (synthetic)', True, 'vd717', 0], n1)
    ok('n730: VoiceOver hears it by title, never by the owner\'s name', n1[5] == 'New signed form: Second consent (synthetic)', n1[5])
    await pg.evaluate("scrollTo(0,900)"); await pg.wait_for_timeout(300); y0 = await pg.evaluate("document.getElementById('sg-vo5').getBoundingClientRect().top"); await pg.evaluate(NEW, ['vn2', 'Kim Example', '2026-12-26T16:00:00Z', None]); await pg.wait_for_timeout(800)
    y1 = await pg.evaluate("[document.getElementById('sg-vo5').getBoundingClientRect().top,document.querySelectorAll('.srow').length,document.querySelectorAll('.srow b')[0].id]")
    ok('n730: further down the list, what is being read stays where it is', abs(y1[0] - y0) <= 1 and y1[1:] == [33, 'sg-vn2'], (y0, y1))
    await pg.evaluate("(()=>{const f=document.querySelector('#fsearch');f.value='older';f.dispatchEvent(new Event('input',{bubbles:true}))})()"); await pg.wait_for_timeout(400); await pg.evaluate(NEW, ['vn3', 'Lee Example', '2026-12-26T17:00:00Z', None]); await pg.wait_for_timeout(600); q1 = await pg.evaluate("document.querySelectorAll('.srow').length")
    await pg.evaluate("document.querySelector('#fsearch').value='';document.querySelector('#fsearch').dispatchEvent(new Event('input',{bubbles:true}))"); await pg.wait_for_timeout(400); q2 = await pg.evaluate("[document.querySelectorAll('.srow').length,document.querySelector('.srow b').id]")
    ok('n730: a search stays as it was; the new form is there once it\'s cleared', q1 == 30 and q2 == [34, 'sg-vn3'], (q1, q2))
    await pg.evaluate("document.querySelector('[data-tab=lib]').click()"); await pg.wait_for_timeout(300); await pg.evaluate(NEW, ['vn4', 'Lee Example', '2026-12-26T18:00:00Z', None]); await pg.wait_for_timeout(500); w = await pg.evaluate("[document.querySelector('main h1').textContent,__forms.signed().length,__asked]")
    bare += await pg.evaluate(ic); await add700(pg); await pg.wait_for_timeout(500); bare += await pg.evaluate(ic); ok('n730: no icon is ever empty, in the library, on Signed or in a form', not bare, bare[:6])
    ok('n730: off Signed nothing is watched; Forms asks for no notifications and sets no badge', w == ['Forms', 34, 0], w); allerrs += errs; await ctx.close()
    # the first one ever, with the list empty
    ctx, pg, errs = await page729(br, hash='#signed', wait=False); await until(pg, "/Nothing signed yet/.test(document.querySelector('main')?.innerText||'')", 8000); await pg.evaluate(NEW, ['vf', 'Sam Sample', '2026-12-26T15:00:00Z', None]); await pg.wait_for_timeout(700)
    z = await pg.evaluate("[document.querySelectorAll('.srow').length,document.querySelector('main').innerText.includes('Nothing signed yet')]"); ok('n730: the first signed form replaces "Nothing signed yet"', z == [1, False], z); allerrs += errs; await ctx.close()
    # 5 · found: How Forms works, and one tip
    HOW = "(()=>{document.querySelector('[data-act=how]').click();const f=document.querySelector('.fromic');return f?[f.innerText,[...f.querySelectorAll('li b')].map(b=>b.textContent),f.querySelector('ul').getAttribute('aria-labelledby')]:null})()"
    ctx, pg, errs = await page729(br, MAC + U_MAC); await pg.evaluate(SEED); h1 = await pg.evaluate(HOW); await pg.keyboard.press('Escape'); tips = []
    for i in range(5):
        await pg.evaluate("document.querySelector('[data-tab=signed]').click()"); await pg.wait_for_timeout(500); tips.append(await pg.evaluate("(document.querySelector('.toast')||{}).textContent||''")); await pg.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove());document.querySelector('[data-tab=lib]').click()"); await pg.wait_for_timeout(150)
    allerrs += errs; await ctx.close()
    ok('n730: an installed Forms on a Mac lists its shortcuts in How Forms works, in the manifest\'s order', bool(h1) and 'Right-click Forms in the Dock, or open the File menu.' in h1[0] and h1[1] == [x['name'] for x in m['shortcuts']] and h1[2] == 'icH', h1)
    ok('n730: one tip says so after the third visit to Signed, and never again', [bool(t) for t in tips] == [False, False, True, False, False] and 'Right-click Forms in the Dock for Find a form and Signed forms.' in tips[2], tips)
    ctx, pg, errs = await page729(br, MAC + U_WIN); h2 = await pg.evaluate(HOW); await ctx.close(); ctx, pg, e2 = await page729(br, U_MAC); h3 = await pg.evaluate(HOW); await ctx.close(); ctx, pg, e3 = await page729(br, MAC + UA('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15')); h4 = await pg.evaluate(HOW); await ctx.close(); allerrs += errs + e2 + e3
    ok('n730: on Windows it names the taskbar; in a browser tab and on an iPad it says nothing', bool(h2) and 'in the taskbar' in h2[0] and h3 is None and h4 is None, (h2, h3, h4))
    ok('n730: no page errors', not allerrs, allerrs[:3])
