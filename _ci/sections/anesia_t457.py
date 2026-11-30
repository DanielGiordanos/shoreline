"""Anesia — the n457 build's own checks (Nov 29 2026): HIG Virtual keyboards and Toggles (Activity rings: none).
Return said Done in every field and did the sheet's action from the first; the touch keyboard covered the sheet's lower
part; Totals' button showed it was on by colour alone."""
from core import *
from helpers import *

A = "[document.activeElement.id, document.activeElement.getAttribute('enterkeyhint'), !!document.querySelector('#anSheet')]"
BOX = """(()=>{const r=e=>{const b=e.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom)]};const w=document.querySelector('#anSheet');return {s:r(w.querySelector('.an-sheet')),f:r(document.activeElement),h:r(w.querySelector('.an-sh'))}})()"""
async def close(pg):
    if not await pg.evaluate("!!document.querySelector('#anSheet')"): return
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    if await pg.evaluate("(()=>{const d=document.querySelector('#anSheet [data-discard]');return !!d&&!d.hidden})()"):
        await pg.click('#anSheet [data-drop]')
    await pg.wait_for_timeout(400)


BG = "getComputedStyle(document.querySelector('#anInsp')).backgroundImage"


@section(id='a457', title='n457 · Anesia · Virtual keyboards and Toggles: Return says Next and moves on until the last field; a sheet stays above the touch keyboard; Totals is filled when on',
         apps=['anesia'], topics=['virtual keyboards', 'toggles'], engines=('chromium', 'webkit'))
async def s_a457(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.click('[data-act=airway]'); await pg.wait_for_selector('#anSheet [data-chips=kind]')
    await pg.click('#anSheet [data-chips=kind] [data-v=iv]'); await pg.wait_for_timeout(150)
    await pg.focus('#dvS'); s0 = await pg.evaluate(A)
    await pg.keyboard.type('20 G'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200); s1 = await pg.evaluate(A)
    await pg.keyboard.type('Left cephalic'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200); s2 = await pg.evaluate(A)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500); s3 = await pg.evaluate(A)
    d = await store(pg, 'an_train1'); dv = [x for x in d.get('devices', []) if x.get('kind') == 'iv']
    ok('Airway & lines · Size and Site say Next and Return moves on (it added the line from Size); Note says Done and adds it, with Size and Site',
       s0 == ['dvS', 'next', True] and s1 == ['dvP', 'next', True] and s2 == ['dvN', 'done', True] and not s3[2]
       and dv and dv[-1].get('size') == '20 G' and dv[-1].get('site') == 'Left cephalic', [s0, s1, s2, s3, dv[-1:] if dv else None])
    await close(pg)
    await pg.click('[data-act=output]'); await pg.wait_for_timeout(500)
    await pg.focus('#anSheet [name=mL]'); o1 = await pg.evaluate(A)
    await pg.focus('#anSheet [name=note]'); o2 = await pg.evaluate(A)
    await close(pg)
    await pg.click('[data-act=dose]'); await pg.wait_for_timeout(500); await pg.click('#anSheet [data-pick^="rec:"]'); await pg.wait_for_timeout(150)
    await pg.focus('#anSheet [name=dose]'); g1 = await pg.evaluate(A)
    await close(pg)
    ok('…Output’s Volume says Next (Note follows), Note says Done; Give drug’s Dose, the last field, says Done',
       o1[1] == 'next' and o2[1] == 'done' and g1[1] == 'done', [o1, o2, g1])
    # Totals: filled when on, in dark and in light
    off_d = await pg.evaluate(BG); await pg.click('#anInsp'); await pg.mouse.move(5, 5); await pg.wait_for_timeout(500); on_d = await pg.evaluate(BG)
    await pg.evaluate("document.body.classList.remove('dark')"); await pg.wait_for_timeout(200); on_l = await pg.evaluate(BG)
    await pg.click('#anInsp'); await pg.mouse.move(5, 5); await pg.wait_for_timeout(400); off_l = await pg.evaluate(BG)
    ok('Toggles · Totals and history’s button is filled when on (it was outlined, and white in light mode), and not when off',
       '56, 189, 210' in on_d and '56, 189, 210' in on_l and '56, 189, 210' not in off_d and '56, 189, 210' not in off_l, [off_d, on_d, off_l, on_l])
    errs += list(e); await ctx.close()
    # iPhone: the sheet stays above the keyboard
    ctx, pg, e = await new_page(br, vp=(390, 844), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.click('.an-tools [data-act=dose]'); await pg.wait_for_selector('#anSheet [data-pick^="rec:"]'); await pg.wait_for_timeout(600)
    await pg.click('#anSheet [data-pick^="rec:"]'); await pg.focus('#anSheet [name=dose]'); await pg.wait_for_timeout(200)
    b0 = await pg.evaluate(BOX)
    await pg.evaluate("window.__vv=window.anVisibleViewport; window.anVisibleViewport=()=>({top:0,height:508}); window.dispatchEvent(new Event('resize'))"); await pg.wait_for_timeout(300)
    b1 = await pg.evaluate(BOX)
    await pg.evaluate("window.anVisibleViewport=window.__vv; window.dispatchEvent(new Event('resize'))"); await pg.wait_for_timeout(300)
    b2 = await pg.evaluate(BOX)
    ok('Virtual keyboards · on an iPhone, with 336 pt of keyboard, Give drug’s sheet ends where the keyboard starts, its header and the dose being typed in view; it goes back after',
       b0['s'][1] > 800 and b1['s'][1] <= 508 and b1['h'][0] >= 0 and 0 <= b1['f'][0] and b1['f'][1] <= 508 and abs(b2['s'][1] - b0['s'][1]) <= 1, [b0, b1, b2])
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
