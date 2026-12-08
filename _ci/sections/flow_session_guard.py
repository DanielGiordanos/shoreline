"""Pravix Flow — the session guard's checks (Dec 8 2026; security audit of Dec 7, finding H3: shared hospital computers).
Signing out removes Flow's offline copy of the board from the browser and reloads to the sign-in card; unsaved work is never
thrown away; after a set time without activity Flow asks "Still working?" and then signs out; the lobby display is left alone.
The code is _source/flow/privacy.session-guard.js and the start of _source/flow/backend.firebase.js."""
from core import ok, section, until, PORT
from helpers import flow_page

# the fake Firestore gains the two calls the guard makes, and writes down the order everything is called in (kept across the reload)
LOG = """(function(){ if(window.top!==window) return; var d=firebase.firestore(); function log(x){ try{ var a=JSON.parse(sessionStorage.getItem('T_log')||'[]'); a.push(x); sessionStorage.setItem('T_log',JSON.stringify(a)); }catch(e){} }
  log('load'); var ep=d.enablePersistence; d.enablePersistence=function(){ log('open'); return ep.apply(d,arguments); };
  d.terminate=function(){ log('terminate'); return Promise.resolve(); }; d.clearPersistence=function(){ log('clear'); return Promise.resolve(); }; })();"""
SHORT = "window.PVX_IDLE_MIN=0.05;"   # 3 seconds, asking for the last 1.5
log = "JSON.parse(sessionStorage.getItem('T_log')||'[]')"


@section(id='session-guard', title='Session guard · signing out removes the offline copy and reloads; unsaved work stays; Flow signs out after a time without activity; the lobby display is left alone',
         apps=['flow'], topics=['sign-in', 'offline', 'security'], engines=('chromium', 'webkit'))
async def s_session_guard(br):
    # 1 · Logout
    c, p, e = await flow_page((1440, 900), extra=LOG)
    ok('Signed in · nothing is removed and the page stays as it is', await p.evaluate(log) == ['load', 'open'], await p.evaluate(log))
    await p.evaluate("logout()"); await until(p, log + ".filter(x=>x==='load').length===2", 8000); await p.wait_for_timeout(400)
    L = await p.evaluate(log)
    ok('Logout · Flow closes its database, removes the offline copy, then reloads to a clean page (in that order)', L[:5] == ['load', 'open', 'terminate', 'clear', 'load'], L)
    ok('…and leaves no mark behind, because the copy was removed', await p.evaluate("localStorage.getItem('pvx:fs:purge')") is None)
    await c.close()

    # 2 · unsaved work
    c, p, e = await flow_page((1440, 900), extra=LOG)
    await p.evaluate("window.dispatchEvent(new CustomEvent('pvx:persist',{detail:{state:'error',at:Date.now()}})); logout()"); await p.wait_for_timeout(1500)
    L = await p.evaluate(log)
    ok('A save that failed · Logout signs out but keeps the offline copy, so the changes still waiting are not lost', 'clear' not in L and 'terminate' not in L and L.count('load') == 1 and await p.evaluate("!!document.getElementById('sbLogin')"), L)
    await c.close()

    # 3 · a copy that could not be removed is removed the next time Flow opens, before it is opened again
    c, p, e = await flow_page((1440, 900), extra="try{ if(!sessionStorage.getItem('T_once')){ sessionStorage.setItem('T_once','1'); localStorage.setItem('pvx:fs:purge','1'); } }catch(e){}" + LOG)
    L = await p.evaluate(log)
    ok('Left over from a sign-out · the copy is removed first, then a fresh one is opened, and the mark is gone', L[:3] == ['load', 'clear', 'open'] and await p.evaluate("localStorage.getItem('pvx:fs:purge')") is None, L)
    await c.close()

    # 4 · no activity
    c, p, e = await flow_page((1440, 900), extra=LOG + SHORT)
    await p.evaluate("sessionStorage.setItem('T_log','[]')")
    asked = await until(p, "!!document.getElementById('pvxIdleAsk')", 6000)
    t = await p.evaluate("(function(){ var b=document.getElementById('pvxIdleAsk'); return b?[b.querySelector('h2').textContent,[].map.call(b.querySelectorAll('button'),function(x){ return x.textContent; }),b.querySelector('[role=alertdialog]')?1:0]:null; })()")
    ok('No activity · Flow asks first, in its own alert: “Still working?” with Sign out and Keep working', asked and t and t[0] == 'Still working?' and t[1] == ['Sign out', 'Keep working'] and t[2] == 1, t)
    await until(p, log + ".indexOf('clear')>-1 && " + log + ".indexOf('load')>-1", 8000); await p.wait_for_timeout(400)
    L = await p.evaluate(log)
    ok('…and with no answer it signs out and removes the offline copy', L[:3] == ['terminate', 'clear', 'load'], L)
    ok('…and the sign-in card will say why', 'without activity' in (await p.evaluate("PVX_AUTH_NOTE") or ''), await p.evaluate("PVX_AUTH_NOTE"))
    await c.close()

    # 5 · Keep working
    c, p, e = await flow_page((1440, 900), extra=LOG + SHORT)
    await until(p, "!!document.getElementById('pvxIdleAsk')", 6000)
    await p.click('#pvxIdleAsk button[data-v="1"]'); await p.wait_for_timeout(700)
    ok('Keep working · the alert goes and the person stays signed in, with the board', await p.evaluate("!document.getElementById('pvxIdleAsk') && !!firebase.auth().currentUser && !document.getElementById('sbLogin')") and 'clear' not in await p.evaluate(log))
    await c.close()

    # 6 · using Flow
    c, p, e = await flow_page((1440, 900), extra=LOG + SHORT)
    if await p.evaluate("!!document.getElementById('pvxIdleAsk')"): await p.click('#pvxIdleAsk button[data-v="1"]')   # the page sat still while it loaded
    seen = False
    for i in range(12):
        await p.keyboard.press('Shift'); await p.wait_for_timeout(400)
        seen = seen or await p.evaluate("!!document.getElementById('pvxIdleAsk')")
    ok('Someone using Flow (a key every moment, for longer than the limit) is never asked and never signed out', not seen and await p.evaluate("!!firebase.auth().currentUser") and 'clear' not in await p.evaluate(log))
    await c.close()

    # 7 · the lobby display
    c, p, e = await flow_page((1440, 900), extra=LOG + SHORT)
    await p.goto(f'http://127.0.0.1:{PORT}/?display=1'); await p.wait_for_timeout(5200)
    ok('The lobby display is never asked and never signed out for sitting still', await p.evaluate("!document.getElementById('pvxIdleAsk') && !!firebase.auth().currentUser && Backend.mode==='lobby'") and 'clear' not in await p.evaluate(log), await p.evaluate(log))
    ok('No page errors', not [x for x in e if 'cb is not a function' not in x and 'collectionGroup' not in x], e[:3])
    await c.close()
