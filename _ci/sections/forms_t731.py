"""n731 · Forms against the HIG: Focus and selection, Gestures, Keyboards (round 32 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF. Touches are real touches in Chromium; WebKit gets the same events made by hand."""
from core import *
from forms_t700 import forms700, add700
from forms_t729 import page729

R = "(id=>__forms.state.tpl.boxes.find(b=>b.id===id)?.rect.map(v=>Math.round(v*10)/10))"
W = "(()=>{const a=document.activeElement;return a===document.body?'body':a.classList.contains('box')?'box '+a.dataset.box:a.dataset.sel?'row '+a.dataset.sel:a.dataset.act||a.dataset.zoom||a.id||a.tagName})()"
MID = "(id=>{const r=document.getElementById('box-'+id).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})"
N = "__forms.state.tpl.boxes.length"
# an empty spot on the page that is on screen, with room around it
SPOT = "(()=>{const p=document.querySelector('.page').getBoundingClientRect(),B=[...document.querySelectorAll('.box')].map(b=>b.getBoundingClientRect());for(const m of [32,20,8])for(let y=innerHeight*.3;y<Math.min(p.bottom,innerHeight-60)-50;y+=8)for(const fx of [.5,.3,.7,.1]){const x=p.x+p.width*fx;if(x+64<p.right&&y>p.y+20&&!B.some(b=>x+60+m>b.left&&x-m<b.right&&y+40+m>b.top&&y-m<b.bottom))return [x,y]}return null})()"


async def _touch(pg, kind, pts, cdp):
    await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})


@section(id='t731', title='n731 · Forms: Focus and selection, Gestures, Keyboards (a ring you can see that stays put; a swipe scrolls, touch and hold draws, a pinch zooms; Esc stops a drag; the keys act on the focused box and never repurpose the browser\'s)',
         apps=['forms'], topics=['focus', 'keyboard', 'gestures', 'touch'], engines=('chromium', 'webkit'))
