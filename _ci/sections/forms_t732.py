"""n732 · Forms against the HIG: Pointing devices, Apple Pencil and Scribble (round 33 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF. The mouse is a real one; the Pencil and the palm are pointer events made by hand, the same in both engines."""
from core import *
from forms_t700 import forms700, add700
from forms_t729 import page729
from forms_t731 import R, MID, N, SPOT

MAC = "Object.defineProperty(navigator,'platform',{get:()=>'MacIntel'});"
BOX = "(id=>{const r=document.getElementById('box-'+id).getBoundingClientRect();return [r.x,r.y,r.right,r.bottom]})"
CUR = "(([x,y])=>getComputedStyle(document.elementFromPoint(x,y)).cursor)"
PEN = """((k,x,y,o)=>{const t=document.elementFromPoint(x,y);t.dispatchEvent(new PointerEvent(k,Object.assign({pointerType:'pen',pointerId:41,isPrimary:true,button:k==='pointermove'?-1:0,buttons:k==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:x,clientY:y},o||{})))})"""
AT = "(i=>{const e=document.getElementById(i),r=e.getBoundingClientRect(),s=getComputedStyle(e);return [r.x,r.y,r.width-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)].map(Math.round).concat(document.activeElement===e)})"


async def _drag(pg, a, b, steps=4, up=True):
    await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move(*b, steps=steps)
    if up: await pg.mouse.up(); await pg.wait_for_timeout(150)


async def _write(pg, i, word='Maxine'):
    await pg.evaluate("i=>{const e=document.getElementById(i);e.scrollIntoView({block:'center'});e.focus();e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))}", i); await pg.wait_for_timeout(400); out = [await pg.evaluate(AT, i)]
    for ch in word: await pg.keyboard.type(ch); await pg.wait_for_timeout(90); out.append(await pg.evaluate(AT, i))
    return out


@section(id='t732', title='n732 · Forms: Pointing devices, Apple Pencil and Scribble (the pointer says what a drag does; a box resizes from every side; Option drags a copy; a palm doesn\'t stop the Pencil; a field holds still while it is written in)',
         apps=['forms'], topics=['pointer', 'mouse', 'pencil', 'drag'], engines=('chromium', 'webkit'))
