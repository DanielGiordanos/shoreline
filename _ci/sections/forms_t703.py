"""n703 · Forms against the HIG: Motion, Privacy, SF Symbols (round 4 of Forms' own pass).
Forms on the fake Firebase, signed in as Daniel, with the synthetic test PDF from forms_t700 (fictional names only)."""
from core import *
from forms_t700 import forms700, add700

RATIO703 = r"""(()=>{const top=document.querySelector('#pvxTopnav');const out=[];
 document.querySelectorAll('button svg, .drophint svg, .saved svg, .srch svg, .search svg, svg.ok-ic').forEach(s=>{
  if(top&&top.contains(s))return;const r=s.getBoundingClientRect();if(!r.width)return;
  const host=s.closest('button,.drophint,.saved,.srch,.search,div,li')||s.parentElement;
  out.push([Math.round(r.height),+(r.height/parseFloat(getComputedStyle(host).fontSize)).toFixed(2)])});return out})()"""
SPY703 = "(()=>{window.__sv=[];const o=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(a){window.__sv.push(a&&a.behavior||'auto');return o.call(this,a)};return 1})()"
SPIN703 = "(()=>{const s=document.createElement('span');s.className='spin';document.body.appendChild(s);const c=getComputedStyle(s);const n=c.animationName;s.remove();return n})()"
LEFT703 = """({scrims:document.querySelectorAll('.scrim,.toast,.mtoast').length,hash:location.hash,mapping:document.body.classList.contains('mapping'),
  name:document.body.innerText.includes('t700 test'),gate:!!document.querySelector('.gate')})"""


@section(id='t703', title='n703 · Forms: Motion, Privacy, SF Symbols (Firebase from the site, signing out forgets the open form, Reduce Motion stops the smooth scroll and the turning spinner, icons grow with text)',
         apps=['forms'], topics=['motion', 'privacy', 'sf-symbols', 'text-size'], engines=('chromium', 'webkit'))
async def s_t703(br):
    # 1 · Privacy: Firebase comes from the site itself, not Google's servers
    ctx, pg, errs = await forms700(br, dark=True)
    src = await pg.evaluate("[...document.scripts].map(s=>s.getAttribute('src')||'').filter(s=>/firebase/.test(s))")
    await ctx.close()
    ok('n703: Forms loads Firebase from the site\'s own copy (as Flow and Rounds), not from www.gstatic.com',
       len(src) == 3 and all(s.startswith('/assets/vendor/firebase-10.12.5/firebase-') for s in src), src)
    # 2 · Privacy: signing out, or another account, forgets the open form
    left = {}
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=publish]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("firebase.auth().signOut()"); await pg.wait_for_timeout(500)
    left['signed out'] = await pg.evaluate(LEFT703)
    await ctx.close()
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('.paper .box').focus()"); await pg.keyboard.press('Delete'); await pg.wait_for_timeout(150)
    await pg.evaluate("firebase.auth().signOut().then(()=>firebase.auth().signInWithEmailAndPassword('someone.else@vca.com','right-password'))"); await pg.wait_for_timeout(500)
    left['another account'] = await pg.evaluate(LEFT703)
    await ctx.close()
    ok('n703: signing out closes the open sheet and forgets the form: nothing of it stays on screen or in the address (the Publish sheet stayed over the sign-in)',
       all(v == {'scrims': 0, 'hash': '', 'mapping': False, 'name': False, 'gate': True} for v in left.values()), left)
    # 3 · Motion: with Reduce Motion, jumping to a box doesn't glide; the spinner fades instead of turning
    mo = {}
    for rm in (False, True):
        ctx, pg, errs = await forms700(br, dark=True)
        if rm: await pg.emulate_media(reduced_motion='reduce')
        await pg.evaluate(SPY703); await add700(pg); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.bitem').click()"); await pg.wait_for_timeout(300)
        mo['reduce' if rm else 'normal'] = [await pg.evaluate("window.__sv"), await pg.evaluate(SPIN703)]
        await ctx.close()
    ok('n703: with Reduce Motion, choosing a box in the list jumps to it on the page instead of gliding; without it, it still glides',
       mo['reduce'][0] and set(mo['reduce'][0]) == {'auto'} and 'smooth' in mo['normal'][0], mo)
    ok('n703: with Reduce Motion the spinner fades instead of turning; without it, it turns',
       mo['reduce'][1] == 'pvx703fade' and mo['normal'][1] == 'spin', mo)
    # 4 · SF Symbols: an icon beside words follows the person's text size
    rt = {}
    for fs in ('100%', '200%'):
        ctx, pg, errs = await forms700(br, vp=(1440, 900), dark=True)
        if fs != '100%': await pg.evaluate(f"document.documentElement.style.fontSize='{fs}'")
        await pg.wait_for_timeout(200); r = await pg.evaluate(RATIO703)
        await add700(pg); await pg.wait_for_timeout(300); r += await pg.evaluate(RATIO703)
        rt[fs] = r
        await ctx.close()
    ok('n703: icons beside words grow with the text: at 200 % they keep 0.9 of the text\'s size or more (0.47-0.57 before); at 100 % they are 14-16 pt as before',
       len(rt['200%']) >= 8 and min(x[1] for x in rt['200%']) >= 0.9 and all(13 <= x[0] <= 17 for x in rt['100%']),
       {k: sorted(set(x[1] for x in v)) for k, v in rt.items()})
    ok('n703: no errors on the page', not errs, errs[:3])
