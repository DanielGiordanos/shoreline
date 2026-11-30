"""Anesia — the n460 build's own checks (Nov 29 2026): HIG Focus and selection (Gestures, Keyboards: nothing to change).
A redraw (another computer's reading, a save) dropped focus to the page on most of a record's controls; Vitals now
and Emergency showed focus as a faint glow instead of the ring."""
from core import *
from helpers import *

REMOTE = """(op=>{const A=window.Anesia,k='anesia_records/an_train1';
  const d=JSON.parse(JSON.stringify(A.apply(window.__fs[k],op,{by:'Supervisor B',at:window.__anNow()})));return firebase.firestore().doc(k).set(d)})"""
NOTE = "{type:'event',kind:'note',note:'From another computer %d',eid:'e_t460_%d'}"
WHO = """(()=>{const a=document.activeElement;if(!a||a===document.body)return 'BODY';
  return (a.getAttribute('aria-label')||a.innerText||a.className).replace(/\\s+/g,' ').replace(/\\d+ minutes? ago/,'').slice(0,60)})()"""
CTRLS = """[...document.querySelectorAll('#anApp button:not([disabled]),#anApp a[href],#anApp [tabindex="0"]')].filter(x=>x.tabIndex>=0&&x.getClientRects().length)"""


@section(id='a460', title='n460 · Anesia · Focus and selection: focus stays on the same control when another computer’s change redraws the record, moves to the next one if it’s gone, and comes back after a sheet; Vitals now and Emergency show the focus ring',
         apps=['anesia'], topics=['focus', 'keyboard'], engines=('chromium', 'webkit'))
async def s_a460(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.keyboard.press('Tab')
    picks = ['.an-back', '[data-sum]', '.an-tile[data-vk=spo2]', '.an-tile[data-vk=temp]', '[data-zoom="10"]', '.an-abx', 'button.an-nrow[data-gas]', '.an-chart']
    res = []
    for i, sel in enumerate(picks):
        if await pg.locator(sel).count() == 0: res.append((sel, 'missing')); continue
        await pg.locator(sel).first.focus(); await pg.wait_for_timeout(100)
        b0 = await pg.evaluate(WHO)
        await pg.evaluate(REMOTE + '(' + NOTE % (i, i) + ')'); await pg.wait_for_timeout(500)
        b1 = await pg.evaluate(WHO)
        res.append((sel, b0 == b1 and b1 != 'BODY', b0, b1))
    # chart marks: the same reading, not the first one at that time
    marks = await pg.evaluate("[...document.querySelectorAll('.an-chart .an-mon[data-entry]')].map(b=>b.getAttribute('aria-label'))")
    m3 = pg.locator('.an-chart .an-mon[data-entry]').nth(3); await m3.focus(); b0 = await pg.evaluate(WHO)
    await pg.evaluate(REMOTE + '(' + NOTE % (20, 20) + ')'); await pg.wait_for_timeout(500)
    b1 = await pg.evaluate(WHO); res.append(('4th chart mark', b0 == b1, b0, b1))
    ok('Focus and selection · when another computer charts, focus stays on the same control: Records, the summary chips, the vitals tiles, 5 / 10 / 15 min, the antibiotic and gas rows, the chart and its marks (it fell to the page, or onto the first mark at that time)',
       all(r[1] is True for r in res) and len(marks) > 3, res)
    # the focused control goes away while moving by keyboard: focus goes to the control now in its place
    await pg.locator('.an-tile[data-vk=hr]').focus(); await pg.wait_for_timeout(100)
    ti = await pg.evaluate(CTRLS + ".indexOf(document.activeElement)")
    await pg.evaluate("""(()=>{const k='anesia_records/an_train1',d=JSON.parse(JSON.stringify(window.__fs[k]));d.status='signed';d.signed={at:window.__anNow(),by:'Supervisor B'};return firebase.firestore().doc(k).set(d)})()""")
    await pg.wait_for_timeout(700)
    gone = await pg.evaluate("[document.activeElement!==document.body, " + CTRLS + ".indexOf(document.activeElement), !!document.activeElement.closest('#anApp')]")
    ok('…if that control goes (here, the record is signed on another computer), focus moves to the control now in its place, not to the top of the page',
       gone[0] and gone[2] and gone[1] >= 0 and abs(gone[1] - ti) <= 2, [ti, gone])
    errs += list(e); await ctx.close()

    # back from a sheet opened from a tile
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    await pg.keyboard.press('Tab')
    await pg.locator('[data-sum]').nth(2).focus(); w0 = await pg.evaluate(WHO)
    await pg.keyboard.press('Enter'); await pg.wait_for_selector('#anSheet'); await pg.wait_for_timeout(400)
    await pg.evaluate(REMOTE + '(' + NOTE % (30, 30) + ')'); await pg.wait_for_timeout(500)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
    if await pg.locator('#anSheet [data-discard]:not([hidden])').count(): await pg.click('#anSheet [data-discard] [data-drop], #anSheet [data-discard] .danger')
    await pg.wait_for_timeout(300)
    w1 = await pg.evaluate(WHO)
    ok('…closing a sheet after the record was redrawn behind it puts focus back on the chip that opened it', w0 == w1 and w1 != 'BODY', [w0, w1])
    # the ring
    ring = []
    for scheme in ('dark', 'light'):
        await pg.emulate_media(color_scheme=scheme); await pg.wait_for_timeout(200)
        for sel in ('[data-act=vitals]', '#anEmer', '[data-act=dose]'):
            await pg.focus(sel); await pg.wait_for_timeout(250)
            ring.append(await pg.evaluate("(s=>{const c=getComputedStyle(document.querySelector(s));return [c.outlineStyle,parseFloat(c.outlineWidth),c.outlineColor]})", sel))
    ok('…Vitals now and Emergency show the same 2 pt focus ring as the other tools, in dark and light (they had a faint 10–22 % glow and no outline)',
       all(r[0] == 'solid' and r[1] >= 2 for r in ring) and ring[0][2] == ring[2][2] and ring[3][2] == ring[5][2], ring)
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
