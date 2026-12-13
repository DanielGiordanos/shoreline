"""n607 · Grid against the HIG: Launching, Loading, Managing accounts (round 8 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
OTHER = '{"uid":"u-o","email":"resident.a@vca.com","displayName":"Resident A"}'
# the weeks take 1.5 s to arrive, as on a slow hospital connection
SLOW = """(function(){ if(!window.firebase||!firebase.firestore) return; const f=firebase.firestore; let done=null;
  firebase.firestore=function(){ const db=f.apply(this,arguments); if(done) return done; const c=db.collection.bind(db);
    db.collection=function(n){ const col=c(n); if(n!=='grid_reports') return col; const ob=col.orderBy.bind(col);
      col.orderBy=function(){ const q=ob.apply(col,arguments), l=q.limit.bind(q); q.limit=function(){ const q2=l.apply(q,arguments), g=q2.get.bind(q2); q2.get=()=>new Promise(r=>setTimeout(()=>r(g()),1500)); return q2; }; return q; };
      return col; };
    return done=db; }; })();"""
GATE = "document.getElementById('gate').classList.contains('on')"


async def gate_page(br, user='null', vp=(390, 844), touch=True):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=False, seed=False, touch=touch)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, GATE, 8000); await pg.wait_for_timeout(300)
    return ctx, pg, errs


@section(id='t607', title='n607 · Grid: Launching, Loading, Managing accounts (how far the engine has come down, the report opens at once from a link, the sign-in card explains itself and has Show password, Caps Lock and Forgot password?, the report says who is signed in and logs out)',
         apps=['grid'], topics=['launching', 'loading', 'accounts', 'hig'], engines=('chromium', 'webkit'))
async def s_t607(br):
    # ── Loading: how far the engine has come down ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    held = []
    async def hold1(route): held.append(route)
    await pg.route('**/engine.part1*', hold1)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/')
    for _ in range(60):
        if await pg.evaluate("!!document.getElementById('grid-bar') && !document.getElementById('grid-bar').hidden"): break
        await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(300)
    size0 = os.path.getsize(os.path.join(BUILD, 'grid', 'engine.part0')); total = size0 + os.path.getsize(os.path.join(BUILD, 'grid', 'engine.part1'))
    a = await pg.evaluate("""(()=>{ const b=document.getElementById('grid-bar'), t=document.getElementById('grid-amt'); if(!b||!t) return ['no progress', document.getElementById('grid-msg').textContent]; const r=b.getBoundingClientRect();
      return [Math.round(b.value), Math.round(b.max), b.getAttribute('aria-label'), t.textContent, t.getAttribute('aria-hidden'), document.getElementById('grid-msg').textContent, r.width>100 && r.height>=3]; })()""")
    mb = round(total / 1048576)
    ok(f'n607: while the engine downloads, a progress bar and "{size0 // 1048576} of {mb} MB" sit under "Opening Grid…" (it was a spinner alone for {mb} MB); VoiceOver reads the bar, not every change of the figure',
       a == [size0, total, 'Opening Grid', f'{size0 // 1048576} of {mb} MB', 'true', 'Opening Grid…', True], a)
    for r in held: await r.continue_()
    await until(pg, "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'", 90000); await pg.wait_for_timeout(500)
    b = await pg.evaluate("(()=>{ const l=document.getElementById('gridcraft_loading'); if(!l) return true; return getComputedStyle(l).display==='none' || l.getBoundingClientRect().width===0 || getComputedStyle(l).visibility==='hidden' || l.offsetParent===null })()")
    ok('n607: once both parts are in, the engine opens and the loading screen goes', b, b)
    ok('n607: no page errors (loading)', not errs, errs[:3])
    await ctx.close()

    # ── Loading: a link to the report opens the panel at once ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600); await ctx.add_init_script(SLOW)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#visits/2026-10-12/door-to-doctor')
    for _ in range(12):
        if await pg.evaluate(OPEN): break
        await pg.wait_for_timeout(100)
    w = await pg.evaluate("[(document.querySelector('#rp h2')||{}).textContent||'', (document.querySelector('#rp .rp-wait')||{}).textContent||'', (document.querySelector('#rp .rp-wait')||{getAttribute(){}}).getAttribute('role')]")
    await until(pg, "(document.querySelector('#rp h2')||{}).textContent==='Longest waits for a doctor'", 6000)
    ok('n607: a link to a list opens the panel at once with "Getting this week’s figures…" while the figures load (nothing showed until they had), then fills it',
       w == ['Opening the report…', 'Getting this week’s figures…', 'status'], w)
    await ctx.close()

    # ── Managing accounts: the sign-in card ──
    ctx, pg, errs = await gate_page(br)
    g = await pg.evaluate("[(document.getElementById('gate-sub')||{}).textContent||'', (document.getElementById('gate-who')||{hidden:true}).hidden, !!document.getElementById('gate-forgot') && document.getElementById('gate-forgot').getClientRects().length>0]")
    ok('n607: the sign-in card says why Grid needs an account ("Grid holds the hospital’s weekly figures, so it opens only for signed-in staff.") and offers "Forgot password?"',
       g == ['Grid holds the hospital’s weekly figures, so it opens only for signed-in staff.', True, True], g)
    await pg.fill('#gate-pass', 'secret word')
    e0 = await pg.evaluate("(()=>{ const b=document.getElementById('gate-eye'), r=b.getBoundingClientRect(); return [document.getElementById('gate-pass').type, b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), Math.round(r.width)>=44 && Math.round(r.height)>=44] })()")
    await pg.click('#gate-eye')
    e1 = await pg.evaluate("[document.getElementById('gate-pass').type, document.getElementById('gate-eye').getAttribute('aria-label'), document.getElementById('gate-eye').getAttribute('aria-pressed'), document.activeElement.id]")
    ok('n607: Show password (44 pt) shows what was typed and becomes Hide password, with the focus back in the field', e0 == ['password', 'Show password', 'false', True] and e1 == ['text', 'Hide password', 'true', 'gate-pass'], (e0, e1))
    c = await pg.evaluate("""(()=>{ const p=document.getElementById('gate-pass'), k=(t,on)=>p.dispatchEvent(new KeyboardEvent(t,{key:'a',bubbles:true,modifierCapsLock:on}));
      k('keydown',true); const a=document.getElementById('gate-caps').hidden; k('keyup',false); return [a, document.getElementById('gate-caps').hidden, document.getElementById('gate-caps').textContent]; })()""")
    ok('n607: "Caps Lock is on." shows under the password while Caps Lock is on, and goes when it is off', c == [False, True, 'Caps Lock is on.'], c)
    await pg.click('#gate-forgot'); await pg.wait_for_timeout(200)
    f0 = await pg.evaluate("[document.getElementById('gate-err').textContent, document.activeElement.id]")
    await pg.fill('#gate-email', 'daniel.giordano@pravix.app'); await pg.click('#gate-forgot'); await pg.wait_for_timeout(300)
    f1 = await pg.evaluate("[document.getElementById('gate-err').textContent, document.getElementById('gate-err').classList.contains('ok'), (window.__fsResets||[]).slice(), getComputedStyle(document.getElementById('gate-err')).color===getComputedStyle(document.getElementById('gate-sub')).color]")
    ok('n607: Forgot password? with no email asks for it and puts the focus in the field; with an email it sends the reset and says so in plain ink, not as an error',
       f0 == ['Enter your email above, then choose Forgot password?', 'gate-email'] and
       f1 == ['If daniel.giordano@pravix.app has a Pravix account, a reset link is on its way. Check your inbox and spam.', True, ['daniel.giordano@pravix.app'], True], (f0, f1))
    await pg.evaluate("(()=>{ firebase.auth().signInWithEmailAndPassword=()=>Promise.reject({code:'auth/too-many-requests'}); return 1; })()")
    await pg.click('#gate-go'); await pg.wait_for_timeout(300)
    t = await pg.evaluate("[document.getElementById('gate-err').textContent, document.getElementById('gate-err').classList.contains('ok'), document.getElementById('gate-pass').type]")
    ok('n607: too many tries says sign-in is paused and points to Forgot password? (it said "That email or password didn’t work."), and the password is hidden again when the form is sent',
       t == ['Sign-in is paused after too many tries. Wait a minute, or choose Forgot password?', False, 'password'], t)
    sw = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    ok('n607 (iPhone): the card fits the screen', sw <= 0, sw)
    ok('n607: no page errors (sign-in card)', not errs, errs[:3])
    await ctx.close()

    # ── Managing accounts: an account that can't open Grid is named ──
    ctx, pg, errs = await gate_page(br, user=OTHER)
    n = await pg.evaluate("[document.getElementById('gate-text').textContent, document.getElementById('gate-who').textContent, document.getElementById('gate-sub').textContent, document.getElementById('gate-fields').hidden, !document.getElementById('gate-out').hidden]")
    ok('n607: an account that can\'t open Grid is named on the card ("Signed in as resident.a@vca.com."), with why and what to do',
       n == ['This account can’t open Grid yet.', 'Signed in as resident.a@vca.com.', 'Grid opens for a few accounts while it’s being tested. Sign in with another account, or ask for access.', True, True], n)
    await ctx.close()

    # ── Managing accounts: who is signed in, and Log out ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(400)
    acc = await pg.evaluate("[document.querySelector('#rp .rp-acct p').textContent, document.querySelector('#rp [data-logout]').textContent, document.querySelector('#rp .rp-acct .rp-note').textContent]")
    ok('n607: the report ends with "Signed in as Daniel Giordano · daniel.giordano@pravix.app" and Log out, which says it logs out of every Pravix app in this browser (Grid showed nowhere who was signed in, and couldn\'t log out)',
       acc == ['Signed in as Daniel Giordano · daniel.giordano@pravix.app', 'Log out', 'Logging out signs you out of every Pravix app in this browser.'], acc)
    dialogs = []
    async def dismiss(d): dialogs.append(d.message); await d.dismiss()
    pg.on('dialog', dismiss)
    await pg.fill('#rp-commit [data-k=said]', 'Typed, not saved')
    await pg.click('#rp [data-logout]'); await pg.wait_for_timeout(400)
    still = await pg.evaluate(f"[!{GATE}, !document.getElementById('rp').hidden]")
    ok('n607: with typing not yet saved, Log out names it and asks first; Cancel keeps everything',
       len(dialogs) == 1 and dialogs[0].startswith('Log out of Pravix?') and 'what you typed in the report isn’t saved' in dialogs[0].lower() and still == [True, True], (dialogs, still))
    await pg.fill('#rp-commit [data-k=said]', ''); await pg.evaluate("window.__rpClose()"); await pg.wait_for_timeout(200)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 4000)
    await pg.evaluate("document.querySelectorAll('#rp .rp-dirty').forEach(d=>d.hidden=true)")
    # clear the kept draft the honest way: save the empty form
    await pg.click('[data-save="commit"]'); await pg.wait_for_timeout(400)
    await pg.click('#rp [data-logout]'); await pg.wait_for_timeout(600)
    out = await pg.evaluate(f"[{GATE}, !document.getElementById('gate-fields').hidden, document.getElementById('rp').hidden, document.documentElement.innerHTML.includes('Biscuit')]")
    ok('n607: with nothing unsaved, Log out asks nothing and the sign-in card is all that is left (n603)', len(dialogs) == 1 and out == [True, True, True, False], (dialogs, out))
    ok('n607: no page errors (account)', not errs, errs[:3])
    await ctx.close()
