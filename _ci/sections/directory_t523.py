"""n523 · Directory against the HIG: Page controls, Panels, Popovers."""
from core import *
from helpers import *

U523 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEPT = 'details.dept-menu:not(.lang-menu)'
LANG = 'details.lang-menu'


async def dir523(br, vp, touch=False, dark=True):
    ctx, pg, errs = await new_page(br, user=U523, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


GEO = """(sel)=>{const d=document.querySelector(sel), s=d.querySelector('summary'), p=d.querySelector('.dept-menu-popover');
  const a=s.getBoundingClientRect(), r=p.getBoundingClientRect(), tb=document.getElementById('viewSeg'), t=tb&&getComputedStyle(tb).position==='fixed'&&tb.getClientRects().length?tb.getBoundingClientRect():null;
  const nav=document.querySelector('.topnav'), n=nav?nav.getBoundingClientRect():null;
  const rows=[...p.querySelectorAll('[role=menuitemradio],[role=menuitem]')].filter(e=>e.offsetHeight>0);
  const cut=rows.find(e=>{const q=e.getBoundingClientRect(); return q.bottom>r.bottom-1;});
  const cq=cut?cut.getBoundingClientRect():null;
  return {open:d.open, sumTop:a.top, sumBottom:a.bottom, top:r.top, bottom:r.bottom, vh:innerHeight, tabTop:t?t.top:null, navBottom:n?n.bottom:null,
    scrolls:p.scrollHeight>p.clientHeight+1, oy:getComputedStyle(p).overflowY, cutMid:cq?(cq.top+cq.height/2)-r.bottom:null, n:rows.length}}"""


async def opn(pg, sel):
    s = await pg.query_selector(sel + '>summary'); bb = await s.bounding_box()
    await pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(450)
    return await pg.evaluate(GEO, sel)


async def last_reachable(pg, sel, label):
    """scroll the list to its end: the last item shows inside the menu and is what a tap there hits"""
    return await pg.evaluate("""([sel,label])=>{const p=document.querySelector(sel+' .dept-menu-popover'); p.scrollTop=p.scrollHeight;
      const it=[...p.querySelectorAll('[role=menuitemradio]')].find(e=>e.textContent.trim().startsWith(label)); if(!it) return 'missing';
      const r=it.getBoundingClientRect(), q=p.getBoundingClientRect(); if(r.top<q.top-1||r.bottom>q.bottom+1) return 'outside';
      const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return e&&it.contains(e)?'ok':'covered'}""", [sel, label])


@section(id='t523', title='n523 · Directory: Departments and Languages open in the space the screen has (above the iPhone tab bar, inside a short window, above the button when there is more room there), scroll inside, end half way through a row, and keep clear of their button',
         apps=['directory'], topics=['popovers', 'menus', 'layout'], engines=('chromium', 'webkit'))
async def s_t523(br):
    # iPhone: the tab bar is at the bottom
    ctx, pg, errs = await dir523(br, (390, 844), touch=True)
    g = await opn(pg, DEPT)
    ok('iPhone: Departments opens', g['open'], g)
    ok('iPhone: it ends above the tab bar, on screen', g['tabTop'] is not None and g['bottom'] <= g['tabTop'] - 4 and g['bottom'] <= g['vh'], g)
    ok('iPhone: it keeps clear of its button (no overlap)', g['top'] >= g['sumBottom'] + 4, g)
    ok('iPhone: the list scrolls inside the menu', g['scrolls'] and g['oy'] == 'auto', g)
    ok('iPhone: the list ends half way through a row, so it reads as one that scrolls', g['cutMid'] is not None and abs(g['cutMid']) <= 3, g)
    ok('iPhone: Administration, the last item, can be reached and tapped', await last_reachable(pg, DEPT, 'Administration') == 'ok', None)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    gl = await opn(pg, LANG)
    ok('iPhone: Languages fits whole, below its button, without scrolling', gl['open'] and not gl['scrolls'] and gl['top'] >= gl['sumBottom'] + 4 and gl['bottom'] <= gl['tabTop'] - 4, gl)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    # the chosen item is in view when the menu opens
    await pg.evaluate("setFilter('Administration', document.querySelector('.dept-menu-popover .chip[data-filter=\"Administration\"]'))"); await pg.wait_for_timeout(400)
    await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(300)
    await opn(pg, DEPT)
    vis = await pg.evaluate("""(()=>{const p=document.querySelector('details.dept-menu:not(.lang-menu) .dept-menu-popover'), c=p.querySelector('[aria-checked="true"]'); const r=c.getBoundingClientRect(), q=p.getBoundingClientRect(); return [c.textContent.trim(), r.top>=q.top-1&&r.bottom<=q.bottom+1]})()""")
    ok('iPhone: the chosen department (Administration, at the end) is scrolled into view when the menu opens', vis == ['Administration', True], vis)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    # an Undo message at the bottom: the menu stops above it
    await pg.evaluate("showToast('Removed',{action:'Undo',run:function(){}})"); await pg.wait_for_timeout(500)
    g = await opn(pg, DEPT)
    tt = await pg.evaluate("(()=>{const t=document.getElementById('toast'); return t.classList.contains('show')?t.getBoundingClientRect().top:null})()")
    ok('iPhone: with an Undo message showing, the menu ends above it (nothing drawn over the menu)', tt is None or g['bottom'] <= tt - 4, (g, tt))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    # the window changes size while the menu is open: it fits again
    g = await opn(pg, DEPT)
    await pg.set_viewport_size({'width': 390, 'height': 700}); await pg.wait_for_timeout(500)
    g2 = await pg.evaluate(GEO, DEPT)
    ok('iPhone: when the screen gets shorter with the menu open, it fits again', g2['open'] and g2['bottom'] <= g2['vh'] and (g2['tabTop'] is None or g2['bottom'] <= g2['tabTop'] - 4), g2)
    await ctx.close()

    # iPhone SE: a short screen
    ctx, pg, errs = await dir523(br, (375, 667), touch=True, dark=False)
    g = await opn(pg, DEPT)
    ok('iPhone SE, light: Departments stays on screen and above the tab bar', g['bottom'] <= g['tabTop'] - 4 and g['top'] >= (g['navBottom'] or 0), g)
    ok('iPhone SE: it shows at least three rows and scrolls', g['bottom'] - g['top'] >= 132 and g['scrolls'], g)
    ok('iPhone SE: the last item can be reached', await last_reachable(pg, DEPT, 'Administration') == 'ok', None)
    await ctx.close()

    # Mac: a short window and a tall one
    ctx, pg, errs = await dir523(br, (1280, 600))
    g = await opn(pg, DEPT)
    ok('Mac, a window 600 tall: Departments ends inside the window, below its button', g['bottom'] <= g['vh'] - 4 and g['top'] >= g['sumBottom'] + 4, g)
    ok('Mac, short window: the list scrolls inside and ends half way through a row', g['scrolls'] and g['cutMid'] is not None and abs(g['cutMid']) <= 3, g)
    ok('Mac, short window: the last item can be reached', await last_reachable(pg, DEPT, 'Administration') == 'ok', None)
    # the keyboard reaches the last item: End moves there and it shows
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.focus(DEPT + '>summary'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(300); await pg.keyboard.press('End'); await pg.wait_for_timeout(300)
    kv = await pg.evaluate("""(()=>{const a=document.activeElement, p=a.closest('.dept-menu-popover'); if(!p) return null; const r=a.getBoundingClientRect(), q=p.getBoundingClientRect(); return [a.textContent.trim(), r.bottom<=q.bottom+1&&r.top>=q.top-1]})()""")
    ok('Mac, short window: End moves to Administration and scrolls it into view', kv == ['Administration', True], kv)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    # a very short window (the button near its bottom): the menu opens above it, under the top bar
    await pg.set_viewport_size({'width': 1280, 'height': 380}); await pg.wait_for_timeout(500)
    g = await opn(pg, DEPT)
    nav = await pg.evaluate("Math.max(0,...[...document.querySelectorAll('.topnav,.apple-search-wrap .fs-search.n521-stuck')].map(e=>e.getBoundingClientRect().bottom).filter(b=>b>0))")
    ok('Mac, a window 380 tall: with more room above the button, the menu opens above it', g['sumTop'] > 200 and g['bottom'] <= g['sumTop'] - 4, g)
    ok('Mac: opened above, it stays below the top bar and the search field, and scrolls inside', g['top'] >= nav and g['scrolls'], (g, nav))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await ctx.close()

    ctx, pg, errs = await dir523(br, (1440, 900))
    g = await opn(pg, DEPT)
    ok('Mac 1440 × 900: Departments fits whole, below its button, without scrolling', not g['scrolls'] and g['top'] >= g['sumBottom'] + 4 and g['bottom'] <= g['vh'], g)
    # one at a time, one click to move to the other menu (n518, kept)
    s = await pg.query_selector(LANG + '>summary'); bb = await s.bounding_box()
    await pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
    st = await pg.evaluate("[document.querySelector('details.dept-menu:not(.lang-menu)').open, document.querySelector('details.lang-menu').open]")
    ok('Mac: one click moves from Departments to Languages; one menu at a time', st == [False, True], st)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('no page errors', not errs, errs)
    await ctx.close()
