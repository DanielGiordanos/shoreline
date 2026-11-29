"""Anesia — the n456 build's own checks (Nov 29 2026): HIG Steppers and Text fields (Sliders: none).
Gas' stepper went past what the record accepts; a number with stray text was refused as if empty; names and anatomical
words were open to autocorrect."""
from core import *
from helpers import *

GS = "(()=>{const w=document.querySelector('#anSheet');return {v:w.querySelector('[name=value]').value,dn:w.querySelector('[data-step=\"-1\"]').disabled,up:w.querySelector('[data-step=\"1\"]').disabled,hint:w.querySelector('[data-gnow]').innerText}})()"
async def close(pg):
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    if await pg.evaluate("(()=>{const d=document.querySelector('#anSheet [data-discard]');return !!d&&!d.hidden})()"):
        await pg.click('#anSheet [data-drop]')
    await pg.wait_for_function("!document.querySelector('#anSheet')", timeout=5000); await pg.wait_for_timeout(250)


ERR = "document.querySelector('#anShErr')?.innerText.trim()"
AT = """(sel=>{const i=document.querySelector(sel);return i?[i.getAttribute('autocorrect'),i.spellcheck,i.getAttribute('autocapitalize')]:null})"""


@section(id='a456', title='n456 · Anesia · Steppers and Text fields: Gas’ − and + stay within the record’s limits; “as a number” for stray text; names and anatomical words left as typed',
         apps=['anesia'], topics=['steppers', 'text fields'], engines=('chromium', 'webkit'))
async def s_a456(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    # Gas: isoflurane tops out at 5 %
    await pg.click('[data-act=gas]'); await pg.wait_for_selector('#anSheet [data-chips=agent]')
    await pg.click('#anSheet [data-chips=agent] [data-v=iso]'); await pg.wait_for_timeout(150)
    await pg.fill('#anSheet [name=value]', '4.9'); await pg.wait_for_timeout(100)
    a = await pg.evaluate(GS)
    await pg.click('#anSheet [data-step="1"]'); await pg.wait_for_timeout(150)
    b = await pg.evaluate(GS)
    ok('Gas · isoflurane: + steps to 5 % and then is unavailable; the hint says the range',
       not a['up'] and b['v'] == '5' and b['up'] and not b['dn'] and 'Up to 5 %' in b['hint'], [a, b])
    await pg.click('#anSheet [data-chips=agent] [data-v=o2]'); await pg.wait_for_timeout(150)
    await pg.fill('#anSheet [name=value]', '14.5'); await pg.click('#anSheet [data-step="1"]'); await pg.wait_for_timeout(150)
    c = await pg.evaluate(GS)
    await pg.fill('#anSheet [name=value]', '0.5'); await pg.click('#anSheet [data-step="-1"]'); await pg.wait_for_timeout(150)
    d = await pg.evaluate(GS)
    ok('…oxygen: + stops at 15 L/min; − stops at 0 and is then unavailable',
       c['v'] == '15' and c['up'] and 'Up to 15 L/min' in c['hint'] and d['v'] == '0' and d['dn'] and not d['up'], [c, d])
    await close(pg)
    # Give drug: stray text vs empty
    await pg.click('[data-act=dose]'); await pg.wait_for_timeout(500)
    await pg.click('#anSheet [data-pick^="rec:"]'); await pg.wait_for_timeout(150)
    await pg.fill('#anSheet [name=dose]', '1.5x'); await pg.evaluate("document.querySelector('#anSheet [data-ok]').click()"); await pg.wait_for_timeout(400)
    m1 = await pg.evaluate(ERR)
    await pg.fill('#anSheet [name=dose]', ''); await pg.evaluate("document.querySelector('#anSheet [data-ok]').click()"); await pg.wait_for_timeout(400)
    m2 = await pg.evaluate(ERR)
    ok('Give drug · “1.5x” says “Enter the dose as a number.”; empty still says “Enter the dose.”', m1 == 'Enter the dose as a number.' and m2 == 'Enter the dose.', [m1, m2])
    await close(pg)
    # Output: the same for the volume
    await pg.click('[data-act=output]'); await pg.wait_for_timeout(500)
    await pg.click('#anSheet [data-chips=kind] .an-chip >> nth=0'); await pg.fill('#anSheet [name=mL]', '12ml'); await pg.evaluate("document.querySelector('#anSheet [data-ok]').click()"); await pg.wait_for_timeout(400)
    m3 = await pg.evaluate(ERR)
    ok('Output · “12ml” says “Enter the volume as a number.”', m3 == 'Enter the volume as a number.', m3)
    await close(pg)
    # names and anatomical words
    await pg.click('[data-act=airway]'); await pg.wait_for_timeout(400); await pg.click('#anSheet [data-chips=kind] [data-v=iv]'); await pg.wait_for_timeout(100)
    sz = await pg.evaluate(AT + "('#dvS')"); st = await pg.evaluate(AT + "('#dvP')")
    await close(pg)
    await pg.click('[data-steam]'); await pg.wait_for_selector('#anSheet .an-team'); tm = await pg.evaluate(AT + "('#tmN')")
    ok('Airway & lines’ Size and Site, and Team’s Name, are left as typed (no autocorrect, no spelling underline); Name starts with capitals',
       sz == ['off', False, None] and st == ['off', False, None] and tm == ['off', False, 'words'], [sz, st, tm])
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
