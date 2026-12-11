"""Pravix Command Center — Rewind and Wall mode (cc8, Dec 9 2026).
Daniel: "Rewind. Every Anesia entry has a time, so you could scrub back through any case and watch it unfold, like a flight
recorder. It's useful for teaching interns and for reviewing incidents. Wall mode. A full-screen TV view for your office. It
rotates through Pulse, the Today board and Insights in big type. A privacy switch shows initials instead of patient names when
others are in the room."
cc8       Rewind: on every case card, recovery card and finished row of the Today board; the mirror's rewind bar (Live or Final,
          Rewind, play, the scrubber, the speed); Anesia's own screen redrawn as it stood at that minute: an entry appears when it
          was charted, a strike when it was struck, the status and the clock follow; play and pause; the keyboard; back to live;
          a finished case opening at its start; nothing written; both appearances at desk and phone size.
cc8-wall  Wall mode: the button; full screen without the bar, tabs or footer; Pulse, then the Today board, then Insights, on a
          timer, and round again; arrows and Space; initials by default, names with the switch, remembered; no buttons inside
          the pages; the mirror can't open; the content grows to fit a TV; Exit returns to where it was.
cc8-seal  Left alone, Wall mode keeps showing but seals: bringing names back or leaving asks for the password."""
import os, time, asyncio
from core import ok, section
from command_cc1 import cc, wait, go, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc5 import SEED5, SAVE, READY5
from command_cc6 import FRAME, MIRROR, frame_of, fwait, SHOWN, TILE

RW = "(()=>{const r=document.getElementById('ccRwRange');if(!r)return null;return {on:document.getElementById('ccRwOn').getAttribute('aria-pressed'),live:document.getElementById('ccRwLive').textContent,min:+r.min,max:+r.max,v:+r.value,dis:r.disabled,at:document.getElementById('ccRwAt').textContent,pill:document.getElementById('ccMirrorLive').textContent,play:document.getElementById('ccRwPlay').getAttribute('aria-label'),speed:document.getElementById('ccRwSpeed').textContent}})()"
SEEK = "t=>{const r=document.getElementById('ccRwRange');r.value=String(t);r.dispatchEvent(new Event('input',{bubbles:true}))}"
STATE = "(()=>{const s=document.querySelector('.an-id .an-chip, .an-id [class*=status], .an-id');return (document.querySelector('.an-id')||{}).textContent||''})()"
T = "(h,m)=>new Date(2026,11,8,h,m).getTime()"


async def at(p, h, m):
    return await p.evaluate(f"(({T}))({h},{m})")


