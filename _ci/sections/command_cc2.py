"""Pravix Command Center — hospital, top bar and announcement (cc2, Dec 8 2026).
cc2        the owner's page: the new settings and their editors (a logo is redrawn as a trimmed PNG, the top bar is
           reordered with buttons, the announcement has a tone and an end), and what one publish writes: the live
           settings, the log entry, the public copy with the hospital and navigation groups only, and each logo once
           under the SHA-256 of its content.
cc2-apply  what the settings change on a page (assets/pvx-apply.js): the logo, name and footer, the top bar's order and
           More menu, the announcement; that nothing is touched while nothing is published; that the pages without a
           sign-in get the public copy and never the staff-only settings.
The Firestore rules themselves are checked in the emulator (security/command-center.test.cjs)."""
import os, re, json, zlib, struct, base64, hashlib
from core import ok, section, until, new_page, BUILD as SITE, PORT
from helpers import flow_page, STUB216
from command_cc1 import cc, wait, go, opened, publish, SCAN, TAPS, FS, LIVE, DRAFT, _doc

PUB = 'pvx_public/shoreline'


def png(w, h, box, rgba):
    """a PNG of w × h, clear except for one filled box (x, y, bw, bh): what a logo with empty margins looks like"""
    x0, y0, bw, bh = box; rows = b''
    for y in range(h):
        rows += b'\x00' + b''.join((bytes(rgba) if (x0 <= x < x0 + bw and y0 <= y < y0 + bh) else b'\x00\x00\x00\x00') for x in range(w))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b'')


def sha(text): return hashlib.sha256(text.encode('utf-8')).hexdigest()


SVG = b'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="100" viewBox="0 0 400 100"><rect width="400" height="100" fill="#0C2952"/></svg>'
BUILT = ['navDirectory', 'navAssets', 'navCurriculum', 'navSchedule', 'navFlow', 'navUltrasound', 'navTreatment', 'navRounds', 'navOR', 'navAnesia', 'navYakuri', 'navGrid', 'navForms']
K = '#ccSet-'


