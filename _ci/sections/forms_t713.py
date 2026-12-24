"""n713 · Forms against the HIG: Web views, Boxes, Collections (round 14 of Forms' own pass).
Forms on the fake Firebase with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700
from forms_t706 import confirm_all

FOC = "(()=>{const a=document.activeElement||{};return [a.tagName||'',(a.dataset&&a.dataset.open)||'',a.className&&a.className.toString()||'']})()"


@section(id='t713', title='n713 · Forms: Web views, Boxes, Collections (the library\'s forms and Flow\'s places are lists, a form\'s status is in its name, the way back lands on the form, boxes are named groups)',
         apps=['forms'], topics=['accessibility', 'voiceover', 'collections', 'focus'], engines=('chromium', 'webkit'))
async def s_t713(br):
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(400)
    tid = await pg.evaluate("(location.hash.match(/tpl=([^&]+)/)||[])[1]||''")
    # Boxes: the side panels' boxes are groups named by their titles; This form's facts are a list
    side = await pg.get_by_role('complementary', name='Boxes').aria_snapshot()
    det = await pg.get_by_role('complementary', name=__import__('re').compile('Selected box|This form')).aria_snapshot()
    await pg.evaluate("[...document.querySelectorAll('.bitem')].find(e=>/Agree/.test(e.textContent)).click()"); await pg.wait_for_timeout(300)
    sel = await pg.get_by_role('complementary', name='Selected box').aria_snapshot()
    ok('n713: the review box is a group VoiceOver names "Review suggestions", and Pravix\'s suggestion is a group named "Pravix suggests" (both were run-on text)',
       'group "Review suggestions"' in side and 'group "Pravix suggests"' in sel, (side[:300], sel[:400]))
    ok('n713: This form\'s facts are a list of 4 ("Pages 1", "Boxes 7" …), not one line ("Pages 1 Boxes 7 Confirmed 0 of 7 In Flow Not yet")',
       'list "About this form"' in det and det.count('listitem') == 4, det[:500])
    # Collections: back in the library, the focus lands on the form that was open
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(900)
    back = await pg.evaluate(FOC)
    lib = await pg.locator('main').aria_snapshot()
    desc = await pg.evaluate("[...document.querySelectorAll('[data-slot]')].map(b=>{const d=document.getElementById(b.getAttribute('aria-describedby')||'');return d?d.textContent:''})")
    ok('n713: going back to the library lands on the form you had open (the focus was lost to the page)', back[1] == tid and tid, (back, tid))
    ok("n713: the library's forms are a list, and a form's status is part of what VoiceOver says (\"Review 7 suggestions\" was silent)",
       '- list:' in lib and 'listitem' in lib and 'Review 7 suggestions' in (await pg.evaluate("document.querySelector('[data-open]').getAttribute('aria-label')")), lib[:600])
    ok("n713: Flow's places are a list of articles, and each Upload a PDF… says which place it's for",
       lib.count('listitem') >= 4 and len(desc) == 3 and all(desc) and len(set(desc)) == 3, (desc, lib[:900]))
    # Archive, then Restore: each lands on where the form went, marked for a moment
    await pg.evaluate("document.querySelector('[data-open]').click()"); await until(pg, "!!document.querySelector('.paper .box')", 8000); await pg.wait_for_timeout(500)
    await confirm_all(pg); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelector('[data-act=archive]').click()"); await until(pg, "!!document.querySelector('details.arch')", 5000); await pg.wait_for_timeout(300)
    arc = await pg.evaluate("(()=>{const a=document.activeElement;return [a.tagName,a.textContent.trim().slice(0,12),a.classList.contains('pvx-just')]})()")
    await pg.evaluate("document.querySelector('details.arch').open=true"); await pg.wait_for_timeout(200)
    await pg.evaluate("document.querySelector('[data-restore]').click()"); await until(pg, "!!document.querySelector('[data-open]')", 5000); await pg.wait_for_timeout(300)
    res = await pg.evaluate("(()=>{const a=document.activeElement;return [a.dataset&&a.dataset.open||'',a.classList.contains('pvx-just')]})()")
    await pg.wait_for_timeout(2600)
    gone = await pg.evaluate("!document.querySelector('.pvx-just')")
    ok('n713: archiving lands on Archived, and restoring lands on the restored form, each marked for a moment (the focus went nowhere)',
       arc[0] == 'SUMMARY' and arc[1].startswith('Archived') and arc[2] and res == [tid, True] and gone, (arc, res, gone))
    allerrs = errs[:]; await ctx.close()
    # with Reduce Motion the mark appears without a fade
    ctx, pg, errs = await forms700(br, dark=False)
    await pg.emulate_media(reduced_motion='reduce'); await pg.wait_for_timeout(100)
    rm = await pg.evaluate("(()=>{const d=document.createElement('button');d.className='tile';d.innerHTML='<span class=tthumb></span>';document.body.appendChild(d);const t=getComputedStyle(d.firstChild).transitionDuration;d.remove();return t})()")
    allerrs += errs; await ctx.close()
    ok('n713: with Reduce Motion the mark appears and goes without fading', rm in ('0s', '0s, 0s'), rm)
    ok('n713: no page errors', not allerrs, allerrs[:3])
