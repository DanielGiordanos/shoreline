"""n603 · Grid against the HIG: Motion, Privacy, SF Symbols (round 4 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600, g600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
# what is left of the weekly report once the sign-in card is up
LEFT = """names=>{ const v=e=>!!e && !e.hidden && getComputedStyle(e).display!=='none' && e.getBoundingClientRect().width>0;
  const c=document.elementFromPoint(innerWidth/2, innerHeight/2), k=document.elementFromPoint(innerWidth-60, innerHeight-34);
  return {gate:document.getElementById('gate').classList.contains('on'), report:v(document.getElementById('rp')), scrim:v(document.getElementById('rp-scrim')),
    pill:v(document.getElementById('rp-pill')), pet:names.some(n=>document.documentElement.innerHTML.includes(n)), inert:document.querySelector('main.stage').inert===true,
    centre:!!(c&&c.closest('#gate')), corner:!!(k&&k.closest('#gate'))}; }"""
CLEAN = {'gate': True, 'report': False, 'scrim': False, 'pill': False, 'pet': False, 'inert': True, 'centre': True, 'corner': True}
ANIM = "(()=>{const c=getComputedStyle(document.getElementById('rp')); return [c.animationName, c.animationDuration]})()"


async def visits(pg):
    await pg.evaluate("location.hash='#visits/2026-10-12/door-to-doctor'"); await until(pg, OPEN, 4000); await pg.wait_for_timeout(300)


@section(id='t603', title='n603 · Grid: Motion, Privacy, SF Symbols (signing out clears the weekly report, Firebase from the site\'s own files, the drawer and messages show where they come from, the back chevron)',
         apps=['grid'], topics=['motion', 'privacy', 'symbols', 'hig'], engines=('chromium', 'webkit'))
async def s_t603(br):
    # ── Privacy: Firebase is the site's own copy ──
    html = open(os.path.join(BUILD, 'grid', 'index.html'), encoding='utf-8').read()
    own = [f for f in ('app', 'auth', 'firestore') if f'<script src="/assets/vendor/firebase-10.12.5/firebase-{f}-compat.js"></script>' in html
           and os.path.getsize(os.path.join(BUILD, 'assets', 'vendor', 'firebase-10.12.5', f'firebase-{f}-compat.js')) > 10000]
    ok('n603: Grid runs the site\'s own copies of Firebase (as Flow and Rounds, n379); no script comes from another site', len(own) == 3 and 'gstatic.com' not in html and 'src="http' not in html, own)

    # ── Privacy: signing out with a visits list open ──
    ctx, pg, errs = await g600(br, dark=False)
    await visits(pg)
    names = await pg.evaluate("[...document.querySelectorAll('#rp .rp-rec .nm')].map(e=>e.firstChild.textContent.trim()).filter(Boolean)")
    had = len(names) > 0
    await pg.evaluate("window.__n603=1; firebase.auth().signOut()"); await pg.wait_for_timeout(500)
    a = await pg.evaluate(LEFT, names)
    ok('n603: signing out closes and empties the weekly report: no pet name is left in the page, the Weekly report button is gone, and the sign-in card is on top with the canvas inert behind it', had and a == CLEAN, (names, a))
    await pg.keyboard.press('Tab'); f = await pg.evaluate("!!document.activeElement.closest('#gate')")
    ok('n603: …and Tab goes to the sign-in card (it stayed inside the report)', f, f)
    # another account, which can't open Grid
    await pg.evaluate("firebase.auth().signInWithEmailAndPassword('resident.a@vca.com','right-password')"); await pg.wait_for_timeout(500)
    await pg.evaluate("location.hash='#visits/2026-10-12/door-to-doctor'"); await pg.wait_for_timeout(500)
    b = await pg.evaluate(LEFT, names); said = await pg.evaluate("document.getElementById('gate-text').textContent")
    ok('n603: an account that can\'t open Grid sees nothing of the report, by the button or by a visits link', 'can’t open Grid' in said and b == CLEAN, (said, b))
    # a different account than the one that opened Grid starts from a fresh page (the test sign-in gives the same email a new uid)
    await pg.evaluate("firebase.auth().signOut()"); await pg.wait_for_timeout(300)
    await pg.evaluate("firebase.auth().signInWithEmailAndPassword('daniel.giordano@pravix.app','right-password')")
    fresh = await until(pg, "window.__n603===undefined && !!document.getElementById('gate')", 8000)
    ok('n603: when a different account signs in after the one that opened Grid, the page starts again, so nothing of the first workbook is left', fresh, fresh)
    ok('n603: no page errors (signing out and in)', not errs, errs[:2])
    await ctx.close()

    # ── Motion: the drawer and messages show where they come from, once ──
    ctx, pg, errs = await g600(br, dark=True)
    await pg.focus('#rp-pill'); await pg.keyboard.press('Enter'); await until(pg, OPEN, 4000)
    m = await pg.evaluate(ANIM); inside = await pg.evaluate("!!document.activeElement.closest('#rp')")
    ok('n603: on Mac the report drawer comes in from its side in 0.3 s, and is usable at once (the focus is already in it)', m == ['rp-n603-side', '0.3s'] and inside, (m, inside))
    await visits(pg); m2 = await pg.evaluate(ANIM)
    ok('n603: moving to a visits list inside the open drawer doesn\'t replay the entrance', m2[0] == 'none', m2)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelectorAll('#rp-recip [data-k=email]').forEach(i=>i.value='')")
    await pg.click('[data-save="recip"]'); await until(pg, "!document.getElementById('rp-toast').hidden", 4000)
    t = await pg.evaluate("(()=>{const c=getComputedStyle(document.getElementById('rp-toast')); return [c.animationName, c.animationDuration]})()")
    ok('n603: a message fades up in 0.2 s', t == ['rp-n603-msg', '0.2s'], t)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
    gone = await pg.evaluate("document.getElementById('rp').hidden")
    ok('n603: Esc closes the drawer at once', gone, gone)
    await pg.emulate_media(reduced_motion='reduce')
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 4000)
    r = await pg.evaluate(ANIM)
    ok('n603: with Reduce Motion the drawer only fades (0.15 s)', r == ['rp-n603-fade', '0.15s'], r)
    ok('n603: no page errors (Mac)', not errs, errs[:2])
    await ctx.close()

    ctx, pg, errs = await g600(br, vp=(390, 844), touch=True, dark=False)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 4000)
    m = await pg.evaluate(ANIM)
    ok('n603: on iPhone the report rises from the bottom in 0.3 s', m == ['rp-n603-rise', '0.3s'], m)
    # ── SF Symbols: going back carries the back chevron ──
    await visits(pg)
    c1 = await pg.evaluate("(()=>{const a=document.querySelector('#rp a.rp-back'), s=a&&a.querySelector('svg'); return a?[a.textContent.trim(), !!s && s.getAttribute('aria-hidden')==='true', s?Math.round(s.getBoundingClientRect().width):0]:null})()")
    await pg.evaluate("location.hash='#trend/door-to-doctor/2026-10-12'"); await pg.wait_for_timeout(400)
    c2 = await pg.evaluate("!!document.querySelector('#rp a.rp-back svg[aria-hidden=true]')")
    ok('n603: "The whole report" (back from a visits list or a trend) carries a drawn back chevron, hidden from VoiceOver', bool(c1) and c1[0] == 'The whole report' and c1[1] and c1[2] >= 12 and c2, (c1, c2))
    await ctx.close()

    # ── Motion: with Reduce Motion the "Opening Grid…" spinner keeps moving by fading ──
    out = []
    for rm in ('no-preference', 'reduce'):
        ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=True, seed=False)
        await pg.emulate_media(reduced_motion=rm)
        async def hold(route): pass
        await pg.route('**/engine.part*', hold)
        await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, "(()=>{const s=document.querySelector('#gridcraft_loading .spin'); return !!s && s.getBoundingClientRect().width>0})()", 8000)
        out.append(await pg.evaluate("(()=>{const s=document.querySelector('#gridcraft_loading .spin'); return s?getComputedStyle(s).animationName:null})()"))
        await ctx.close()
    ok('n603: the "Opening Grid…" spinner turns, and with Reduce Motion it fades in and out (it stood still, which reads as stalled)', out == ['spin', 'pvx-n603-wait'], out)
