"""n527 · Directory against the HIG: Sliders, Steppers, Text fields."""
from core import *
from helpers import *

U527 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'

FONTS = """(sel)=>[...document.querySelectorAll(sel)].filter(i=>i.getClientRects().length&&!/^(checkbox|radio|file|range)$/.test(i.type||'')).map(i=>[(i.id||i.className||i.tagName).slice(0,24), parseFloat(getComputedStyle(i).fontSize)]).filter(x=>x[1]<16)"""


async def dir527(br, vp, touch=False, dark=True):
    ctx, pg, errs = await new_page(br, user=U527, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t527', title='n527 · Directory: on touch every field is 16 pt so iPhone doesn’t zoom, and a field being edited has a Clear button; while editing a card the email has its own line and fits; a field whose text is cut shows it all on hover; no sliders, and the zoom stepper shows its level',
         apps=['directory'], topics=['text-fields', 'steppers', 'sliders'], engines=('chromium', 'webkit'))
async def s_t527(br):
    # ── Mac ──
    ctx, pg, errs = await dir527(br, (1440, 900))
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(500)
    st = await pg.evaluate("""(()=>{const f=[...document.querySelectorAll('.edit-field[data-field=email]')].filter(i=>i.getClientRects().length);
      return [f.length, f.filter(i=>i.value&&i.scrollWidth>i.clientWidth+1).length, Math.round(Math.min(...f.map(i=>i.getBoundingClientRect().width)))]})()""")
    ok('Mac, editing: every card’s email fits its field (it has its own line)', st[0] > 20 and st[1] == 0 and st[2] >= 200, st)
    ph = await pg.evaluate("[...new Set([...document.querySelectorAll('.edit-field[data-field=email]')].map(i=>i.placeholder))]")
    ok('an empty email field says what goes in it (“Email”)', ph == ['Email'], ph)
    ok('Mac: no Clear buttons in fields (a touch control)', await pg.evaluate("![...document.querySelectorAll('.n527-clr')].some(b=>b.getClientRects().length)"), None)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(700)
    await pg.fill('#f-firstName', 'Maximiliana Alexandrina Christabel'); await pg.wait_for_timeout(100)
    await pg.hover('#f-firstName'); await pg.wait_for_timeout(200)
    t1 = await pg.evaluate("document.getElementById('f-firstName').title")
    ok('a field whose text is cut shows all of it on hover (an expansion tooltip)', t1 == 'Maximiliana Alexandrina Christabel', t1)
    await pg.fill('#f-firstName', 'Ana'); await pg.hover('#f-lastName'); await pg.hover('#f-firstName'); await pg.wait_for_timeout(200)
    t2 = await pg.evaluate("document.getElementById('f-firstName').title")
    ok('and none once it fits', t2 == '', t2)
    await pg.evaluate("setView&&setView('org')")
    ok('no sliders in Directory', await pg.evaluate("!document.querySelector('input[type=range],[role=slider]')"), None)
    ok('no page errors (Mac)', not errs, errs)
    await ctx.close()

    # Organization's zoom is a stepper whose value is shown
    ctx, pg, errs = await dir527(br, (1440, 900))
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(800)
    z = await pg.evaluate("(()=>{const g=document.querySelector('.n520-zoom'); const b=[...g.children]; return [b[0].getAttribute('aria-label'), b[1].textContent.trim(), b[2].getAttribute('aria-label')]})()")
    ok('Organization’s zoom stepper shows its level between − and +', z[0] == 'Zoom out' and z[1].endswith('%') and z[2] == 'Zoom in', z)
    await ctx.close()

    # ── iPhone (touch) ──
    ctx, pg, errs = await dir527(br, (390, 844), touch=True)
    small = await pg.evaluate(FONTS, '#searchInput')
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(500)
    small += await pg.evaluate(FONTS, '.edit-field')
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(800)
    small += await pg.evaluate(FONTS, '#addModalOverlay input, #addModalOverlay select, #addModalOverlay textarea')
    ok('iPhone: search, card fields and Add team member’s fields are all 16 pt or more (no zoom when tapped)', small == [], small[:6])
    ok('iPhone: no Clear button in an empty field', await pg.evaluate("![...document.querySelectorAll('#addModalOverlay .n527-clr')].some(b=>b.getClientRects().length)"), None)
    await pg.tap('#f-title'); await pg.keyboard.type('Veterinary Technician'); await pg.wait_for_timeout(300)
    c = await pg.evaluate("""(()=>{const i=document.getElementById('f-title'), b=i.parentNode.querySelector('.n527-clr'); if(!b||!b.getClientRects().length) return null; const r=b.getBoundingClientRect(), f=i.getBoundingClientRect();
      return [b.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height), r.right<=f.right+1 && r.left>f.left+f.width/2, b.tabIndex]})()""")
    ok('iPhone: the field being edited has a Clear button at its trailing end, 44 pt, “Clear job title”', c and c[0] == 'Clear job title' and c[1] >= 44 and c[2] >= 44 and c[3] and c[4] == -1, c)
    await pg.tap('#f-title + .n527-clr, .n527-wrap:has(#f-title) .n527-clr'); await pg.wait_for_timeout(300)
    st = await pg.evaluate("(()=>{const i=document.getElementById('f-title'); const b=i.parentNode.querySelector('.n527-clr'); return [i.value, document.activeElement===i, !b||b.hidden]})()")
    ok('tapping it empties the field, keeps the keyboard there, and the button goes', st == ['', True, True], st)
    await pg.tap('#f-reportsTo'); await pg.keyboard.type('Galano'); await pg.wait_for_timeout(300)
    c2 = await pg.evaluate("(()=>{const i=document.getElementById('f-reportsTo'), b=i.parentNode.querySelector('.n527-clr'); return b&&b.getClientRects().length?b.getAttribute('aria-label'):null})()")
    ok('a combo box being edited has one too (“Clear reports to”)', c2 == 'Clear reports to', c2)
    await pg.evaluate("document.getElementById('f-email').focus()"); await pg.wait_for_timeout(300)
    gone = await pg.evaluate("(()=>{const i=document.getElementById('f-reportsTo'), b=i.parentNode.querySelector('.n527-clr'); return !b||!b.getClientRects().length})()")
    ok('leaving the field puts its Clear button away', gone, None)
    ok('no page errors (iPhone)', not errs, errs)
    await ctx.close()

    # iPhone: the profile's editors and Report a problem
    ctx, pg, errs = await dir527(br, (390, 844), touch=True)
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture).id")
    await pg.evaluate(f"enterDirEdit(); openDrawer({pid})"); await pg.wait_for_timeout(900)
    small = await pg.evaluate(FONTS, '#drawer input, #drawer select, #drawer textarea')
    await pg.evaluate(f"closeDrawer(); openReport({pid})"); await pg.wait_for_timeout(900)
    small += await pg.evaluate(FONTS, '#reportScrim input, #reportScrim select, #reportScrim textarea')
    ok('iPhone: the profile’s editors and Report a problem are 16 pt or more', small == [], small[:6])
    ok('no page errors (iPhone, profile and report)', not errs, errs)
    await ctx.close()
