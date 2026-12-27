"""n621 · Grid against the HIG: Search fields, Sidebars, Tab bars (round 22 of Grid's own pass)."""
import copy, json
from core import *
from helpers import *
from grid_t600 import U600, W600

PETS621 = ["Biscuit", "Juniper", "Mochi", "Pepper", "Olive", "Rocco", "Nala", "Ziggy", "Clover", "Bruno", "Luna", "Taco", "Willow", "Maple", "Dexter",
           "Hazel", "Pip", "Otis", "Ruby", "Gus", "Daisy", "Milo", "Sage", "Bean", "Penny", "Koda", "Fig", "Rosie", "Murphy", "Zoë", "Bentley", "Poppy",
           "Scout", "Echo", "Indie", "Waffles", "Jasper", "Lulu", "Toast", "Remy"]
W621 = copy.deepcopy(W600)
W621["drill"]["patients"] = [{"pet": n, "species": "Feline" if i % 3 == 1 else "Canine", "code": "V-%d" % (1001 + i),
                              "when": "2026-10-%02dT%02d:%02d:00Z" % (12 + i % 7, 8 + i % 12, (i * 7) % 60), "tri": "P%d" % (1 + i % 5),
                              "value": "%d min" % (12 + (i * 11) % 40), "sub": "door to doctor"} for i, n in enumerate(PETS621)]
SEED621 = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": W621})
LONG, SHORT = '#visits/2026-10-12/patients', '#visits/2026-10-12/door-to-doctor'
ST = """(()=>{const p=document.getElementById('rp'), f=p.querySelector('#rp-q'), x=p.querySelector('.rp-qx'), e=p.querySelector('.rp-qe');
  const vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
  return {has: !!f, sub: (p.querySelector('.rp-h p') || {}).textContent, shown: [...p.querySelectorAll('#rp-recs>li')].filter(vis).map(l => l.querySelector('.nm').firstChild.textContent.trim()),
    x: vis(x), none: vis(e) ? e.textContent.replace('Clear search', '').trim() : null, val: f ? f.value : null, act: document.activeElement && document.activeElement.id, open: !p.hidden}})()"""


async def go(pg, h):
    await pg.evaluate("h=>{location.hash=h}", h); await pg.wait_for_timeout(700)


async def typ(pg, v):
    await pg.fill('#rp-q', v); await pg.wait_for_timeout(150)
    return await pg.evaluate(ST)


@section(id='t621', title='n621 · Grid: Search fields, Sidebars, Tab bars (a search field above a long visits list: as-you-type, Clear, Esc, ⌘F, kept while the report is open)',
         apps=['grid'], topics=['search', 'search-fields', 'lists', 'hig'], engines=('chromium', 'webkit'))
