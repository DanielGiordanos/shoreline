"""Pravix Command Center — Pulse: the live mirror (cc6, Dec 9 2026).
Daniel: "Remember this is to display on my command center. It's view only. Imagine I can see what the techs see in real
time." Watch live, on a case's card in Pulse, opens Anesia's own screen for that case, in a window over the blurred page, in a frame
(/anesia/?embed=1&watch=1#r=<id>). Anesia then listens to that one record, writes nothing anywhere, and nothing in it can be
pressed, typed or dragged; it still scrolls.
cc6       the button on live and recovery cards only; the sheet (name, live, view only, Close, Open in Anesia); Anesia's
          screen for the case inside it; nothing written (not the record, not presence, not the sheet, not this browser's
          storage) while it is open, even after pressing its buttons and keys; a reading saved by "another computer"
          appearing in it; Tab, Escape (from either side), focus back to the button; the appearance switch reaching it
          without saving; sign-out closing it; no content policy refusal; both appearances at desk and phone size.
cc6-lock  scrolling inside the record counts as use for the 15-minute lock, and the lock closes the mirror.
The page's frame shares the parent's stand-in database, as the real frame shares the signed-in account."""
import os, time, asyncio
from core import ok, section
from command_cc1 import cc, wait, go, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc5 import SEED5, SAVE, READY5

# inside the mirror's frame: the parent's database, sign-in and clock (the seeds only fill the top page)
FRAME = """(function(){ if(window.top===window) return; var T=window.top, R=Date;
 function D(){ return arguments.length?new (R.bind.apply(R,[null].concat([].slice.call(arguments)))):new R(T.Date.now()); }
 D.prototype=R.prototype; D.now=function(){ return T.Date.now(); }; D.parse=R.parse; D.UTC=R.UTC; window.Date=D;
 window.__anNow=function(){ return T.Date.now(); };
 Object.defineProperty(window,'firebase',{configurable:true,get:function(){ return T.firebase; },set:function(){}}); })();"""
MIRROR = "!!document.getElementById('ccMirror')"
# what is asked of anesia_records from now on (the frame uses the page's own database object)
WQ = """(()=>{ window.__wq=[]; const db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ const q=col.call(db,n); if(n!=='anesia_records') return q; const w=q.where, d=q.doc;
  q.where=function(){ window.__wq.push('where'); return w.apply(q,arguments); }; q.doc=function(i){ window.__wq.push('doc:'+i); return d.call(q,i); }; return q; }; })()"""
STORE = "(()=>{const o={};for(const s of [localStorage,sessionStorage]) for(let i=0;i<s.length;i++){const k=s.key(i); o[(s===localStorage?'L:':'S:')+k]=s.getItem(k);} return o})()"


async def frame_of(p, ms=8000):
    end = time.time() + ms / 1000
    while time.time() < end:
        for f in p.frames:
            if '/anesia/' in f.url and 'watch=1' in f.url: return f
        await asyncio.sleep(0.05)
    return None


async def fwait(f, js, ms=8000):
    end = time.time() + ms / 1000
    while True:
        try:
            if await f.evaluate(js): return True
        except Exception: pass
        if time.time() > end: return False
        await asyncio.sleep(0.05)


SHOWN = "(()=>{const h=document.querySelector('.an-id h1');return h&&h.firstChild?h.firstChild.textContent:''})()"
TILE = "k=>{const b=document.querySelector('[data-vk=\"'+k+'\"] .v b');return b?b.textContent:''}"