@section(id='cc8', title='Command Center · Rewind: scrub back through a case in the mirror and Anesia’s own screen redraws as it stood; play, speed, keyboard; back to live; finished cases; nothing written; desk and phone',
         apps=['command', 'anesia'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode', 'data'], engines=('chromium', 'webkit'))
async def s_cc8(br):
    # a reading written down ten minutes late, and one struck at 2:55 PM
    late = ("r.vitals=r.vitals.map(v=>v.id==='v2'?Object.assign(v,{ca:T(14,20)}):v.id==='v3'?Object.assign(v,{void:{at:T(14,55),by:'RA',reason:'Artifact'}}):v);")
    signed = "(function(){ if(window.top!==window) return; window.__fs['anesia_records/a7'].signed={at:new Date(2026,11,8,10,5).getTime(),by:'u2'}; })();"
    c, p, e = await cc(br, extra=CLOCK + SEED5 + signed + FRAME, path='#pulse')
    await opened(p); await wait(p, READY5, 8000)
    await p.evaluate(SAVE, ['a1', late]); await p.wait_for_timeout(300)
    rw = await p.evaluate("[...document.querySelectorAll('[data-rewind]')].map(b=>b.dataset.rewind+':'+b.getAttribute('aria-label')).sort()")
    ok('Rewind is on each case under way, each one in recovery and each finished row of the Today board; not on a planned one',
       rw == ['a1:Rewind Biscuit', 'a2:Rewind Practice Cat', 'a3:Rewind Mochi', 'a6:Rewind Juniper', 'a7:Rewind Signed Already'], rw)

    log0 = await p.evaluate("window.__fsLog.length")
    await p.click('#ccCase-a1 [data-rewind="a1"]'); f = await frame_of(p)
    shown = await wait(p, MIRROR) and f is not None and await fwait(f, f"{SHOWN}==='Biscuit'", 10000)
    await p.wait_for_timeout(500)
    s = await p.evaluate(RW)
    ok('Rewind opens the mirror at the start of the case: Rewind pressed, the scrubber from when it was set up to now, paused',
       shown and s['on'] == 'true' and s['live'] == 'Live' and s['min'] == await at(p, 13, 30) and abs(s['max'] - await p.evaluate("Date.now()")) < 120000
       and s['v'] == s['min'] and not s['dis'] and s['at'] == '1:30 PM · before induction' and s['pill'] == 'Rewind1:30 PM' and s['play'] == 'Play', s)
    st = await f.evaluate(STATE)
    ok('At 1:30 PM Anesia shows the case as it stood: planned, no vitals yet', 'Planned' in st and await f.evaluate(TILE, 'hr') in ('', '—', 'No data'), [st[:80], await f.evaluate(TILE, 'hr')])

    await p.evaluate(SEEK, await at(p, 14, 15)); await p.wait_for_timeout(400)
    h1 = await f.evaluate(TILE, 'hr'); st = await f.evaluate(STATE); s = await p.evaluate(RW)
    ok('At 2:15 PM: under anesthesia, 27 minutes in, and the 2:10 reading isn’t there yet because it was written down at 2:20',
       'Under anesthesia' in st and h1 == '110' and s['at'] == '2:15 PM · 27 min in' and s['pill'] == 'Rewind2:15 PM', [h1, s['at'], s['pill']])
    await p.evaluate(SEEK, await at(p, 14, 21)); await p.wait_for_timeout(400)
    ok('At 2:21 PM the late reading has appeared', await f.evaluate(TILE, 'hr') == '98', await f.evaluate(TILE, 'hr'))
    await p.evaluate(SEEK, await at(p, 14, 45)); await p.wait_for_timeout(400)
    a45 = await f.evaluate(TILE, 'hr')
    await p.evaluate(SEEK, await at(p, 14, 56)); await p.wait_for_timeout(400)
    a56 = await f.evaluate(TILE, 'hr')
    ok('The 2:40 reading is there at 2:45 and gone at 2:56, after it was struck at 2:55', a45 == '95' and a56 == '98', [a45, a56])

    await p.focus('#ccRwRange'); v0 = (await p.evaluate(RW))['v']
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.wait_for_timeout(300)
    s = await p.evaluate(RW)
    ok('The arrow keys move a minute at a time, and the slider says the moment in words', s['v'] - v0 == 120000 and s['at'] == '2:58 PM · 1 h 10 min in'
       and await p.evaluate("document.getElementById('ccRwRange').getAttribute('aria-valuetext')") == '2:58 PM · 1 h 10 min in', s)
    await p.evaluate(SEEK, await at(p, 14, 0)); await p.click('#ccRwPlay'); await p.wait_for_timeout(1300)
    s = await p.evaluate(RW)
    ok('Play runs the case forward a minute a second, and the button becomes Pause', s['play'] == 'Pause' and 60000 <= s['v'] - await at(p, 14, 0) <= 120000, [s['play'], s['v'] - await at(p, 14, 0)])
    await p.click('#ccRwPlay'); v1 = (await p.evaluate(RW))['v']; await p.wait_for_timeout(700)
    ok('Pause stops it there', (await p.evaluate(RW))['v'] == v1 and (await p.evaluate(RW))['play'] == 'Play')
    await p.click('#ccRwSpeed')
    ok('The speed button goes to five minutes a second', (await p.evaluate(RW))['speed'] == '5 min a sec' and await p.evaluate("document.getElementById('ccRwSpeed').getAttribute('aria-label')") == 'Speed, 5 minutes a second')

    await p.click('#ccRwLive'); await p.wait_for_timeout(500)
    s = await p.evaluate(RW)
    ok('Live brings back the record as it is now, and the bar rests', s['on'] == 'false' and s['dis'] and s['pill'] == 'Liveview only' and await f.evaluate(TILE, 'hr') == '92'
       and await p.evaluate("ccPulse.state().rewind") is None, [s, await f.evaluate(TILE, 'hr')])
    await p.click('#ccRwOn'); await p.wait_for_timeout(300)
    ok('Rewind again goes back to where it was', (await p.evaluate(RW))['on'] == 'true' and await p.evaluate("ccPulse.state().rewind") == v1, [v1, await p.evaluate("ccPulse.state().rewind"), await p.evaluate(RW)])
    ok('Nothing was written while scrubbing', await p.evaluate("window.__fsLog.length") == log0, [log0, await p.evaluate("window.__fsLog.slice(-3)")])
    await p.keyboard.press('Escape')
    ok('Escape closes it, and focus goes back to the Rewind button', await wait(p, "!" + MIRROR, 3000) and await p.evaluate("document.activeElement.dataset.rewind") == 'a1')

    await p.click('.cc-tb-who[data-rewind="a6"]'); f = await frame_of(p); await fwait(f, f"{SHOWN}==='Juniper'", 10000); await p.wait_for_timeout(400)
    s = await p.evaluate(RW)
    ok('A finished case opens from its row on the Today board, at its start; its other side is Final, not Live, and the scrubber ends when recovery did',
       s['on'] == 'true' and s['live'] == 'Final' and s['max'] == await at(p, 12, 50) and s['at'] == '11:00 AM · 0 min in', s)
    await p.click('#ccRwLive'); await p.wait_for_timeout(300)
    ok('Final shows the record as it was left', (await p.evaluate(RW))['pill'] == 'Finalview only')
    await p.click('#ccMirrorClose'); await wait(p, "!" + MIRROR, 3000)
    await p.click('.cc-tb-who[data-rewind="a7"]'); f = await frame_of(p); await fwait(f, f"{SHOWN}==='Signed Already'", 10000); await p.wait_for_timeout(300)
    s = await p.evaluate(RW)
    await p.evaluate(SEEK, await at(p, 10, 2)); await p.wait_for_timeout(400); before = await f.evaluate(STATE)
    await p.evaluate(SEEK, s['max']); await p.wait_for_timeout(400); after = await f.evaluate(STATE)
    ok('A signed case runs to its signature: not signed at 10:02, signed at 10:05', s['max'] == await at(p, 10, 5) and 'Not signed' in before and 'AlreadySigned' in after, [before[:60], after[:60]])
    ok('No script failed', e == [] and await p.evaluate("window.__csp") == [], e)
    await c.close()

    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED5 + FRAME, path='#pulse')
        await opened(p); await wait(p, READY5, 8000)
        if touch: await p.evaluate("document.querySelector('#ccCase-a1 [data-rewind]').scrollIntoView()")
        await p.click('#ccCase-a1 [data-rewind="a1"]'); f = await frame_of(p); await fwait(f, f"{SHOWN}==='Biscuit'", 10000)
        await p.evaluate(SEEK, await at(p, 14, 15)); await p.wait_for_timeout(700)
        bar = await p.evaluate("""(()=>{const b=document.getElementById('ccRw'),r=b.getBoundingClientRect(),w=document.getElementById('ccMirrorWin').getBoundingClientRect(),kids=[...b.children].map(k=>k.getBoundingClientRect());
          return {inside:kids.every(k=>k.left>=r.left-1&&k.right<=r.right+1&&k.top>=r.top-1&&k.bottom<=r.bottom+1),bottom:Math.abs(r.bottom-w.bottom)<1.5,rows:(c=>c.filter((y,i)=>i&&y-c[i-1]>8).length+1)(kids.map(k=>(k.top+k.bottom)/2).sort((a,b)=>a-b))===(innerWidth<=720?2:1),
            taps:[...b.querySelectorAll('button,input')].every(t=>{const q=t.getBoundingClientRect();return q.height>=44&&q.width>=44})}})()""")
        sc = await p.evaluate(SCAN)
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc8-rewind-{name}.png'))
        ok(f'{name}: the rewind bar sits at the bottom of the window, in {"two rows" if touch else "one row"}, everything inside it finger-sized', bar == {'inside': True, 'bottom': True, 'rows': True, 'taps': True}, bar)
        ok(f'{name}: its text has contrast and is 11 pt or more', sc['low'] == [] and sc['small'] == [], sc)
        if touch:
            await p.click('#ccMirrorClose'); await wait(p, "!" + MIRROR, 3000)
            who = await p.evaluate("(()=>{const b=document.querySelector('.cc-tb-who[data-rewind=\"a6\"]').getBoundingClientRect();return [b.width>=44,b.height>=44]})()")
            ok(f'{name}: on a phone the finished row is still a finger-sized way into Rewind', who == [True, True], who)
        ok(f'{name}: no script failed', e == [], e)
        await c.close()


WALLS = "(()=>{const w=ccApp.wall();return w&&[w.label,document.querySelector('#ccView h1').textContent]})()"


@section(id='cc8-wall', title='Command Center · Wall mode: a full-screen TV view turning from Pulse to the Today board to Insights; initials by default; arrows and Space; no buttons inside; fits a TV; Exit',
         apps=['command'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode', 'security'], engines=('chromium', 'webkit'))
async def s_cc8_wall(br):
    c, p, e = await cc(br, vp=(1920, 1080), extra='window.CC_WALL_SEC=3;' + CLOCK + SEED5 + FRAME, path='#pulse')
    await opened(p); await wait(p, READY5, 8000)
    b = await p.evaluate("(()=>{const b=document.getElementById('ccWallBtn'),r=b.getBoundingClientRect();return [b.hidden,b.getAttribute('aria-label'),b.textContent.trim(),r.width>=44,r.height>=44]})()")
    ok('Wall mode has its own button in the top bar', b == [False, 'Wall mode', 'Wall', True, True], b)
    await p.click('#ccWallBtn'); await p.wait_for_timeout(600)
    w = await p.evaluate("""(()=>({wall:document.documentElement.classList.contains('cc-wall'),gone:['ccBar','ccTabs','ccFoot'].every(i=>!document.getElementById(i).getClientRects().length&&document.getElementById(i).inert),
        state:ccApp.wall(),h1:document.querySelector('#ccView h1').textContent,names:[...document.querySelectorAll('.cc-case h3')].map(h=>h.firstChild.textContent),
        flag:document.getElementById('ccWallPriv').textContent,sw:document.getElementById('ccWallNames').getAttribute('aria-checked'),hosp:document.getElementById('ccWallHosp').textContent,
        press:[...document.querySelectorAll('#ccView button,#ccView a,#ccView input,#ccView select')].filter(x=>x.getClientRects().length).map(x=>x.id||x.textContent.trim().slice(0,16))}))()""")
    ok('It fills the screen without the bar, tabs or footer, and starts on Pulse', w['wall'] and w['gone'] and w['state']['label'] == 'Pulse' and w['h1'] == 'Pulse' and w['hosp'] == 'VCA Shoreline', w)
    ok('Patients are initials by default: Biscuit is B., Practice Cat is P. C.', w['names'] == ['B.', 'P. C.'] and w['flag'] == 'Initials only' and w['sw'] == 'false', w['names'])
    ok('Nothing inside the page can be pressed: no Watch live, Rewind, alerts or links', w['press'] == [], w['press'])
    fit = await p.evaluate("(()=>{const v=document.getElementById('ccView').getBoundingClientRect();return {z:+getComputedStyle(document.getElementById('ccView')).zoom,fits:v.bottom<=innerHeight+1,top:document.getElementById('ccWallTop').getBoundingClientRect().height}})()")
    ok('On a TV the page fills it (grown when there is room) and still fits', fit['z'] >= 1 and fit['fits'] and fit['top'] > 100, fit)      # cc14: with the attention list Pulse nearly fills a TV as it is
    await p.evaluate("ccPulse.watch('a1')"); await p.wait_for_timeout(200)
    ok('The mirror doesn’t open on the wall', not await p.evaluate(MIRROR))
    await p.evaluate(SAVE, ['a4', "r.status='active'; r.start=T(15,0);"])
    ok('A case starting is announced by initials too', await wait(p, "!!document.querySelector('.cc-toast')", 4000) and await p.evaluate("document.querySelector('.cc-toast').textContent") == 'Anesthesia started: P.',
       await p.evaluate("(document.querySelector('.cc-toast')||{}).textContent"))

    ok('After its turn it moves on to the Today board, in initials', await wait(p, "ccApp.wall().label==='Today'", 5000) and await p.evaluate(WALLS) == ['Today', 'Today']
       and await p.evaluate("[...document.querySelectorAll('.cc-tb-name')].map(x=>x.textContent)") == ['S. A.', 'J.', 'M.', 'B.', 'P. C.', 'P.'],
       await p.evaluate("[...document.querySelectorAll('.cc-tb-name')].map(x=>x.textContent)"))
    ok('…then to Insights, without its period menu or export', await wait(p, "ccApp.wall().label==='Insights'", 5000) and await p.evaluate(WALLS) == ['Insights', 'Insights']
       and await p.evaluate("!document.querySelector('#ccIns .cc-ins-tools')||!document.querySelector('#ccIns .cc-ins-tools').getClientRects().length"))
    ok('…and round to Pulse again', await wait(p, "ccApp.wall().label==='Pulse'", 5000))
    ok('The address stays where it was', await p.evaluate("location.hash") == '#pulse')

    await p.mouse.move(400, 400); await p.keyboard.press('ArrowRight')
    ok('The right arrow goes to the next', await p.evaluate("ccApp.wall().label") == 'Today')
    await p.keyboard.press('ArrowLeft')
    ok('The left arrow goes back', await p.evaluate("ccApp.wall().label") == 'Pulse')
    await p.keyboard.press(' '); await p.wait_for_timeout(3600)
    ok('Space pauses it where it is', await p.evaluate("[ccApp.wall().label,ccApp.wall().paused,document.getElementById('ccWallPause').getAttribute('aria-label')]") == ['Pulse', True, 'Play'])
    await p.keyboard.press(' ')
    ok('…and Space plays again', await p.evaluate("ccApp.wall().paused") is False and await wait(p, "ccApp.wall().label==='Today'", 5000))

    await p.mouse.move(600, 600); await p.wait_for_timeout(200)
    shown = await p.evaluate("!document.documentElement.classList.contains('cc-wall-idle')")
    await p.wait_for_timeout(4600)
    idle = await p.evaluate("document.documentElement.classList.contains('cc-wall-idle')")
    await p.mouse.move(700, 600); await p.wait_for_timeout(200)
    ok('The controls come up when the mouse moves and fade after a few seconds, with the pointer', shown and idle and await p.evaluate("!document.documentElement.classList.contains('cc-wall-idle')"))
    await p.click('[data-wall="0"]')
    await p.click('#ccWallNames'); await p.wait_for_timeout(200)
    n = await p.evaluate("[document.getElementById('ccWallNames').getAttribute('aria-checked'),document.getElementById('ccWallPriv').textContent,[...document.querySelectorAll('.cc-case h3')].map(h=>h.firstChild.textContent),localStorage.getItem('pvx_cc_wall_names')]")
    ok('The switch brings names back, and is remembered', n == ['true', 'Names shown', ['Biscuit', 'Practice Cat', 'Pepper'], '1'], n)
    await p.click('#ccWallNames')
    ok('…and turns them off again', await p.evaluate("[...document.querySelectorAll('.cc-case h3')].map(h=>h.firstChild.textContent)") == ['B.', 'P. C.', 'P.'])
    sc = await p.evaluate(SCAN); taps = await p.evaluate(TAPS)
    await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], 'cc8-wall-tv-dark.png'))
    ok('Its text has contrast and is 11 pt or more; its controls are finger-sized', sc['low'] == [] and sc['small'] == [] and taps == [], [sc, taps])
    await p.click('#ccWallExit'); await p.wait_for_timeout(300)
    x = await p.evaluate("""(()=>({wall:document.documentElement.classList.contains('cc-wall'),layer:!!document.getElementById('ccWall'),view:ccApp.state().view,bar:!!document.getElementById('ccBar').getClientRects().length&&!document.getElementById('ccBar').inert,
        zoom:document.getElementById('ccView').style.zoom,focus:document.activeElement.id,names:[...document.querySelectorAll('.cc-case h3')].map(h=>h.firstChild.textContent)}))()""")
    ok('Exit returns to the page as it was, names and all, with focus on the Wall button', x == {'wall': False, 'layer': False, 'view': 'pulse', 'bar': True, 'zoom': '', 'focus': 'ccWallBtn', 'names': ['Biscuit', 'Practice Cat', 'Pepper', 'Mochi']}, x)
    await go(p, 'insights'); await p.click('#ccWallBtn'); await p.wait_for_timeout(300)
    await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
    if await p.evaluate("!!ccApp.wall()"): await p.keyboard.press('Escape'); await p.wait_for_timeout(300)      # WebKit: the first Escape leaves full screen
    ok('Escape leaves it too, back on the section it started from', await p.evaluate("[!!ccApp.wall(),ccApp.state().view]") == [False, 'insights'])
    await p.click('#ccWallBtn'); await p.wait_for_timeout(200)
    await p.evaluate("firebase.auth().signOut()")
    ok('Signing out ends it', await wait(p, "!document.documentElement.classList.contains('cc-wall')&&!document.getElementById('ccWall')", 4000))
    ok('No script failed', e == [] and await p.evaluate("window.__csp") == [], e)
    await c.close()

    for name, vp, dark in (('tv-light', (1920, 1080), False), ('laptop-dark', (1280, 800), True), ('phone-dark', (390, 844), True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=vp[0] < 500, extra=CLOCK + SEED5 + FRAME, path='#pulse')
        await opened(p); await wait(p, READY5, 8000)
        await p.click('#ccWallBtn'); await p.wait_for_timeout(500)
        for i, label in enumerate(('Pulse', 'Today', 'Insights')):
            await p.click(f'[data-wall="{i}"]'); await p.wait_for_timeout(500)
            sc = await p.evaluate(SCAN)
            await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc8-wall-{name}-{label.lower()}.png'))
            ok(f'{name}: {label} reads at a distance: contrast, 11 pt or more, nothing wider than the screen',
               sc['low'] == [] and sc['small'] == [] and await p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), sc)
        ok(f'{name}: no script failed', e == [], e)
        await c.close()


