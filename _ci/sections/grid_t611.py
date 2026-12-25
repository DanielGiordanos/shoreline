"""n611 · Grid against the HIG: Searching, Settings, Undo and redo (round 12 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
# a saved list of two (synthetic addresses)
LIST2 = """(function(){ window.__fs['grid_config/recipients']={list:[{email:'lead.a@vca.com',services:['ER']},{email:'lead.b@vca.com',services:['ER','ICU']}]}; })();"""
BAR = """(w)=>{ const f=document.querySelector(w==='recip'?'#rp-recip':'#rp-commit'), s=f.querySelector('.rp-save');
  return [...s.children].filter(e=>!e.hidden && getComputedStyle(e).display!=='none').map(e=>e.textContent.trim()); }"""
DOC = "(k)=>JSON.parse(JSON.stringify(window.__fs['grid_config/'+k]||null))"
TOAST = "document.getElementById('rp-toast').querySelector('span').textContent"


async def report(br, seed_list=True):
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600)
    if seed_list: await ctx.add_init_script(LIST2)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/#report/2026-10-12'); await until(pg, OPEN, 8000); await pg.wait_for_timeout(500)
    if seed_list and await pg.query_selector('[data-disc=recip][aria-expanded=false]'): await pg.click('[data-disc=recip]'); await pg.wait_for_timeout(200)   # n614: a saved list starts closed
    return ctx, pg, errs


@section(id='t611', title='n611 · Grid: Searching, Settings, Undo and redo (the report\'s forms say "Undo changes" while unsaved and "Undo save" after a save; ⌘Z stays the fields\' own undo)',
         apps=['grid'], topics=['undo', 'search', 'settings', 'hig'], engines=('chromium', 'webkit'))
async def s_t611(br):
    # ── Undo changes: back to the saved list ──
    ctx, pg, errs = await report(br)
    b0 = await pg.evaluate(BAR, 'recip')
    f = pg.locator('#rp-recip [data-k=email]').first
    await f.fill('someone.else@vca.com'); await pg.wait_for_timeout(200)
    b1 = await pg.evaluate(BAR, 'recip')
    ok('n611 (HIG Undo and redo): with unsaved changes, the list\'s save bar says "Not saved yet" and offers "Undo changes" (there was no way back but undoing each field)',
       b0 == ['Save recipients'] and b1 == ['Save recipients', 'Not saved yet', 'Undo changes'], (b0, b1))
    await pg.click('#rp-recip [data-revert]'); await pg.wait_for_timeout(300)
    r = [await pg.locator('#rp-recip [data-k=email]').first.input_value(), await pg.evaluate(BAR, 'recip'), await pg.evaluate(TOAST),
         await pg.evaluate("document.activeElement && document.activeElement.dataset.save")]
    ok('n611: Undo changes puts back the saved list, says "Back to the saved list." and leaves the focus on Save', r == ['lead.a@vca.com', ['Save recipients'], 'Back to the saved list.', 'recip'], r)

    # ── Undo save: the list saved before comes back ──
    await f.fill('only.one@vca.com')
    await pg.locator('#rp-recip .rp-row').nth(1).locator('[data-k=email]').fill('')
    await pg.locator('#rp-recip .rp-row').nth(1).locator('[data-s=ER]').uncheck(); await pg.locator('#rp-recip .rp-row').nth(1).locator('[data-s=ICU]').uncheck()
    await pg.click('#rp-recip [data-save=recip]'); await pg.wait_for_timeout(600)
    s1 = [await pg.evaluate(DOC, 'recipients'), await pg.evaluate(BAR, 'recip')]
    ok('n611: after a save, the bar says "Saved" and offers "Undo save"', [r['email'] for r in s1[0]['list']] == ['only.one@vca.com'] and s1[1] == ['Save recipients', 'Saved', 'Undo save'], s1)
    inside = await pg.evaluate("document.getElementById('rp').contains(document.querySelector('#rp-recip [data-unsave]'))")
    await pg.click('#rp-recip [data-unsave]'); await pg.wait_for_timeout(600)
    s2 = [await pg.evaluate(DOC, 'recipients'), await pg.evaluate(BAR, 'recip'), await pg.evaluate(TOAST)]
    ok('n611: Undo save writes back the list saved before (2 people), says so, and the bar is plain again; it sits inside the report, so the keyboard reaches it',
       [r['email'] for r in s2[0]['list']] == ['lead.a@vca.com', 'lead.b@vca.com'] and s2[1] == ['Save recipients'] and s2[2] == 'Save undone. 2 recipients from the next send, as before.' and inside, s2)
    # an edit after a save takes Undo save away (it would undo more than the person expects)
    await pg.click('#rp-recip [data-save=recip]'); await pg.wait_for_timeout(500)
    await pg.locator('#rp-recip [data-k=email]').first.fill('lead.c@vca.com'); await pg.wait_for_timeout(200)
    ok('n611: editing again after a save offers "Undo changes", not "Undo save"', await pg.evaluate(BAR, 'recip') == ['Save recipients', 'Not saved yet', 'Undo changes'], await pg.evaluate(BAR, 'recip'))

    # ── ⌘Z in a field is the field's own undo ──
    g = pg.locator('#rp-commit [data-k=said]').first
    await g.click(); await pg.keyboard.type('Extra triage')
    await pg.keyboard.press('ControlOrMeta+z'); await pg.wait_for_timeout(200)
    z = await g.input_value()
    ok('n611: ⌘Z / Ctrl+Z in a report field undoes the typing there (the sheet doesn\'t take it)', z == '', z)
    ok('n611: no page errors (recipients)', not errs, errs[:3])
    await ctx.close()

    # ── With no saved list before, a save can't be undone (Grid would email Daniel only) ──
    ctx, pg, errs = await report(br, seed_list=False)
    await pg.locator('#rp-recip [data-k=email]').first.fill('lead.a@vca.com')
    await pg.click('#rp-recip [data-save=recip]'); await pg.wait_for_timeout(600)
    ok('n611: when nothing was saved before, the first save offers no Undo save', await pg.evaluate(BAR, 'recip') == ['Save recipients'], await pg.evaluate(BAR, 'recip'))

    # ── Commitments: Undo save puts the week back as it was ──
    await pg.locator('#rp-commit [data-k=said]').first.fill('Second triage nurse on Sundays')
    await pg.click('#rp-commit [data-save=commit]'); await pg.wait_for_timeout(600)
    c1 = [await pg.evaluate(DOC, 'commitments'), await pg.evaluate(BAR, 'commit')]
    await pg.click('#rp-commit [data-unsave]'); await pg.wait_for_timeout(600)
    c2 = [await pg.evaluate(DOC, 'commitments'), await pg.evaluate(BAR, 'commit'), await pg.evaluate(TOAST)]
    ok('n611: the commitments save the same way: "Undo save" puts the week back as it was (none saved)',
       len(c1[0]['weeks']['2026-10-12']) == 1 and c1[1] == ['Save commitments', 'Saved', 'Undo save'] and c2[0]['weeks']['2026-10-12'] == [] and c2[1] == ['Save commitments'] and c2[2] == 'Save undone. No commitments are saved for this week.', (c1, c2))
    ok('n611: no page errors (commitments)', not errs, errs[:3])
    await ctx.close()
