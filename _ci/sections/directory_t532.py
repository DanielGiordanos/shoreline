"""n532 · Directory against the HIG: Pointing devices, Apple Pencil and Scribble."""
from core import *
from helpers import *
from directory_t530 import dir530

TOP = "(id)=>Math.round(document.getElementById(id).getBoundingClientRect().top)"


async def write_in(pg, fid, text='Smith'):
    """Type into a field one letter at a time; return its top before and after each letter."""
    await pg.click('#' + fid); await pg.wait_for_timeout(200)
    tops = [await pg.evaluate(TOP, fid)]
    for ch in text:
        await pg.keyboard.type(ch); await pg.wait_for_timeout(120)
        tops.append(await pg.evaluate(TOP, fid))
    return tops


@section(id='t532', title='n532 · Directory: the Organization chart drags with a mouse; the A–Z index tints instead of growing; a control that can’t act shows the arrow; a sheet holds still while someone writes in it; the Clear button never narrows a field mid-word; the Pencil works every control a finger does',
         apps=['directory'], topics=['pointing-devices', 'apple-pencil', 'scribble'], engines=('chromium', 'webkit'))
async def s_t532(br):
    ctx, pg, errs = await dir530(br)
    ok('the page carries n532', await pg.evaluate("!!window.pvxN532"), None)

    # the A–Z index: a tint under the pointer, never a letter grown over its neighbours
    box = await pg.evaluate("(()=>{const a=[...document.querySelectorAll('.az-let')].find(a=>!a.disabled&&a.getClientRects().length); a.id=a.id||'n532az'; const b=a.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2]})()")
    await pg.mouse.move(box[0], box[1]); await pg.wait_for_timeout(350)
    a = await pg.evaluate("(()=>{const a=document.getElementById('n532az'), cs=getComputedStyle(a); return [cs.transform, cs.backgroundColor]})()")
    ok('the A–Z letter under the pointer is tinted, not grown over its neighbours (it was scale 1.55 with 1 pt between letters)', a[0] in ('none', 'matrix(1, 0, 0, 1, 0, 0)') and a[1] not in ('rgba(0, 0, 0, 0)', 'transparent'), a)
    c = await pg.evaluate("(()=>{const b=document.querySelector('.qa-btn.qa-none'); return b?getComputedStyle(b).cursor:'none-found'})()")
    ok('“No email” (it can’t act) shows the arrow, not the no-entry pointer macOS keeps for a refused drop', c in ('default', 'none-found'), c)

    # the chart drags with a mouse, as a finger drags it
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(900)
    pt = await pg.evaluate("""(()=>{const v=document.querySelector('#orgView .oc-viewport'), r=v.getBoundingClientRect();
      for(const fy of [.12,.5,.85]) for(const fx of [.04,.5,.96]){ const x=r.left+r.width*fx, y=r.top+Math.min(r.height,innerHeight-r.top)*fy, e=document.elementFromPoint(x,y);
        if(e&&v.contains(e)&&!e.closest('button,a,.oc-card,[role=button]')) return [x,y]; } return null})()""")
    ok('found the chart’s background', pt is not None, pt)
    await pg.mouse.move(pt[0], pt[1]); await pg.wait_for_timeout(150)
    cur = await pg.evaluate("(()=>{const v=document.querySelector('#orgView .oc-viewport'); return getComputedStyle(document.elementFromPoint(%f,%f)).cursor})()" % (pt[0], pt[1]))
    ok('over the chart’s background the pointer is the open hand (dragging moves the chart)', cur == 'grab', cur)
    await pg.mouse.down(); await pg.mouse.move(pt[0] - 120, pt[1] - 60, steps=4)
    mid = await pg.evaluate("getComputedStyle(document.querySelector('#orgView .oc-viewport')).cursor")
    await pg.mouse.move(pt[0] - 200, pt[1] - 100, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(200)
    d = await pg.evaluate("(()=>{const v=document.querySelector('#orgView .oc-viewport'); return [v.scrollLeft, v.scrollTop, String(getSelection()).trim().length, document.getElementById('drawer').classList.contains('open')]})()")
    ok('dragging it with a mouse moves the chart with the pointer (it selected the toolbar’s text)', d[0] >= 190 and d[1] >= 90 and d[2] == 0, d)
    ok('… with the closed hand while dragging, and nothing opened when the drag ends', mid == 'grabbing' and d[3] is False, [mid, d])
    card = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('#orgView .oc-card')].find(c=>{const b=c.getBoundingClientRect(); return b.top>0&&b.bottom<innerHeight&&b.left>0&&b.right<innerWidth}); const b=c.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2, getComputedStyle(c).cursor]})()")
    s0 = await pg.evaluate("[document.querySelector('#orgView .oc-viewport').scrollLeft, document.querySelector('#orgView .oc-viewport').scrollTop]")
    await pg.mouse.move(card[0], card[1]); await pg.mouse.down(); await pg.mouse.move(card[0] - 80, card[1], steps=4); await pg.mouse.up(); await pg.wait_for_timeout(200)
    s1 = await pg.evaluate("[document.querySelector('#orgView .oc-viewport').scrollLeft, document.querySelector('#orgView .oc-viewport').scrollTop]")
    ok('… a drag that starts on a person doesn’t move the chart, and a person keeps the pointing hand', s0 == s1 and card[2] == 'pointer', [s0, s1, card[2]])
    ok('no page errors', not errs, errs)
    await ctx.close()

    # a touch screen still scrolls the chart natively: no open hand there
    ctx, pg, errs = await dir530(br, vp=(820, 1180), touch=True)
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(900)
    t = await pg.evaluate("(()=>{const v=document.querySelector('#orgView .oc-viewport'); v.dispatchEvent(new PointerEvent('pointerover',{pointerType:'touch',bubbles:true})); return v.classList.contains('n532-pan')})()")
    ok('on touch the chart keeps its native scrolling (no open hand)', t is False, t)
    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(600)

    # the Pencil works every control a finger does: touch and hold opens the person menu
    h = await pg.evaluate("""(async()=>{const c=[...document.querySelectorAll('#empGrid .emp-card')].find(c=>c.getClientRects().length), n=c.querySelector('.emp-name')||c, b=n.getBoundingClientRect();
      n.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'pen',button:0,clientX:b.left+5,clientY:b.top+5,bubbles:true,cancelable:true}));
      await new Promise(r=>setTimeout(r,800)); const open=!!(window.PvxCtx&&PvxCtx.isOpen()); n.dispatchEvent(new PointerEvent('pointerup',{pointerType:'pen',bubbles:true})); PvxCtx.close&&PvxCtx.close(false); return open})()""")
    ok('touch and hold with the Pencil opens the person menu, as a finger does', h is True, h)

    # writing in a sheet: the sheet holds still while its contents change
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(800)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(800)
    pad = await pg.evaluate("(()=>{const i=document.getElementById('f-firstName'); i.focus(); return getComputedStyle(i).paddingRight})()")
    ok('on touch a focused field has the Clear button’s room before the first letter (it narrowed 30 pt at the first letter)', pad == '44px', pad)
    await pg.evaluate("document.activeElement.blur()")
    await write_in(pg, 'f-firstName', 'Ana')
    last = await write_in(pg, 'f-lastName')
    ok('on an iPad, Last name holds still while someone writes in it (it moved up 19 pt as the email note appeared)', len(set(last)) == 1, last)
    em = await write_in(pg, 'f-email', 'ana')
    ok('… and Email holds still too (it moved down 19 pt)', len(set(em)) == 1, em)
    held = await pg.evaluate("document.querySelector('.add-modal').dataset.n532||null")
    await pg.set_viewport_size({'width': 1180, 'height': 820}); await pg.wait_for_timeout(500)
    rot = await pg.evaluate("(()=>{const p=document.querySelector('.add-modal'), s=document.getElementById('addModalOverlay'), r=p.getBoundingClientRect(); return [p.dataset.n532||null, Math.round(r.top), Math.round(innerHeight-r.bottom)]})()")
    ok('… turning the iPad places the sheet again for the new window, and holds it there', held is not None and rot[0] is not None and rot[1] >= 0 and rot[2] >= 0, [held, rot])
    await pg.evaluate("closeAddModal&&closeAddModal()") if await pg.evaluate("typeof closeAddModal==='function'") else None
    await pg.wait_for_timeout(300)
    if await pg.evaluate("document.getElementById('addModalOverlay').classList.contains('show')"):
        await pg.evaluate("document.getElementById('addModalOverlay').classList.remove('show')"); await pg.wait_for_timeout(200)
    cl = await pg.evaluate("(()=>{const p=document.querySelector('.add-modal'); return [p.dataset.n532||null, p.style.marginTop, document.getElementById('addModalOverlay').style.alignItems]})()")
    ok('… and once closed it is centred as before (nothing held over)', cl == [None, '', ''], cl)
    ok('no page errors (touch)', not errs, errs)
    await ctx.close()

    # a Mac: the same sheet holds still too, and the search field stays put while someone writes a name
    ctx, pg, errs = await dir530(br)
    await pg.evaluate("window.scrollTo(0,2400)"); await pg.wait_for_timeout(300)
    tops = await write_in(pg, 'searchInput', 'galano')
    ok('the search field stays put while a name is written into it, though the list shrinks under it', len(set(tops)) == 1, tops)
    ok('no page errors (Mac)', not errs, errs)
    await ctx.close()
