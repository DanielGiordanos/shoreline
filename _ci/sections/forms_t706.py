"""n706 · Forms against the HIG: Feedback, File management, Going full screen (round 7 of Forms' own pass).
Forms on the fake Firebase, signed in as Daniel, with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700

# saves of a form fail while window.__failSave is set (as when the rules refuse them); everything else saves as usual
FAIL706 = """(()=>{const D=Object.getPrototypeOf(firebase.firestore().doc('form_templates/x'));if(D.__n706)return 1;const o=D.set;D.__n706=1;
 D.set=function(d,opt){if(window.__failSave&&String(this.path).indexOf('form_templates/')===0&&String(this.path).split('/').length===2)return Promise.reject({code:'permission-denied'});return o.call(this,d,opt)};return 1})()"""
SAY706 = "[...document.querySelectorAll('.toast,#pstatus .mtoast')].map(t=>t.textContent.trim()).join(' | ')"


async def confirm_all(pg):
    for _ in range(12):
        done = await pg.evaluate("(()=>{const c=document.querySelector('[data-act=confirm]');if(c){c.click();return 0}const n=document.querySelector('[data-act=next]');if(n){n.click();return 0}return 1})()")
        await pg.wait_for_timeout(150)
        if done: break


@section(id='t706', title='n706 · Forms: Feedback, File management, Going full screen (nothing confirmed that wasn\'t saved, a warning before leaving unsaved changes, a quiet Saved, ⌘O to add a form)',
         apps=['forms'], topics=['feedback', 'file-management'], engines=('chromium', 'webkit'))
async def s_t706(br):
    mod = 'Meta' if ENGINE == 'webkit' else 'Control'
    # 1 · Publish and Archive confirm only what was saved
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(300); await pg.evaluate(FAIL706)
    await confirm_all(pg); await pg.wait_for_timeout(800)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    ready = await pg.evaluate("(()=>{const b=document.querySelector('[data-act=do-publish]');return !!b&&!b.disabled})()")
    await pg.evaluate("window.__failSave=1;document.querySelector('[data-act=do-publish]').click()"); await pg.wait_for_timeout(600)
    pub = await pg.evaluate("({sheet:!!document.querySelector('.scrim'),btn:(()=>{const b=document.querySelector('[data-act=do-publish]');return b?[b.textContent.trim(),b.disabled]:null})(),said:" + SAY706 + "})")
    ok('n706: when a form can\'t be saved, Publish doesn\'t say "Published": the sheet stays open and Publish can be pressed again (it said "Published" anyway)',
       ready and pub['sheet'] and pub['btn'] == ['Publish', False] and 'Published' not in pub['said'] and 'Couldn’t save' in pub['said'], (ready, pub))
    await pg.evaluate("$$=s=>[...document.querySelectorAll(s)];$$('.toast').forEach(t=>t.remove());if(!document.querySelector('.scrim'))document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelector('[data-act=archive]').click()"); await pg.wait_for_timeout(600)
    arc = await pg.evaluate("({mapper:!!document.querySelector('.paper'),archived:!!document.querySelector('details.arch'),said:" + SAY706 + "})")
    await ctx.close()
    ok('n706: when a form can\'t be saved, Archive leaves it where it was instead of moving it to Archived', arc['mapper'] and not arc['archived'] and 'archived' not in arc['said'], arc)
    # 2 · leaving a form whose changes couldn't be saved: a warning first, then a second press leaves
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(300); await pg.evaluate(FAIL706 + ";window.__failSave=1")
    await pg.evaluate("document.querySelector('.paper .box').focus()"); await pg.keyboard.press('Enter'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(1000)
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(500)
    first = await pg.evaluate("({mapper:!!document.querySelector('.paper'),said:" + SAY706 + "})")
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(500)
    second = await pg.evaluate("!!document.querySelector('main.lib')")
    await ctx.close()
    ok('n706: leaving a form whose changes couldn\'t be saved stays and warns ("press Forms again to leave without them"); a second press leaves (they were dropped without a word)',
       first['mapper'] and 'press Forms again' in first['said'] and second, (first, second))
    # 3 · "Saved" is a quiet status; 4 · ⌘O adds a form from the library
    ctx, pg, errs = await forms700(br, dark=True)
    async with pg.expect_file_chooser(timeout=4000) as fc:
        await pg.keyboard.press(f'{mod}+o')
    chooser = bool(await fc.value)
    tip = await pg.evaluate("document.querySelector('main [data-act=upload]').title")
    await add700(pg); await pg.wait_for_timeout(300)
    live = await pg.evaluate("document.querySelector('#saved').getAttribute('aria-live')")
    await ctx.close()
    ok('n706: ⌘O on the library opens the file picker, like Add a form… (its tooltip says so)', chooser and ('⌘O' in tip or 'Ctrl+O' in tip), tip)   # n709: Ctrl+O off Apple devices
    ok('n706: "Saved" next to the name is a quiet status, not announced to VoiceOver after every change', live in (None, 'off'), live)
    ok('n706: no errors on the page', not errs, errs[:3])