@section(id='cc2', title='Command Center · hospital, top bar and announcement: the editors, and what one publish writes (live settings, log, the public copy, each logo once)',
         apps=['command'], topics=['behaviour', 'security', 'data-entry', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc2(br):
    # 0 · the three places that say what is public agree, and so do the two that colour the announcement
    reg = open(os.path.join(SITE, 'command', 'settings.js'), encoding='utf-8').read()
    ids = re.findall(r"id: '([a-z_.]+)', area:", reg)
    rules = open(os.path.join(SITE, 'firestore.rules'), encoding='utf-8').read()
    app = open(os.path.join(SITE, 'command', 'app.js'), encoding='utf-8').read()
    ok('The settings are the hospital’s five, the top bar, the announcement, what each role can open (cc3) and the test note',
       ids == ['hospital.name', 'hospital.full_name', 'hospital.address', 'hospital.logo_dark', 'hospital.logo_light', 'nav.bar', 'announce.banner', 'access.roles', 'system.test_note'], ids)
    ok('The rules and the page name the same two public groups, hospital and nav, and the rules allow no other in the public copy',
       "request.resource.data.values.keys().hasOnly(['hospital', 'nav'])" in rules and "['hospital', 'nav'].forEach(function (g)" in app)
    css = open(os.path.join(SITE, 'command', 'app.css'), encoding='utf-8').read(); apl = open(os.path.join(SITE, 'assets', 'pvx-apply.js'), encoding='utf-8').read()
    pairs = [('#E6ECF8', '#1A2F6B'), ('#FFF1CC', '#5C3A00'), ('#FBE3E3', '#8A0F14'), ('#0F2E3A', '#D8F3F8'), ('#3A2E0A', '#FBE9A6'), ('#4A1512', '#FFD9D3')]
    ok('The announcement’s six colour pairs are the same in the Command Center’s sample and on the apps',
       all(f'background: {b}; color: {f}' in css and f'background:{b};color:{f}' in apl for b, f in pairs))

    c, p, e = await cc(br)
    ok('The owner opens the Command Center', await opened(p))
    await go(p, 'settings'); await wait(p, f"!!document.querySelector('{K}hospital-name')", 8000)
    st = await p.evaluate("({areas:[...document.querySelectorAll('#ccView .cc-card-head h3')].map(x=>x.textContent),rows:[...document.querySelectorAll('.cc-setting')].map(x=>x.dataset.setting),"
                          "built:[...document.querySelectorAll('.cc-setting .cc-val.is-builtin')].map(x=>x.textContent),ph:document.querySelector('#ccSet-hospital-name').placeholder})")
    ok('Settings has four areas: Hospital, Top bar, Announcement, Foundation', st['areas'][:4] == ['Hospital', 'Top bar', 'Announcement', 'Foundation'], st['areas'])
    ok('Each setting says what the apps do while it isn’t published',
       'Built-in · VCA Shoreline' in st['built'] and 'Built-in · 895 Bridgeport Avenue, Shelton, CT 06484' in st['built'] and 'Built-in · no announcement' in st['built']
       and any(b.startswith('Built-in · Bar: Curriculum, Schedule, Flow, Treatment, Rounds, OR, Yakuri, Forms · More: Directory, Assets, Ultrasound, Anesia, Grid') for b in st['built']) and st['ph'] == 'VCA Shoreline', st['built'])

    # 1 · a name
    await p.fill(K + 'hospital-name', 'Shoreline East'); await p.click(K + 'hospital-name-stage')
    await wait(p, f"((window.__fs['{DRAFT}']||{{}}).items||[]).length===1")

    # 2 · logos: redrawn as a PNG, trimmed of clear margins; an SVG is drawn at the bar's size; a file that isn't a picture is refused
    await p.set_input_files(K + 'hospital-logo_dark', {'name': 'notes.txt', 'mimeType': 'text/plain', 'buffer': b'not a picture'})
    await wait(p, "!!document.querySelector('.cc-toast')")
    ok('A file that isn’t a picture is refused, in words, and nothing is staged',
       await p.evaluate("document.querySelector('.cc-toast').textContent") == 'That file isn’t a PNG, SVG, JPEG or WebP image.' and len((await p.evaluate(FS, DRAFT))['items']) == 1)
    await p.set_input_files(K + 'hospital-logo_dark', {'name': 'logo.png', 'mimeType': 'image/png', 'buffer': png(300, 120, (40, 30, 200, 60), (255, 255, 255, 255))})
    await wait(p, f"((window.__fs['{DRAFT}']||{{}}).items||[]).length===2", 8000)
    await p.set_input_files(K + 'hospital-logo_light', {'name': 'logo.svg', 'mimeType': 'image/svg+xml', 'buffer': SVG})
    await wait(p, f"((window.__fs['{DRAFT}']||{{}}).items||[]).length===3", 8000)
    d = {x['id']: x['value'] for x in (await p.evaluate(FS, DRAFT))['items']}
    dk, lt = d.get('hospital.logo_dark') or {}, d.get('hospital.logo_light') or {}
    ok('A PNG with clear margins is staged trimmed to its picture (300 × 120 with a 200 × 60 picture → 200 × 60), as a PNG',
       dk.get('w') == 200 and dk.get('h') == 60 and str(dk.get('data', '')).startswith('data:image/png;base64,'), {k: (v if k != 'data' else v[:30]) for k, v in dk.items()})
    ok('An SVG is drawn at four times the bar’s height (400 × 100 → 928 × 232) and staged as a PNG, not as SVG',
       lt.get('w') == 928 and lt.get('h') == 232 and str(lt.get('data', '')).startswith('data:image/png;base64,'), {k: (v if k != 'data' else v[:30]) for k, v in lt.items()})
    await wait(p, f"document.querySelector('{K}hospital-logo_dark-img').naturalWidth===200", 6000)
    st = await p.evaluate("(()=>{const a=document.querySelector('#ccSet-hospital-logo_dark-img'),b=document.querySelector('#ccSet-hospital-logo_light-img');const r=a.getBoundingClientRect();"
                          "return {h:Math.round(r.height),dark:getComputedStyle(a.parentElement).backgroundColor,light:getComputedStyle(b.parentElement).backgroundColor,alt:a.alt,chip:[...document.querySelectorAll('[data-setting=\"hospital.logo_dark\"] .cc-val')].map(x=>x.textContent)}})()")
    ok('Each staged logo shows on the bar it is for, at the size it has there (58 pt tall): dark bar, light bar',
       st['h'] == 58 and st['dark'] == 'rgb(13, 23, 48)' and st['light'] == 'rgb(255, 255, 255)' and st['alt'] == 'The staged logo' and st['chip'] == ['Built-in', 'Image · 200 × 60 px'], st)

    # 3 · the top bar: buttons move an app, a tick keeps it in More; focus stays on the button so it can be pressed again
    mid = ''
    for i in (3, 2, 1, 0):       # one press at a time, as a person presses: the list is redrawn after each
        await p.click(K + 'nav-bar-up-navFlow'); await wait(p, f"[...document.querySelectorAll('.cc-order>li')].map(x=>x.dataset.app).indexOf('navFlow')==={i}")
        if i == 3: await p.wait_for_timeout(120); mid = await p.evaluate("document.activeElement.id")
    await wait(p, "document.activeElement.id==='ccSet-nav-bar-down-navFlow'")
    await wait(p, "document.getElementById('ccLive').textContent==='Flow is now 1 of 13.'")
    st = await p.evaluate("({order:[...document.querySelectorAll('.cc-order>li')].map(x=>x.dataset.app),focus:document.activeElement.id,up:document.querySelector('#ccSet-nav-bar-up-navFlow').disabled,say:document.getElementById('ccLive').textContent})")
    ok('“Move Flow up” four times puts Flow first. Focus stays on the button while it can still move; at the top, where that button is switched off, focus goes to “Move Flow down”; a screen reader hears “Flow is now 1 of 13.”',
       st['order'][:5] == ['navFlow', 'navDirectory', 'navAssets', 'navCurriculum', 'navSchedule'] and mid == 'ccSet-nav-bar-up-navFlow' and st['focus'] == 'ccSet-nav-bar-down-navFlow' and st['up'] is True
       and await p.evaluate("document.getElementById('ccLive').textContent") == 'Flow is now 1 of 13.', st)
    await p.uncheck(K + 'nav-bar-more-navDirectory'); await p.click(K + 'nav-bar-stage')
    await wait(p, f"((window.__fs['{DRAFT}']||{{}}).items||[]).length===4")
    nav = {x['id']: x['value'] for x in (await p.evaluate(FS, DRAFT))['items']}.get('nav.bar')
    ok('Staged: Flow first, and Directory out of More', nav == {'order': ['navFlow'] + [x for x in BUILT if x != 'navFlow'], 'more': ['navAssets', 'navUltrasound', 'navAnesia', 'navGrid']}, nav)

    # 4 · the announcement: words, a tone, an end that must be ahead
    await p.fill(K + 'announce-banner', 'Flow restarts at 6 PM. Save your notes first.')
    await p.check(K + 'announce-banner-tone-warning')
    past, ahead = await p.evaluate("(()=>{const f=t=>{const d=new Date(t),p=n=>('0'+n).slice(-2);return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())};return [f(Date.now()-3600e3),f(Date.now()+7200e3)]})()")
    await p.fill(K + 'announce-banner-until', past); await p.dispatch_event(K + 'announce-banner-until', 'change')
    await wait(p, "!!document.querySelector('#ccSet-announce-banner-past')")
    st = await p.evaluate("({past:(document.querySelector('#ccSet-announce-banner-past')||{}).textContent,dis:document.querySelector('#ccSet-announce-banner-stage').disabled,left:document.querySelector('#ccSet-announce-banner-count').textContent,"
                          "tone:(document.querySelector('.cc-ann')||{dataset:{}}).dataset.tone,sample:(document.querySelector('.cc-ann')||{}).textContent,note:[...document.querySelectorAll('[data-setting=\"announce.banner\"] .cc-note')].map(x=>x.textContent)})")
    ok('An end time that has passed can’t be staged and says so; the sample shows the words in the chosen tone; the characters left are counted',
       st['past'] == 'That time has already passed.' and st['dis'] is True and st['left'] == '155 characters left' and st['tone'] == 'warning' and st['sample'] == 'Flow restarts at 6 PM. Save your notes first.'
       and 'Each person can dismiss it for their session.' in st['note'], st)
    await p.fill(K + 'announce-banner-until', ahead); await p.dispatch_event(K + 'announce-banner-until', 'change')
    await wait(p, "!document.querySelector('#ccSet-announce-banner-stage').disabled"); await p.click(K + 'announce-banner-stage')
    await wait(p, f"((window.__fs['{DRAFT}']||{{}}).items||[]).length===5")
    ann = {x['id']: x['value'] for x in (await p.evaluate(FS, DRAFT))['items']}.get('announce.banner') or {}
    ok('Staged: the words, the tone and the end as one setting (the end as a UTC time)',
       ann.get('text') == 'Flow restarts at 6 PM. Save your notes first.' and ann.get('tone') == 'warning' and re.match(r'^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$', ann.get('until', '')), ann)

    # 5 · every size and both appearances read, with the new controls on screen
    for dark in (True, False):
        for vp in ((1440, 900), (390, 844)):
            await p.set_viewport_size({'width': vp[0], 'height': vp[1]})
            await p.evaluate("d=>{ if((document.documentElement.dataset.theme==='dark')!==d) document.getElementById('ccTheme').click(); }", dark)
            s = await p.evaluate(SCAN); taps = await p.evaluate(TAPS) if vp[0] < 500 else []
            ok(f"{'dark' if dark else 'light'}-{vp[0]} · Settings with a logo, the order list and an announcement staged: no sideways scroll, every text at 4.5:1 or better, nothing under 11 pt ({s['n']} texts)",
               s['sw'] <= s['cw'] and not s['low'] and not s['small'], [s['sw'], s['cw'], s['low'][:4], s['small'][:4]])
            if vp[0] < 500: ok(f"{'dark' if dark else 'light'}-390 · everything you press is 44 pt, the More ticks, tone choices and Move buttons included", not taps, taps[:5])
    await p.set_viewport_size({'width': 1440, 'height': 900})

    # 6 · one publish: the live settings, the log entry, the public copy, each logo once
    await p.click('#ccPublish'); await wait(p, "document.getElementById('ccConfirm').open")
    lines = await p.evaluate("[...document.querySelectorAll('#ccConfirmList li')].map(x=>x.textContent)")
    ok('The publish sheet lists the five changes in words',
       len(lines) == 5 and 'Short name: Built-in · VCA Shoreline → Shoreline East' in lines and 'Logo for dark bars: Built-in → Image · 200 × 60 px' in lines
       and any(l.startswith('App order and More menu: Built-in · Bar: Curriculum') and '→ Bar: Flow, Directory, Curriculum' in l for l in lines)
       and any(l.startswith('Announcement: Built-in · no announcement → “Flow restarts at 6 PM. Save your notes first.” · Warning · until ') for l in lines), lines)
    await p.click('#ccConfirmGo')
    ok('Version 1 is published', await wait(p, f"(window.__fs['{LIVE}']||{{}}).seq===1 && !document.getElementById('ccConfirm').open", 10000), await p.evaluate("document.getElementById('ccConfirmErr').textContent"))
    live, pub, log, draft = await p.evaluate(FS, LIVE), await p.evaluate(FS, PUB), await p.evaluate(FS, LIVE + '/log/000001'), await p.evaluate(FS, DRAFT)
    keys = await p.evaluate("Object.keys(window.__fs).filter(k=>k.indexOf('pvx_public/shoreline/assets/')===0)")
    hv = (live or {}).get('values', {}).get('hospital', {})
    ok('The live settings hold each logo as its address and size, never the picture', set(hv.get('logo_dark', {})) == {'asset', 'w', 'h'} and set(hv.get('logo_light', {})) == {'asset', 'w', 'h'}
       and 'data:image' not in json.dumps(live) and 'data:image' not in json.dumps(log), hv)
    assets = {k.rsplit('/', 1)[1]: await p.evaluate(FS, k) for k in keys}
    ok('Each logo is stored once, as a PNG, under the SHA-256 of its content, stamped with the owner',
       len(assets) == 2 and all(re.match(r'^[0-9a-f]{64}$', i) and sha(a['b64']) == i and a['mime'] == 'image/png' and a['created_by_uid'] == 'u1' and base64.b64decode(a['b64'])[:8] == b'\x89PNG\r\n\x1a\n' for i, a in assets.items())
       and hv.get('logo_dark', {}).get('asset') in assets and hv.get('logo_light', {}).get('asset') in assets, list(assets))
    ok('The public copy is at the same version and holds the hospital and top bar groups exactly as the live settings have them',
       pub and pub['seq'] == 1 and pub['tenant_id'] == 'shoreline' and sorted(pub['values']) == ['hospital', 'nav'] and pub['values']['hospital'] == hv and pub['values']['nav'] == live['values']['nav'], pub)
    ok('The announcement is in the live settings and not in the public copy', live['values'].get('announce', {}).get('banner', {}).get('tone') == 'warning' and 'announce' not in json.dumps(pub))
    ok('The log entry names the five changes, and the draft is cleared', sorted(x['id'] for x in log['changes']) == ['announce.banner', 'hospital.logo_dark', 'hospital.logo_light', 'hospital.name', 'nav.bar'] and draft is None, log)
    ok('The page now speaks of the hospital by its new name', await wait(p, "document.getElementById('ccHospital').textContent==='Shoreline East'", 6000), await p.evaluate("document.getElementById('ccHospital').textContent"))

    # 7 · the same picture again is not stored twice; "Remove announcement" and "Use built-in" are changes like any other
    await go(p, 'settings'); await wait(p, f"!!document.querySelector('{K}hospital-logo_light')", 8000)
    await p.set_input_files(K + 'hospital-logo_light', {'name': 'logo.png', 'mimeType': 'image/png', 'buffer': png(300, 120, (40, 30, 200, 60), (255, 255, 255, 255))})
    await wait(p, f"((window.__fs['{DRAFT}']||{{}}).items||[]).length===1", 8000)
    await p.click(K + 'announce-banner-builtin'); await wait(p, f"((window.__fs['{DRAFT}']||{{}}).items||[]).length===2")
    ok('Version 2 is published', await publish(p, 2))
    live2, pub2 = await p.evaluate(FS, LIVE), await p.evaluate(FS, PUB)
    n2 = await p.evaluate("Object.keys(window.__fs).filter(k=>k.indexOf('pvx_public/shoreline/assets/')===0).length")
    ok('The same picture published for the other bar points at the one stored copy: still two pictures in all',
       n2 == 2 and live2['values']['hospital']['logo_light']['asset'] == live2['values']['hospital']['logo_dark']['asset'], n2)
    ok('“Remove announcement” takes it out of the live settings; the public copy moved to version 2 with them', 'announce' not in live2['values'] and pub2['seq'] == 2 and pub2['values']['hospital'] == live2['values']['hospital'], live2['values'].keys())

    # 8 · undo puts back what a version changed, the public copy with it; a stored logo is never removed
    await go(p, 'activity'); await wait(p, "document.querySelectorAll('#ccLog > li').length===2", 8000)
    await p.evaluate("[...document.querySelectorAll('#ccLog > li')].pop().querySelector('button').click()")
    await wait(p, "document.getElementById('ccConfirm').open"); await p.click('#ccConfirmGo')
    ok('Undoing version 1 is version 3', await wait(p, f"(window.__fs['{LIVE}']||{{}}).seq===3 && !document.getElementById('ccConfirm').open", 10000), await p.evaluate("document.getElementById('ccConfirmErr').textContent"))
    live3, pub3 = await p.evaluate(FS, LIVE), await p.evaluate(FS, PUB)
    n3 = await p.evaluate("Object.keys(window.__fs).filter(k=>k.indexOf('pvx_public/shoreline/assets/')===0).length")
    ok('It put back the name, the dark-bar logo and the top bar (the light-bar logo and the announcement had changed again, so they are left), and the public copy says the same',
       'name' not in live3['values'].get('hospital', {}) and 'logo_dark' not in live3['values'].get('hospital', {}) and 'nav' not in live3['values'] and 'logo_light' in live3['values']['hospital']
       and pub3['seq'] == 3 and pub3['values'] == {'hospital': live3['values']['hospital']}, [live3['values'], pub3])
    ok('The stored pictures are still there, so any older version can be put back', n3 == 2)
    ok('Through all of it the page raised nothing, and its policy refused nothing but Safari’s sign-in helper',
       not e and all('apis.google.com' in x for x in await p.evaluate("window.__csp")), [e[:2], await p.evaluate("window.__csp")])
    await c.close()


# ── the top bar list, by dragging ──
ORD = "[...document.querySelectorAll('.cc-order>li')].map(x=>x.dataset.app)"
HELD = """(()=>{const l=[...document.querySelectorAll('.cc-order>li')],d=l.find(x=>x.classList.contains('is-dragging'));
  return {held:d?d.dataset.app:null,root:document.documentElement.classList.contains('cc-dragging'),room:l.filter(x=>x!==d&&x.style.transform).map(x=>x.dataset.app),
    lift:d?d.style.transform:'',ease:getComputedStyle(l.find(x=>x!==d)).transitionDuration,order:l.map(x=>x.dataset.app)}})()"""
# a finger, as the browser reports one: pointer events on the handle (Playwright's own touch can only tap)
FINGER = """([id,type,y])=>{const g=document.getElementById(id),r=g.getBoundingClientRect();
  g.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',isPrimary:true,button:0,clientX:r.x+r.width/2,clientY:y==null?r.y+r.height/2:y}));}"""


async def grip(p, app):
    """where a row's handle is on screen: its middle, and the distance from one row to the next"""
    return await p.evaluate("id=>{const r=document.getElementById(id).getBoundingClientRect(),l=document.querySelectorAll('.cc-order>li');"
                            "return [r.x+r.width/2,r.y+r.height/2,l[1].getBoundingClientRect().top-l[0].getBoundingClientRect().top]}", 'ccSet-nav-bar-grip-' + app)


@section(id='cc2-drag', title='Command Center · the top bar list is reordered by dragging a row’s handle: mouse and finger, the rows make room, Esc puts it back, a long list scrolls, nothing is redrawn under the pointer; Move up and Move down still work',
         apps=['command'], topics=['behaviour', 'drag-and-drop', 'motion', 'layout', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc2_drag(br):
    c, p, e = await cc(br, path='#settings')
    await opened(p); await wait(p, "!!document.querySelector('.cc-order')", 8000)
    await p.evaluate("document.querySelector('.cc-order').scrollIntoView({block:'center'})"); await p.wait_for_timeout(150)
    g = await p.evaluate("""(()=>{const li=[...document.querySelectorAll('.cc-order>li')],gs=li.map(l=>l.firstElementChild),cs=getComputedStyle(gs[0]);
      return {n:gs.length,all:gs.every(x=>x.classList.contains('cc-grip')&&x.getAttribute('aria-hidden')==='true'&&x.tabIndex<0),small:gs.map(x=>{const r=x.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]}).filter(s=>s[0]<44||s[1]<44),
        touch:cs.touchAction,cursor:cs.cursor,title:gs[4].title,moves:li.every(l=>l.querySelectorAll('button.cc-icon').length===2)}})()""")
    ok('Each of the 13 rows starts with a handle of at least 44 pt. A finger on it drags the row and doesn’t scroll the page. It is hidden from the keyboard and from screen readers, which keep Move up and Move down',
       g['n'] == 13 and g['all'] and not g['small'] and g['touch'] == 'none' and g['cursor'] == 'grab' and g['title'] == 'Drag to move Flow' and g['moves'], g)
    ok('The setting says how: drag a row by its handle, or use the arrows', await p.evaluate("/Drag a row by its handle, or use the arrows\\./.test(document.querySelector('[data-setting=\"nav.bar\"] .cc-row-sub').textContent)"))

    # 1 · the mouse: Yakuri up four places
    x, y, step = await grip(p, 'navYakuri')
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - step * 4, steps=6); await p.wait_for_timeout(250)
    h = await p.evaluate(HELD)
    ok('Held · the row follows the pointer, and the four rows it passed have moved down to make room', h['held'] == 'navYakuri' and h['root'] and h['room'] == ['navTreatment', 'navRounds', 'navOR', 'navAnesia']
       and abs(float(re.findall(r'-?[\d.]+', h['lift'])[0]) + step * 4) < 2 and h['ease'] == '0.16s' and h['order'] == BUILT, h)
    await p.evaluate("firebase.firestore().doc('pvx_config/shoreline/draft/current').set({items:[{id:'system.test_note',value:'arrived while dragging'}]})"); await p.wait_for_timeout(200)
    ok('Held · a change that arrives meanwhile waits: the list isn’t redrawn under the pointer', await p.evaluate("!!document.querySelector('.cc-order>li.is-dragging') && document.getElementById('ccStagedCount').hidden"))
    await p.mouse.up()
    await wait(p, ORD + ".indexOf('navYakuri')===6 && document.getElementById('ccLive').textContent==='Yakuri is now 7 of 13.'")
    after = await p.evaluate(HELD)
    want = [x for x in BUILT if x != 'navYakuri']; want.insert(6, 'navYakuri')
    ok('Let go · Yakuri is seventh and every other row kept its order; nothing is left held or shifted', after['order'] == want and after['held'] is None and not after['root'] and not after['room'], after)
    ok('…a screen reader hears “Yakuri is now 7 of 13.”, the change that waited is on screen, and the new order can be staged',
       await p.evaluate("document.getElementById('ccLive').textContent") == 'Yakuri is now 7 of 13.' and await p.evaluate("document.getElementById('ccStagedCount').textContent") == '1'
       and not await p.evaluate("document.getElementById('ccSet-nav-bar-stage').disabled"))

    # 2 · Esc puts it back; a drag past either end stops at the end
    await p.evaluate("document.querySelector('.cc-order').scrollIntoView({block:'center'})"); await p.wait_for_timeout(150)
    x, y, step = await grip(p, 'navFlow')
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + step * 3, steps=4); await p.wait_for_timeout(100)
    ok('Held · Flow, three places down', (await p.evaluate(HELD))['held'] == 'navFlow' and len((await p.evaluate(HELD))['room']) == 3)
    await p.keyboard.press('Escape'); await p.wait_for_timeout(120)
    h = await p.evaluate(HELD)
    ok('Esc lets go without moving anything', h['order'] == want and h['held'] is None and not h['root'] and not h['room'], h)
    await p.mouse.up(); await p.wait_for_timeout(80)
    ok('…and the mouse button coming up afterwards changes nothing', await p.evaluate(ORD) == want)
    await p.evaluate("document.querySelector('.cc-order').scrollIntoView({block:'center'})"); await p.wait_for_timeout(150)
    x, y, step = await grip(p, 'navDirectory')
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 90, steps=3); await p.mouse.up(); await p.wait_for_timeout(120)
    ok('The first row dragged upwards stays first, and nothing is announced', await p.evaluate(ORD) == want and await p.evaluate("document.getElementById('ccLive').textContent") == 'Yakuri is now 7 of 13.')
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + step * 12.4, steps=10); await p.wait_for_timeout(200)
    await p.mouse.up(); await wait(p, ORD + ".indexOf('navDirectory')===12")
    ok('The first row dragged down the whole list is last', await p.evaluate(ORD) == want[1:] + ['navDirectory'], await p.evaluate(ORD))

    # rows can differ in height (Grid and Forms have a note under their name): the rows that make room move by the held row's own height
    await p.set_viewport_size({'width': 390, 'height': 844}); await p.wait_for_timeout(200)
    await p.evaluate("document.querySelector('.cc-order>li:last-child').scrollIntoView({block:'center'})"); await p.wait_for_timeout(150)
    geo = await p.evaluate("(()=>{const l=[...document.querySelectorAll('.cc-order>li')].map(x=>x.getBoundingClientRect());return {hs:l.map(r=>Math.round(r.height)),gap:l[1].top-l[0].bottom}})()")
    last = await p.evaluate(ORD + ".slice(-1)[0]"); x, y, step = await grip(p, last)
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - step * 2, steps=4); await p.wait_for_timeout(250)
    sh = await p.evaluate("(()=>{const l=[...document.querySelectorAll('.cc-order>li')];return l.filter(x=>!x.classList.contains('is-dragging')&&x.style.transform).map(x=>Math.round(parseFloat(x.style.transform.replace(/[^-\\d.]/g,''))))})()")
    await p.mouse.up(); await p.wait_for_timeout(150)
    ok('Rows of different heights · the rows that make room move by exactly the held row’s height and one gap', len(set(geo['hs'])) > 1 and len(sh) >= 1 and all(abs(v - (geo['hs'][-1] + geo['gap'])) <= 1 for v in sh), [geo, sh])
    await p.set_viewport_size({'width': 1440, 'height': 900}); await p.wait_for_timeout(200)

    # 3 · the buttons still move a row, and reduced motion takes the easing away
    await p.click(K + 'nav-bar-up-navDirectory'); await wait(p, ORD + ".indexOf('navDirectory')===11")
    ok('Move up still moves a row, with the keyboard’s place kept on its button', await p.evaluate("document.activeElement.id") == 'ccSet-nav-bar-up-navDirectory')
    await p.emulate_media(reduced_motion='reduce')
    await p.evaluate("document.querySelector('.cc-order').scrollIntoView({block:'center'})"); await p.wait_for_timeout(150)
    x, y, step = await grip(p, 'navFlow')
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + step, steps=2); await p.wait_for_timeout(80)
    ok('With Reduce Motion on, the rows make room without easing', (await p.evaluate(HELD))['ease'] == '0s' and (await p.evaluate(HELD))['held'] == 'navFlow', await p.evaluate(HELD))

    # 4 · the sign-in ends while a row is held: the row is let go
    await p.evaluate("firebase.auth().signOut()"); await wait(p, "!document.getElementById('ccSignIn').hidden")
    await p.mouse.up()
    ok('If the sign-in ends while a row is held, nothing stays held', await p.evaluate("!document.documentElement.classList.contains('cc-dragging') && document.getElementById('ccView').children.length===0"))
    ok('The page raised nothing', not e, e[:3])
    await c.close()

    # 5 · a phone and a finger: the list is taller than the screen, so the page scrolls under a row held near the edge
    for dark in (True, False):
        c, p, e = await cc(br, vp=(390, 844), dark=dark, touch=True, path='#settings')
        await opened(p); await wait(p, "!!document.querySelector('.cc-order')", 8000)
        await p.evaluate("document.querySelector('.cc-order').scrollIntoView({block:'start'})"); await p.wait_for_timeout(150)
        lay = await p.evaluate("""(()=>{const li=[...document.querySelectorAll('.cc-order>li')];
          return {spill:li.filter(l=>l.scrollWidth>l.clientWidth).length,names:Math.min(...li.map(l=>Math.round(l.querySelector('.cc-order-name').getBoundingClientRect().width))),
            lines:Math.max(...li.filter(l=>!l.querySelector('.cc-order-note')).map(l=>Math.round(l.getBoundingClientRect().height))),tall:Math.max(...li.map(l=>Math.round(l.getBoundingClientRect().height))),num:getComputedStyle(li[0].querySelector('.cc-order-n')).display,
            grips:li.map(l=>{const r=l.firstElementChild.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]}).filter(s=>s[0]<44||s[1]<44).length,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}})()""")
        name = 'dark' if dark else 'light'
        ok(f'{name}-390 · every row fits with its handle, name, More tick and both arrows on one line (a name with a note under it is taller); the handle stands where the number was',
           lay['spill'] == 0 and lay['names'] >= 72 and lay['lines'] <= 48 and lay['tall'] <= 72 and lay['num'] == 'none' and lay['grips'] == 0 and lay['sw'] <= lay['cw'], lay)
        ok(f'{name}-390 · everything you press is still 44 pt', not await p.evaluate(TAPS), (await p.evaluate(TAPS))[:4])
        if dark:
            await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], 'cc2-drag-phone.png'))
            G = 'ccSet-nav-bar-grip-navAssets'; y0 = await p.evaluate("scrollY")
            await p.evaluate(FINGER, [G, 'pointerdown', None])
            for yy in (500, 700, 838, 838): await p.evaluate(FINGER, [G, 'pointermove', yy]); await p.wait_for_timeout(60)
            await p.wait_for_timeout(500)
            h = await p.evaluate(HELD); y1 = await p.evaluate("scrollY")
            ok('A finger on the handle holds the row; held near the bottom edge, the page scrolls down under it', h['held'] == 'navAssets' and h['root'] and y1 > y0 + 40, [h['held'], y0, y1])
            await p.evaluate(FINGER, [G, 'pointermove', 838]); await p.evaluate(FINGER, [G, 'pointerup', 838])
            await wait(p, ORD + ".indexOf('navAssets')>4")
            got = await p.evaluate(ORD); i = got.index('navAssets')
            ok('Lifting the finger drops the row where it was held, further down than a screen’s worth of rows without the scroll', i > 4 and [x for x in got if x != 'navAssets'] == [x for x in BUILT if x != 'navAssets']
               and await p.evaluate("!document.documentElement.classList.contains('cc-dragging')"), [i, got])
            await p.evaluate(FINGER, ['ccSet-nav-bar-grip-navFlow', 'pointerdown', None]); await p.evaluate(FINGER, ['ccSet-nav-bar-grip-navFlow', 'pointermove', 300])
            await p.evaluate(FINGER, ['ccSet-nav-bar-grip-navFlow', 'pointercancel', 300]); await p.wait_for_timeout(100)
            ok('If the browser takes the touch away (a call, a system gesture), the row goes back', await p.evaluate(ORD) == got and (await p.evaluate(HELD))['held'] is None)
        ok(f'{name}-390 · no errors', not e, e[:3])
        await c.close()