@section(id='cc8-seal', title='Command Center · Wall mode left alone keeps showing but seals itself: names and leaving need the password',
         apps=['command'], topics=['behaviour', 'security'], engines=('chromium', 'webkit'))
async def s_cc8_seal(br):
    c, p, e = await cc(br, extra='window.CC_IDLE_MIN=0.1;' + CLOCK + SEED5, path='#pulse')   # six seconds
    await opened(p); await wait(p, READY5, 8000)
    await p.click('#ccWallBtn')
    ok('Left alone it seals itself, and keeps showing: no lock screen, no password asked yet',
       await wait(p, "ccApp.wall().sealed", 12000) and not await p.evaluate("document.documentElement.classList.contains('cc-locked')")
       and not await p.evaluate("document.getElementById('ccPass').open") and await p.evaluate("!!document.getElementById('ccWallSealed').getClientRects().length")
       and await p.evaluate("getComputedStyle(document.getElementById('ccMain')).visibility") == 'visible')
    await p.mouse.move(300, 300); await p.click('#ccWallNames'); await p.wait_for_timeout(200)
    ok('Bringing names back asks for the password', await p.evaluate("[document.getElementById('ccPass').open,document.getElementById('ccPassTitle').textContent]") == [True, 'Wall mode is locked'])
    await p.click('#ccPassCancel'); await p.wait_for_timeout(200)
    ok('Cancel keeps the initials', await p.evaluate("[ccApp.wall().initials,document.getElementById('ccWallNames').getAttribute('aria-checked'),!!e]".replace('!!e', 'true')) == [True, 'false', True])
    await p.click('#ccWallExit'); await p.wait_for_timeout(200)
    ok('Exit asks for the password too, and Cancel keeps the wall', await p.evaluate("document.getElementById('ccPass').open") and await p.evaluate("document.getElementById('ccPassCancel').textContent") == 'Cancel')
    await p.click('#ccPassCancel'); await p.wait_for_timeout(200)
    ok('…still on the wall', await p.evaluate("!!ccApp.wall() && !document.getElementById('ccPass').open"))
    await p.click('#ccWallExit'); await p.fill('#ccPassInput', 'right-password'); await p.click('#ccPassGo')
    ok('With the password it ends, and the page is unlocked', await wait(p, "!ccApp.wall()", 4000) and not await p.evaluate("ccApp.state().locked"))
    ok('No script failed', e == [], e)
    await c.close()
