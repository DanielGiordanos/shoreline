"""Pravix Command Center — the foundation's checks (cc1, Dec 8 2026).
The owner's page (/command/): who may open it; staging, publishing and undoing a setting, with the change log; the password
it asks for again before a publish on an old sign-in; the lock after a time without use; what it says when its database
rules aren't published; both appearances at desk and phone size. And the settings reader every staff page loads
(assets/pvx-config.js): built-in values until something is published, the live settings after, the owner's preview.
The Firestore rules themselves are checked in the emulator (security/command-center.test.cjs)."""
import os, sys, json
from core import ok, section, until, new_page, BUILD as SITE, PORT, ROOT
from helpers import flow_page

OWNER = '{"uid":"u1","email":"Daniel.Giordano@pravix.app","displayName":"Daniel Giordano"}'
DOCTOR = '{"uid":"u2","email":"resident.a@vca.com","displayName":"Resident A"}'
MEMBERS = {'staff_members/u1': {'active': True, 'tenant_id': 'shoreline', 'role': 'owner'},
           'staff_members/u2': {'active': True, 'tenant_id': 'shoreline', 'role': 'doctor'},
           'staff_members/u-daniel.giordano@pravix.app': {'active': True, 'tenant_id': 'shoreline', 'role': 'owner'}}
