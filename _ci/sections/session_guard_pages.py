"""Rounds, Ultrasound and Intern reviews — the session guard's checks (Dec 12 2026; security audit of Dec 7, finding H3:
shared hospital computers). The same guard as Flow's (session-guard), from /assets/pvx-session-guard.js: signing out removes
the offline copy of the database and reloads; a copy a sign-out couldn't remove goes at the next start, before it opens again;
after a time without activity the page asks "Still working?" and then signs out; someone using the page is never asked."""
import json
from core import ok, section, until, PORT, INIT, FAKE, WRAP, SEED

# the fake Firestore gains the two calls the guard makes, and writes down the order everything happens in (kept across reloads)
LOG = """(function(){ if(window.top!==window) return; var d=firebase.firestore(); function log(x){ try{ var a=JSON.parse(sessionStorage.getItem('T_log')||'[]'); a.push(x); sessionStorage.setItem('T_log',JSON.stringify(a)); }catch(e){} }
  log('load'); try{ var n=sessionStorage.getItem('pvx:auth:note'); if(n) log('note:'+n); }catch(e){}
  var ep=d.enablePersistence; d.enablePersistence=function(){ log('open'); return ep?ep.apply(d,arguments):Promise.resolve(); };
  d.terminate=function(){ log('terminate'); return Promise.resolve(); }; d.clearPersistence=function(){ log('clear'); return Promise.resolve(); }; })();"""
SHORT = "window.PVX_IDLE_MIN=0.05;"   # 3 seconds, asking for the last 1.5
PURGE = "try{ if(!sessionStorage.getItem('T_once')){ sessionStorage.setItem('T_once','1'); localStorage.setItem('pvx:fs:purge','1'); } }catch(e){}"
log = "JSON.parse(sessionStorage.getItem('T_log')||'[]')"

ASM_EM = 'sarah.schiff@vca.com'
ASM_AID = 'r1__sarah-herron__' + ASM_EM
ASM_SEED = {'sgvp_review_rounds/r1': {'name': 'Mid-year review · July group', 'kind': 'mid', 'period': 'Jul–Dec 2026', 'year': 2026, 'interns': ['sarah-herron'], 'status': 'open'},
            'sgvp_review_assign/' + ASM_AID: {'round': 'r1', 'intern': 'sarah-herron', 'email': ASM_EM, 'evaluator_name': 'Sarah Schiff, DVM', 'record_id': 'SGVP-2026-0004-REV-01'}}
ASM_APP = "(function w(){ if(window.firebase){ if(!firebase.app) firebase.app=function(){ return {options:{projectId:'shoreline-flow'}}; }; return; } setTimeout(w,20); })();"

PAGES = {
    'Rounds': dict(path='/rounds/', user='{"uid":"u1","email":"rounds.tester@vca.com","displayName":"Rounds Tester"}', seed=SEED, extra='',
                   ready="typeof logout==='function' && typeof pvxSessionGuard==='function'", logout="logout()", wait=2800),
    'Ultrasound': dict(path='/ultrasound/', user='{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}', seed=SEED, extra='',
                       ready="typeof logout==='function' && typeof pvxSessionGuard==='function'", logout="logout()", wait=2800),
    'Intern reviews': dict(path='/sgvp/assessment/#mine', user=json.dumps({'uid': 'rv1', 'email': ASM_EM, 'displayName': 'Sarah Schiff'}), seed=json.dumps(ASM_SEED),
                           extra=ASM_APP, ready="typeof window.logout==='function' && typeof pvxSessionGuard==='function'", logout="window.logout()", wait=2400),
}


async def page(br, name, extra=''):
    P = PAGES[name]
    c = await br.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Los_Angeles', locale='en-US')
    for s in (INIT.replace('@@USER@@', P['user']).replace('@@SEED@@', P['seed']), FAKE, WRAP, P['extra'], LOG, extra):
        if s: await c.add_init_script(s)
    async def route(r):
        u = r.request.url
        if u.startswith('https://firestore.googleapis.com/'):
            await r.fulfill(status=200, content_type='application/json', body=json.dumps({'fields': {'active': {'booleanValue': True}, 'tenant_id': {'stringValue': 'shoreline'}, 'role': {'stringValue': 'reviewer'}}}))
        elif u.startswith('https://www.gstatic.com/') or u.startswith('https://cdn.jsdelivr.net/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else: await r.fulfill(status=204, body='')
    await c.route('**/*', route)
    p = await c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x)[:200]))
    await p.goto(f'http://127.0.0.1:{PORT}' + P['path']); await until(p, P['ready'], 12000); await p.wait_for_timeout(P['wait'])
    return c, p, e


