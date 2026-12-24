"""n714 · Forms against the HIG: Column views, Disclosure controls, Labels (round 15 of Forms' own pass).
Forms on the fake Firebase with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700
from forms_t706 import confirm_all

DISC = "(()=>{const b=document.querySelector('[data-act=change],[data-act=change-x]');return b?[b.dataset.act,b.getAttribute('aria-expanded'),b.getAttribute('aria-controls'),!!document.getElementById('srcpick'),(b.querySelector('svg path')||{getAttribute(){return ''}}).getAttribute('d')]:null})()"
INK = """(()=>{const v=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();const probe=c=>{const d=document.createElement('i');d.style.color=c;document.body.appendChild(d);const r=getComputedStyle(d).color;d.remove();return r};
 const c=s=>{const e=document.querySelector(s);return e?getComputedStyle(e).color:null};const nil=document.querySelector('.facts b.nil');
 return {ink2:probe(v('--ink2')),ink3:probe(v('--ink3')),warn:probe(v('--warn')),pdf:c('.insp .pdfname'),h4:c('.bgroup h4'),k:c('.insp .k:not(#suggK)'),sugg:c('.sugg .k'),nil:nil?[getComputedStyle(nil).color,getComputedStyle(nil).fontWeight,nil.textContent]:null}})()"""


@section(id='t714', title='n714 · Forms: Column views, Disclosure controls, Labels ("Fill it with something else…" is a disclosure button that closes again, Archived\'s triangle is drawn, colour follows importance)',
         apps=['forms'], topics=['accessibility', 'voiceover', 'disclosure', 'color'], engines=('chromium', 'webkit'))
async def s_t714(br):
    allerrs = []
    for dark in (True, False):
        ctx, pg, errs = await forms700(br, dark=dark)
        await add700(pg); await pg.wait_for_timeout(300)
        # Labels: colour follows importance
        lab = await pg.evaluate(INK)
        await pg.evaluate("[...document.querySelectorAll('.bitem')].find(e=>/Pet · name/.test(e.textContent)).click()"); await pg.wait_for_timeout(300)
        lab2 = await pg.evaluate(INK)
        look = 'dark' if dark else 'light'
        ok(f'n714 ({look}): titles and details are in the secondary colour (the PDF field\'s name, the list\'s groups, the panel\'s kicker were tertiary, the colour for what isn\'t there); "Not yet" is tertiary and regular, not bold primary',
           lab['nil'] and lab['nil'][0] == lab['ink3'] and lab['nil'][1] == '400' and lab['nil'][2] == 'Not yet'
           and lab['h4'] == lab['ink2'] and lab['k'] == lab['ink2'] and lab2['pdf'] == lab['ink2'] and lab2['sugg'] == lab['warn'], (lab, lab2))
        if dark:
            # Disclosure: the button says it's closed, opens the list, says it's open, and closes it again
            closed = await pg.evaluate(DISC)
            await pg.evaluate("document.querySelector('[data-act=change]').click()"); await pg.wait_for_timeout(300)
            opened = await pg.evaluate(DISC)
            await pg.evaluate("document.querySelector('[data-act=change-x]').click()"); await pg.wait_for_timeout(300)
            again = await pg.evaluate(DISC)
            foc = await pg.evaluate("(document.activeElement||{}).dataset&&document.activeElement.dataset.act||''")
            ok('n714: "Fill it with something else…" is a disclosure button: collapsed with a chevron pointing down, expanded with it pointing up, and it closes the list again with the focus on it (once open, the list could only be left by choosing)',
               closed and closed[:4] == ['change', 'false', 'srcpick', False] and closed[4] == 'M6 9l6 6 6-6'
               and opened and opened[:4] == ['change-x', 'true', 'srcpick', True] and opened[4] == 'M6 15l6-6 6 6'
               and again and again[:4] == ['change', 'false', 'srcpick', False] and foc == 'change', (closed, opened, again, foc))
            # Archived: a drawn triangle, not a typed "›" read aloud
            await confirm_all(pg); await pg.wait_for_timeout(400)
            await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
            await pg.evaluate("document.querySelector('[data-act=archive]').click()"); await until(pg, "!!document.querySelector('details.arch')", 5000); await pg.wait_for_timeout(300)
            name = await pg.locator('details.arch').aria_snapshot()
            t0 = await pg.evaluate("(()=>{const t=document.querySelector('.arch summary .tri');return t?[t.getAttribute('aria-hidden'),getComputedStyle(t).transform]:null})()")
            await pg.evaluate("document.querySelector('details.arch').open=true"); await pg.wait_for_timeout(400)
            t1 = await pg.evaluate("(()=>{const t=document.querySelector('.arch summary .tri');return t?getComputedStyle(t).transform:null})()")
            ok('n714: Archived\'s disclosure triangle is drawn and hidden from VoiceOver, pointing in when closed and down when open (VoiceOver read "›  Archived · 1")',
               '›' not in name and 'Archived · 1' in name and t0 and t0[0] == 'true' and t0[1] == 'none' and t1 and t1 != 'none', (name, t0, t1))
        allerrs += errs; await ctx.close()
    ok('n714: no page errors', not allerrs, allerrs[:3])
