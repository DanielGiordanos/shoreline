"""Client Check-In — the n479 build's own checks (Dec 3 2026): HIG Split views, Tab views, Activity views.
VoiceOver's names on the form stayed English in every language (the birthday group and its panes, the lists, the language
menu, the calendar); the date button was named only "MM/DD/YYYY"; a chosen birth date showed as MM/DD/YYYY in every
language (05/04/2020 reads as the 5th of April in Spanish) and as 2020-05-04 on the review."""
from core import *
from helpers import *

NAMES = "['langMenu','speciesPanel','breedPanel','sexPanel','birthdayCalendar','calPrev','calNext','calTitle','calMonth','calYear','approxAge','approxAgeUnit'].map(i=>{const e=document.getElementById(i);return e&&e.getAttribute('aria-label')})"
EN = ['Choose language', 'Species options', 'Breed options', 'Sex options', 'Choose date of birth', 'Previous month', 'Next month', 'Change month and year', 'Month', 'Year', 'Age', 'Age unit']
ES = ['Elegir idioma', 'Opciones de especie', 'Opciones de raza', 'Opciones de sexo', 'Elegir fecha de nacimiento', 'Mes anterior', 'Mes siguiente', 'Cambiar mes y año', 'Mes', 'Año', 'Edad', 'Unidad de edad']


async def ci(br, path='checkin/'):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1000)
    return ctx, pg, errs


async def lang(pg, name):
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click(f'.lang-option[data-lang="{name}"]'); await pg.wait_for_timeout(400)


@section(id='c479', title='n479 · Check-In · Split views, Tab views, Activity views: every VoiceOver name in the page’s language; the date button named by its label and value; the birth date in the page’s language',
         apps=['checkin'], topics=['tab-views', 'labels', 'localization', 'dates'], engines=('chromium', 'webkit'))
async def s_c479(br):
    errs = []
    for path in ('checkin/', 'flow-client-checkin.html'):
        ctx, pg, e = await ci(br, path)
        en = await pg.evaluate(NAMES)
        empty = await pg.evaluate("document.getElementById('birthdayDisplay').textContent")
        await pg.evaluate("document.getElementById('birthday').value='2020-05-04';document.getElementById('birthdayDisplay').textContent=birthdayDisplayValue()")
        d_en = await pg.evaluate("document.getElementById('birthdayDisplay').textContent")
        await lang(pg, 'Español')
        es = await pg.evaluate(NAMES)
        grp = await pg.evaluate("(()=>{const g=document.querySelector('.dob-mode'),l=document.getElementById(g.getAttribute('aria-labelledby')||'-');return [g.getAttribute('role'),g.getAttribute('aria-label'),l&&l.textContent]})()")
        btn = await pg.evaluate("(()=>{const b=document.getElementById('birthdayTrigger');return (b.getAttribute('aria-labelledby')||'').split(' ').map(i=>document.getElementById(i)?document.getElementById(i).textContent:'?').join(' ')})()")
        d_es = await pg.evaluate("document.getElementById('birthdayDisplay').textContent")
        ok(f'Tab views · {path}: the birthday group and its panes are named in the page’s language (“Birthday or age”, “Approximate age” and “Age unit” were English in every language)',
           en[10:] == EN[10:] and es[10:] == ES[10:] and grp[0] == 'radiogroup' and grp[1] is None and grp[2] == 'Fecha de nacimiento', [en[10:], es[10:], grp])
        ok(f'Labels · {path}: the language menu, the lists and the calendar are named in the page’s language for VoiceOver (they were English in every language)', en == EN and es == ES, [en, es])
        ok(f'Labels · {path}: the date button is named by its label and its value (“MM/DD/YYYY” only): “{btn}”', btn == 'Fecha de nacimiento 4 de mayo de 2020', btn)
        await lang(pg, '日本語'); d_ja = await pg.evaluate("document.getElementById('birthdayDisplay').textContent")
        await lang(pg, 'Français'); d_fr = await pg.evaluate("document.getElementById('birthdayDisplay').textContent")
        ok(f'Labels · {path}: the birth date reads in the page’s language with the month in words (it was 05/04/2020 in every language; “Choose a date” before one is chosen)',
           empty == 'Choose a date' and d_en == 'May 4, 2020' and d_es == '4 de mayo de 2020' and d_ja == '2020年5月4日' and d_fr == '4 mai 2020', [empty, d_en, d_es, d_ja, d_fr])
        await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(300)
        rv = await pg.evaluate("[...document.querySelectorAll('#review .review-row b')][0].textContent")
        sent = await pg.evaluate("document.getElementById('birthday').value")
        ok(f'Labels · {path}: the review shows the same date (it showed 2020-05-04), and what’s sent stays 2020-05-04', '4 mai 2020' in rv and sent == '2020-05-04', [rv, sent])
        errs += e; await ctx.close()
    ok('No page errors (n479)', not errs, errs)
