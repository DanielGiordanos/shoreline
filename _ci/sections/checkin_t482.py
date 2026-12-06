"""Client Check-In — the n482 build's own checks (Dec 5 2026): HIG Ornaments, Pop-up buttons, Pull-down buttons.
In WebKit with touch, tapping Dog, Cat or Other did nothing (the list stayed open and Species stayed empty). Species, Sex and
the age unit looked like text fields, with no chevron. Choosing Other left the next field as "Breed, e.g. Labrador Retriever"."""
from core import *
from helpers import *

FIELD = "()=>['species','sex','approxAgeUnit'].map(i=>{const s=getComputedStyle(document.getElementById(i));return [s.backgroundImage.includes('svg')?'chev':'none',s.backgroundPosition]})"
BREED = "()=>[document.querySelector('label[for=breed]').textContent,document.getElementById('breed').placeholder,document.getElementById('breedError').textContent]"


async def ci(br, path='checkin/', touch=True):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=touch)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def tap_opt(pg, panel, i):
    bb = await pg.locator(f'#{panel} .bc-opt').nth(i).bounding_box()
    await pg.touchscreen.tap(bb['x'] + 30, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(450)


async def pick(pg, i, touch=True):
    if touch:
        await pg.tap('#species'); await pg.wait_for_timeout(350); await tap_opt(pg, 'speciesPanel', i)
    else:
        await pg.click('#species'); await pg.wait_for_timeout(300); await pg.locator('#speciesPanel .bc-opt').nth(i).click(); await pg.wait_for_timeout(400)


@section(id='c482', title='n482 · Check-In · Ornaments, Pop-up buttons, Pull-down buttons: a tapped species is chosen in every engine; Species, Sex and the age unit show a chevron; Other asks what kind of animal',
         apps=['checkin'], topics=['pop-up-buttons', 'touch', 'menus'], engines=('chromium', 'webkit'))
async def s_c482(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path)
        await pick(pg, 1)
        a = await pg.evaluate("[document.getElementById('species').value,speciesCanonicalValue,document.getElementById('speciesPanel').classList.contains('open'),document.activeElement.id]")
        await pg.evaluate("document.activeElement.blur()"); await pg.mouse.click(5, 1100); await pg.wait_for_timeout(200)
        await pick(pg, 0)
        b = await pg.evaluate("[document.getElementById('species').value,speciesCanonicalValue]")
        ok(f'Pop-up buttons · {path}: tapping a species chooses it and closes the list (in WebKit nothing happened): Cat, then Dog',
           a[:3] == ['Cat', 'Feline', False] and a[3] == 'breed' and b == ['Dog', 'Canine'], [a, b])
        n = await pg.evaluate("(()=>{let n=0;document.getElementById('species').addEventListener('change',()=>n++);window.__n482n=()=>n;return 0})()")
        await pg.mouse.click(5, 1100); await pick(pg, 1)
        once = await pg.evaluate("__n482n()")
        ok(f'Pop-up buttons · {path}: one tap chooses once (the browser’s own tap isn’t counted twice)', once == 1, once)
        ch = await pg.evaluate(FIELD)
        ok(f'Pop-up buttons · {path}: Species, Sex and the age unit show a chevron at their trailing edge (they looked like text fields)',
           all(x[0] == 'chev' and x[1].startswith('calc(100%') for x in ch), ch)
        # Other asks what kind of animal
        await pg.mouse.click(5, 1100); await pick(pg, 2)
        o = await pg.evaluate(BREED)
        await pg.evaluate("current=1;validate()"); await pg.wait_for_timeout(200)
        o2 = await pg.evaluate("document.getElementById('breedError').textContent")
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
        es = await pg.evaluate(BREED)
        ok(f'Pop-up buttons · {path}: with Other chosen the next field asks “Kind of animal, e.g. Rabbit, ferret, parrot”, its message too, and in Spanish “Tipo de animal” (it said “Breed, e.g. Labrador Retriever”)',
           o[:2] == ['Kind of animal', 'e.g. Rabbit, ferret, parrot'] and o2 == 'Tell us what kind of animal your pet is before continuing.'
           and es == ['Tipo de animal', 'p. ej., Conejo, hurón, loro', 'Indique qué tipo de animal es su mascota antes de continuar.'], [o, o2, es])
        await pg.mouse.click(5, 1100); await pick(pg, 0)
        d = await pg.evaluate(BREED)
        await pg.fill('#breed', 'Conejo'); await pg.mouse.click(5, 1100); await pick(pg, 2)
        await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(300)
        sent = await pg.evaluate("[document.getElementById('breed').value,speciesCanonicalValue]")
        ok(f'Pop-up buttons · {path}: back on Perro it says “Raza” again; what the owner typed is what’s sent (Other · Conejo)',
           d[0] == 'Raza' and 'Conejo' not in d[1] and sent == ['Conejo', 'Other'], [d, sent])
        errs += e; await ctx.close()
        # Arabic: the chevron is on the leading edge; a mouse still chooses once
        ctx, pg, e = await ci(br, path, touch=False)
        await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="العربية"]'); await pg.wait_for_timeout(400)
        ar = await pg.evaluate(FIELD)
        await pick(pg, 1, touch=False)
        m = await pg.evaluate("[speciesCanonicalValue,document.getElementById('speciesPanel').classList.contains('open')]")
        ok(f'Pop-up buttons · {path}: in Arabic the chevrons sit on the leading edge (left); with a mouse a species is still chosen',
           all(x[0] == 'chev' and x[1].startswith('14px') for x in ar) and m == ['Feline', False], [ar, m])
        errs += e; await ctx.close()
    ok('No page errors (n482)', not errs, errs)
