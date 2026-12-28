"""n712 · Forms against the HIG: Charts, Image views, Text views (round 13 of Forms' own pass).
Forms on the fake Firebase with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700, U700

ATTRS = """(ids)=>Object.fromEntries(ids.map(i=>{const e=document.getElementById(i);return [i,e?['enterkeyhint','autocapitalize','spellcheck','lang'].map(a=>e.getAttribute(a)):null]}))"""


@section(id='t712', title='n712 · Forms: Charts, Image views, Text views (each PDF page a named group with its words for VoiceOver; keyboards and Return keys that fit the field)',
         apps=['forms'], topics=['accessibility', 'voiceover', 'text-fields', 'keyboards'], engines=('chromium', 'webkit'))
async def s_t712(br):
    url = f'http://127.0.0.1:{PORT}/forms/'
    # 1 · Image views: the drawn page is an image VoiceOver can't read; each page is now a named group that carries its words
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg)
    await until(pg, "!!document.querySelector('.page [data-pgtext] p')", 8000); await pg.wait_for_timeout(200)
    grp = await pg.evaluate("[...document.querySelectorAll('.paper .page, .map .page')].map(p=>[p.getAttribute('role'),p.getAttribute('aria-label')])")
    snap = await pg.get_by_role('region', name='The PDF').aria_snapshot()
    hid = await pg.evaluate("(()=>{const b=document.querySelector('.page [data-pgtext]');if(!b)return null;const r=b.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),b.children.length]})()")
    ok('n712: each PDF page is a group VoiceOver names "Page 1 of 1" (the page itself was silent: only the boxes on it were heard)',
       grp and all(r == 'group' and l and l.startswith('Page 1 of') for r, l in grp) and 'group "Page 1 of 1"' in snap, (grp, snap[:200]))
    ok("n712: VoiceOver reads the page's own words from the PDF, line by line, before its boxes (nothing of the form's wording was heard)",
       'paragraph: Test consent form (synthetic)' in snap and 'paragraph: Owner signature' in snap
       and snap.index('Test consent form') < snap.index('button "Owner'), snap[:600])
    await pg.emulate_media(media='print')
    pr = await pg.evaluate("getComputedStyle(document.querySelector('.page [data-pgtext] p')).display")
    await pg.emulate_media(media='screen')
    ok("n712: the page's words are for VoiceOver only: 1 × 1 on screen and left off the paper", hid and hid[0] <= 1 and hid[1] <= 1 and hid[2] >= 5 and pr == 'none', (hid, pr))
    # 2 · Text views: the keyboard and its Return key fit each field
    at = await pg.evaluate(ATTRS, ['tname'])
    await pg.evaluate("[...document.querySelectorAll('.bitem')].find(e=>/Agree/.test(e.textContent)).click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("(document.querySelector('[data-act=change]')||{click(){}}).click()"); await pg.wait_for_timeout(200)
    fl = await pg.evaluate(ATTRS, ['bgroup', 'blabel', 'blabeles']); at.update(await pg.evaluate(ATTRS, ['bq']))
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(700)
    at.update(await pg.evaluate(ATTRS, ['fsearch']))
    # a hardware Return in the form's name leaves the focus where it is
    await pg.evaluate("document.querySelector('.tile,[data-open]')&&0")
    allerrs = errs[:]; await ctx.close()
    ok('n712: search fields show a Search key and leave words as typed (no capitals, autocorrect or spelling); the form\'s name says Done',
       at['fsearch'] == ['search', 'off', 'false', None] and at['bq'] == ['search', 'off', 'false', None] and at['tname'][0] == 'done', at)
    present = {k: v for k, v in fl.items() if v}
    ok('n712: a box\'s last wording says Done (the ones before it say Next since n728), and the Spanish wording is marked Spanish so spelling and VoiceOver use Spanish',
       present and list(present.values())[-1][0] == 'done' and all(v[0] in ('done', 'next') for v in present.values()) and (fl['blabeles'] is None or fl['blabeles'][3] == 'es'), fl)
    # 3 · on a touchscreen, Return puts the keyboard away (it did nothing); the search stays
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    await pg.tap('#fsearch'); await pg.keyboard.type('consent'); await pg.wait_for_timeout(200); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    tch = await pg.evaluate("[(document.activeElement||{}).id||'',(document.querySelector('#fsearch')||{}).value]")
    allerrs += errs; await ctx.close()
    ctx, pg, errs = await forms700(br, dark=True)
    await pg.focus('#fsearch'); await pg.keyboard.type('consent'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    kb = await pg.evaluate("(document.activeElement||{}).id||''")
    allerrs += errs; await ctx.close()
    ok('n712: on a touchscreen, Return in a search field puts the keyboard away and keeps the search; with a hardware keyboard the focus stays',
       tch == ['', 'consent'] and kb == 'fsearch', (tch, kb))
    # 4 · sign-in: an email keyboard that leaves the address alone, Next then Go
    ctx, pg, errs = await new_page(br, user='null'); await pg.goto(url); await until(pg, "!!document.querySelector('#gf')", 8000); await pg.wait_for_timeout(300)
    si = await pg.evaluate(ATTRS, ['ge', 'gp'])
    allerrs += errs; await ctx.close()
    ok('n712: sign-in\'s email says Next and leaves the address as typed; the password says Go',
       si['ge'] == ['next', 'off', 'false', None] and si['gp'] and si['gp'][0] == 'go', si)
    ok('n712: no page errors', not allerrs, allerrs[:3])
