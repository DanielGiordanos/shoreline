"""n614 · Grid against the HIG: Column views, Disclosure controls, Labels (round 15 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
LIST2 = """(function(){ window.__fs['grid_config/recipients']={list:[{email:'lead.a@vca.com',services:['ER']},{email:'lead.b@vca.com',services:['ER','ICU']}]}; })();"""
STATE = """(()=>{ const b=document.querySelector('[data-disc=recip]'), body=document.getElementById('rp-recip-body'), sum=document.querySelector('#rp .rp-sum');
  return {exp:b.getAttribute('aria-expanded'), ctl:b.getAttribute('aria-controls'), name:b.textContent.trim(), body:!body.hidden, sum: sum && !sum.hidden ? sum.textContent : null,
    tri:getComputedStyle(b.querySelector('.rp-tri')).transform, h:Math.round(document.getElementById('rp-forms').getBoundingClientRect().height)}; })()"""


async def report(br, seed_list, vp=(1440, 900), touch=False):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=False, seed=False, touch=touch)
    await ctx.add_init_script(SEED600)
    if seed_list: await ctx.add_init_script(LIST2)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(500)
    return ctx, pg, errs


@section(id='t614', title='n614 · Grid: Column views, Disclosure controls, Labels ("Who gets the report" is a disclosure, closed with a one-line summary unless it needs attention; Change opens it; no "Earlier weeks" heading over nothing)',
         apps=['grid'], topics=['disclosure', 'labels', 'hig'], engines=('chromium', 'webkit'))
async def s_t614(br):
    # ── a saved list: closed, with its summary ──
    ctx, pg, errs = await report(br, True)
    s0 = await pg.evaluate(STATE)
    ok('n614 (HIG Disclosure controls): with a list saved, "Who gets the report" is closed, with the list in one line ("2 people: lead.a@vca.com and lead.b@vca.com.")',
       s0['exp'] == 'false' and not s0['body'] and s0['sum'] == '2 people: lead.a@vca.com and lead.b@vca.com.' and s0['name'] == 'Who gets the report' and s0['ctl'] == 'rp-recip-body', s0)
    ok('n614: closed, the two forms take a third less room on a Mac (466 pt open, about 310 closed)', s0['h'] < 330, s0['h'])
    await pg.click('[data-disc=recip]'); await pg.wait_for_timeout(350)
    s1 = await pg.evaluate(STATE)
    foc = await pg.evaluate("document.activeElement.dataset.disc")
    ok('n614: the triangle opens it (it turns to point down), the summary goes, and the focus stays on the triangle', s1['exp'] == 'true' and s1['body'] and s1['sum'] is None and s1['tri'] != 'none' and foc == 'recip', (s1, foc))
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(350)
    s2 = await pg.evaluate(STATE)
    ok('n614: Enter on it closes it again', s2['exp'] == 'false' and not s2['body'], s2)
    await pg.click('#rp-to [data-act=who]'); await pg.wait_for_timeout(500)
    s3 = [await pg.evaluate(STATE), await pg.evaluate("document.activeElement.dataset.k")]
    ok('n614: "Change" beside "Goes to…" opens the list at the first address', s3[0]['exp'] == 'true' and s3[1] == 'email', s3)
    await pg.locator('#rp-recip [data-k=email]').first.fill('lead.c@vca.com'); await pg.wait_for_timeout(200)
    await pg.evaluate("location.hash='#trend/door-to-doctor/2026-10-12'"); await pg.wait_for_timeout(600)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await pg.wait_for_timeout(800)
    s4 = await pg.evaluate(STATE)
    ok('n614: with unsaved typing it stays open when the report comes back', s4['exp'] == 'true' and s4['body'], s4)
    w = await pg.evaluate("[...document.querySelectorAll('#rp h4')].map(h=>h.textContent.trim())")
    ok('n614 (HIG Labels): with no earlier weeks, there is no "Earlier weeks" heading over nothing', 'Earlier weeks' not in w, w)
    ok('n614: no page errors (saved list)', not errs, errs[:3])
    await ctx.close()

    # ── no list yet: open, because it needs setting up ──
    ctx, pg, errs = await report(br, False)
    s5 = await pg.evaluate(STATE)
    ok('n614: with no list saved it starts open (every copy still goes to Daniel)', s5['exp'] == 'true' and s5['body'] and s5['sum'] is None, s5)
    await pg.click('[data-disc=recip]'); await pg.wait_for_timeout(300)
    s6 = await pg.evaluate(STATE)
    ok('n614: closed, it says who gets every copy ("Every copy goes to daniel.giordano@pravix.app.")', s6['sum'] == 'Every copy goes to daniel.giordano@pravix.app.', s6)
    ok('n614: no page errors (no list)', not errs, errs[:3])
    await ctx.close()

    # ── iPhone ──
    ctx, pg, errs = await report(br, True, vp=(390, 844), touch=True)
    s7 = await pg.evaluate(STATE)
    t = await pg.evaluate("(()=>{const r=document.querySelector('[data-disc=recip]').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]})()")
    await pg.click('[data-disc=recip]'); await pg.wait_for_timeout(350)
    s8 = await pg.evaluate(STATE)
    ok('n614: on an iPhone, closing the list makes the forms at least 30 % shorter, and the triangle\'s target is at least 44 pt tall', s7['h'] <= 0.7 * s8['h'] and t[1] >= 44, (s7['h'], s8['h'], t))
    await ctx.close()
