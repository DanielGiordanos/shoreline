"""Anesia — the n453 build's own checks (Nov 28 2026): HIG Sheets and Scroll views (Windows: following).
With a sheet or popover open, a scroll over it still scrolled the record behind; the page now stays still until it closes."""
from core import *
from helpers import *

ST = "(()=>{const f=document.querySelector('#anSheet form');return {y:Math.round(scrollY),open:!!document.querySelector('#anSheet'),lock:getComputedStyle(document.documentElement).overflowY,fs:f?Math.round(f.scrollTop):null,fob:f?getComputedStyle(f).overscrollBehaviorY:null}})()"
MID = "(()=>{const r=document.querySelector('#anSheet .an-sheet').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()"


@section(id='a453', title='n453 · Anesia · Sheets and Scroll views: the record behind a sheet or popover stays still while it is open; the sheet scrolls on its own',
         apps=['anesia'], topics=['sheets', 'scroll'], engines=('chromium', 'webkit'))
async def s_a453(br):
    errs = []
    # Mac: Event sheet over a record scrolled part way down
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.evaluate('window.scrollTo(0,300)'); await pg.wait_for_timeout(200)
    y0 = await pg.evaluate('Math.round(scrollY)')
    await pg.click('.an-tools [data-act=event]'); await pg.wait_for_timeout(600)
    mx, my = await pg.evaluate(MID)
    await pg.mouse.move(mx, my); await pg.mouse.wheel(0, 2500); await pg.wait_for_timeout(500)
    a = await pg.evaluate(ST)
    ok('Mac, Event sheet open: a scroll over it leaves the record behind where it was',
          a['open'] and a['y'] == y0 and a['lock'] == 'hidden', f'before {y0}, {a}')
    await pg.click('#anSheet [data-x]'); await pg.wait_for_timeout(500)
    b = await pg.evaluate(ST)
    await pg.mouse.move(720, 450); await pg.mouse.wheel(0, 400); await pg.wait_for_timeout(500)
    y2 = await pg.evaluate('Math.round(scrollY)')
    ok('Cancel: the record is where it was and scrolls again',
          not b['open'] and b['y'] == y0 and b['lock'] != 'hidden' and y2 > y0, f'{b}, after a scroll {y2}')
    # popover beside an event mark: it stays with its mark
    await pg.evaluate('window.scrollTo(0,0)'); await pg.wait_for_timeout(200)
    await pg.evaluate('window.scrollBy(0,420)'); await pg.wait_for_timeout(300)
    mk = pg.locator('.an-chart .an-mk.ev').first
    await mk.click(); await pg.wait_for_timeout(600)
    pop = await pg.evaluate("!!document.querySelector('#anSheet.pop')")
    m0 = await mk.evaluate('e=>Math.round(e.getBoundingClientRect().top)')
    y0 = await pg.evaluate('Math.round(scrollY)')
    mx, my = await pg.evaluate(MID)
    await pg.mouse.move(mx, my); await pg.mouse.wheel(0, 1500); await pg.wait_for_timeout(500)
    m1 = await mk.evaluate('e=>Math.round(e.getBoundingClientRect().top)')
    c = await pg.evaluate(ST)
    ok('Popover open: a scroll over it leaves its mark where it was, beside it',
          pop and c['open'] and c['y'] == y0 and m1 == m0, f'pop {pop}, mark {m0}→{m1}, {c}, was {y0}')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    d = await pg.evaluate(ST)
    ok('Esc: the popover closes and the page is free again', not d['open'] and d['lock'] != 'hidden', str(d))
    errs += list(e); await ctx.close()
    # a short window: the sheet scrolls on its own, the page doesn't
    ctx, pg, e = await new_page(br, vp=(1280, 520))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.evaluate('window.scrollTo(0,200)'); await pg.wait_for_timeout(200)
    y0 = await pg.evaluate('Math.round(scrollY)')
    await pg.click('.an-tools [data-act=event]'); await pg.wait_for_timeout(600)
    mx, my = await pg.evaluate(MID)
    await pg.mouse.move(mx, my)
    for _ in range(6): await pg.mouse.wheel(0, 600); await pg.wait_for_timeout(120)
    await pg.wait_for_timeout(400)
    f = await pg.evaluate(ST)
    ok('Short window: the Event sheet scrolls to its end and the record behind stays put',
          f['fs'] and f['fs'] > 0 and f['y'] == y0 and f['fob'] == 'contain', f'{f}, was {y0}')
    errs += list(e); await ctx.close()
    # iPhone: the same, set while the sheet is open and cleared when it closes
    ctx, pg, e = await new_page(br, vp=(390, 844), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.click('.an-tools [data-act=event]'); await pg.wait_for_timeout(700)
    g = await pg.evaluate(ST)
    await pg.click('#anSheet [data-x]'); await pg.wait_for_timeout(600)
    h = await pg.evaluate(ST)
    ok('iPhone: the page holds still under the Event sheet, and is free once it closes',
          g['open'] and g['lock'] == 'hidden' and g['fob'] == 'contain' and not h['open'] and h['lock'] != 'hidden', f'{g} / {h}')
    errs += list(e); await ctx.close()
    ok('No page errors', not errs, '; '.join(errs[:3]))