async def s_t731(br):
    allerrs = []; chromium = br.browser_type.name == 'chromium'
    # 1 · the ring
    ring = {}
    for dk in (True, False):
        ctx, pg, errs = await page729(br, dark=dk); await pg.evaluate("document.querySelector('[data-tab=lib]').focus()"); await pg.keyboard.press('Shift+Tab'); await pg.evaluate("document.querySelector('main [data-act=upload]').focus()")
        ring[dk] = await pg.evaluate("(()=>{const s=getComputedStyle(document.activeElement);return [s.outlineStyle,s.outlineWidth,s.outlineColor]})()"); allerrs += errs; await ctx.close()
    ok('n731: the focus ring is solid, 2 px, #38BDD2 in dark and #0F6B82 in light (it was a glow at 35 %)', ring == {True: ['solid', '2px', 'rgb(56, 189, 210)'], False: ['solid', '2px', 'rgb(15, 107, 130)']}, ring)
    # 2 · the keyboard
    ctx, pg, errs = await page729(br); await add700(pg); await until(pg, N + ">5", 8000); await pg.wait_for_timeout(500)
    ids = await pg.evaluate("__forms.state.tpl.boxes.slice().sort((a,b)=>a.page-b.page||b.rect[1]-a.rect[1]||a.rect[0]-b.rect[0]).map(b=>b.id)"); n0 = len(ids)
    await pg.keyboard.press('Shift'); stops = await pg.evaluate("[...document.querySelectorAll('.box')].filter(b=>b.tabIndex===0).length")
    await pg.evaluate("id=>document.getElementById('box-'+id).focus()", ids[0]); a0 = await pg.evaluate(R, ids[0]); await pg.keyboard.press('ArrowDown'); w1 = await pg.evaluate(W); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowUp'); w2 = await pg.evaluate(W); st = await pg.evaluate("[...document.querySelectorAll('.box')].filter(b=>b.tabIndex===0).map(b=>b.dataset.box)")
    ok('n731: the boxes on the page are one Tab stop; the arrows go from box to box and move none (each box was a stop)', stops == 1 and w1 == w2 == 'box ' + ids[1] and st == [ids[1]] and await pg.evaluate(R, ids[0]) == a0, (stops, w1, w2, st))
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200); b0 = await pg.evaluate(R, ids[1]); await pg.keyboard.press('ArrowRight'); b1 = await pg.evaluate(R, ids[1]); w3 = await pg.evaluate(W)
    ok('n731: Return chooses it, and then the arrows move that box', b1[0] == round(b0[0] + 1, 1) and w3 == 'box ' + ids[1], (b0, b1, w3))
    pv = await pg.evaluate("['metaKey','ctrlKey'].map(k=>{const e=new KeyboardEvent('keydown',{key:'ArrowLeft',[k]:true,bubbles:true,cancelable:true});document.activeElement.dispatchEvent(e);return e.defaultPrevented})"); ok('n731: ⌘← and ⌘→ are left to the browser (they moved the box)', pv == [False, False] and await pg.evaluate(R, ids[1]) == b1, pv)
    await pg.evaluate("document.querySelector('[data-act=publish]').focus()"); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(150); n1 = await pg.evaluate(N); ok('n731: Backspace on a toolbar button removes nothing (it removed the box)', n1 == n0, (n0, n1))
    res = {}
    for k, sel in (('zoom in', '[data-zoom="1"]'), ('fit', '[data-zoom=fit]'), ('confirm', '[data-act=confirm]')):
        await pg.evaluate("s=>document.querySelector(s).focus()", sel); a = await pg.evaluate(W); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300); res[k] = [a, await pg.evaluate(W)]
    ok('n731: Zoom, Fit and Confirm keep the keyboard\'s place (it went to the top of the page)', all(v[0] == v[1] != 'body' for v in res.values()), res)
    await pg.evaluate("id=>document.querySelector('.bitem[data-sel=\"'+id+'\"]').click()", ids[2]); await pg.wait_for_timeout(300); await pg.evaluate("document.querySelector('.bitem.on').focus()"); await pg.keyboard.press('Delete'); await pg.wait_for_timeout(300); d1 = [await pg.evaluate(W), await pg.evaluate(N)]
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.evaluate("id=>document.getElementById('box-'+id).focus()", ids[3]); await pg.keyboard.press('Delete'); await pg.wait_for_timeout(300); d2 = [await pg.evaluate(W), await pg.evaluate(N), await pg.evaluate(R, ids[3])]
    ok('n731: Delete removes the box with the focus, and the focus goes to the next one', d1[0].startswith('row ') and d1[1] == n0 - 1 and d2[0].startswith('box ') and d2[1] == n0 - 1 and d2[2] is None, (d1, d2)); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
    # 3 · a drag can be stopped, and never sticks
    await pg.evaluate("id=>{__forms.select(id);document.activeElement.blur()}", ids[0]); await pg.wait_for_timeout(200); m = await pg.evaluate(MID, ids[0]); r0 = await pg.evaluate(R, ids[0])
    await pg.mouse.move(*m); await pg.mouse.down(); await pg.mouse.move(m[0] + 40, m[1] + 20, steps=3); r1 = await pg.evaluate(R, ids[0]); await pg.keyboard.press('Escape'); await pg.mouse.move(m[0] + 80, m[1] + 20); await pg.mouse.up(); r2 = await pg.evaluate(R, ids[0]); on = await pg.evaluate("__forms.state.sel")
    ok('n731: Esc during a drag puts the box back and keeps it chosen', r1 != r0 and r2 == r0 and on == ids[0], (r0, r1, r2, on))
    await pg.mouse.move(*m); await pg.mouse.down(); await pg.mouse.move(m[0] + 40, m[1] + 20, steps=3); await pg.evaluate("[1,2].forEach(i=>document.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:i})))"); await pg.mouse.move(m[0] + 90, m[1] + 60); c1 = await pg.evaluate(R, ids[0]); await pg.mouse.up()
    ok('n731: a drag the system takes away puts the box back and lets go (the box followed the pointer)', c1 == r0, (r0, c1))
    await pg.evaluate("__forms.state.sel=null;__forms.render()"); sp = await pg.evaluate(SPOT); await pg.mouse.move(*sp); await pg.mouse.down(); await pg.mouse.move(sp[0] + 50, sp[1] + 30, steps=3); await pg.keyboard.press('Escape'); await pg.mouse.up(); n2 = [await pg.evaluate(N), await pg.evaluate("document.querySelectorAll('.drawing').length")]
    await pg.mouse.move(*sp); await pg.mouse.down(); await pg.mouse.move(sp[0] + 50, sp[1] + 30, steps=3); await pg.mouse.up(); await pg.wait_for_timeout(200); n3 = await pg.evaluate(N)
    ok('n731: Esc also stops a box being drawn; a mouse still draws at once', n2 == [n0, 0] and n3 == n0 + 1, (n2, n3)); await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(200)
    # 4 · a trackpad's pinch
    z = await pg.evaluate("""(async()=>{const P=()=>document.querySelector('.page').getBoundingClientRect(),r=P(),x=r.x+r.width*.4,y=innerHeight*.6,f=[(x-r.x)/r.width,(y-r.y)/r.height],z0=__forms.state.zoomShown,go=(d,t)=>{const e=new WheelEvent('wheel',{deltaY:d,ctrlKey:true,bubbles:true,cancelable:true,clientX:x,clientY:y});(t||document.elementFromPoint(x,y)).dispatchEvent(e);return e.defaultPrevented};
      const a=[go(-12),go(-12)],q=P(),z1=__forms.state.zoomShown,off=[q.x+f[0]*q.width-x,q.y+f[1]*q.height-y].map(Math.abs);go(12);go(12);return {z0,z1,z2:__forms.state.zoomShown,a,off,side:go(-30,document.querySelector('.side')),z3:__forms.state.zoomShown}})()""")
    ok('n731: a trackpad pinch zooms the PDF around the pointer, not the whole window; beside it the pinch is the browser\'s', z['z1'] > z['z0'] and z['z2'] < z['z1'] and all(z['a']) and z['off'][1] <= 2 and z['side'] is False and z['z3'] == z['z2'], z)
    # 5 · the list of shortcuts
    await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('?'); await pg.wait_for_timeout(200); k = await pg.evaluate("[(document.querySelector('#howT')||{}).textContent,document.querySelectorAll('.keys li').length,(document.querySelector('.how')||{}).innerText||'']"); await pg.keyboard.press('Escape'); gone = await pg.evaluate("document.querySelectorAll('.scrim').length")
    await pg.evaluate("document.querySelector('#tname').focus()"); await pg.keyboard.type('?'); typed = await pg.evaluate("[document.querySelector('#tname').value.includes('?'),document.querySelectorAll('.scrim').length]")
    ok('n731: ? lists every shortcut, Esc closes it, and in a field it is a question mark', k[0] == 'Keyboard shortcuts' and k[1] >= 13 and 'Resize' in k[2] and gone == 0 and typed == [True, 0], (k[:2], gone, typed)); allerrs += errs; await ctx.close()
    ctx, pg, errs = await page729(br); await pg.evaluate("(()=>{const b=document.querySelector('[data-act=how]');b.focus();b.click();document.querySelector('[data-act=keys]').click()})()"); await pg.wait_for_timeout(150); h = await pg.evaluate("[document.querySelectorAll('.scrim').length,document.querySelector('#howT').textContent]"); await pg.keyboard.press('Escape'); h.append(await pg.evaluate(W)); ok('n731: it is also in How Forms works, and closing it goes back there', h == [1, 'Keyboard shortcuts', 'how'], h); allerrs += errs; await ctx.close()
    # 6 · fingers
    ctx, pg, errs = await forms700(br, vp=(390, 760), touch=True); await pg.evaluate("localStorage.setItem('pvx_forms_welcome1','1');document.querySelectorAll('.scrim').forEach(x=>x.remove())"); await add700(pg); await until(pg, N + ">5", 8000); await pg.wait_for_timeout(500); n0 = await pg.evaluate(N)
    await pg.evaluate("(()=>{const r=document.querySelector('.page').getBoundingClientRect();scrollTo(0,scrollY+r.y-150)})()"); await pg.wait_for_timeout(400); tip = await pg.evaluate("(document.querySelector('#tip')||document.querySelector('.insp .note')).textContent")
    if chromium:
        cdp = await ctx.new_cdp_session(pg); T = lambda kind, *pts: _touch(pg, kind, pts, cdp)
        sp = await pg.evaluate(SPOT); y0 = await pg.evaluate("scrollY"); await T('touchStart', sp)
        for i in range(1, 9): await T('touchMove', (sp[0], sp[1] - 15 * i)); await pg.wait_for_timeout(16)
        await T('touchEnd'); await pg.wait_for_timeout(700); y1 = await pg.evaluate("scrollY"); n1 = await pg.evaluate(N)
        ok('n731: a swipe on the PDF scrolls (it drew a box, and on an iPhone the PDF fills the screen)', y1 - y0 > 60 and n1 == n0, (y0, y1, n0, n1))
        await pg.evaluate("(()=>{const r=document.querySelector('.page').getBoundingClientRect();scrollTo(0,scrollY+r.y-150)})()"); await pg.wait_for_timeout(300); sp = await pg.evaluate(SPOT); y0 = await pg.evaluate("scrollY")
        await T('touchStart', sp); await pg.wait_for_timeout(500); held = await pg.evaluate("document.querySelectorAll('.drawing.held').length")
        for i in range(1, 7): await T('touchMove', (sp[0] + 9 * i, sp[1] + 6 * i)); await pg.wait_for_timeout(16)
        dy = await pg.evaluate("scrollY") - y0; await T('touchEnd'); await pg.wait_for_timeout(400); hd = [held, await pg.evaluate(N), dy]
        ok('n731: touch and hold, then drag, draws a box, and a mark shows when it can start', hd[0] == 1 and hd[1] == n0 + 1 and hd[2] == 0, hd)
        await pg.evaluate("(()=>{const a=document.activeElement;a.blur();__forms.state.sel=null;__forms.render();const r=document.querySelector('.page').getBoundingClientRect();scrollTo(0,scrollY+r.y-150)})()"); await pg.wait_for_timeout(400); sp = await pg.evaluate(SPOT); z0 = await pg.evaluate("__forms.state.zoomShown")
        for _ in range(2): await T('touchStart', sp); await T('touchEnd'); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(300); z1 = await pg.evaluate("__forms.state.zoomShown")
        for _ in range(2): await T('touchStart', sp); await T('touchEnd'); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(300); z2 = await pg.evaluate("__forms.state.zoomShown"); ok('n731: a double tap zooms in, and again fits', z1 > z0 and z2 == z0, (z0, z1, z2))
        await pg.evaluate("__forms.state.zoom=null;__forms.render()"); z0 = await pg.evaluate("__forms.state.zoomShown"); sp = await pg.evaluate("[innerWidth/2,innerHeight/2]"); await T('touchStart', (sp[0] - 30, sp[1]), (sp[0] + 30, sp[1]))
        for i in range(1, 11): await T('touchMove', (sp[0] - 30 - 9 * i, sp[1]), (sp[0] + 30 + 9 * i, sp[1])); await pg.wait_for_timeout(20)
        await T('touchEnd'); await pg.wait_for_timeout(300); z3 = [await pg.evaluate("__forms.state.zoomShown"), await pg.evaluate("visualViewport.scale"), await pg.evaluate(N)]
        ok('n731: a two-finger pinch zooms the PDF, step after step, not the window', z3[0] > z0 * 1.5 and z3[1] == 1 and z3[2] == n0 + 1, (z0, z3)); await pg.evaluate("__forms.state.zoom=null;__forms.render()")
    PE = """(async([sel,moves,wait,end])=>{const pg=document.querySelector('.page'),el=sel?document.getElementById('box-'+sel):pg,r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,f=(t,dx,dy)=>(el.isConnected?el:document).dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',isPrimary:true,button:t==='pointermove'?-1:0,buttons:1,clientX:x+dx,clientY:y+dy}));
      f('pointerdown',0,0);await new Promise(r=>setTimeout(r,wait));for(const [a,b] of moves)f('pointermove',a,b);const l=moves[moves.length-1]||[0,0];f(end||'pointerup',l[0],l[1]);await new Promise(r=>setTimeout(r,250))})"""
    await pg.evaluate("__forms.state.sel=null;__forms.render()"); ids = await pg.evaluate("__forms.state.tpl.boxes.map(b=>b.id)"); r0 = await pg.evaluate(R, ids[0]); await pg.evaluate(PE, [ids[0], [[0, -20], [0, -60]], 20, 'pointercancel']); t1 = [await pg.evaluate("__forms.state.sel"), await pg.evaluate(R, ids[0]) == r0]
    await pg.evaluate(PE, [ids[0], [], 30, None]); t2 = [await pg.evaluate("__forms.state.sel"), await pg.evaluate(R, ids[0]) == r0]
    ok('n731: a swipe that starts on a box neither chooses nor moves it; a tap chooses it', t1 == [None, True] and t2 == [ids[0], True], (t1, t2))
    await pg.evaluate(PE, [ids[0], [[5, 3], [20, 12]], 20, None]); r1 = await pg.evaluate(R, ids[0]); await pg.evaluate("__forms.state.sel=null;__forms.render()"); q0 = await pg.evaluate(R, ids[1]); await pg.evaluate(PE, [ids[1], [[5, 3], [20, 12]], 450, None]); q1 = [await pg.evaluate(R, ids[1]), await pg.evaluate("__forms.state.sel")]
    ok('n731: the chosen box moves at once under a finger; another one after touch and hold', r1 != r0 and q1[0] != q0 and q1[1] == ids[1], (r0, r1, q0, q1))
    c = await pg.evaluate("(()=>{const h=document.querySelector('.box.on .h'),a=getComputedStyle(h,'::after');return [getComputedStyle(document.querySelector('.page')).touchAction,getComputedStyle(document.querySelector('.box.on')).touchAction,h.offsetWidth-2*parseFloat(a.top)]})()")
    ok('n731: the corner that resizes takes a 40 pt touch or more, and the words say touch and hold', c[0] == 'pan-x pan-y' and c[1] == 'none' and c[2] >= 40 and 'Touch and hold, then drag on the page' in tip, (c, tip)); allerrs += errs; await ctx.close()
    ok('n731: no page errors', not allerrs, allerrs[:3])
