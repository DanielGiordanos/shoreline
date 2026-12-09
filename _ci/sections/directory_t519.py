"""n519 · Directory against the HIG: Ornaments, Pop-up buttons, Pull-down buttons."""
from core import *
from helpers import *

U519 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir519(br, vp=(1440, 900), dark=True):
    ctx, pg, errs = await new_page(br, user=U519, vp=vp, dark=dark)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


SUM519 = """(sel=>{const s=document.querySelector(sel);const c=getComputedStyle(s);const a=getComputedStyle(document.querySelector('#filterChips>.chip[data-filter=all]'));
  return {text:s.innerText.replace(/\\s+/g,' ').trim(),label:s.getAttribute('aria-label'),color:c.color,bg:c.backgroundColor,chipOff:a.color}})"""


@section(id='t519', title='n519 · Directory: Departments and Languages show what’s chosen; Add team member offers the departments people are in; every pop-up has a name',
         apps=['directory'], topics=['pop-up-buttons', 'pull-down-buttons', 'ornaments'], engines=('chromium', 'webkit'))
async def s_t519(br):
    for dark in (True, False):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await dir519(br, dark=dark)
        d0 = await pg.evaluate(SUM519 + "('.dept-menu:not(.lang-menu)>summary')")
        await pg.evaluate("setFilter('Oncology',document.querySelector('.dept-menu .chip[data-filter=Oncology]'))"); await pg.wait_for_timeout(900)
        d1 = await pg.evaluate(SUM519 + "('.dept-menu:not(.lang-menu)>summary')")
        ok(f'{look}: with Oncology chosen, the Departments button says "Oncology" (it kept saying "Departments")', d1['text'] == 'Oncology', d1)
        ok(f'{look}: …and VoiceOver hears "Department: Oncology"', d1['label'] == 'Department: Oncology', d1['label'])
        ok(f'{look}: …in the chosen-filter look (it looked unchosen)', d1['color'] != d0['color'] and d1['bg'] != d0['bg'], (d0, d1))
        await pg.evaluate("setFilter('all',document.querySelector('#filterChips>.chip[data-filter=all]'))"); await pg.wait_for_timeout(900)
        d2 = await pg.evaluate(SUM519 + "('.dept-menu:not(.lang-menu)>summary')")
        ok(f'{look}: back to All, it says "Departments" again, VoiceOver "Department: All departments"', d2['text'] == 'Departments' and d2['label'] == 'Department: All departments' and d2['color'] == d0['color'], d2)
        await pg.evaluate("setFilter('Intensive Care Unit',document.querySelector('.dept-menu .chip[data-filter=\"Intensive Care Unit\"]'))"); await pg.wait_for_timeout(300)
        d3 = await pg.evaluate(SUM519 + "('.dept-menu:not(.lang-menu)>summary')")
        ok(f'{look}: it shows the name the menu shows ("ICU")', d3['text'] == 'ICU', d3['text'])
        await pg.evaluate("setFilter('all',document.querySelector('#filterChips>.chip[data-filter=all]'))"); await pg.wait_for_timeout(200)
        # Languages
        await pg.evaluate("EMPLOYEES[0].languages=[{name:'Spanish'}];buildLangMenu();setLang('Spanish')"); await pg.wait_for_timeout(900)
        l1 = await pg.evaluate(SUM519 + "('#langSummary')")
        ok(f'{look}: Languages says "Speaks Spanish" with no typed ✕ (it cleared nothing)', l1['text'] == 'Speaks Spanish' and '✕' not in l1['text'], l1['text'])
        ok(f'{look}: …VoiceOver hears "Language: Spanish"', l1['label'] == 'Language: Spanish', l1['label'])
        ok(f'{look}: …and it has the same chosen look as Departments (purple in dark, unchosen in light)', l1['color'] == d1['color'] and l1['bg'] == d1['bg'], (l1, d1))
        await pg.evaluate("setLang('')"); await pg.wait_for_timeout(300)
        l0 = await pg.evaluate(SUM519 + "('#langSummary')")
        ok(f'{look}: with no language chosen, "Languages", VoiceOver "Language: All languages"', l0['text'] == 'Languages' and l0['label'] == 'Language: All languages', l0)
        await ctx.close()
    ctx, pg, errs = await dir519(br)
    # Add team member's Department
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(400)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(500)
    ad = await pg.evaluate("(()=>{const s=document.getElementById('f-dept');return {val:s.value,text:s.options[s.selectedIndex].text,opts:[...s.options].map(o=>o.value),texts:[...s.options].map(o=>o.text)}})()")
    flt = await pg.evaluate("[...document.querySelectorAll('.dept-menu:not(.lang-menu) .dept-menu-popover [data-filter]')].map(c=>c.dataset.filter)")
    ok('Add team member’s Department offers the departments the filters find people by, Interns included (it offered Leadership, Criticalist, Emergency & Critical Care)',
       all(v in ad['opts'] for v in flt) and 'Interns' in ad['opts'] and not any(v in ad['opts'] for v in ('Leadership', 'Criticalist', 'Emergency & Critical Care')), ad['opts'])
    ok('…named as the menu names them ("ICU")', 'ICU' in ad['texts'], ad['texts'])
    ok('…and starts on the department most people are in, not Leadership (no one is in it)', ad['val'] == 'Emergency Medicine', ad['val'])
    await pg.evaluate("closeAddModal()"); await pg.wait_for_timeout(300)
    await pg.evaluate("setFilter('Oncology',document.querySelector('.dept-menu .chip[data-filter=Oncology]'))"); await pg.wait_for_timeout(300)
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(500)
    ok('with Oncology chosen in the filters, it starts on Oncology', await pg.evaluate("document.getElementById('f-dept').value") == 'Oncology')
    await pg.evaluate("closeAddModal()"); await pg.wait_for_timeout(300)
    await pg.evaluate("setFilter('all',document.querySelector('#filterChips>.chip[data-filter=all]'))"); await pg.wait_for_timeout(200)
    # names for the schedule's and Reports to's pop-ups
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(700)
    await pg.evaluate("schedOpen('Heather Galano')"); await pg.wait_for_timeout(500)
    sc = await pg.evaluate("[...document.querySelectorAll('#schedRows select')].map(s=>s.getAttribute('aria-label'))")
    ok('every schedule time is named ("Monday starts", "Monday ends"); the 14 pop-ups had no name', len(sc) == 14 and 'Monday starts' in sc and 'Monday ends' in sc and all(sc), sc[:4])
    await pg.evaluate("schedClose()"); await pg.wait_for_timeout(300)
    rel = await pg.evaluate("(()=>{const s=document.querySelector('.rel-mgr');return s?{label:s.getAttribute('aria-label'),first:s.options[0].text}:null})()")
    ok('Reports to’s pop-up is named and its empty choice says "Choose a person" (it read "— choose —")', rel and rel['label'] == 'Reports to' and rel['first'] == 'Choose a person', rel)
    ok('no page errors', not errs, errs)
    await ctx.close()