# ── the settings on a page ──
APP2 = ("(function(){ if(window.top!==window) return; if(window.firebase) firebase.app=function(){ return {options:{projectId:'demo-cc',apiKey:'k'}}; };"
        " window.__cfgEv=[]; document.addEventListener('pvx-config',function(e){ window.__cfgEv.push(e.detail); }); })();")
DARK = base64.b64encode(png(120, 58, (0, 0, 120, 58), (255, 255, 255, 255))).decode()
LIGHT = base64.b64encode(png(140, 58, (0, 0, 140, 58), (12, 41, 82, 255))).decode()
ID_D, ID_L = sha(DARK), sha(LIGHT)
URL_D, URL_L = 'data:image/png;base64,' + DARK, 'data:image/png;base64,' + LIGHT
HOSP = {'name': 'Shoreline East', 'full_name': 'Shoreline East Veterinary Center', 'address': '1 Harbor Road, Milford, CT 06460',
        'logo_dark': {'asset': ID_D, 'w': 120, 'h': 58}, 'logo_light': {'asset': ID_L, 'w': 140, 'h': 58}}
ORDER = ['navFlow', 'navRounds', 'navTreatment', 'navOR', 'navUltrasound', 'navAnesia', 'navYakuri', 'navCurriculum', 'navSchedule', 'navDirectory', 'navAssets', 'navGrid', 'navForms']
NAV = {'bar': {'order': ORDER, 'more': ['navDirectory', 'navAssets']}}
BAR = """(()=>{const n=document.querySelector('nav.topnav');if(!n)return null;const vis=a=>a.getClientRects().length&&a.style.display!=='none';
 const menu=[...n.querySelectorAll('.pvx-more-menu .nav-item[id]')].filter(a=>a.style.display!=='none').map(a=>a.id);
 const bar=[...n.querySelectorAll('.nav-center > .nav-item[id]')].filter(vis).map(a=>a.id);
 const d=n.querySelector('img.logo-dark'),l=n.querySelector('img.logo-light');const f=document.querySelector('footer.site-footer .footer-text, footer.site-footer .footer-left');
 const a=document.getElementById('pvxAnnouncement');
 return {bar,menu,dark:d&&d.getAttribute('src'),light:l&&l.getAttribute('src'),alt:d&&d.alt,touched:document.querySelectorAll('[data-pvx0]').length,
  strong:f&&f.querySelector('strong')?f.querySelector('strong').textContent:null,foot:f?f.textContent.replace(/\\s+/g,' ').trim():null,
  ann:a?{text:a.querySelector('p').textContent,tone:a.dataset.tone,role:a.getAttribute('role'),after:a.previousElementSibling===n,x:!!a.querySelector('button'),
    xs:a.querySelector('button')?[Math.round(a.querySelector('button').getBoundingClientRect().width),Math.round(a.querySelector('button').getBoundingClientRect().height)]:null}:null}})()"""
