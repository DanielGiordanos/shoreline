"""n711 · Forms against the HIG: Searching, Settings, Undo and redo (round 12 of Forms' own pass).
Forms on the fake Firebase, with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700

NB = "document.querySelectorAll('.paper .box').length"
NOTE = "(document.querySelector('#pstatus')||{}).textContent||''"


async def search(pg, q):
    await pg.fill('#fsearch', q); await pg.wait_for_timeout(250)
    return await pg.evaluate("""(()=>({forms:[...document.querySelectorAll('main .tile b, main .tile h3, main .tile .nm')].map(e=>e.textContent.trim()).filter(Boolean),
      slots:[...document.querySelectorAll('main .slot h3')].map(e=>e.textContent.trim()),
      arch:(()=>{const d=document.querySelector('details.arch');return d?[d.open,d.textContent.includes('Consentimiento')]:null})(),
      none:!!document.querySelector('main .nothing'),text:document.querySelector('main').innerText}))()""")


@section(id='t711', title='n711 · Forms: Searching, Settings, Undo and redo (one search for names, file names, Flow\'s places and archived forms, accents ignored; one undo history for every change, redo with ⇧⌘Z, and the result shown)',
         apps=['forms'], topics=['search', 'undo'], engines=('chromium', 'webkit'))
async def s_t711(br):
    mod = 'Meta' if ENGINE == 'webkit' else 'Control'
    allerrs = []
    # 1 · Searching
    ctx, pg, errs = await forms700(br); await add700(pg); await pg.wait_for_timeout(500)
    await pg.fill('#tname', 'Consentimiento de autorización'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(900)
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(800)
    acc = await search(pg, 'AUTORIZACION consentimiento')
    fil = await search(pg, 't700')            # only in the PDF's file name, pvx-t700-test-consent.pdf
    slot = await search(pg, 'euthanasia')     # one of the places Flow keeps for forms
    # archived: archive the form, then search for it
    await search(pg, '')
    await pg.evaluate("document.querySelector('main .tile').click()"); await until(pg, "!!document.querySelector('.paper .box')", 8000); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=archive]').click()"); await pg.wait_for_timeout(900)
    if await pg.evaluate("!!document.querySelector('[data-act=back]')"): await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(800)
    arch = await search(pg, 'autorizacion')
    allerrs += errs; await ctx.close()
    ok('n711: search ignores accents, capitals and word order ("AUTORIZACION consentimiento" finds "Consentimiento de autorización"), and looks in the PDF\'s file name too (it matched the form\'s name only, letter for letter)',
       any('Consentimiento' in f for f in acc['forms']) and not acc['none'] and any('Consentimiento' in f for f in fil['forms']), (acc['forms'], fil['forms']))
    ok('n711: search finds the places Flow keeps for forms ("euthanasia" shows Euthanasia & aftercare) and archived forms (opened), instead of "No forms match"',
       any('Euthanasia' in x for x in slot['slots']) and not slot['none'] and arch['arch'] == [True, True] and not arch['none'], (slot['slots'], slot['none'], arch['arch'], arch['none']))
    # 2 · Undo and redo
    ctx, pg, errs = await forms700(br); await add700(pg); await pg.wait_for_timeout(500)
    n0 = await pg.evaluate(NB)
    await pg.click('.paper .box >> nth=0'); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(200)
    await pg.click('.paper .box >> nth=0'); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(200)
    n2 = await pg.evaluate(NB)
    await pg.evaluate("document.activeElement&&document.activeElement.blur()")
    await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(200); await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(250)
    n4 = await pg.evaluate(NB)
    # what a box is: its kind, then confirming the suggestion
    await pg.click('.paper .box >> nth=0'); await pg.wait_for_timeout(200)
    kind0 = await pg.evaluate("document.querySelector('[data-type][aria-checked=true]').dataset.type")
    other = await pg.evaluate("[...document.querySelectorAll('[data-type]')].map(b=>b.dataset.type).find(t=>t!==document.querySelector('[data-type][aria-checked=true]').dataset.type)")
    await pg.click(f'[data-type="{other}"]'); await pg.wait_for_timeout(200)
    await pg.evaluate("document.activeElement&&document.activeElement.blur()"); await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(250)
    kind1 = [await pg.evaluate("(document.querySelector('[data-type][aria-checked=true]')||{dataset:{}}).dataset.type"), await pg.evaluate(NOTE)]
    await pg.keyboard.press(f'{mod}+Shift+z'); await pg.wait_for_timeout(250)
    kind2 = [await pg.evaluate("(document.querySelector('[data-type][aria-checked=true]')||{dataset:{}}).dataset.type"), await pg.evaluate(NOTE)]
    allerrs += errs; await ctx.close()
    ok('n711: two removals in a row both come back with ⌘Z twice (only the last one could)', n2 == n0 - 2 and n4 == n0, (n0, n2, n4))
    ok('n711: changing a box\'s kind is undone by ⌘Z ("Kind of box put back") and redone by ⇧⌘Z ("Kind of box changed again"); there was no undo for it and no redo at all',
       kind1 == [kind0, 'Kind of box put back'] and kind2 == [other, 'Kind of box changed again'], (kind0, other, kind1, kind2))
    # 3 · confirming a suggestion, Ctrl+Y off Apple devices, and the undone change brought into view
    ctx, pg, errs = await forms700(br); await add700(pg); await pg.wait_for_timeout(500)
    await pg.click('.paper .box >> nth=0'); await pg.wait_for_timeout(200)
    g0 = await pg.evaluate("document.querySelectorAll('.bst.rv').length")
    await pg.evaluate("document.querySelector('[data-act=confirm]').click()"); await pg.wait_for_timeout(250)
    g1 = await pg.evaluate("document.querySelectorAll('.bst.rv').length")
    await pg.evaluate("document.activeElement&&document.activeElement.blur()"); await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(250)
    g2 = [await pg.evaluate("document.querySelectorAll('.bst.rv').length"), await pg.evaluate(NOTE)]
    if ENGINE == 'chromium':
        await pg.keyboard.press('Control+y'); await pg.wait_for_timeout(250)
        g3 = await pg.evaluate("document.querySelectorAll('.bst.rv').length")
    else:
        g3 = g1
    # zoom in, remove the last box, scroll away, undo: the box comes back into view
    await pg.click('[data-zoom="1"]'); await pg.click('[data-zoom="1"]'); await pg.click('[data-zoom="1"]'); await pg.wait_for_timeout(300)
    last = await pg.evaluate("[...document.querySelectorAll('.paper .box')].sort((a,b)=>b.getBoundingClientRect().top-a.getBoundingClientRect().top)[0].dataset.box")
    await pg.click(f'#box-{last}'); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(200)
    await pg.evaluate("window.scrollTo(0,0);document.querySelectorAll('.paper,.map,.stage').forEach(e=>e.scrollTop=0);document.activeElement&&document.activeElement.blur()")
    await pg.keyboard.press(f'{mod}+z'); await pg.wait_for_timeout(700)
    seen = await pg.evaluate(f"(e=>{{if(!e)return null;const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}})(document.getElementById('box-{last}'))")
    allerrs += errs; await ctx.close()
    ok('n711: confirming a suggestion can be undone ("Back to review") and redone (Ctrl+Y off Apple devices)',
       g1 == g0 - 1 and g2 == [g0, 'Back to review'] and g3 == g1, (g0, g1, g2, g3))
    ok('n711: an undone removal is brought into view, even after scrolling away (it came back off screen)', seen is True, seen)
    ok('n711: no errors on the page', not allerrs, allerrs[:3])
