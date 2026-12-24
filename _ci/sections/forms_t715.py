"""n715 · Forms against the HIG: Lists and tables, Lockups, Outline views (round 16 of Forms' own pass).
Forms on the fake Firebase with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700

LONG = 'Agree to the treatment plan and the written estimate'


@section(id='t715', title='n715 · Forms: Lists and tables, Lockups, Outline views (the box list\'s groups are named groups, each row says its state in words, long names wrap instead of being cut)',
         apps=['forms'], topics=['accessibility', 'voiceover', 'lists'], engines=('chromium', 'webkit'))
async def s_t715(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(300)
    lst = await pg.get_by_role('listbox', name='Boxes on the form').aria_snapshot()
    ok('n715: the box list\'s sections are groups VoiceOver names ("From the visit", "Family answers", "Signatures"); their headings sat loose inside the list box',
       all(f'group "{g}"' in lst for g in ('From the visit', 'Family answers', 'Signatures')), lst[:500])
    ok('n715: each row says its state in words, the same as its box on the page ("Pet · name, suggestion to review"; it was "Pet · name Review")',
       'option "Pet · name, suggestion to review"' in lst and 'Review"' not in lst, lst[:500])
    # confirm one: the row says so, and the box on the page says the same
    await pg.evaluate("[...document.querySelectorAll('.bitem')].find(e=>/Pet · name/.test(e.textContent)).click()"); await pg.wait_for_timeout(200)
    await pg.evaluate("document.querySelector('[data-act=confirm]').click()"); await pg.wait_for_timeout(400)
    names = await pg.evaluate("(()=>{const r=[...document.querySelectorAll('.bitem')].find(e=>/Pet · name/.test(e.textContent));const b=document.getElementById('box-'+r.dataset.sel);return [r.getAttribute('aria-label'),b.getAttribute('aria-label')]})()")
    ok('n715: a confirmed row says "confirmed"; on the page the same box adds its page', names[0] == 'Pet · name, confirmed' and names[1] == 'Pet · name, page 1, confirmed', names)
    # a long wording: the row wraps and keeps every word; the name in VoiceOver follows the edit
    await pg.evaluate("[...document.querySelectorAll('.bitem')].find(e=>/Agree/.test(e.textContent)).click()"); await pg.wait_for_timeout(300)
    await pg.fill('#blabel', LONG); await pg.wait_for_timeout(500)
    row = await pg.evaluate("""(()=>{const r=[...document.querySelectorAll('.bitem')].find(e=>/treatment plan/.test(e.textContent));if(!r)return null;const b=r.querySelector('b'),st=r.querySelector('.bst,.ok-ic'),rb=r.getBoundingClientRect(),sb=st.getBoundingClientRect();
      return {full:b.textContent,clip:b.scrollWidth>b.clientWidth+1,lines:Math.round(b.getBoundingClientRect().height/parseFloat(getComputedStyle(b).lineHeight)),stIn:sb.right<=rb.right+1&&sb.width>0,label:r.getAttribute('aria-label')}})()""")
    ok('n715: a long name wraps onto a second line with every word kept, its state stays beside it, and VoiceOver hears the new name (it was cut with an ellipsis)',
       row and row['full'] == LONG and not row['clip'] and row['lines'] >= 2 and row['stIn'] and row['label'].startswith(LONG + ','), row)
    allerrs += errs; await ctx.close()
    # at 200 % text on an iPhone, the list still wraps rather than cutting
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    await pg.add_style_tag(content='html{font-size:200%!important}')
    await add700(pg); await pg.wait_for_timeout(400)
    cut = await pg.evaluate("[...document.querySelectorAll('.bitem b')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)")
    allerrs += errs; await ctx.close()
    ok('n715: at 200 % text on an iPhone no box name in the list is cut', cut == [], cut)
    ok('n715: no page errors', not allerrs, allerrs[:3])