async def s_t621(br):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED621)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + LONG); await until(pg, "!!document.querySelector('#rp-recs')", 15000); await pg.wait_for_timeout(500)
    s0 = await pg.evaluate(ST)
    shape = await pg.evaluate("""(()=>{const f=document.querySelector('#rp-q'), bar=document.querySelector('.rp-qbar'), l=document.querySelector('#rp-recs');
      return f ? [f.type, f.placeholder, bar.getAttribute('role'), !!f.labels.length || !!f.getAttribute('aria-label') || !!f.closest('label'), bar.getBoundingClientRect().bottom <= l.getBoundingClientRect().top + 1, f.getAttribute('autocorrect'), f.getAttribute('enterkeyhint')] : null})()""")
    ok('n621 (HIG Search fields): a visits list of 40 has a labelled search field above it ("Pet name or visit ID", role=search, Return says Search, no autocorrect)',
       s0['has'] and shape == ['search', 'Pet name or visit ID', 'search', True, True, 'off', 'search'] and s0['sub'] == '40 shown' and len(s0['shown']) == 40, (s0['has'], shape, s0['sub']))
    await go(pg, SHORT); short = await pg.evaluate("!!document.querySelector('#rp-q')")
    await go(pg, '#report/2026-10-12'); rep = await pg.evaluate("!!document.querySelector('#rp-q')")
    ok('n621: a short list (2 visits) and the report itself have no search field', not short and not rep, (short, rep))

    await go(pg, LONG)
    a = await typ(pg, 'mo'); b = await typ(pg, 'zoe'); c = await typ(pg, '1012'); d = await typ(pg, 'feline p2')
    ok('n621: it filters as you type, by the start of the pet\'s name, ignoring accents ("zoe" finds Zoë), by visit ID digits, and by species with triage; the heading says "1 of 40 shown"',
       a['shown'] == ['Mochi'] and a['sub'] == '1 of 40 shown' and b['shown'] == ['Zoë'] and c['shown'] == ['Taco'] and d['shown'] == ['Juniper', 'Pip', 'Poppy'] and d['sub'] == '3 of 40 shown',
       (a['shown'], a['sub'], b['shown'], c['shown'], d['shown'], d['sub']))
    e = await typ(pg, 'rex')
    await pg.click('.rp-qe .rp-qc'); await pg.wait_for_timeout(150); e2 = await pg.evaluate(ST)
    ok('n621: no match says "No visits match “rex”." with Clear search, which brings the 40 back and keeps the cursor in the field',
       e['none'] == 'No visits match “rex”.' and e['shown'] == [] and len(e2['shown']) == 40 and e2['val'] == '' and e2['act'] == 'rp-q' and e2['sub'] == '40 shown', (e['none'], len(e2['shown']), e2['act']))
    x0 = (await pg.evaluate(ST))['x']; x1 = (await typ(pg, 'ro'))['x']
    await pg.click('.rp-qx'); await pg.wait_for_timeout(150); x2 = await pg.evaluate(ST)
    ok('n621: the Clear button shows only while there is text, and clears the field', x0 is False and x1 is True and x2['val'] == '' and x2['x'] is False and len(x2['shown']) == 40, (x0, x1, x2['val'], x2['x']))
    await typ(pg, 'ro'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); k1 = await pg.evaluate(ST)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); k2 = await pg.evaluate(ST)
    ok('n621: Esc clears the field first and stays in the report; a second Esc closes it', k1['val'] == '' and k1['open'] and not k2['open'], (k1['val'], k1['open'], k2['open']))

    await go(pg, LONG); await pg.focus('#rp .rp-x')
    mod = 'Meta' if 'webkit' in br.browser_type.name else 'Control'
    await pg.keyboard.press(f'{mod}+f'); await pg.wait_for_timeout(150)
    ok('n621: ⌘F (Ctrl+F) moves to the list\'s search field', (await pg.evaluate(ST))['act'] == 'rp-q', await pg.evaluate("document.activeElement.className"))
    await typ(pg, 'ro'); await go(pg, '#trend/door-to-doctor/2026-10-12'); await pg.go_back(); await pg.wait_for_timeout(900); kb = await pg.evaluate(ST)
    await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await go(pg, LONG); kc = await pg.evaluate(ST)
    ok('n621: what was typed is kept for that list while the report is open (back from a trend: "ro" and 2 of 40) and forgotten once the report closes',
       kb['val'] == 'ro' and kb['shown'] == ['Rocco', 'Rosie'] and kb['sub'] == '2 of 40 shown' and kc['val'] == '' and len(kc['shown']) == 40, (kb['val'], kb['shown'], kc['val']))
    ok('n621: no page errors', not errs, errs)
    await ctx.close()

    # iPhone: 16 px so Safari doesn't zoom, 44 pt targets; 200 % text: the field pins to the top, clear of Close
    ctx, pg, errs = await new_page(br, user=U600, vp=(390, 844), dark=True, seed=False, touch=True)
    await ctx.add_init_script(SEED621)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + LONG); await until(pg, "!!document.querySelector('#rp-q')", 15000); await pg.wait_for_timeout(400)
    await pg.fill('#rp-q', 'p')
    tch = await pg.evaluate("(()=>{const i=document.querySelector('#rp-q'), x=document.querySelector('.rp-qx'); return [parseFloat(getComputedStyle(i).fontSize), Math.round(i.getBoundingClientRect().height), Math.round(x.getBoundingClientRect().width), (document.querySelector('.rp-h p')||{}).textContent]})()")
    ok('n621: on touch the field is 16 px (no zoom) and 44 pt tall, Clear is 44 pt, and a search that matches every visit reads "40 shown"', tch[0] >= 16 and tch[1] >= 44 and tch[2] >= 44 and tch[3] == '40 shown', tch)
    await pg.set_viewport_size({'width': 1440, 'height': 900})
    await pg.evaluate("document.documentElement.classList.add('pvx-text-l'); document.documentElement.style.fontSize='200%'; document.getElementById('rp-in').scrollTop=900")
    await pg.wait_for_timeout(300)
    lg = await pg.evaluate("(()=>{const b=document.querySelector('.rp-qbar').getBoundingClientRect(), r=document.getElementById('rp-in').getBoundingClientRect(), q=document.querySelector('.rp-q').getBoundingClientRect(), x=document.querySelector('.rp-x').getBoundingClientRect(); return [Math.round(b.top-r.top), q.right <= x.left]})()")
    ok('n621: at 200 % text the search field stays pinned at the top of the scrolling report, clear of Close', lg[0] <= 1 and lg[1] is True, lg)
    ok('n621: no page errors (touch, large text)', not errs, errs)
    await ctx.close()
