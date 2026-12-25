"""n612 · Grid against the HIG: Charts, Image views, Text views (round 13 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600
import re

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"


@section(id='t612', title='n612 · Grid: Charts, Image views, Text views (each trend card tells VoiceOver its figure, its usual range in numbers and where it goes; the big chart says what kind of chart it is, which weeks, and spells out units; text stays selectable)',
         apps=['grid'], topics=['charts', 'images', 'text', 'hig'], engines=('chromium', 'webkit'))
async def s_t612(br):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(500)
    names = await pg.evaluate("[...document.querySelectorAll('#rp .rp-tt')].map(a=>a.getAttribute('aria-label')||'')")
    ok('n612 (HIG Charts): a trend card tells VoiceOver its figure, its usual range in numbers and where it goes (it read "Patients seen 142")',
       names[0] == 'Patients seen: 142 this week, usual range 128 to 141 over the 7 weeks before. Opens the last 8 weeks.', names[:1])
    ok('n612: a flagged card says "outside the usual range" with the numbers; units are spelled out ("24 minutes", "3 hours 10 minutes", "80 percent")',
       'Door to doctor: 24 minutes this week, outside the usual range of 14 to 18 minutes over the 7 weeks before. Opens the last 8 weeks.' in names
       and 'ER visit length: 3 hours 10 minutes this week. Opens the last 8 weeks.' in names
       and 'ICU occupancy, 7 AM: 80 percent this week. Opens the last 8 weeks.' in names, names)
    ok('n612: the spoken names use no abbreviations, arrows or subjective words ("min", "3h", "→", "rapidly", "almost")',
       names and not any(re.search(r'\bmin\b|\d[hm]\b|→|rapid|gradual|almost|slight', n) for n in names), names)
    vis = await pg.evaluate("[...document.querySelectorAll('#rp .rp-tt')].map(a=>a.innerText.replace(/\\s+/g,' '))")
    ok('n612: what the cards show is unchanged ("Door to doctor 24 min", "3h 10m")', any(v.endswith('Door to doctor 24 min') for v in vis) and 'ER visit length 3h 10m' in vis, vis)
    await pg.evaluate("location.hash='#trend/door-to-doctor/2026-10-12'"); await pg.wait_for_timeout(900)
    big = await pg.evaluate("document.querySelector('#rp figure svg').getAttribute('aria-label')")
    ok('n612 (HIG Charts): the big chart says it\'s a line chart of the 8 weeks, from which week to which, with units spelled out',
       big == 'Door to doctor, line chart of the last 8 weeks, Aug 24 to Oct 12. This week 24 minutes. Usual range 14 to 18 minutes; this week is outside it. The table below lists each week.', big)
    await pg.evaluate("location.hash='#trend/p2-decision/2026-10-12'"); await pg.wait_for_timeout(900)
    p2 = await pg.evaluate("document.querySelector('#rp figure svg').getAttribute('aria-label')")
    ok('n612: "P2 doctor → decision" is said "P2 doctor to decision"', p2.startswith('P2 doctor to decision, line chart'), p2)
    sel = await pg.evaluate("""(()=>{ const s=e=>getComputedStyle(e).userSelect||getComputedStyle(e).webkitUserSelect; return [s(document.querySelector('#rp h2')), s(document.querySelector('#rp table'))]; })()""")
    ok('n612 (HIG Text views): the report\'s text can be selected and copied', 'none' not in sel, sel)
    ok('n612: no page errors', not errs, errs[:3])
    await ctx.close()
    # Image views: the shell's images are decoration beside the word "Grid"
    ctx, pg, errs = await new_page(br, user='null', vp=(1440, 900), dark=False, seed=False)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, "document.getElementById('gate').classList.contains('on')", 8000)
    im = await pg.evaluate("[...document.querySelectorAll('#gate img')].map(i=>i.getAttribute('alt'))")
    ok('n612 (HIG Image views): the sign-in card\'s logos are decoration (alt="") beside the word "Grid"', im and all(a == '' for a in im) and 'Grid' in await pg.evaluate("document.getElementById('gate').innerText"), im)
    await ctx.close()