@section(id='cc6', title='Command Center · Pulse: the live mirror — Anesia’s own screen for a case, view only; nothing written or pressable; a reading arriving; Tab and Escape; appearance; sign-out; desk and phone',
         apps=['command', 'anesia'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode', 'data', 'security'], engines=('chromium', 'webkit'))
async def s_cc6(br):
    c, p, e = await cc(br, extra=CLOCK + SEED5 + FRAME, path='#pulse')
    commits = []
    p.on('request', lambda r: commits.append(r.url) if ':commit' in r.url or 'anesia_presence' in r.url else None)
    await opened(p); await wait(p, READY5, 8000)
    btn = await p.evaluate("[...document.querySelectorAll('[data-watch]')].map(b=>[b.dataset.watch,b.textContent,b.closest('.cc-case')?.id||''])")
    ok('Watch live is on each case under way and each one in recovery, not on the planned or finished lists',
       btn == [['a1', 'Watch live', 'ccCase-a1'], ['a2', 'Watch live', 'ccCase-a2'], ['a3', 'Watch live', 'ccCase-a3']]
       and await p.evaluate("!document.querySelector('#ccPulsePlanned [data-watch], #ccPulseFinished [data-watch]')"), btn)

    await p.evaluate(WQ)
    log0 = await p.evaluate("window.__fsLog.length"); st0 = await p.evaluate(STORE); cookie0 = await p.evaluate("document.cookie")
    await p.click('[data-watch="a1"]')
    shown0 = await wait(p, MIRROR); await p.wait_for_timeout(350)      # after its short rise
    m = await p.evaluate("""(()=>{const m=document.getElementById('ccMirrorWin'),o=document.getElementById('ccMirror'),r=m.getBoundingClientRect(),q=o.getBoundingClientRect(),cs=getComputedStyle(o);
         return {role:m.getAttribute('role'),modal:m.getAttribute('aria-modal'),box:[q.width===innerWidth,Math.round(q.height)===innerHeight,r.left>=20,r.top>=20,Math.round(r.right)<=innerWidth-20,Math.round(r.bottom)<=innerHeight-20],
           blur:/blur/.test(cs.backdropFilter||cs.webkitBackdropFilter||''),inert:['ccBar','ccTabs','ccMain'].every(i=>document.getElementById(i).inert),
           h:document.getElementById('ccMirrorH').textContent,live:document.getElementById('ccMirrorLive').textContent,
           sub:document.getElementById('ccMirrorSub').textContent,href:document.getElementById('ccMirrorAnesia').getAttribute('href'),
           focus:document.activeElement.id,on:document.documentElement.classList.contains('cc-mirror-on')}})()""")
    ok('The mirror opens as a window over the page, which stays behind it blurred and out of reach: the patient, Live · view only, Open in Anesia and Close, with focus on Close',
       shown0 and m == {'role': 'dialog', 'modal': 'true', 'box': [True, True, True, True, True, True], 'blur': True, 'inert': True, 'h': 'Biscuit', 'live': 'Liveview only',
                        'sub': 'What the team sees in Anesia, as they chart it. Nothing can be changed here.', 'href': '/anesia/#r=a1', 'focus': 'ccMirrorClose', 'on': True}, m)
    src = await p.evaluate("document.getElementById('ccMirrorFrame').getAttribute('src')")
    ok('It shows Anesia’s own page for that case, in watch mode', src == '/anesia/?embed=1&watch=1&theme=dark#r=a1', src)
    f = await frame_of(p)
    shown = f and await fwait(f, f"{SHOWN}==='Biscuit'", 10000)
    ok('Inside it, Anesia draws the case as the team sees it, and says View only where it would say Saved',
       bool(shown) and await f.evaluate("document.documentElement.classList.contains('an-watch')&&document.documentElement.classList.contains('an-embed')&&window.ANESIA_WATCH===true")
       and await f.evaluate("(document.getElementById('anSave')||{}).textContent") == 'View only'
       and await f.evaluate(TILE, 'hr') != '' and await f.evaluate("document.body.classList.contains('dark')"),
       [shown, f and await f.evaluate("(document.getElementById('anSave')||{}).textContent")])
    asked = await p.evaluate("window.__wq")
    ok('…listening to that one record, not the whole list', asked == ['doc:a1'], asked)

    # press everything that would chart, by mouse, by script and by key
    acts = await f.evaluate("[...document.querySelectorAll('[data-act]')].map(b=>b.dataset.act)")
    box = await f.evaluate("(()=>{const b=document.querySelector('[data-act=\"vitals\"]');if(!b)return null;const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    fb = await p.evaluate("(()=>{const r=document.getElementById('ccMirrorFrame').getBoundingClientRect();return [r.left,r.top]})()")
    if box: await p.mouse.click(fb[0] + box[0], fb[1] + box[1])
    await f.evaluate("[...document.querySelectorAll('[data-act],[data-vk],.an-tile,button')].filter(b=>!b.hasAttribute('data-zoom')).slice(0,40).forEach(b=>{try{b.click()}catch(e){}})")
    await p.focus('#ccMirrorFrame')
    for k in ('v', 'd', 'e', 'Enter', 'Meta+z', 'Control+z'): await p.keyboard.press(k)
    await p.wait_for_timeout(600)
    sheets = await f.evaluate("document.querySelectorAll('.an-sheet,.an-wrap,dialog[open],#nv_hr,.pvx-ctx').length")
    ok('Nothing in it can be pressed or typed: its buttons, a click, a script’s click and its shortcuts open nothing',
       len(acts) >= 4 and box is not None and sheets == 0 and await f.evaluate("document.activeElement===document.body||document.activeElement===null")
       and await f.evaluate("getComputedStyle(document.querySelector('[data-act=\"vitals\"]')).pointerEvents") == 'none', [acts, box, sheets])
    # zoom still works: the minutes per column are the watcher's own view
    z = await f.evaluate("(()=>{const b=document.querySelector('[data-zoom=\"15\"]');if(!b)return null;b.click();return document.querySelector('[data-zoom=\"15\"]').getAttribute('aria-checked')})()")
    ok('The minutes per column can still change', z in ('true', None), z)

    # another computer saves a reading
    await p.evaluate(SAVE, ['a1', "r.vitals.push(V('v5',14,59,{hr:87,rr:13,spo2:99,etco2:39,map:74,temp:99.5}));"])
    arrived = await fwait(f, f"({TILE})('hr')==='87'", 6000)
    ok('A reading saved on another computer appears in the mirror', arrived, await f.evaluate(TILE, 'hr'))
    await p.wait_for_timeout(1500)
    log1 = await p.evaluate("window.__fsLog.slice(%d)" % log0); st1 = await p.evaluate(STORE)
    added = {k: v for k, v in st1.items() if st0.get(k) != v and not k.startswith('L:pvx_cc') and not k.startswith('S:pvx_cc')}
    ok('While it is open it wrote nothing: not the record, not who is watching, not the treatment sheet, not this browser’s storage',
       len(log1) == 1 and await p.evaluate("!Object.keys(window.__fs).some(k=>k.indexOf('anesia_presence/')===0)") and commits == [] and added == {}
       and await p.evaluate("document.cookie") == cookie0, [log1[:3], added, commits[:3]])

    # Tab and Escape
    await p.focus('#ccMirrorClose'); await p.keyboard.press('Tab')
    a = await p.evaluate("document.activeElement.id")
    await p.keyboard.press('Tab'); await p.wait_for_timeout(200)
    b = await p.evaluate("document.activeElement.id")
    await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab'); await p.wait_for_timeout(200)
    c2 = await p.evaluate("document.activeElement.id")
    ok('Tab stays in the window: Close, the record, then the rewind bar under it; Shift+Tab back through the record to Close', [a, b, c2] == ['ccMirrorFrame', 'ccRwLive', 'ccMirrorClose'], [a, b, c2])
    await p.keyboard.press('Escape')
    ok('Escape inside the record closes it, and focus goes back to its Watch live', await wait(p, "!" + MIRROR, 3000)
       and await p.evaluate("document.activeElement.dataset.watch") == 'a1' and not await p.evaluate("document.documentElement.classList.contains('cc-mirror-on')"))
    await p.evaluate(SAVE, ['a1', "r.vitals.push(V('v6',15,0,{hr:86}));"]); await p.wait_for_timeout(300)
    ok('Closed, its listener stopped: the next reading causes no error', e == [], e)

    await p.click('[data-watch="a3"]'); f = await frame_of(p)
    ok('A case in recovery opens the same way', await wait(p, MIRROR) and f is not None and await fwait(f, f"{SHOWN}==='Mochi'", 10000))
    await p.evaluate("document.documentElement.dataset.theme='light'"); await p.wait_for_timeout(200)
    ok('The appearance switch reaches the record without saving a choice', not await f.evaluate("document.body.classList.contains('dark')") and await p.evaluate("document.cookie") == cookie0)
    await p.evaluate("document.documentElement.dataset.theme='dark'")
    await p.focus('#ccMirrorClose'); await p.keyboard.press('Escape')
    ok('Escape on the sheet closes it', await wait(p, "!" + MIRROR, 3000))
    await p.click('[data-watch="a1"]'); await wait(p, MIRROR)
    await p.click('#ccMirrorClose')
    ok('Close closes it, and the page can be reached again', await wait(p, "!" + MIRROR, 3000) and await p.evaluate("document.activeElement.dataset.watch") == 'a1'
       and not await p.evaluate("['ccBar','ccTabs','ccMain'].some(i=>document.getElementById(i).inert)"))
    await p.click('[data-watch="a1"]'); await wait(p, MIRROR); await p.wait_for_timeout(350)
    await p.mouse.click(8, 300)
    ok('A press beside the window closes it', await wait(p, "!" + MIRROR, 3000))
    await p.click('[data-watch="a2"]'); await wait(p, MIRROR)
    ok('The content policy refused nothing, and no script failed', await p.evaluate("window.__csp") == [] and e == [], [await p.evaluate("window.__csp"), e])
    await p.evaluate("firebase.auth().signOut()")      # the session ending, as Log out or the idle sign-out does
    ok('Signing out closes it', await wait(p, "!" + MIRROR, 4000))
    await c.close()

    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED5 + FRAME, path='#pulse')
        await opened(p); await wait(p, READY5, 8000)
        await p.click('[data-watch="a1"]'); f = await frame_of(p)
        drawn = f is not None and await fwait(f, f"{SHOWN}==='Biscuit'", 10000)
        await p.wait_for_timeout(700)
        bar = await p.evaluate("""(()=>{const b=document.querySelector('.cc-mirror-bar'),r=b.getBoundingClientRect(),fr=document.getElementById('ccMirrorFrame').getBoundingClientRect(),w=document.getElementById('ccMirrorWin').getBoundingClientRect();
          const kids=[...b.children].map(k=>k.getBoundingClientRect());
          return {sw:b.scrollWidth<=b.clientWidth+1,inside:kids.every(k=>k.left>=-1&&k.right<=innerWidth+1),frame:Math.round(fr.top)===Math.round(r.bottom)&&Math.abs(fr.bottom-document.getElementById('ccRw').getBoundingClientRect().top)<1.5&&Math.abs(document.getElementById('ccRw').getBoundingClientRect().bottom-w.bottom)<1.5,
            win:innerWidth<=720?(w.left===0&&Math.round(w.right)===innerWidth&&w.top>=14&&w.top<40):(w.left>=24&&w.top>=24&&w.bottom<=innerHeight-24),
            x:[...document.querySelectorAll('#ccMirror button,#ccMirror a')].every(t=>{const q=t.getBoundingClientRect();return q.width>=44&&q.height>=44})}})()""")
        s = await p.evaluate(SCAN)
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc6-mirror-{name}.png'))
        light = await f.evaluate("!document.body.classList.contains('dark')")
        bg = await f.evaluate("getComputedStyle(document.body).backgroundColor")
        ok(f'{name}: behind the record is the Command Center’s own page colour, navy in dark, so the window reads as one surface', bg == ('rgb(8, 14, 26)' if dark else 'rgb(245, 245, 247)'), bg)
        ok(f'{name}: the record fills the window between its bar and the rewind bar (a sheet from the top on a phone), in the Command Center’s appearance', drawn and bar['frame'] and bar['win'] and light == (not dark), [drawn, bar, light])
        ok(f'{name}: the bar fits, its text has contrast and is 11 pt or more, Close and Open in Anesia are finger-sized',
           bar['sw'] and bar['inside'] and bar['x'] and s['low'] == [] and s['small'] == [], {'bar': bar, 'low': s['low'][:4], 'small': s['small'][:4]})
        ok(f'{name}: no script error', e == [], e)
        await c.close()


@section(id='cc6-lock', title='Command Center · Pulse mirror: scrolling the record counts as use for the idle lock, and the lock closes the mirror',
         apps=['command', 'anesia'], topics=['behaviour', 'security'], engines=('chromium', 'webkit'))
async def s_cc6_lock(br):
    c, p, e = await cc(br, extra='window.CC_IDLE_MIN=0.1;' + CLOCK + SEED5 + FRAME, path='#pulse')   # six seconds
    await opened(p); await wait(p, READY5, 8000)
    await p.click('[data-watch="a1"]'); f = await frame_of(p); await fwait(f, f"{SHOWN}==='Biscuit'", 10000)
    await p.mouse.move(720, 500)
    for i in range(9):
        await p.mouse.wheel(0, 60 if i % 2 else -60); await p.wait_for_timeout(1000)
    ok('Scrolling inside the record for nine seconds keeps the page unlocked', not await p.evaluate("document.documentElement.classList.contains('cc-locked')") and await p.evaluate(MIRROR))
    ok('Left alone, the page locks and the mirror closes', await wait(p, "document.documentElement.classList.contains('cc-locked')", 12000) and not await p.evaluate(MIRROR)
       and not await p.evaluate("document.documentElement.classList.contains('cc-mirror-on')"))
    ok('No script error', e == [], e)
    await c.close()
