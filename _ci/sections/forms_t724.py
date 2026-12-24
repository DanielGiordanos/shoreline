"""n724 · Forms against the HIG: Scroll views, Sheets, Windows (round 25 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF; fictional names only."""
from core import *
from forms_t700 import forms700, add700
from forms_t706 import confirm_all

OPEN = "document.querySelector('[data-act=publish]').click()"
SWIPE = """(async([sel,d,ms])=>{const el=document.querySelector(sel);if(!el)return 0;const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+12;
  const f=(k,yy)=>{const e=new Event(k,{bubbles:true,cancelable:true});Object.defineProperty(e,'touches',{value:k==='touchend'?[]:[{clientX:x,clientY:yy}]});el.dispatchEvent(e)};
  f('touchstart',y);for(let i=1;i<=6;i++){await new Promise(r=>setTimeout(r,ms/6));f('touchmove',y+d*i/6)}f('touchend',y+d);return 1})"""
UP = "!!document.querySelector('.scrim')"


@section(id='t724', title='n724 · Forms: Scroll views, Sheets, Windows (the page holds still behind a sheet, sheets rise from the bottom of an iPhone and swipe down, one way out, a short window fits, ⌘-click opens a new window)',
         apps=['forms'], topics=['sheets', 'scrolling', 'touch', 'layout'], engines=('chromium', 'webkit'))
async def s_t724(br):
    allerrs = []
    # Mac: the page behind a sheet holds still; a live form's sheet has one way out; a form opens in a new window
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(400); await confirm_all(pg); await pg.wait_for_timeout(300)
    await pg.evaluate("scrollTo({top:150,behavior:'auto'})"); await pg.wait_for_timeout(200)
    await pg.evaluate(OPEN); await pg.wait_for_timeout(400); y0 = await pg.evaluate("scrollY")
    await pg.mouse.move(40, 850); await pg.mouse.wheel(0, 300); await pg.wait_for_timeout(300)
    await pg.mouse.move(720, 45); await pg.mouse.wheel(0, 300); await pg.wait_for_timeout(500)
    y1 = await pg.evaluate("scrollY")
    await pg.evaluate("document.querySelector('[data-act=do-publish]').click()"); await pg.wait_for_timeout(800)
    await pg.mouse.move(720, 600); await pg.mouse.wheel(0, 120); await pg.wait_for_timeout(400); y2 = await pg.evaluate("scrollY")
    await pg.evaluate(OPEN); await pg.wait_for_timeout(400)
    outs = await pg.evaluate("[...document.querySelectorAll('.scrim [data-act=close-sheet]')].map(b=>b.textContent.trim())")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(700)
    win = await pg.evaluate("""(()=>{const o=[];window.open=(u,t)=>{o.push([u,t]);return null};const t=document.querySelector('.tile'),m={bubbles:true,cancelable:true};
      t.dispatchEvent(new MouseEvent('click',{...m,metaKey:true,ctrlKey:true}));t.dispatchEvent(new MouseEvent('auxclick',{...m,button:1}));
      return {o,id:t.dataset.open,lib:!!document.querySelector('.tile'),tip:t.title}})()""")
    allerrs += errs; await ctx.close()
    ok('n724: the page behind a sheet holds still while the wheel turns over it, and scrolls again once the sheet closes', y0 > 100 and y1 == y0 and y2 != y0, (y0, y1, y2))
    ok('n724: a live form\'s sheet has one way out, Close (it had Close and Done, which did the same)', outs == ['Close'], outs)
    ok('n724: ⌘-click or a middle click on a form opens it in a new window, the library stays, and the tooltip says so',
       len(win['o']) == 2 and all(u[0].endswith('#tpl=' + win['id']) and u[1] == '_blank' for u in win['o']) and win['lib'] and 'new window' in win['tip'], win)

    # iPhone: from the bottom, Cancel and Publish at the top, swipe down
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    await add700(pg); await pg.wait_for_timeout(400); await confirm_all(pg); await pg.wait_for_timeout(300)
    await pg.evaluate(OPEN); await pg.wait_for_timeout(700)
    g = await pg.evaluate("""(()=>{const r=q=>{const e=document.querySelector(q);if(!e)return null;const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(Math.round)};
      return {sheet:r('.sheet.pub'),cancel:r('.sheet.pub header [data-act=close-sheet]'),pub:r('[data-act=do-publish]'),n:document.querySelectorAll('[data-act=do-publish]').length,h:innerHeight}})()""")
    await pg.evaluate(SWIPE, ['.sheet.pub header', 60, 600]); await pg.wait_for_timeout(500)
    short = await pg.evaluate(UP), await pg.evaluate("(s=>s?Math.round(s.getBoundingClientRect().bottom):0)(document.querySelector('.sheet.pub'))")
    await pg.evaluate(SWIPE, ['.sheet.pub header', 320, 400]); await pg.wait_for_timeout(700)
    long = await pg.evaluate(UP)
    if long: await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    foc = await pg.evaluate("document.activeElement.dataset.act||''")
    await pg.evaluate(OPEN); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('[data-act=do-publish]').click()"); await pg.wait_for_timeout(900)
    live = await pg.evaluate("document.querySelector('.map-bar [data-act=publish]').textContent.trim()")
    allerrs += errs; await ctx.close()
    ok('n724: on an iPhone the sheet rises from the bottom, full width, with Cancel at the top left and Publish at the top right, and it still publishes',
       g['sheet'][0] == 0 and g['sheet'][2] == 390 and abs(g['sheet'][3] - g['h']) <= 1 and g['n'] == 1 and g['cancel'][0] < 30 and g['cancel'][1] < 40 and g['pub'][2] > 360 and g['pub'][1] < 40 and g['pub'][3] - g['pub'][1] >= 44 and live == 'In Flow', (g, live))
    ok('n724: swiping the sheet down closes it and gives the focus back; a short pull springs back', short[0] and abs(short[1] - 844) <= 1 and not long and foc == 'publish', (short, long, foc))

    # a short window: Welcome's title and Continue both fit
    ctx, pg, errs = await forms700(br, vp=(1100, 480), dark=True, welcome=True)
    await until(pg, "!!document.querySelector('.welcome')", 5000); await pg.wait_for_timeout(400)
    w = await pg.evaluate("(()=>{const h=document.querySelector('.welcome').getBoundingClientRect(),b=document.querySelector('[data-act=welcome-ok]').getBoundingClientRect();return [Math.round(h.top),Math.round(b.bottom),innerHeight]})()")
    allerrs += errs; await ctx.close()
    ok('n724: in a short window all of Welcome is on screen, from its top to Continue (it opened with its top 74 px cut off)', w[0] >= 0 and w[1] <= w[2], w)
    ok('n724: no page errors', not allerrs, allerrs[:3])