# the fake Firebase gains what the page uses that it didn't have: the password re-entry, and when the sign-in happened.
# A test starts on a fresh sign-in unless it sets window.__ccStale first.
PATCH = """(function(){ if(window.top!==window) return; Object.assign(window.__fs, %s);
  firebase.auth.EmailAuthProvider={credential:function(e,p){ return {email:e,password:p}; }};
  var u=firebase.auth().currentUser; if(!u) return; var at=window.__ccStale?0:Date.now();
  u.getIdTokenResult=function(){ return Promise.resolve({token:'fake-token',authTime:at?new Date(at).toUTCString():'',claims:{}}); };
  u.reauthenticateWithCredential=function(c){ (window.__ccTried=window.__ccTried||[]).push(c.password);
    if(c.password==='right-password'){ at=Date.now(); return Promise.resolve({user:u}); } return Promise.reject({code:'auth/wrong-password'}); };
})();""" % json.dumps(MEMBERS)
# the database refuses the Command Center's own documents, as it does until its rules are published
REFUSE = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
  function no(a,b){ var e=typeof b==='function'?b:null; setTimeout(function(){ if(e) e({code:'permission-denied'}); },0); return function(){}; }
  db.collection=function(n){ var q=col.call(db,n); if(n!=='pvx_config') return q; var d0=q.doc;
    q.doc=function(id){ var d=d0.call(q,id); d.onSnapshot=no; var c0=d.collection;
      d.collection=function(m){ var qq=c0.call(d,m), dd0=qq.doc; qq.doc=function(i){ var x=dd0.call(qq,i); x.onSnapshot=no; return x; };
        qq.orderBy=function(){ return qq; }; qq.limit=function(){ return qq; }; qq.onSnapshot=no; return qq; }; return d; }; return q; }; })();"""
URLCC = f'http://127.0.0.1:{PORT}/command/'
FS = "p=>JSON.parse(JSON.stringify(window.__fs[p]||null))"
LIVE, DRAFT = 'pvx_config/shoreline', 'pvx_config/shoreline/draft/current'
NOTE = '#ccSet-system-test_note'


# what the page's content policy refused (nothing, when the page is right)
CSPLOG = "(function(){ if(window.top!==window) return; window.__csp=[]; document.addEventListener('securitypolicyviolation',function(e){ window.__csp.push(e.violatedDirective+' '+e.blockedURI); }); })();"


async def cc(br, user=OWNER, vp=(1440, 900), dark=True, touch=False, extra='', path=''):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=dark, seed=False, touch=touch)
    await ctx.add_init_script(CSPLOG)
    if extra: await ctx.add_init_script(extra)
    await ctx.add_init_script(PATCH)
    await pg.goto(URLCC + path)
    return ctx, pg, errs


async def wait(pg, js, timeout=4000):
    """core.until for this page: its policy has no 'unsafe-eval', which Playwright's wait_for_function needs in order to poll
    inside the page, so the condition is asked from here until it holds"""
    import time, asyncio
    end = time.time() + timeout / 1000
    while True:
        try:
            if await pg.evaluate(js): return True
        except Exception: pass
        if time.time() > end: return False
        await asyncio.sleep(0.05)


async def opened(pg):
    return await wait(pg, "!document.getElementById('ccView').hidden && !!document.querySelector('#ccView h1')", 8000)


async def go(pg, view):
    """another section of the page, as a click on its tab does it (WebKit reloads on goto() to the address it is already at,
    and a reload empties the stand-in database)"""
    await pg.evaluate("v=>{ if(location.hash!=='#'+v) location.hash='#'+v; }", view)


async def stage_note(pg, text):
    await go(pg, 'settings'); await wait(pg, f"!!document.querySelector('{NOTE}')", 8000)
    await pg.fill(NOTE, text); await pg.click(NOTE + '-stage')


async def publish(pg, n):
    """press Publish, confirm, and wait for version n"""
    await pg.click('#ccPublish'); await wait(pg, "document.getElementById('ccConfirm').open")
    await pg.click('#ccConfirmGo')
    return await wait(pg, f"(window.__fs['{LIVE}']||{{}}).seq==={n} && !document.getElementById('ccConfirm').open", 8000)


# every piece of text on screen against what is behind it (WCAG contrast), and the smallest text
SCAN = """(()=>{ const P=c=>{ const m=(c.match(/[\\d.]+/g)||[0,0,0,0]).map(Number); return {r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1}; };
 const O=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 const L=c=>{ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); };
 const B=el=>{ const s=[]; for(let e=el;e;e=e.parentElement){ const c=P(getComputedStyle(e).backgroundColor); if(c.a>0){ s.push(c); if(c.a>=1) break; } }
   let b={r:255,g:255,b:255,a:1}; for(let i=s.length-1;i>=0;i--) b=O(s[i],b); return b; };
 const low=[], small=[]; let n=0;
 for(const el of document.querySelectorAll('body *')){ if(!el.getClientRects().length) continue; const cs=getComputedStyle(el); if(cs.visibility==='hidden') continue;
   const t=[...el.childNodes].filter(x=>x.nodeType===3&&x.textContent.trim()).map(x=>x.textContent.trim()).join(' '); if(!t) continue;
   if(el.closest('[disabled],.cc-sr,.cc-skip')) continue; n++;
   const bg=B(el), fg=O(P(cs.color),bg), a=L(fg), b=L(bg), r=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05), px=parseFloat(cs.fontSize);
   if(r<((px>=24||(+cs.fontWeight>=700&&px>=18.66))?3:4.5)) low.push([t.slice(0,28),+r.toFixed(2),cs.color]);
   if(px<11) small.push([t.slice(0,28),px]); }
 return {n,low,small,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}; })()"""
# on touch, everything you press is at least 44 pt in one direction and 28 in the other
TAPS = """(()=>[...document.querySelectorAll('button,a[href],input')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.classList.contains('cc-skip'))
 .map(e=>{ const r=e.getBoundingClientRect(); return [e.id||e.textContent.trim().slice(0,20),Math.round(r.width),Math.round(r.height)]; }).filter(x=>Math.max(x[1],x[2])<44||Math.min(x[1],x[2])<28))()"""


@section(id='cc1', title='Command Center foundation · the owner only; stage, publish and undo with a change log; password again on an old sign-in; the lock; both appearances',
         apps=['command'], topics=['sign-in', 'security', 'behaviour', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc1(br):
    # 0 · the files' addresses are current, and the page runs nothing from elsewhere and nothing inline
    sys.path.insert(0, ROOT)
    import stamp_command
    stale = stamp_command.stamp(SITE, write=False)
    ok('Every ?v= of the Command Center’s files is current (python3 _ci/stamp_command.py . writes them)', not stale, stale)
    src = open(os.path.join(SITE, 'command', 'index.html'), encoding='utf-8').read()
    ok('The page’s policy allows scripts from this site only, and connections to Pravix’s sign-in and database only',
       "script-src 'self';" in src and "default-src 'none'" in src and 'unsafe-eval' not in src and "connect-src https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com;" in src
       and "img-src 'self' data: https://www.google.com/images/cleardot.gif;" in src)

    # 1 · signed out: the sign-in card and nothing else
    c, p, e = await cc(br, user='null')
    await wait(p, "!document.getElementById('ccSignIn').hidden")
    st = await p.evaluate("({form:!document.getElementById('ccSignIn').hidden,tabs:document.getElementById('ccTabs').hidden,view:document.getElementById('ccView').hidden,kids:document.getElementById('ccView').children.length,owner:ccApp.state().owner,"
                          "scripts:[...document.scripts].every(s=>s.src&&new URL(s.src).origin===location.origin&&!s.textContent.trim())})")
    ok('Signed out · the sign-in card, with no sections and nothing drawn behind it', st['form'] and st['tabs'] and st['view'] and st['kids'] == 0 and not st['owner'], st)
    ok('No script on the page is inline or from another site', st['scripts'])
    await p.fill('#ccEmail', 'daniel.giordano@pravix.app'); await p.fill('#ccPassword', 'wrong'); await p.click('#ccSignInGo')
    await wait(p, "document.getElementById('ccSignInErr').textContent.length>0")
    ok('A wrong password says so and opens nothing', await p.evaluate("document.getElementById('ccSignInErr').textContent") == 'That email or password didn’t work.' and await p.evaluate("document.getElementById('ccView').hidden"))
    await p.fill('#ccPassword', 'right-password'); await p.click('#ccSignInGo')
    ok('The owner signs in and the Command Center opens', await opened(p) and await p.evaluate("document.querySelector('#ccView h1').textContent") == 'Command Center')
    ok('…and the password is not left in the field', await p.evaluate("document.getElementById('ccPassword').value") == '')
    await c.close()

    # 2 · any other account: a card that says so. Nothing is read, drawn or written
    c, p, e = await cc(br, user=DOCTOR)
    await wait(p, "!document.getElementById('ccGateOut').hidden")
    st = await p.evaluate("({text:document.getElementById('ccGateText').textContent,tabs:document.getElementById('ccTabs').hidden,kids:document.getElementById('ccView').children.length,owner:ccApp.state().owner,writes:window.__fsLog.filter(x=>/pvx_config/.test(x[1])).length})")
    ok('A doctor’s account · “can’t open the Command Center”, with the way back to Flow and to another sign-in',
       st['text'] == 'resident.a@vca.com can’t open the Command Center. It’s for the owner of Pravix.' and st['tabs'] and st['kids'] == 0 and not st['owner'] and st['writes'] == 0, st)
    await go(p, 'settings'); await p.wait_for_timeout(400)
    ok('…and an address like #settings doesn’t get past the card', await p.evaluate("document.getElementById('ccView').children.length===0 && !document.getElementById('ccGateOut').hidden"))
    await c.close()

    # 3 · the owner: Home, with nothing published
    c, p, e = await cc(br)
    ok('The owner’s account opens the Command Center', await opened(p))
    await wait(p, "!!document.getElementById('ccVersion')")
    st = await p.evaluate("({v:document.getElementById('ccVersion').textContent,n:document.getElementById('ccStagedN').textContent,own:!document.getElementById('ccOwnerOnly').hidden,hosp:document.getElementById('ccHospital').textContent,"
                          "me:document.getElementById('ccMeName').textContent,av:document.getElementById('ccAvatar').textContent,cur:document.querySelector('#ccTabs [aria-current=page]').textContent,title:document.title,badge:document.getElementById('ccStagedCount').hidden})")
    ok('Home · nothing published says “Built-in”, nothing staged, the hospital and the owner named in the bar',
       st == {'v': 'Built-in', 'n': '0', 'own': True, 'hosp': 'VCA Shoreline', 'me': 'Daniel Giordano', 'av': 'DG', 'cur': 'Home', 'title': 'Command Center · Pravix', 'badge': True}, st)
    ok('Opening the page writes nothing', await p.evaluate("window.__fsLog.filter(x=>/pvx_config/.test(x[1])).length") == 0)

    # 4 · stage: the draft is saved, nothing is live
    await stage_note(p, '  Hello from the owner  ')
    await wait(p, f"!!window.__fs['{DRAFT}']")
    d = await p.evaluate(FS, DRAFT)
    ok('Stage change · the draft holds the change, trimmed, under the owner’s uid', d and d['items'] == [{'id': 'system.test_note', 'value': 'Hello from the owner'}] and d['updated_by_uid'] == 'u1', d)
    ok('…and nothing is live yet', await p.evaluate(FS, LIVE) is None)
    await wait(p, "!document.getElementById('ccStagedCount').hidden")
    st = await p.evaluate(f"({{badge:document.getElementById('ccStagedCount').textContent,card:(document.querySelector('.cc-card.is-staged h3')||{{}}).textContent,warn:(document.querySelector('.cc-card.is-staged .cc-warn-text')||{{}}).textContent,"
                          f"stage:document.querySelector('{NOTE}-stage').disabled,input:document.querySelector('{NOTE}').value,prev:[document.getElementById('ccPreview').getAttribute('href'),document.getElementById('ccPreview').target,document.getElementById('ccPreview').rel]}})")
    ok('The Settings tab counts it, the staged card says “1 change staged · Not live yet”, and Stage change rests until the text changes again',
       st == {'badge': '1', 'card': '1 change staged', 'warn': 'Not live yet', 'stage': True, 'input': 'Hello from the owner', 'prev': ['/?pvx-preview=1', '_blank', 'noopener']}, st)

    # 5 · publish: one version, its log entry, the draft cleared
    await p.click('#ccPublish'); await wait(p, "document.getElementById('ccConfirm').open")
    st = await p.evaluate("({t:document.getElementById('ccConfirmTitle').textContent,x:document.getElementById('ccConfirmText').textContent,l:document.getElementById('ccConfirmList').textContent,go:document.getElementById('ccConfirmGo').textContent})")
    ok('Publish asks first, and lists exactly what will change', st == {'t': 'Publish to every app?', 'x': '1 change will reach every Pravix app at VCA Shoreline. You can undo it from Activity.', 'l': 'Test note: Built-in → Hello from the owner', 'go': 'Publish'}, st)
    await p.click('#ccConfirmCancel')
    ok('Cancel publishes nothing', await p.evaluate(FS, LIVE) is None and not await p.evaluate("document.getElementById('ccConfirm').open"))
    ok('Publish · version 1 is live', await publish(p, 1))
    live, log1 = await p.evaluate(FS, LIVE), await p.evaluate(FS, LIVE + '/log/000001')
    ok('The live settings carry the value, the version, its log entry’s name and who published (the email in lower case)',
       live and live['values'] == {'system': {'test_note': 'Hello from the owner'}} and live['seq'] == 1 and live['log_id'] == '000001' and live['tenant_id'] == 'shoreline'
       and live['published_by'] == 'daniel.giordano@pravix.app' and live['published_by_uid'] == 'u1' and sorted(live) == ['log_id', 'published_at', 'published_by', 'published_by_uid', 'seq', 'tenant_id', 'values'], live)
    ok('The log entry says who, what kind, and each change with its before and after (no “before”: it was the built-in value)',
       log1 and log1['seq'] == 1 and log1['kind'] == 'publish' and log1['by'] == 'daniel.giordano@pravix.app' and log1['by_uid'] == 'u1' and log1['summary'] == 'Test note'
       and log1['changes'] == [{'id': 'system.test_note', 'after': 'Hello from the owner'}] and 'undo_of' not in log1, log1)
    ok('The draft is cleared in the same write', await p.evaluate(FS, DRAFT) is None)
    await wait(p, "!!document.querySelector('.cc-toast')")
    ok('It says so: “Version 1 is live. Staff apps pick it up within about ten minutes.”', await p.evaluate("document.querySelector('.cc-toast').textContent") == 'Version 1 is live. Staff apps pick it up within about ten minutes.')
    ok('A fresh sign-in was not asked for the password again', await p.evaluate("(window.__ccTried||[]).length") == 0)

    # 6 · staging what is already live is not a change; a second version; undo
    await wait(p, f"!!document.querySelector('{NOTE}') && document.getElementById('ccStagedCount').hidden")
    await p.fill(NOTE, 'Hello from the owner')
    ok('The same text as the live value can’t be staged', await p.evaluate(f"document.querySelector('{NOTE}-stage').disabled"))
    await p.fill(NOTE, 'Second note'); await p.press(NOTE, 'Enter')
    await wait(p, f"!!window.__fs['{DRAFT}']")
    ok('Return in the field stages it', (await p.evaluate(FS, DRAFT))['items'] == [{'id': 'system.test_note', 'value': 'Second note'}])
    await wait(p, "!!document.getElementById('ccPublish')")
    ok('Publish · version 2', await publish(p, 2))
    log2 = await p.evaluate(FS, LIVE + '/log/000002')
    ok('Its log entry keeps the value it replaced', log2['changes'] == [{'id': 'system.test_note', 'before': 'Hello from the owner', 'after': 'Second note'}], log2)
    await go(p, 'activity'); await wait(p, "document.querySelectorAll('#ccLog > li').length===2")
    rows = await p.evaluate("[...document.querySelectorAll('#ccLog > li')].map(li=>[li.querySelector('.cc-row-title').textContent,li.querySelector('.cc-row-changes').textContent,!!li.querySelector('button')])")
    ok('Activity · both versions, newest first, each with what it changed and an Undo',
       rows == [['Version 2 · Published', 'Test note: Hello from the owner → Second note', True], ['Version 1 · Published', 'Test note: Built-in → Hello from the owner', False]], rows)
    ok('Version 1 has no Undo, because its setting has changed again since', await p.evaluate("document.querySelectorAll('#ccLog > li')[1].querySelector('.cc-tag').textContent") == 'Changed again since')
    await p.click('#ccUndo2'); await wait(p, "document.getElementById('ccConfirm').open")
    st = await p.evaluate("({t:document.getElementById('ccConfirmTitle').textContent,l:document.getElementById('ccConfirmList').textContent,go:document.getElementById('ccConfirmGo').textContent})")
    ok('Undo asks first: “Undo version 2?” with what goes back', st == {'t': 'Undo version 2?', 'l': 'Test note: Second note → Hello from the owner', 'go': 'Undo'}, st)
    await p.click('#ccConfirmGo'); await wait(p, f"(window.__fs['{LIVE}']||{{}}).seq===3", 8000)
    live, log3 = await p.evaluate(FS, LIVE), await p.evaluate(FS, LIVE + '/log/000003')
    ok('Undo · a new version 3 with the old value back, logged as the undo of version 2',
       live['values'] == {'system': {'test_note': 'Hello from the owner'}} and log3['kind'] == 'undo' and log3['undo_of'] == 2
       and log3['changes'] == [{'id': 'system.test_note', 'before': 'Second note', 'after': 'Hello from the owner'}], [live, log3])
    ok('…and versions 1 and 2 are still in the log, untouched', await p.evaluate(FS, LIVE + '/log/000002') == log2 and await p.evaluate(FS, LIVE + '/log/000001') == log1)
    await wait(p, "document.querySelectorAll('#ccLog > li').length===3")
    rows = await p.evaluate("[...document.querySelectorAll('#ccLog > li')].map(li=>[li.querySelector('.cc-row-title').textContent,(li.querySelector('.cc-tag')||{}).textContent||'',!!li.querySelector('button')])")
    ok('Activity says so: version 3 “Undid version 2”, and version 2 “Undone in version 3” with no second Undo',
       rows[0][0] == 'Version 3 · Undid version 2' and rows[1] == ['Version 2 · Published', 'Undone in version 3', False], rows)

    # 7 · back to the built-in value
    await go(p, 'settings'); await wait(p, f"!!document.querySelector('{NOTE}-builtin')")
    await p.click(NOTE + '-builtin'); await wait(p, f"!!window.__fs['{DRAFT}']")
    ok('Use built-in stages the removal of the setting', (await p.evaluate(FS, DRAFT))['items'] == [{'id': 'system.test_note', 'unset': True}])
    await wait(p, "!!document.getElementById('ccPublish')")
    ok('Publish · version 4', await publish(p, 4))
    live, log4 = await p.evaluate(FS, LIVE), await p.evaluate(FS, LIVE + '/log/000004')
    ok('The setting is gone from the live settings (its emptied group too), and the log keeps what it was',
       live['values'] == {} and log4['changes'] == [{'id': 'system.test_note', 'before': 'Hello from the owner'}], [live, log4])
    await go(p, 'home'); await wait(p, "(document.getElementById('ccVersion')||{}).textContent==='4'")
    ok('Home shows version 4 and its three latest entries', await p.evaluate("document.querySelectorAll('#ccView .cc-rows > li').length") == 3)
    ok('No page errors through all of it', not e, e[:3])
    ok('…and the page’s content policy had nothing to refuse', await p.evaluate("window.__csp") == [], await p.evaluate("window.__csp"))
    await c.close()

    # 8 · an old sign-in: the password again, before anything is written
    c, p, e = await cc(br, extra='window.__ccStale=true;')
    await opened(p); await stage_note(p, 'Needs a password'); await wait(p, "!!document.getElementById('ccPublish')")
    await p.click('#ccPublish'); await wait(p, "document.getElementById('ccConfirm').open"); await p.click('#ccConfirmGo')
    await wait(p, "document.getElementById('ccPass').open")
    st = await p.evaluate("({t:document.getElementById('ccPassTitle').textContent,x:document.getElementById('ccPassText').textContent,c:document.getElementById('ccPassCancel').textContent})")
    ok('A sign-in older than 14 minutes · “Enter your password to continue”, naming the account',
       st['t'] == 'Enter your password to continue' and 'Daniel.Giordano@pravix.app' in st['x'] and st['c'] == 'Cancel', st)
    await p.fill('#ccPassInput', 'wrong'); await p.click('#ccPassGo'); await wait(p, "document.getElementById('ccPassErr').textContent.length>0")
    ok('A wrong password · “That password didn’t work.” and nothing is published', await p.evaluate("document.getElementById('ccPassErr').textContent") == 'That password didn’t work.' and await p.evaluate(FS, LIVE) is None)
    await p.fill('#ccPassInput', 'right-password'); await p.click('#ccPassGo')
    ok('The right password · the publish goes through', await wait(p, f"(window.__fs['{LIVE}']||{{}}).seq===1 && !document.getElementById('ccPass').open && !document.getElementById('ccConfirm').open", 8000))
    ok('…and the password field is emptied', await p.evaluate("document.getElementById('ccPassInput').value") == '')
    await stage_note(p, 'Again, straight away'); await wait(p, "!!document.getElementById('ccPublish')")
    ok('The next publish, minutes later, doesn’t ask again', await publish(p, 2) and await p.evaluate("window.__ccTried.length") == 2)
    await c.close()

    c, p, e = await cc(br, extra='window.__ccStale=true;')
    await opened(p); await stage_note(p, 'Cancelled'); await wait(p, "!!document.getElementById('ccPublish')")
    await p.click('#ccPublish'); await wait(p, "document.getElementById('ccConfirm').open"); await p.click('#ccConfirmGo')
    await wait(p, "document.getElementById('ccPass').open"); await p.click('#ccPassCancel'); await p.wait_for_timeout(300)
    ok('Cancel at the password · nothing is published, the change stays staged, and Publish can be pressed again',
       await p.evaluate(FS, LIVE) is None and (await p.evaluate(FS, DRAFT))['items'][0]['value'] == 'Cancelled' and await p.evaluate("document.getElementById('ccConfirm').open && !document.getElementById('ccConfirmGo').disabled"))
    await c.close()

    # 9 · the lock
    c, p, e = await cc(br, extra='window.CC_IDLE_MIN=0.02;')   # 1.2 seconds
    await opened(p)
    ok('After the set time without a touch, click or key, the page locks', await wait(p, "document.getElementById('ccPass').open && ccApp.state().locked", 6000))
    st = await p.evaluate("({t:document.getElementById('ccPassTitle').textContent,c:document.getElementById('ccPassCancel').textContent,go:document.getElementById('ccPassGo').textContent,"
                          "main:getComputedStyle(document.getElementById('ccMain')).visibility,tabs:getComputedStyle(document.getElementById('ccTabs')).visibility})")
    ok('Locked · the page’s content and sections are hidden behind “Command Center is locked”, with Unlock and Log out',
       st == {'t': 'Command Center is locked', 'c': 'Log out', 'go': 'Unlock', 'main': 'hidden', 'tabs': 'hidden'}, st)
    await p.keyboard.press('Escape'); await p.wait_for_timeout(150); await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
    ok('Esc doesn’t unlock it, pressed twice either (a browser closes any sheet on the second: the lock puts it straight back)',
       await p.evaluate("document.getElementById('ccPass').open && ccApp.state().locked && getComputedStyle(document.getElementById('ccMain')).visibility==='hidden'"))
    await p.fill('#ccPassInput', 'nope'); await p.click('#ccPassGo'); await wait(p, "document.getElementById('ccPassErr').textContent.length>0")
    ok('A wrong password doesn’t either', await p.evaluate("ccApp.state().locked"))
    await p.fill('#ccPassInput', 'right-password'); await p.click('#ccPassGo')
    ok('The right password unlocks it, and the page is back', await wait(p, "!ccApp.state().locked && !document.getElementById('ccPass').open && getComputedStyle(document.getElementById('ccMain')).visibility==='visible'"))
    ok('It locks again after the next quiet spell', await wait(p, "ccApp.state().locked", 6000))
    await p.click('#ccPassCancel')
    ok('Log out from the lock · the sign-in card, nothing drawn, not locked', await wait(p, "!document.getElementById('ccSignIn').hidden && document.getElementById('ccView').children.length===0 && !document.documentElement.classList.contains('cc-locked')"))
    await c.close()

    # 10 · the database refuses (its rules aren't published yet): it says what to do, and Publish rests
    c, p, e = await cc(br, extra=REFUSE)
    await opened(p); await wait(p, "!!document.querySelector('.cc-banner')")
    st = await p.evaluate("({b:document.querySelector('.cc-banner').textContent,tag:document.querySelector('.cc-head .cc-tag').textContent,blocked:ccApp.state().blocked})")
    ok('Rules not published · “The Command Center can’t save yet” with where to publish them, and “Setup needed”',
       st['b'].startswith('The Command Center can’t save yet. Its database rules aren’t published.') and 'Publish Firestore rules' in st['b'] and st['tag'] == 'Setup needed' and st['blocked'], st)
    ok('…and the page didn’t fail', not e, e[:3])
    await c.close()

    # 10b · someone published from another tab while the sheet was open: nothing is written over it
    c, p, e = await cc(br)
    await opened(p); await stage_note(p, 'Mine'); await wait(p, "!!document.getElementById('ccPublish')")
    await p.click('#ccPublish'); await wait(p, "document.getElementById('ccConfirm').open")
    await p.evaluate(f"window.__fs['{LIVE}']={{tenant_id:'shoreline',seq:5,log_id:'000005',values:{{system:{{test_note:'Theirs'}}}},published_by:'daniel.giordano@pravix.app',published_by_uid:'u1'}}")
    await p.click('#ccConfirmGo'); await wait(p, "document.getElementById('ccConfirmErr').textContent.length>0")
    ok('The live settings moved on while the publish sheet was open · “The live settings changed while this was open. Look again, then publish.” and nothing is written',
       await p.evaluate("document.getElementById('ccConfirmErr').textContent") == 'The live settings changed while this was open. Look again, then publish.'
       and (await p.evaluate(FS, LIVE))['seq'] == 5 and await p.evaluate(FS, LIVE + '/log/000006') is None and (await p.evaluate(FS, DRAFT))['items'][0]['value'] == 'Mine')
    await c.close()

    # 10c · inside another page's frame: blank, and nothing starts
    ctx, pg, errs = await new_page(br, user=OWNER, seed=False)
    await ctx.add_init_script(PATCH)
    await pg.set_content(f'<iframe src="{URLCC}" style="width:900px;height:600px"></iframe>'); await pg.wait_for_timeout(1200)
    fr = [f for f in pg.frames if f.url.startswith(URLCC)]
    st = await fr[0].evaluate("({framed:document.documentElement.hasAttribute('data-framed'),app:typeof window.ccApp,shown:getComputedStyle(document.documentElement).display,kids:document.getElementById('ccView').children.length})") if fr else None
    ok('Framed by another page · the Command Center stays blank and doesn’t start (nothing to lay a button over)', st == {'framed': True, 'app': 'undefined', 'shown': 'none', 'kids': 0}, st)
    await ctx.close()

    # 11 · appearance, size and reach: dark and light, desk and phone
    for dark, vp, touch, name in [(True, (1440, 900), False, 'dark-1440'), (False, (1440, 900), False, 'light-1440'), (True, (390, 844), True, 'dark-390'), (False, (390, 844), True, 'light-390')]:
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch)
        await opened(p)
        ok(f'{name} · the page takes its appearance from the person’s choice', await p.evaluate("document.documentElement.dataset.theme") == ('dark' if dark else 'light'))
        await p.evaluate(f"""(function(){{ var S=window.__fs; S['{LIVE}']={{tenant_id:'shoreline',seq:2,log_id:'000002',values:{{system:{{test_note:'Live note'}}}},published_at:new Date().toISOString(),published_by:'daniel.giordano@pravix.app',published_by_uid:'u1'}};
          S['{LIVE}/log/000001']={{seq:1,at:new Date(Date.now()-864e5).toISOString(),by:'daniel.giordano@pravix.app',by_uid:'u1',kind:'publish',summary:'Test note',changes:[{{id:'system.test_note',after:'First'}}]}};
          S['{LIVE}/log/000002']={{seq:2,at:new Date().toISOString(),by:'daniel.giordano@pravix.app',by_uid:'u1',kind:'publish',summary:'Test note',changes:[{{id:'system.test_note',before:'First',after:'Live note'}}]}};
          firebase.firestore().doc('{DRAFT}').set({{items:[{{id:'system.test_note',value:'A staged note that is long enough to wrap on a phone screen, to see that nothing is cut off'}}],updated_by_uid:'u1'}}); }})()""")
        for view in ['home', 'settings', 'activity']:
            await go(p, view); await wait(p, "!!document.querySelector('#ccView h1') && !!document.querySelector('.cc-card')"); await p.wait_for_timeout(200)
            r = await p.evaluate(SCAN)
            ok(f'{name} · {view} · no sideways scroll, every text reads at 4.5:1 or better (3:1 when large), nothing under 11 pt ({r["n"]} texts)',
               r['sw'] <= r['cw'] and not r['low'] and not r['small'] and r['n'] > 12, [r['sw'], r['cw'], r['low'][:4], r['small'][:4]])
            if touch: ok(f'{name} · {view} · everything you press is 44 pt', not (t := await p.evaluate(TAPS)), t[:5])
            await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc1-{view}-{name}.png'), full_page=True)
        if not touch:
            await go(p, 'home'); await wait(p, "!!document.getElementById('ccPublish')")
            await p.click('#ccPublish'); await wait(p, "document.getElementById('ccConfirm').open"); r = await p.evaluate(SCAN)
            ok(f'{name} · the publish sheet reads at 4.5:1 too', not r['low'] and not r['small'], [r['low'][:4], r['small'][:4]])
            await p.click('#ccConfirmCancel')
            lab = await p.evaluate("document.getElementById('ccTheme').getAttribute('aria-label')")
            await p.click('#ccTheme'); await p.wait_for_timeout(250)
            st = await p.evaluate("({t:document.documentElement.dataset.theme,lab:document.getElementById('ccTheme').getAttribute('aria-label'),saved:(window.__fs['ts_prefs/u1']||{}).theme||null})")
            ok(f'{name} · the appearance switch changes the page, renames itself, and the choice is kept for the person',
               st['t'] == ('light' if dark else 'dark') and lab == ('Switch to light appearance' if dark else 'Switch to dark appearance') and st['lab'] != lab and st['saved'] in (st['t'], None), [lab, st])
        ok(f'{name} · no page errors', not e, e[:3])
        await c.close()

    # 12 · the real Firebase library (every check above runs on the stand-in) starts and signs in under the page's policy,
    #      and talks to nobody but Pravix's sign-in and database. The network is this test: sign-in answers, the database doesn't.
    import re, base64, time
    def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    EM = 'daniel.giordano@pravix.app'; t0 = int(time.time())
    tok = '.'.join([b64({'alg': 'RS256', 'typ': 'JWT'}), b64({'iss': 'https://securetoken.google.com/shoreline-flow', 'aud': 'shoreline-flow', 'auth_time': t0, 'user_id': 'real-u1', 'sub': 'real-u1',
          'iat': t0, 'exp': t0 + 3600, 'email': EM, 'email_verified': True, 'firebase': {'identities': {'email': [EM]}, 'sign_in_provider': 'password'}}), 'sig'])
    ctx = await br.new_context(viewport={'width': 1200, 'height': 800}, color_scheme='dark')
    await ctx.add_init_script(CSPLOG)
    pg = await ctx.new_page(); errs = []; hosts = []
    pg.on('pageerror', lambda x: errs.append(str(x)))
    async def net(r):
        u = r.request.url
        m = re.match(r'http://127\.0\.0\.1:%d/assets/vendor/(.+?\.js)(\?.*)?$' % PORT, u)
        if m: await r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(SITE, 'assets', 'vendor', m.group(1)), encoding='utf-8').read())
        elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else:
            hosts.append(u.split('/')[2] if 'googleapis.com/' in u else u.split('?')[0])
            if 'accounts:signInWithPassword' in u:
                if 'right-password' in (r.request.post_data or ''):
                    await r.fulfill(status=200, content_type='application/json', body=json.dumps({'kind': 'identitytoolkit#VerifyPasswordResponse', 'localId': 'real-u1', 'email': EM, 'displayName': '', 'idToken': tok, 'registered': True, 'refreshToken': 'refresh', 'expiresIn': '3600'}))
                else:
                    await r.fulfill(status=400, content_type='application/json', body=json.dumps({'error': {'code': 400, 'message': 'INVALID_LOGIN_CREDENTIALS', 'errors': [{'message': 'INVALID_LOGIN_CREDENTIALS', 'domain': 'global', 'reason': 'invalid'}]}}))
            elif 'accounts:lookup' in u:
                await r.fulfill(status=200, content_type='application/json', body=json.dumps({'kind': 'identitytoolkit#GetAccountInfoResponse', 'users': [{'localId': 'real-u1', 'email': EM, 'emailVerified': True, 'passwordUpdatedAt': 1, 'validSince': '1', 'lastLoginAt': '1', 'createdAt': '1',
                                'providerUserInfo': [{'providerId': 'password', 'federatedId': EM, 'email': EM, 'rawId': EM}]}]}))
            else: await r.abort()
    await pg.route('**/*', net)
    await pg.goto(URLCC)
    ok('The real Firebase library · the page starts and shows the sign-in card', await wait(pg, "typeof firebase==='object' && !!firebase.SDK_VERSION && !document.getElementById('ccSignIn').hidden", 10000), errs[:2])
    await pg.fill('#ccEmail', EM); await pg.fill('#ccPassword', 'wrong'); await pg.click('#ccSignInGo')
    ok('…a refused sign-in says “That email or password didn’t work.”', await wait(pg, "document.getElementById('ccSignInErr').textContent==='That email or password didn’t work.'", 8000), await pg.evaluate("document.getElementById('ccSignInErr').textContent"))
    await pg.fill('#ccPassword', 'right-password'); await pg.click('#ccSignInGo')
    ok('…a sign-in that works goes on to ask the database who this is', await wait(pg, "!!firebase.auth().currentUser && firebase.auth().currentUser.uid==='real-u1'", 8000))
    ok('…and with no answer from the database it says so and offers Try again, not “this account can’t”',
       await wait(pg, "!document.getElementById('ccGateRetry').hidden", 40000) and await pg.evaluate("document.getElementById('ccGateText').textContent") == 'Couldn’t reach Pravix. Check the connection, then try again.'
       and await pg.evaluate("document.getElementById('ccView').children.length===0 && document.getElementById('ccTabs').hidden"), await pg.evaluate("document.getElementById('ccGateText').textContent"))
    seen = sorted(set(hosts))
    ok('The page talked only to Pravix’s sign-in and database (identitytoolkit, securetoken and firestore at googleapis.com), plus the library’s own 1-pixel connection check',
       'identitytoolkit.googleapis.com' in seen and 'firestore.googleapis.com' in seen
       and set(seen) <= {'identitytoolkit.googleapis.com', 'securetoken.googleapis.com', 'firestore.googleapis.com', 'https://www.google.com/images/cleardot.gif'}, seen)
    # Safari's engine: the sign-in library also reaches for Google's script for pop-up sign-ins (apis.google.com/js/api.js), which
    # Pravix doesn't use. The policy refuses it on purpose (no third-party script runs on this page), and sign-in works without it.
    refused = [v for v in await pg.evaluate("window.__csp") if not v.startswith('script-src-elem https://apis.google.com/js/api.js')]
    ok('Its content policy refused nothing the library needs, and nothing failed', refused == [] and not errs, [refused, errs[:3]])
    await ctx.close()


# Firestore's REST answer for a document, as the settings reader gets it
def _fv(v):
    if isinstance(v, bool): return {'booleanValue': v}
    if isinstance(v, int): return {'integerValue': str(v)}
    if isinstance(v, float): return {'doubleValue': v}
    if isinstance(v, str): return {'stringValue': v}
    if isinstance(v, list): return {'arrayValue': {'values': [_fv(x) for x in v]}}
    if isinstance(v, dict): return {'mapValue': {'fields': {k: _fv(x) for k, x in v.items()}}}
    return {'nullValue': None}


def _doc(d): return json.dumps({'name': 'x', 'fields': {k: _fv(v) for k, v in d.items()}})


APP = "(function(){ if(window.top!==window) return; firebase.app=function(){ return {options:{projectId:'demo-cc'}}; }; window.__cfgEv=[]; document.addEventListener('pvx-config',function(e){ window.__cfgEv.push(e.detail); }); })();"
BASE = 'https://firestore.googleapis.com/v1/projects/demo-cc/databases/(default)/documents/pvx_config/shoreline'


@section(id='cc1-reader', title='Command Center foundation · the settings reader on a staff page (Flow): built-in values until something is published, the live settings after, the owner’s preview',
         apps=['command', 'flow', 'topbar'], topics=['behaviour', 'security', 'offline'], engines=('chromium', 'webkit'))
async def s_cc1_reader(br):
    M = {'live': (404, None), 'draft': (404, None), 'calls': []}

    async def rest(route):
        u = route.request.url; which = 'draft' if u.endswith('/draft/current') else 'live'
        M['calls'].append((which, route.request.headers.get('authorization', '')))
        st, d = M[which]
        if st == 200: await route.fulfill(status=200, content_type='application/json', body=_doc(d))
        else: await route.fulfill(status=st, content_type='application/json', body='{"error":{}}')

    c, p, e = await flow_page((1440, 900), extra=APP)
    before = len(e)
    ok('Flow loads the settings reader through the file every staff page loads first', await until(p, "!!window.pvxConfig && !!document.getElementById('pvx-config-js')", 6000))
    await p.evaluate("pvxConfig.ready")
    st = await p.evaluate("({v:pvxConfig.version(),g:pvxConfig.get('hospital.name','VCA Shoreline'),h:pvxConfig.has('hospital.name'),all:pvxConfig.all(),p:pvxConfig.preview(),bar:!!document.querySelector('.pvx-cfg-bar')})")
    ok('With nothing it can read, every setting is the page’s own built-in value', st == {'v': 0, 'g': 'VCA Shoreline', 'h': False, 'all': {}, 'p': False, 'bar': False}, st)
    ok('…and Flow is as it was: the board is up and nothing new failed', await p.evaluate("!!document.querySelector('#subnavFlow .switcher.pvx-sw')") and len(e) == before, e[before:before + 3])

    await p.route('https://firestore.googleapis.com/**', rest)
    await p.evaluate("pvxConfig.refresh()")
    ok('Nothing published yet (the database answers “no such document”) · still the built-in values', await p.evaluate("pvxConfig.get('hospital.name','VCA Shoreline')") == 'VCA Shoreline' and await p.evaluate("pvxConfig.version()") == 0)
    ok('It reads with the person’s own sign-in token', M['calls'] and M['calls'][-1] == ('live', 'Bearer fake-token'), M['calls'][-2:])

    M['live'] = (200, {'tenant_id': 'shoreline', 'seq': 7, 'log_id': '000007', 'values': {'hospital': {'name': 'Shoreline East', 'beds': 24, 'open': True, 'wards': ['ICU', 'Ward']}, 'system': {'test_note': 'Hi'}}})
    n0 = await p.evaluate("window.__cfgEv.length")
    await p.evaluate("pvxConfig.refresh()")
    st = await p.evaluate("({v:pvxConfig.version(),name:pvxConfig.get('hospital.name','VCA Shoreline'),beds:pvxConfig.get('hospital.beds',0),open:pvxConfig.get('hospital.open',false),wards:pvxConfig.get('hospital.wards',[]),"
                          "miss:pvxConfig.get('hospital.logo','built-in'),grp:pvxConfig.get('hospital',null),ev:window.__cfgEv.slice(-1)[0],n:window.__cfgEv.length})")
    ok('Published settings arrive as plain values (text, number, yes/no, list, group), and a setting that isn’t there is still the built-in value',
       st['v'] == 7 and st['name'] == 'Shoreline East' and st['beds'] == 24 and st['open'] is True and st['wards'] == ['ICU', 'Ward'] and st['miss'] == 'built-in' and st['grp']['name'] == 'Shoreline East', st)
    ok('The page is told once: a pvx-config event with the version', st['n'] == n0 + 1 and st['ev'] == {'seq': 7, 'preview': False, 'signedIn': True}, st)
    await p.evaluate("pvxConfig.refresh()")
    ok('Reading the same settings again tells nobody', await p.evaluate("window.__cfgEv.length") == st['n'])
    ok('What a page gets is a copy: changing it changes nothing', await p.evaluate("(function(){ var w=pvxConfig.get('hospital.wards',[]); w.push('x'); var g=pvxConfig.all(); g.hospital.name='y'; return pvxConfig.get('hospital.wards',[]).length===2 && pvxConfig.get('hospital.name','')==='Shoreline East'; })()"))
    ok('An address that isn’t a setting’s gives the fallback', await p.evaluate("['__proto__.x','hospital..name','Hospital.name','hospital.name.','',null,'constructor.prototype'].every(function(k){ return pvxConfig.get(k,'fb')==='fb'; })"))

    M['live'] = (403, None); await p.evaluate("pvxConfig.refresh()")
    ok('A refusal or a failure keeps what the tab already had', await p.evaluate("pvxConfig.get('hospital.name','VCA Shoreline')") == 'Shoreline East')
    calls = len(M['calls']); await p.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await p.wait_for_timeout(300)
    ok('It doesn’t ask again for ten minutes (looking at the tab again asks nothing)', len(M['calls']) == calls)
    M['live'] = (200, {'tenant_id': 'shoreline', 'seq': 7, 'values': {'hospital': {'name': 'Shoreline East'}, 'system': {'test_note': 'Hi'}}})

    # the owner's preview: the staged changes over the live settings, in this tab only
    M['draft'] = (200, {'items': [{'id': 'system.test_note', 'value': 'Staged'}, {'id': 'hospital.name', 'unset': True}, {'id': 'Bad Id', 'value': 'x'}], 'updated_by_uid': 'u1'})
    await p.evaluate("sessionStorage.setItem('pvx:cfg:preview','1'); pvxConfig.refresh()")
    await until(p, "!!document.querySelector('.pvx-cfg-bar')")
    st = await p.evaluate("({p:pvxConfig.preview(),note:pvxConfig.get('system.test_note',''),name:pvxConfig.get('hospital.name','VCA Shoreline'),bar:document.querySelector('.pvx-cfg-bar span').textContent,btn:document.querySelector('.pvx-cfg-bar button').textContent,ev:window.__cfgEv.slice(-1)[0]})")
    ok('Preview · the staged value shows, a staged “back to built-in” gives the built-in value, and a bar says “Preview · 2 staged changes, only you see them” (an item that isn’t a setting’s address is left out)',
       st == {'p': True, 'note': 'Staged', 'name': 'VCA Shoreline', 'bar': 'Preview · 2 staged changes, only you see them', 'btn': 'Exit preview', 'ev': {'seq': 7, 'preview': True, 'signedIn': True}}, st)
    await p.click('.pvx-cfg-bar button'); await p.wait_for_timeout(200)
    st = await p.evaluate("({p:pvxConfig.preview(),note:pvxConfig.get('system.test_note',''),name:pvxConfig.get('hospital.name',''),bar:!!document.querySelector('.pvx-cfg-bar'),flag:sessionStorage.getItem('pvx:cfg:preview')})")
    ok('Exit preview · the live settings are back and the bar is gone', st == {'p': False, 'note': 'Hi', 'name': 'Shoreline East', 'bar': False, 'flag': None}, st)
    M['draft'] = (403, None)
    await p.evaluate("sessionStorage.setItem('pvx:cfg:preview','1'); pvxConfig.refresh()"); await p.wait_for_timeout(300)
    st = await p.evaluate("({p:pvxConfig.preview(),note:pvxConfig.get('system.test_note',''),bar:!!document.querySelector('.pvx-cfg-bar'),flag:sessionStorage.getItem('pvx:cfg:preview')})")
    ok('Anyone but the owner can’t turn preview on: the staged changes are refused, so nothing changes and preview switches itself off', st == {'p': False, 'note': 'Hi', 'bar': False, 'flag': None}, st)
    ok('Through all of it Flow raised nothing new', len(e) == before, e[before:before + 3])
    await c.close()

    # a page opened from the Command Center's "Preview in Flow" (?pvx-preview=1) starts in preview
    M['draft'] = (200, {'items': [{'id': 'system.test_note', 'value': 'Staged'}], 'updated_by_uid': 'u1'})
    ctx, pg, errs = await new_page(br, user=OWNER, seed=False)
    await ctx.add_init_script(CSPLOG); await ctx.add_init_script(APP); await ctx.add_init_script(PATCH)
    await pg.route('https://firestore.googleapis.com/**', rest)
    await pg.goto(URLCC + '?pvx-preview=1')
    ok('?pvx-preview=1 · the tab opens in preview with the bar: “Preview · 1 staged change, only you see it”',
       await wait(pg, "!!document.querySelector('.pvx-cfg-bar')", 6000) and await pg.evaluate("document.querySelector('.pvx-cfg-bar span').textContent") == 'Preview · 1 staged change, only you see it'
       and await pg.evaluate("pvxConfig.get('system.test_note','')") == 'Staged')
    await pg.evaluate("firebase.auth().signOut()"); await pg.wait_for_timeout(300)
    st = await pg.evaluate("({v:pvxConfig.version(),note:pvxConfig.get('system.test_note','built-in'),bar:!!document.querySelector('.pvx-cfg-bar'),kept:Object.keys(sessionStorage).filter(function(k){ return k.indexOf('pvx:cfg:u')===0; })})")
    ok('Signing out forgets the settings: built-in values again, no bar, and no copy left in the tab', st == {'v': 0, 'note': 'built-in', 'bar': False, 'kept': []}, st)
    await ctx.close()