async def s_t732(br):
    allerrs = []
    ctx, pg, errs = await page729(br, js=MAC); await add700(pg); await until(pg, N + ">5", 8000); await pg.wait_for_timeout(500)
    ids = await pg.evaluate("__forms.state.tpl.boxes.slice().sort((a,b)=>a.page-b.page||b.rect[1]-a.rect[1]||a.rect[0]-b.rect[0]).map(b=>b.id)"); n0 = len(ids); A = ids[2]
    # 1 · pointers
    sp = await pg.evaluate(SPOT); m = await pg.evaluate(MID, A); await pg.mouse.move(*sp); c = [await pg.evaluate(CUR, sp)]; await pg.mouse.move(*m); c.append(await pg.evaluate(CUR, m)); hov = await pg.evaluate("id=>getComputedStyle(document.getElementById('box-'+id)).outlineStyle", A)
    ok('n732: a cross where a drag draws a box, the open hand on a box, which is outlined (an arrow, and nothing)', c == ['crosshair', 'grab'] and hov == 'solid', (c, hov))
    await pg.evaluate("id=>{__forms.select(id);document.activeElement.blur()}", A); await pg.wait_for_timeout(500); x0, y0, x1, y1 = await pg.evaluate(BOX, A); mx, my = (x0 + x1) / 2, (y0 + y1) / 2; e = {}
    for k, pt in (('n', (mx, y0 - 3)), ('s', (mx, y1 + 3)), ('w', (x0 - 3, my)), ('e', (x1 + 3, my)), ('nw', (x0 - 3, y0 - 3)), ('ne', (x1 + 3, y0 - 3)), ('sw', (x0 - 3, y1 + 3)), ('se', (x1 + 3, y1 + 3)), ('in', (mx, my))): await pg.mouse.move(*pt); e[k] = await pg.evaluate(CUR, pt)
    ok('n732: the chosen box\'s edges and corners say which way they resize, its middle that it moves', e == {'n': 'ns-resize', 's': 'ns-resize', 'w': 'ew-resize', 'e': 'ew-resize', 'nw': 'nwse-resize', 'se': 'nwse-resize', 'ne': 'nesw-resize', 'sw': 'nesw-resize', 'in': 'grab'}, e)
    # 2 · resizing
    r0 = await pg.evaluate(R, A); await _drag(pg, (x0 - 3, my), (x0 + 37, my)); r1 = await pg.evaluate(R, A); await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(200); rz = await pg.evaluate(R, A)
    ok('n732: a box resizes from its left side and the right side stays; one undo puts it back (only the bottom right corner resized)', r1[0] > r0[0] + 10 and abs(r1[0] + r1[2] - r0[0] - r0[2]) <= .2 and r1[1] == r0[1] and r1[3] == r0[3] and rz == r0, (r0, r1, rz))
    await pg.evaluate("document.activeElement.blur()"); x0, y0, x1, y1 = await pg.evaluate(BOX, A); pr = await pg.evaluate("document.querySelector('.page').getBoundingClientRect().right"); await _drag(pg, (x1 + 3, (y0 + y1) / 2), (pr + 60, (y0 + y1) / 2)); r2 = await pg.evaluate(R, A); pw = await pg.evaluate("__forms.state.tpl.file.pages[0].w")
    ok('n732: a side pulled past the page stops at its edge (the box slid the other way)', r2[0] == r0[0] and abs(r2[0] + r2[2] - pw) <= .2, (r0, r2, pw)); await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(200)
    # 3 · moving
    await pg.evaluate("document.activeElement.blur()"); m = await pg.evaluate(MID, A); h0 = await pg.evaluate(R, A); await _drag(pg, m, (m[0] + 2, m[1] + 1)); h1 = await pg.evaluate(R, A)
    ok('n732: a click that shakes by a point or two moves nothing (it nudged the box)', h1 == h0, (h0, h1))
    await _drag(pg, m, (m[0] + 30, m[1] + 12), up=False); g = await pg.evaluate(CUR, [m[0] + 30, m[1] + 12]); await pg.keyboard.down('Shift'); sh = await pg.evaluate(R, A); await pg.keyboard.up('Shift'); fr = await pg.evaluate(R, A)
    ok('n732: the hand closes while a box is dragged; Shift keeps the drag straight', g == 'grabbing' and sh[1] == h0[1] and sh[0] > h0[0] + 5 and fr[1] != h0[1], (g, h0, sh, fr))
    if br.browser_type.name == 'chromium':
        s0 = await pg.evaluate("scrollY"); await pg.mouse.wheel(0, 90); await pg.wait_for_timeout(250); w = await pg.evaluate(MID, A); s1 = await pg.evaluate("scrollY")
        ok('n732: scrolling during a drag keeps the box under the pointer (it was left behind)', s1 > s0 and abs(w[0] - m[0] - 30) <= 1.5 and abs(w[1] - m[1] - 12) <= 1.5, (s0, s1, m, w))
    await pg.keyboard.press('Escape'); await pg.mouse.up(); hb = await pg.evaluate(R, A); gr = await pg.evaluate("document.documentElement.dataset.grip==null"); ok('n732: Esc still puts it back, and the pointer is its own again', hb == h0 and gr, (hb, gr))
    await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(200); m = await pg.evaluate(MID, A); await pg.mouse.move(*m); await pg.mouse.down(); await pg.mouse.move(m[0] + 20, m[1] + 70, steps=3); await pg.keyboard.down('Alt'); gh = [await pg.evaluate("document.querySelectorAll('.ghost').length"), await pg.evaluate(CUR, [m[0] + 20, m[1] + 70])]; await pg.mouse.up(); await pg.keyboard.up('Alt'); await pg.wait_for_timeout(250)
    q = await pg.evaluate("(()=>{const s=__forms.state,b=s.tpl.boxes,c=b.find(x=>x.id===s.sel);return [b.length,c.id,c.src,c.field||null,document.querySelectorAll('.ghost').length]})()"); src = await pg.evaluate("id=>__forms.state.tpl.boxes.find(b=>b.id===id).src", A)
    ok('n732: Option and drag leaves the box and drops a copy, chosen, for the same thing', gh == [1, 'copy'] and q[0] == n0 + 1 and q[1] != A and q[2] == src and q[3:] == [None, 0] and await pg.evaluate(R, A) == h0, (gh, q, src))
    await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(250); n1 = await pg.evaluate(N); await pg.evaluate("id=>{__forms.select(id);document.activeElement.blur()}", A); await pg.wait_for_timeout(400); m = await pg.evaluate(MID, A); await _drag(pg, m, (m[0] + 30, m[1])); k0 = await pg.evaluate(R, A); await pg.keyboard.press('Meta+Shift+z'); await pg.wait_for_timeout(250)
    ok('n732: undo takes the copy away, and a drag leaves nothing older to redo (redo lost the drag)', n1 == n0 and await pg.evaluate(N) == n0 and await pg.evaluate(R, A) == k0, (n1, k0)); await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(200)
    # 4 · clicks
    await pg.evaluate("document.activeElement.blur();scrollTo(0,0)"); sp = await pg.evaluate(SPOT); cc = await pg.evaluate("([x,y])=>{document.elementFromPoint(x,y).dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',pointerId:1,button:0,buttons:1,ctrlKey:true,bubbles:true,cancelable:true,clientX:x,clientY:y}));return document.querySelectorAll('.drawing').length}", sp); await pg.mouse.move(1, 1)
    z0 = await pg.evaluate("__forms.state.zoomShown"); await pg.mouse.dblclick(*sp); await pg.wait_for_timeout(250); z1 = await pg.evaluate("__forms.state.zoomShown"); nz = await pg.evaluate(N)
    ok('n732: Control-click draws nothing; a double click zooms in there, as a double tap does', cc == 0 and z1 > z0 and nz == n0, (cc, z0, z1, nz)); await pg.evaluate("__forms.state.zoom=null;__forms.render()")
    await pg.evaluate("document.querySelector('[data-mode=rosie]').click()"); await pg.wait_for_timeout(500); pv = await pg.evaluate("getComputedStyle(document.querySelector('.page')).cursor"); ok('n732: Preview, where nothing is drawn, has no cross', pv != 'crosshair', pv); allerrs += errs; await ctx.close()
    # 5 · Pencil and writing, on an iPad
    ctx, pg, errs = await forms700(br, vp=(820, 1180), touch=True); await pg.evaluate("localStorage.setItem('pvx_forms_welcome1','1');document.querySelectorAll('.scrim').forEach(x=>x.remove())"); await add700(pg); await until(pg, N + ">5", 8000); await pg.wait_for_timeout(600); sp = await pg.evaluate(SPOT); n0 = await pg.evaluate(N); P = lambda k, x, y, o='null': pg.evaluate(f"{PEN}('{k}',{x},{y},{o})")
    await P('pointermove', *sp, '{buttons:0}'); a = await pg.evaluate("(()=>{const e=document.querySelector('.penat');if(!e)return null;const r=e.getBoundingClientRect();return [r.x,r.y].map(Math.round)})()"); n1 = await pg.evaluate(N)
    ok('n732: a Pencil held over the page shows where its box would start, and does nothing else', a == [round(v) for v in sp] and n1 == n0, (a, sp, n1))
    await P('pointerdown', *sp); d1 = await pg.evaluate("[document.querySelectorAll('.drawing').length,document.querySelectorAll('.penat').length]"); await P('pointermove', sp[0] + 30, sp[1] + 14); await P('pointerdown', 400, 900, "{pointerType:'touch',pointerId:7}"); await P('pointermove', sp[0] + 60, sp[1] + 30); await P('pointerup', sp[0] + 60, sp[1] + 30); await pg.wait_for_timeout(250); n2 = await pg.evaluate(N)
    ok('n732: it draws the moment it touches, and a palm that lands doesn\'t stop it (the box was lost)', d1 == [1, 0] and n2 == n0 + 1, (d1, n2)); await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(250); await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(200); sp = await pg.evaluate(SPOT)
    await P('pointerdown', 400, 900, "{pointerType:'touch',pointerId:7}"); await P('pointerdown', *sp); await P('pointermove', sp[0] + 60, sp[1] + 30); await P('pointerup', sp[0] + 60, sp[1] + 30); await pg.wait_for_timeout(250); n3 = await pg.evaluate(N)
    ok('n732: nor does a palm that is already down', n3 == n0 + 1, (n0, n3)); await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(250)
    wide = await pg.evaluate("(()=>{const b=__forms.state.tpl.boxes.filter(b=>b.type==='text').sort((a,b)=>b.rect[2]-a.rect[2])[0];b.src=null;b.guess=false;__forms.select(b.id);return document.querySelectorAll('.box.on .h').length})()"); ok('n732: the chosen box has a corner for each hand to reach', wide == 2, wide); await pg.wait_for_timeout(900)
    t = await _write(pg, 'tname'); ok('n732: a form\'s name has room to be written, and neither moves nor narrows (48 points wide)', t[0][2] > 200 and all(v == t[0] and v[3] for v in t), t)
    t = await _write(pg, 'bq'); ok('n732: the field search holds still while it is written in (the page moved it by 250 points)', all(v == t[0] and v[3] for v in t), t)
    await pg.evaluate("(()=>{const b=__forms.state.tpl.boxes.find(b=>b.type==='check');b.src='family.choice';b.guess=false;__forms.select(b.id)})()"); await pg.wait_for_timeout(900); t = {i: await _write(pg, i) for i in ('bgroup', 'bgroupes', 'blabel', 'blabeles')}
    ok('n732: so do the question, the answer and their Spanish', all(v == w[0] and v[3] for w in t.values() for v in w), t); allerrs += errs; await ctx.close()
    ok('n732: no page errors', not allerrs, allerrs[:3])