CONTRAST = """(()=>{const a=document.getElementById('pvxAnnouncement');if(!a)return 0;const P=c=>(c.match(/[\\d.]+/g)||[0,0,0]).map(Number);
 const L=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2])};
 const x=L(P(getComputedStyle(a.querySelector('p')).color)),y=L(P(getComputedStyle(a).backgroundColor));return +((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)).toFixed(2)})()"""


def mock():
    M = {'pub': None, 'live': (404, None), 'draft': (404, None), 'assets': {ID_D: {'mime': 'image/png', 'b64': DARK, 'w': 120, 'h': 58}, ID_L: {'mime': 'image/png', 'b64': LIGHT, 'w': 140, 'h': 58}}, 'calls': []}

    async def rest(route):
        rq = route.request; u = rq.url
        if ':batchGet' in u:
            M['calls'].append(('pub', rq.headers.get('authorization', '')))
            row = {'missing': 'x'} if M['pub'] is None else {'found': json.loads(_doc(M['pub']))}
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps([row]))
        m = re.search(r'/pvx_public/shoreline/assets/([0-9a-f]{64})', u)
        if m:
            M['calls'].append(('asset', m.group(1))); a = M['assets'].get(m.group(1))
            return await route.fulfill(status=200 if a else 404, content_type='application/json', body=_doc(a) if a else '{"error":{}}')
        which = 'draft' if '/draft/current' in u else 'live'
        M['calls'].append((which, rq.headers.get('authorization', '')))
        st, d = M[which]
        await route.fulfill(status=st, content_type='application/json', body=_doc(d) if st == 200 else '{"error":{}}')
    return M, rest