@section(id='session-guard-pages', title='Session guard on Rounds, Ultrasound and Intern reviews · signing out removes the offline copy and reloads; a left-over copy goes first; Pravix signs out after a time without activity',
         apps=['rounds', 'ultrasound', 'sgvp'], topics=['sign-in', 'offline', 'security'], engines=('chromium', 'webkit'))
async def s_session_guard_pages(br):
    for name, P in PAGES.items():
        # 1 · Logout
        c, p, e = await page(br, name)
        L = await p.evaluate(log)
        ok(f'{name} · signed in: the offline copy is opened and nothing is removed', L[:2] == ['load', 'open'] and 'clear' not in L, L)
        await p.evaluate(P['logout']); await until(p, log + ".filter(x=>x==='load').length===2", 10000); await p.wait_for_timeout(400)
        L = await p.evaluate(log)
        ok(f'{name} · Logout closes the database, removes the offline copy, then reloads (in that order) and leaves no mark', L[2:5] == ['terminate', 'clear', 'load'] and await p.evaluate("localStorage.getItem('pvx:fs:purge')") is None, L)
        await c.close()

        # 2 · a copy a sign-out couldn't remove
        c, p, e = await page(br, name, PURGE)
        L = await p.evaluate(log)
        ok(f'{name} · a copy left over from a sign-out is removed first, then a fresh one is opened, and the mark is gone', L[:3] == ['load', 'clear', 'open'] and await p.evaluate("localStorage.getItem('pvx:fs:purge')") is None, L)
        await c.close()

        # 3 · no activity
        c, p, e = await page(br, name, SHORT)
        await p.evaluate("sessionStorage.setItem('T_log','[]')")
        asked = await until(p, "!!document.getElementById('pvxIdleAsk')", 8000)
        t = await p.evaluate("(function(){ var b=document.getElementById('pvxIdleAsk'); if(!b) return null; var h=b.querySelector('h2'); return [h&&h.textContent,[].map.call(b.querySelectorAll('button'),function(x){ return x.textContent.trim(); }).sort(),(b.getAttribute('role')==='alertdialog'||!!b.querySelector('[role=alertdialog]'))]; })()")
        ok(f'{name} · no activity: the page asks first, in its own alert, “Still working?” with Keep working and Sign out', asked and t and t[0] == 'Still working?' and t[1] == ['Keep working', 'Sign out'] and t[2], t)
        await until(p, log + ".indexOf('load')>-1", 12000); await p.wait_for_timeout(400)
        L = await p.evaluate(log)
        ok(f'{name} · …with no answer it signs out, removes the offline copy and reloads, and the sign-in card is told why', L[:3] == ['terminate', 'clear', 'load'] and any(x.startswith('note:') and 'without activity' in x for x in L), L)
        await c.close()

        # 4 · Keep working
        c, p, e = await page(br, name, SHORT)
        await until(p, "!!document.getElementById('pvxIdleAsk')", 8000)
        await p.evaluate("(()=>{ const b=document.getElementById('pvxIdleAsk'); const k=[...b.querySelectorAll('button')].find(x=>x.textContent.trim()==='Keep working'); k.click(); })()"); await p.wait_for_timeout(700)
        ok(f'{name} · Keep working: the alert goes and the person stays signed in', await p.evaluate("!document.getElementById('pvxIdleAsk') && !!firebase.auth().currentUser") and 'clear' not in await p.evaluate(log))
        await c.close()

        # 5 · using the page
        c, p, e = await page(br, name, SHORT)
        if await p.evaluate("!!document.getElementById('pvxIdleAsk')"):
            await p.evaluate("(()=>{ const b=document.getElementById('pvxIdleAsk'); [...b.querySelectorAll('button')].find(x=>x.textContent.trim()==='Keep working').click(); })()")
        seen = False
        for i in range(12):
            await p.keyboard.press('Shift'); await p.wait_for_timeout(400)
            seen = seen or await p.evaluate("!!document.getElementById('pvxIdleAsk')")
        ok(f'{name} · someone using the page (a key every moment, for longer than the limit) is never asked and never signed out', not seen and await p.evaluate("!!firebase.auth().currentUser") and 'clear' not in await p.evaluate(log))
        ok(f'{name} · no page errors', not [x for x in e if 'cb is not a function' not in x and 'collectionGroup' not in x], e[:3])
        await c.close()
