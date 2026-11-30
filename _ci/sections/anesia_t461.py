"""Anesia — the n461 build's own checks (Nov 29 2026): HIG Pointing devices (Apple Pencil and Scribble: nothing to change).
The chart's marks showed a value but not what or when; holding the pointer over one now shows it."""
from core import *
from helpers import *

AN = """(()=>{const a=document.getElementById('anAnno');if(!a||!a.classList.contains('on'))return null;const r=a.getBoundingClientRect();
  return {t:a.textContent,hid:a.getAttribute('aria-hidden'),l:r.left,r:r.right,t0:r.top,b:r.bottom,op:getComputedStyle(a).opacity}})()"""


async def rest(pg, loc):
    """hover, let any scrolling settle, then nudge the mouse as a person's hand would"""
    await loc.scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
    bx = await loc.bounding_box(); y = bx['y'] + bx['height'] / 2
    x = await loc.evaluate("""(el,y)=>{const r=el.getBoundingClientRect();for(let i=1;i<40;i++){const x=r.left+r.width*i/40;const h=document.elementFromPoint(x,y);if(h&&(h===el||el.contains(h)))return x}return r.left+r.width/2}""", y)
    await pg.mouse.move(x, y); await pg.wait_for_timeout(120); await pg.mouse.move(x + 1, y)
    return bx


@section(id='a461', title='n461 · Anesia · Pointing devices: the pointer held over a chart mark shows what it is and when; touch, keys and scrolling leave it alone',
         apps=['anesia'], topics=['pointer', 'chart'], engines=('chromium', 'webkit'))
async def s_a461(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    got = []
    for sel in ('.an-chart .an-mk', '.an-chart .an-bar', '.an-chart .an-mon'):
        loc = pg.locator(sel).last if sel.endswith('an-mon') else pg.locator(sel).first; lab = await loc.get_attribute('aria-label')
        bx = await rest(pg, loc); early = await pg.evaluate(AN); await pg.wait_for_timeout(600); a = await pg.evaluate(AN)
        got.append((sel, lab, early is None, a and a['t'] == lab, a and a['hid'] == 'true', a and a['b'] <= bx['y'] + 1 and a['l'] >= 0 and a['r'] <= 1440))
    ok('Pointing devices · after a moment over a mark, a drug dose, a gas bar or a vital, a label above it says what and when (“Dexmedetomidine 97.2 mcg IM at 1:45 PM”), the same words VoiceOver hears, and is hidden from VoiceOver (the mark showed only “97.2 mg”)',
       all(g[2] and g[3] and g[4] and g[5] for g in got), got)
    await pg.mouse.move(5, 5); await pg.wait_for_timeout(300); off = await pg.evaluate(AN)
    await rest(pg, pg.locator('.an-chart .an-mk').first); await pg.wait_for_timeout(600); on2 = await pg.evaluate(AN)
    await pg.mouse.wheel(0, 120); await pg.wait_for_timeout(250); wh = await pg.evaluate(AN)
    await rest(pg, pg.locator('.an-chart .an-mk').first); await pg.wait_for_timeout(600)
    await pg.keyboard.press('Shift'); await pg.wait_for_timeout(200); ky = await pg.evaluate(AN)
    ok('…it goes when the pointer leaves, on scrolling and on a key press', off is None and on2 is not None and wh is None and ky is None, [off, on2, wh, ky])
    await rest(pg, pg.locator('.an-chart .an-mk').first); await pg.wait_for_timeout(600)
    await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(500)
    ck = await pg.evaluate("[!!document.getElementById('anSheet'), " + AN + "]")
    ok('…a click opens the details as before, with no label left over the sheet', ck[0] and ck[1] is None, ck)
    errs += list(e); await ctx.close()
    # touch: nothing appears
    ctx, pg, e = await new_page(br, vp=(1180, 820), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    loc = pg.locator('.an-chart .an-mk').first; await loc.scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
    await loc.tap(); await pg.wait_for_timeout(700)
    tc = await pg.evaluate("[!!document.getElementById('anSheet'), !!document.getElementById('anAnno')&&document.getElementById('anAnno').classList.contains('on')]")
    ok('…on a touch screen a tap opens the details and no hover label appears', tc[0] and not tc[1], tc)
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
