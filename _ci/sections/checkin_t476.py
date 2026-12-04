"""Client Check-In — the n476 build's own checks (Dec 2 2026): HIG Web views, Boxes, Collections.
On step 3 two panels vanished while the owner typed and came back after each pause, so everything below jumped 262 px;
the poison-control panel and the consent acknowledgments held boxes inside boxes; the panels weren't groups named by
their titles for VoiceOver."""
from core import *
from helpers import *

POS = """(()=>{const g=i=>{const e=document.getElementById(i);return e&&e.getClientRects().length?Math.round(e.getBoundingClientRect().top+scrollY):null};
return [g('structuredCard'),g('changeNormalCard'),g('toxinCard'),Math.round(document.querySelector('.next').getBoundingClientRect().top+scrollY)]})()"""
NESTED = """(id=>{const box=document.getElementById(id);if(!box||!box.getClientRects().length)return ['missing'];
const has=e=>{const cs=getComputedStyle(e),bg=cs.backgroundColor,b=parseFloat(cs.borderTopWidth)>0&&cs.borderTopStyle!=='none';
 return (bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')||b};
return [...box.querySelectorAll('div')].filter(e=>{const r=e.getBoundingClientRect();return r.width>=60&&r.height>=30&&has(e)&&!e.closest('.toxin-field')}).map(e=>e.className)})"""
GROUPS = """['structuredCard','changeNormalCard','toxinCard','cprLegal','stabLegal'].map(i=>{const e=document.getElementById(i),l=e&&document.getElementById(e.getAttribute('aria-labelledby')||'-');
return [i,e&&e.getAttribute('role'),l?l.textContent.trim():null,!!(l&&e.contains(l))]})"""


async def ci(br, path='checkin/', touch=True):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=touch)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


@section(id='c476', title='n476 · Check-In · Web views, Boxes, Collections: step 3’s panels stay put while the owner types; one level of box; each panel is a group named by its title',
         apps=['checkin'], topics=['boxes', 'collections', 'layout', 'voiceover'], engines=('chromium', 'webkit'))
async def s_c476(br):
    errs = []
    for path, touch in (('checkin/', True), ('flow-client-checkin.html', False)):
        ctx, pg, e = await ci(br, path, touch)
        await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(300)
        # n477: the poison-control panel shows only when a toxin is mentioned
        await pg.fill('#reason', 'She may have had some ibuprofen.'); await pg.wait_for_timeout(1300)
        p0 = await pg.evaluate(POS)
        await pg.click('#reason'); await pg.keyboard.type('My dog has been vomiting')
        p1 = await pg.evaluate(POS)
        await pg.wait_for_timeout(1300); p2 = await pg.evaluate(POS)
        await pg.keyboard.type(' since'); p3 = await pg.evaluate(POS)
        moved = max(abs((a or -999) - (b or 999)) for a, b in zip(p2[2:], p3[2:]))
        ok(f'Collections · {path}: while the owner types, “What you described” and “What is most different today?” stay on screen and nothing below moves (they vanished and everything below jumped 262 px at each pause)',
           None not in p1 and None not in p3 and moved <= 2 and abs(p1[3] - p2[3]) <= 12, [p0, p1, p2, p3])
        errs += e; await ctx.close()
    ctx, pg, e = await ci(br)
    await pg.evaluate("current=3;update()"); await pg.fill('#reason', 'She may have had some ibuprofen.'); await pg.wait_for_timeout(400)
    tox = await pg.evaluate(NESTED, 'toxinCard')
    await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(250)
    await pg.check('input[name=cpr][value=CPR]'); await pg.check('input[name=stab][value=AUTHORIZED]'); await pg.wait_for_timeout(250)
    cpr = await pg.evaluate(NESTED, 'cprLegal'); stab = await pg.evaluate(NESTED, 'stabLegal')
    figs = await pg.evaluate("[...document.querySelectorAll('#stabLegal .consent-metric b,#cprLegal .consent-metric b')].map(b=>b.textContent)")
    legal = await pg.evaluate("[...document.querySelectorAll('.consent-legal-copy')].map(x=>x.textContent.slice(0,40))")
    ok('Boxes · one level of box: the poison-control call-out and the consent figures sit in their panel without borders or fills of their own (there were boxes inside boxes), with the figures and the hospital’s wording unchanged',
       tox == [] and cpr == [] and stab == [] and figs == ['$800–$1,200', '$1,000', '75%'] and legal == ['I am aware that I will be financially re', 'The initial stabilization period may cos'],
       [tox, cpr, stab, figs, legal])
    g = await pg.evaluate(GROUPS)
    ok('Boxes · each panel is a group named by its own title for VoiceOver: “What you described”, “What is most different today?”, “Possible toxin or medication exposure”, “CPR financial acknowledgment”, “Emergency treatment acknowledgment”',
       [x[1] for x in g] == ['group'] * 5 and all(x[3] for x in g)
       and [x[2] for x in g] == ['What you described', 'What is most different today?', 'Possible toxin or medication exposure', 'CPR financial acknowledgment', 'Emergency treatment acknowledgment'], g)
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
    ge = await pg.evaluate(GROUPS)
    ok('Boxes · after a change to Español, every panel is still named by its title, now in Spanish',
       [x[1] for x in ge] == ['group'] * 5 and all(x[2] and x[3] for x in ge) and ge[3][2] != g[3][2] and ge[2][2] != g[2][2], ge)
    errs += e; await ctx.close()
    ok('No page errors (n476)', not errs, errs)