def publish_to(M, seq, values):
    """what a publish leaves in the database: the live settings, and the public copy of the two groups"""
    M['live'] = (200, {'tenant_id': 'shoreline', 'seq': seq, 'log_id': '%06d' % seq, 'values': values})
    M['pub'] = {'tenant_id': 'shoreline', 'seq': seq, 'values': {k: v for k, v in values.items() if k in ('hospital', 'nav')}}


@section(id='cc2-apply', title='Command Center · the settings on a page: logo, name and footer, the top bar’s order and More menu, the announcement; nothing touched while nothing is published; the pages with no sign-in get the public copy only',
         apps=['command', 'flow', 'topbar', 'yakuri', 'checkin'], topics=['behaviour', 'security', 'branding', 'navigation', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc2_apply(br):
    M, rest = mock()
    c, p, e = await flow_page((1440, 900), extra=APP2)
    await p.route('https://firestore.googleapis.com/**', rest)
    ok('Flow loads the reader and then the file that applies the settings, in that order',
       await until(p, "!!window.pvxConfig && !!window.pvxApply", 8000) and await p.evaluate("[...document.scripts].filter(s=>/pvx-(config|apply)\\.js/.test(s.src)).map(s=>s.id)") == ['pvx-config-js', 'pvx-apply-js'])
    before = len(e)
    await p.evaluate("pvxConfig.refresh()"); await p.wait_for_timeout(400)
    b0 = await p.evaluate(BAR)
    ok('Nothing published · Flow’s top bar, logo, footer and page are untouched (no element is marked, no announcement)',
       b0['touched'] == 0 and b0['ann'] is None and b0['dark'] == 'assets/img/logo-dark.png' and b0['alt'] == 'VCA Shoreline' and b0['strong'] == 'VCA Shoreline Veterinary Referral & Emergency Center'
       and set(['navDirectory', 'navAssets', 'navUltrasound', 'navAnesia']) <= set(b0['menu']), b0)
    ok('…and it asked for the public copy without a sign-in token, as a question that can’t fail', ('pub', '') in M['calls'], M['calls'][:4])

    # the hospital, the top bar and an announcement are published
    V = {'hospital': HOSP, 'nav': NAV, 'announce': {'banner': {'text': 'Flow restarts at 6 PM. Save your notes first.', 'tone': 'warning'}}}
    publish_to(M, 4, V)
    await p.evaluate("pvxConfig.refresh()")
    await until(p, f"(document.querySelector('nav.topnav img.logo-dark')||{{}}).naturalWidth===120 && !!document.getElementById('pvxAnnouncement')", 8000)
    await p.wait_for_timeout(300)
    b = await p.evaluate(BAR)
    ok('The hospital’s logos are in the top bar (the dark-bar one and the light-bar one), with its name as their text', b['dark'] == URL_D and b['light'] == URL_L and b['alt'] == 'Shoreline East', {k: str(b[k])[:60] for k in ('dark', 'light', 'alt')})
    ok('The footer has the hospital’s full name and address, and still says who manages it',
       b['strong'] == 'Shoreline East Veterinary Center' and b['foot'].startswith('Shoreline East Veterinary Center1 Harbor Road, Milford, CT 06460') and 'Managed by Daniel Giordano' in b['foot'], b['foot'])
    want = [x for x in ORDER if x in b['bar']]
    ok('The top bar follows the owner’s order, and More holds what the owner keeps there (Directory, Assets) and no longer Ultrasound or Anesia',
       b['bar'] == want and b['bar'][:3] == ['navFlow', 'navRounds', 'navTreatment'] and set(b['menu']) >= {'navDirectory', 'navAssets'} and not ({'navUltrasound', 'navAnesia'} & set(b['menu'])), [b['bar'], b['menu']])
    ok('The announcement sits right under the top bar, in the page’s flow, as a status with its tone, and can be dismissed with a 44 pt button',
       b['ann'] == {'text': 'Flow restarts at 6 PM. Save your notes first.', 'tone': 'warning', 'role': 'status', 'after': True, 'x': True, 'xs': [44, 44]}, b['ann'])
    r = await p.evaluate(CONTRAST)
    ok(f'Dark · the announcement reads at 4.5:1 or better ({r}:1)', r >= 4.5, r)
    ok('The top bar still fits: no sideways scroll, and every link in the bar can be clicked',
       await p.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth && [...document.querySelectorAll('nav.topnav .nav-center > .nav-item[id]')].filter(a=>a.getClientRects().length).every(a=>{const r=a.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return h&&(a===h||a.contains(h))})"))
    await p.click('#pvxAnnouncement button'); await p.wait_for_timeout(300)
    await p.evaluate("pvxConfig.refresh()"); await p.wait_for_timeout(300)
    ok('Dismissed · it is gone for this session and stays gone when the settings are read again', await p.evaluate("!document.getElementById('pvxAnnouncement')"))
    V2 = dict(V, announce={'banner': {'text': 'The lab is closed until 3 PM.', 'tone': 'critical'}}); publish_to(M, 5, V2)
    await p.evaluate("pvxConfig.refresh()"); await until(p, "!!document.getElementById('pvxAnnouncement')", 6000)
    b = await p.evaluate(BAR); r = await p.evaluate(CONTRAST)
    ok('A new announcement shows again; a critical one is an alert that staff can’t dismiss', b['ann'] == {'text': 'The lab is closed until 3 PM.', 'tone': 'critical', 'role': 'alert', 'after': True, 'x': False, 'xs': None} and r >= 4.5, [b['ann'], r])
    publish_to(M, 6, dict(V, announce={'banner': {'text': 'Yesterday’s note', 'tone': 'info', 'until': '2020-01-01T00:00:00.000Z'}}))
    await p.evaluate("pvxConfig.refresh()"); await p.wait_for_timeout(400)
    ok('An announcement whose end has passed doesn’t show', await p.evaluate("!document.getElementById('pvxAnnouncement')"))
    ok('The logos were fetched once each and kept on this browser', [x for x in M['calls'] if x[0] == 'asset'] == [('asset', ID_D), ('asset', ID_L)] or sorted(x[1] for x in M['calls'] if x[0] == 'asset') == sorted([ID_D, ID_L])
       and await p.evaluate(f"localStorage.getItem('pvx:asset:{ID_D}')===" + json.dumps(URL_D)), [x for x in M['calls'] if x[0] == 'asset'])

    # only one logo published: it is used on both bars
    publish_to(M, 7, {'hospital': {'logo_dark': HOSP['logo_dark']}})
    await p.evaluate("pvxConfig.refresh()"); await until(p, f"document.querySelector('nav.topnav img.logo-light').getAttribute('src')==={json.dumps(URL_D)}", 6000)
    b = await p.evaluate(BAR)
    ok('With only one logo published it is used on both bars; the name, footer and top bar are the built-in ones again',
       b['dark'] == URL_D and b['light'] == URL_D and b['alt'] == 'VCA Shoreline' and b['strong'] == 'VCA Shoreline Veterinary Referral & Emergency Center' and '895 Bridgeport Avenue, Shelton, CT 06484' in b['foot']
       and set(['navDirectory', 'navAssets', 'navUltrasound', 'navAnesia']) <= set(b['menu']) and b['menu'] == b0['menu'] and b['bar'] == b0['bar'], [b['bar'], b['menu'], b['foot']])
    ok('…and the picture the settings no longer use is dropped from this browser', await p.evaluate(f"localStorage.getItem('pvx:asset:{ID_L}')===null && localStorage.getItem('pvx:asset:{ID_D}')!==null"))

    # everything unpublished again: the page is what it was
    publish_to(M, 8, {})
    await p.evaluate("pvxConfig.refresh()"); await until(p, "document.querySelector('nav.topnav img.logo-dark').getAttribute('src')==='assets/img/logo-dark.png'", 6000)
    b = await p.evaluate(BAR)
    ok('Everything back to built-in · the logos, name, footer and top bar are Flow’s own again',
       b['dark'] == b0['dark'] and b['light'] == b0['light'] and b['alt'] == 'VCA Shoreline' and b['foot'] == b0['foot'] and b['bar'] == b0['bar'] and b['menu'] == b0['menu'] and b['ann'] is None, b)
    ok('Through all of it Flow raised nothing new', len(e) == before, e[before:before + 3])
    await c.close()

    # light appearance, and the owner's preview of a staged logo and announcement
    publish_to(M, 9, V)
    M['draft'] = (200, {'items': [{'id': 'hospital.logo_light', 'value': {'data': URL_D, 'w': 120, 'h': 58}}, {'id': 'announce.banner', 'value': {'text': 'Staged words', 'tone': 'info'}}], 'updated_by_uid': 'u1'})
    c, p, e = await flow_page((1440, 900), extra=APP2, dark=False)
    await p.route('https://firestore.googleapis.com/**', rest)
    await until(p, "!!window.pvxConfig", 8000); await p.evaluate("pvxConfig.refresh()")
    await until(p, "!!window.pvxApply && !!document.getElementById('pvxAnnouncement')", 10000)
    b = await p.evaluate(BAR); r = await p.evaluate(CONTRAST)
    ok(f'Light · the light-bar logo shows in the bar and the announcement reads at 4.5:1 or better ({r}:1)',
       b['light'] == URL_L and await p.evaluate("document.querySelector('nav.topnav img.logo-light').getClientRects().length>0") and b['ann'] and b['ann']['tone'] == 'warning' and r >= 4.5, [str(b['light'])[:40], b['ann'], r])
    await p.goto(f'http://127.0.0.1:{PORT}/?pvx-preview=1')
    await until(p, "!!window.pvxApply && (document.querySelector('#pvxAnnouncement p')||{}).textContent==='Staged words'", 10000)
    b = await p.evaluate(BAR)
    ok('Preview · the owner sees the staged logo (still only a picture in the draft) and the staged announcement, with the Preview bar',
       b['light'] == URL_D and b['ann'] and b['ann']['text'] == 'Staged words' and b['ann']['tone'] == 'info' and await p.evaluate("(document.querySelector('.pvx-cfg-bar .pvx-cfg-t')||{}).textContent") == 'Preview · 2 staged changes, only you see them',
       [b['light'] == URL_D, b['light'] == URL_L, b['ann'], await p.evaluate("(document.querySelector('.pvx-cfg-bar')||{}).textContent")])
    await c.close()

    # the pages with no sign-in: the public copy, and nothing else
    M['draft'] = (404, None); M['calls'].clear()
    U = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
    c, p, e = await new_page(br, user=U, vp=(1440, 900))
    await c.add_init_script("if(window.top===window) window.firebase=undefined;")     # Yakuri's pages have no Firebase library: the stand-in is taken away, as on the real page
    async def mod(r): await r.fulfill(status=200, content_type='application/javascript', body=STUB216.get(r.request.url.rsplit('/', 1)[-1], ''))
    await p.route('https://www.gstatic.com/firebasejs/10.12.0/*', mod); await p.route('https://firestore.googleapis.com/**', rest)
    await p.goto(f'http://127.0.0.1:{PORT}/yakuri/')
    await until(p, f"!!window.pvxApply && (document.querySelector('nav.topnav img.logo-dark')||{{}}).getAttribute && document.querySelector('nav.topnav img.logo-dark').getAttribute('src')==={json.dumps(URL_D)}", 10000)
    await p.wait_for_timeout(400)
    b = await p.evaluate(BAR)
    ok('Yakuri (no sign-in library) · the hospital’s logo and name and the owner’s top bar order come from the public copy',
       b and b['dark'] == URL_D and b['alt'] == 'Shoreline East' and b['bar'] == [x for x in ORDER if x in b['bar']] and b['bar'][0] == 'navFlow' and set(b['menu']) >= {'navDirectory', 'navAssets'}, b and [b['bar'], b['menu'], b['alt']])
    ok('…and it never asks for the staff-only settings, so it shows no announcement', b and b['ann'] is None and not [x for x in M['calls'] if x[0] in ('live', 'draft')], M['calls'])
    ok('Yakuri raised nothing', not e, e[:2])
    await c.close()

    for path, sel, name in (('checkin/', 'header.top .brand img.vca', 'Client check-in'), ('v/', '.brand img.vca.drk', 'The form-verification page'), ('track.html', 'img.hdr-logo', 'The family tracker (its header drawn by the test)')):
        M['calls'].clear()
        c, p, e = await new_page(br, user='null', vp=(1440, 900))
        await c.add_init_script(APP2)
        await p.route('https://firestore.googleapis.com/**', rest)
        await p.goto(f'http://127.0.0.1:{PORT}/' + path)
        if path.startswith('track'):   # the tracker draws its header once a visit is open; the stand-in database has none, so the test draws that header the way the page does
            await until(p, "!!window.pvxApply", 8000)
            await p.evaluate("(()=>{const h=document.createElement('header');h.className='topbar';h.style.background='#0D1730';h.innerHTML='<div class=\"brand\"><img class=\"hdr-logo\" src=\"/assets/img/logo-dark.png\" alt=\"VCA Shoreline\"></div>';document.getElementById('root').prepend(h)})()")
        got = await until(p, f"!!window.pvxApply && !!document.querySelector({json.dumps(sel)}) && [{json.dumps(URL_D)},{json.dumps(URL_L)}].indexOf(document.querySelector({json.dumps(sel)}).getAttribute('src'))>-1", 10000)
        st = await p.evaluate(f"(()=>{{const i=document.querySelector({json.dumps(sel)});return i?{{alt:i.alt,src:i.getAttribute('src').slice(0,40),ann:!!document.getElementById('pvxAnnouncement')}}:null}})()")
        ok(f'{name} · signed out, it shows the hospital’s logo and name from the public copy, no announcement, and never asks for the staff-only settings',
           got and st and st['alt'] == 'Shoreline East' and not st['ann'] and not [x for x in M['calls'] if x[0] in ('live', 'draft')] and ('pub', '') in M['calls'], [st, M['calls'][:4]])
        ok(f'{name} raised nothing', not e, e[:2])
        await c.close()
