"""Client Check-In — the n473 build's own checks (Dec 1 2026): HIG Printing, Ratings and reviews, Searching.
The breed search knew only the list's own spelling (frenchie, aussie, labarador, german shepard, lab mix found nothing or
the wrong breed), matched nothing in Chinese, Russian, Korean, Arabic or Japanese, kept a dog example with Cat chosen,
said nothing when typed into before a species, spoke English in every language, and choosing the same species again
erased a breed typed in the owner's own words. The species choices read "Canine" and "Feline"."""
from core import *
from helpers import *

RES = "breedResults.map(r=>r.name)"


async def ci(br):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=False)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def lang(pg, name):
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click(f'.lang-option[data-lang="{name}"]'); await pg.wait_for_timeout(350)


async def species(pg, i):
    await pg.click('#species'); await pg.wait_for_timeout(200); await pg.click(f'#speciesPanel [data-species-index="{i}"]'); await pg.wait_for_timeout(300)


async def search(pg, q):
    await pg.fill('#breed', ''); await pg.focus('#breed'); await pg.keyboard.insert_text(q); await pg.wait_for_timeout(250)
    return await pg.evaluate(RES)


@section(id='c473', title='n473 · Check-In · Printing, Ratings and reviews, Searching: the breed search finds nicknames, misspellings, mixes and names in the nine languages; its scope and words follow the species and language; a typed breed is kept',
         apps=['checkin'], topics=['searching', 'search-fields', 'writing'], engines=('chromium', 'webkit'))
async def s_c473(br):
    errs = []
    ctx, pg, e = await ci(br)
    await species(pg, 0)
    dog = await pg.evaluate("[document.getElementById('species').value,speciesCanonicalValue]")
    got = {}
    for q in ('frenchie', 'aussie', 'labarador', 'german shepard', 'rottie', 'lab mix'):
        got[q] = (await search(pg, q))[:3]
    ok('Searching · nicknames and misspellings find the breed: frenchie → French Bulldog, aussie → Australian Shepherd (it was Jack Russell Terrier), labarador → Labrador Retriever, german shepard → German Shepherd Dog, rottie → Rottweiler',
       got['frenchie'][:1] == ['French Bulldog'] and got['aussie'][:1] == ['Australian Shepherd'] and got['labarador'][:1] == ['Labrador Retriever']
       and got['german shepard'][:1] == ['German Shepherd Dog'] and got['rottie'][:1] == ['Rottweiler'], got)
    pit = await search(pg, 'Pit bull')
    empty = await pg.evaluate("(document.querySelector('#breedPanel .bc-empty')||{}).textContent||''")
    await pg.click('#petName'); await pg.wait_for_timeout(200)
    kept = await pg.evaluate("document.getElementById('breed').value")
    ok('Searching · “lab mix” offers Labrador Retriever and Mixed Breed; a breed not in the list (“Pit bull”) is kept as the owner typed it, and the list says so',
       got['lab mix'][:1] == ['Labrador Retriever'] and 'Mixed Breed' in got['lab mix'] and pit == []
       and empty == 'No match in the list. “Pit bull” will be used as you typed it.' and kept == 'Pit bull', [got['lab mix'], pit, empty, kept])
    await species(pg, 0)
    same = await pg.evaluate("document.getElementById('breed').value")
    await species(pg, 1)
    cat = await pg.evaluate("[document.getElementById('species').value,speciesCanonicalValue,document.getElementById('breed').value,document.getElementById('breed').placeholder]")
    tab = (await search(pg, 'tabby'))[:1]
    ok('Feedback · choosing Dog again keeps “Pit bull” (it was erased); switching to Cat clears the dog breed as before. The choices say Dog and Cat (they said Canine, Feline) and Flow still gets Canine/Feline',
       dog == ['Dog', 'Canine'] and same == 'Pit bull' and cat[:3] == ['Cat', 'Feline', ''], [dog, same, cat])
    ok('Searching · the scope shows: with Cat chosen the example is “e.g. Domestic Shorthair” (it was a dog breed), and “tabby” finds Domestic Shorthair first (it was Asian)',
       cat[3] == 'e.g. Domestic Shorthair' and tab == ['Domestic Shorthair'], [cat, tab])
    errs += e; await ctx.close()
    # before a species; other languages
    ctx, pg, e = await ci(br)
    await pg.focus('#breed'); await pg.keyboard.insert_text('lab'); await pg.wait_for_timeout(250)
    first = await pg.evaluate("document.getElementById('breedHint').textContent")
    await pg.fill('#breed', '')
    lang_hits = {}
    for L, q, want in (('中文', '拉布拉多', 'Labrador Retriever'), ('Русский', 'овчарка', 'German Shepherd Dog'), ('한국어', '래브라도 리트리버', 'Labrador Retriever'),
                       ('日本語', 'ラブラドール', 'Labrador Retriever'), ('العربية', 'لابرادور', 'Labrador Retriever'), ('Español', 'pastor alemán', 'German Shepherd Dog')):
        await lang(pg, L)
        if not await pg.evaluate("speciesCanonicalValue"): await species(pg, 0)
        lang_hits[L] = [(await search(pg, q))[:1], want]
    es = await pg.evaluate("[document.getElementById('species').value]")
    await search(pg, 'xyzq')
    es_empty = await pg.evaluate("(document.querySelector('#breedPanel .bc-empty')||{}).textContent||''")
    ok('Searching · before a species, typing in Breed says “Choose a species first to search breeds.” (it did nothing); the common breeds are found by their names in Chinese, Russian, Korean, Japanese, Arabic and Spanish (they matched nothing)',
       first == 'Choose a species first to search breeds.' and all(v[0] == [v[1]] for v in lang_hits.values()), [first, lang_hits])
    await species(pg, 1)
    await pg.fill('#breed', ''); await pg.focus('#breed'); await pg.wait_for_timeout(300)
    es_cat = await pg.evaluate("[document.getElementById('species').value,document.getElementById('breed').placeholder,document.getElementById('breedHint').textContent,(document.querySelector('#breedPanel .bc-pin')||{}).textContent]")
    ok('Searching · the search speaks the page’s language: in Spanish “Perro”/“Gato”, “No hay una raza que coincida…”, the cat hint and the “Común” tag (all English before)',
       es == ['Perro'] and es_empty.startswith('No hay una raza que coincida. Se usará «xyzq»')
       and es_cat[0] == 'Gato' and es_cat[1] == 'p. ej., Gato doméstico (Domestic Shorthair)' and es_cat[2].startswith('Los tipos de pelaje') and es_cat[3] == 'Común', [es, es_empty, es_cat])
    errs += e; await ctx.close()
    ok('No page errors (n473)', not errs, errs)
