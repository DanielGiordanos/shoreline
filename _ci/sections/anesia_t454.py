"""Anesia — the n454 build's own checks (Nov 28 2026): HIG Combo boxes (Color wells: none; Digit entry views: tvOS only).
Fields usually filled with one of a few known values were blank boxes; they now offer the likely values and still take anything typed."""
from core import *
from helpers import *

DL = """(sel=>{const i=document.querySelector(sel);if(!i)return null;const l=i.list;return {list:i.getAttribute('list'),opts:l?[...l.options].map(o=>o.value):[],ph:i.placeholder,val:i.value}})"""


@section(id='a454', title='n454 · Anesia · Combo boxes: Site, Taking over, Team’s name and a strike-through’s reason offer the likely values and still take anything typed',
         apps=['anesia'], topics=['combo boxes', 'sheets'], engines=('chromium', 'webkit'))
async def s_a454(br):
    errs = []
    ctx, pg, e = await new_page(br, vp=(1440, 900))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(900)
    # Airway & lines: the site's choices follow the kind
    await pg.click('[data-act=airway]'); await pg.wait_for_selector('#anSheet [data-chips=kind]')
    await pg.click('#anSheet [data-chips=kind] [data-v=iv]'); iv = await pg.evaluate(DL + "('#dvP')")
    await pg.click('#anSheet [data-chips=kind] [data-v=art]'); art = await pg.evaluate(DL + "('#dvP')")
    await pg.click('#anSheet [data-chips=kind] [data-v=urinary]'); ur = await pg.evaluate(DL + "('#dvP')")
    ok('Airway & lines · Site: an IV catheter offers venous sites, an arterial line arterial ones (its example no longer a vein), other kinds none; nothing filled in',
       iv and 'Left cephalic' in iv['opts'] and iv['ph'] == 'Left cephalic' and not iv['val']
       and art and 'Left dorsal pedal' in art['opts'] and 'Left cephalic' not in art['opts'] and art['ph'] == 'Left dorsal pedal'
       and ur and not ur['list'] and not ur['opts'], [iv, art, ur])
    await pg.click('#anSheet [data-chips=kind] [data-v=art]')
    await pg.fill('#anSheet [name=size]', '22 G'); await pg.fill('#dvP', 'Right metatarsal'); await pg.click('#anSheet [data-ok]'); await pg.wait_for_timeout(400)
    d = await store(pg, 'an_train1')
    dv = [x for x in d.get('devices', []) if x.get('kind') == 'art']
    ok('…a site that isn’t in the list is kept as typed', dv and dv[-1].get('site') == 'Right metatarsal', dv)
    # Team: Add someone offers you and the people on this record
    await pg.click('[data-steam]'); await pg.wait_for_selector('#anSheet .an-team')
    tm = await pg.evaluate(DL + "('#tmN')")
    await pg.fill('#anSheet [name=name]', 'Technician C'); await pg.click('#anSheet [data-chips=role] [data-v=technician]'); await pg.click('#anSheet [data-ok]'); await pg.wait_for_timeout(400)
    ok('Team · Name: offers you and the people already on the record', tm and tm['list'] and 'Resident A' in tm['opts'] and len(tm['opts']) >= 2, tm)
    # Hand off: the same people, not the one handing off; empty means nobody
    await pg.click('[data-steam]'); await pg.click('#anSheet [data-hand]'); await pg.wait_for_timeout(300)
    ho = await pg.evaluate(DL + "('#hoN')")
    ok('Hand off · Taking over: offers you and the record’s people, not Technician C; left empty', ho and 'Resident A' in ho['opts'] and 'Technician C' not in ho['opts'] and not ho['val'], ho)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    # Strike through: the usual reasons
    await pg.click('.an-mon >> nth=0'); await pg.wait_for_selector('#anSheet [data-void]'); await pg.click('[data-void]'); await pg.wait_for_timeout(300)
    vr = await pg.evaluate(DL + "('#vR')")
    ok('Strike through · Reason: offers the usual reasons, nothing chosen for you',
       vr and vr['opts'] == ['Charted on the wrong case', 'Charted twice', 'Wrong time', 'Wrong amount'] and not vr['val'], vr)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    errs += list(e); await ctx.close()
    ok('no page errors', not errs, errs)
