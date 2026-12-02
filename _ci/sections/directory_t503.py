"""n503 · Directory against the HIG: Motion, Privacy, SF Symbols."""
from core import *
from helpers import *

U503 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
# card animations now running: [duration + delay, …]
CARDS503 = "document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.classList&&a.effect.target.classList.contains('emp-card')).map(a=>{const t=a.effect.getComputedTiming();return Math.round(t.duration+t.delay)})"


async def dir503(br, vp=(1440, 900), dark=True, touch=False, pre=None, reduce=False, wait=True):
    ctx, pg, errs = await new_page(br, user=U503, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    if pre: await ctx.add_init_script(pre)
    if reduce: await pg.emulate_media(reduced_motion='reduce')
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000)
    if wait: await pg.wait_for_timeout(1800)
    return ctx, pg, errs


@section(id='t503', title='n503 · Directory: the reveal belongs to launch, favourites belong to the person, No email is a slash',
         apps=['directory'], topics=['motion', 'privacy', 'symbols'], engines=('chromium', 'webkit'))
async def s_t503(br):
    # ── Motion ──
    ctx, pg, errs = await dir503(br, wait=False)
    seen = []
    for _ in range(12):
        a = await pg.evaluate(CARDS503)
        if a: seen = a; break
        await pg.wait_for_timeout(40)
    ok('launch: the first screen of cards settles in 0.4 s or less (it was 520 ms plus up to 105 ms)', (not seen) or max(seen) <= 400, seen)
    await pg.wait_for_timeout(1800)
    await pg.evaluate("(()=>{const c=document.querySelectorAll('.emp-card');c[Math.min(60,c.length-1)].scrollIntoView({block:'center'})})()"); await pg.wait_for_timeout(160)
    sc = await pg.evaluate(CARDS503)
    ok('scrolling the list sets no card in motion (each card rose as it came into view)', not sc, sc)
    await pg.evaluate("window.scrollTo(0,0);(document.querySelector('.stage')||document.documentElement).scrollTop=0"); await pg.fill('#searchInput', 'sur'); await pg.wait_for_timeout(160)
    se = await pg.evaluate(CARDS503); n = await pg.evaluate("document.querySelectorAll('#empGrid .emp-card').length")
    ok('typing in Search sets no card in motion', n >= 1 and not se, [n, se])
    await pg.fill('#searchInput', ''); await pg.wait_for_timeout(300)
    sp = await pg.evaluate("""(()=>{_sparkAt(200,200);const d=[...document.body.children].reverse().find(e=>e.tagName==='DIV'&&e.style.position==='fixed'&&e.querySelector('svg'));return d?Math.max(...getComputedStyle(d).transitionDuration.split(',').map(x=>parseFloat(x)*(x.includes('ms')?1:1000))):null})()""")
    ok('the favourite sparkle lasts 0.4 s or less', sp is not None and sp <= 400, sp)

    # ── SF Symbols ──
    v = await pg.evaluate("""(()=>{const n=document.querySelector('.emp-card .qa-none svg'),e=document.querySelector('.emp-card a.qa-btn svg');const m=document.getElementById('pvxN503Slash');
      return {none:!!n,slash:!!(n&&n.querySelector('path.n503-slash')),gap:!!(n&&n.querySelector('g[mask]')&&m),w:n?n.getBoundingClientRect().width:0,emailPlain:!!e&&!e.querySelector('.n503-slash'),hid:n&&n.getAttribute('aria-hidden'),
        label:n&&n.closest('button').getAttribute('aria-label')}})()""")
    ok('“No email” is the envelope’s slash variant, and Email is the plain envelope (they were one picture)', v['none'] and v['slash'] and v['gap'] and v['w'] >= 12 and v['emailPlain'] and (v['label'] or '').startswith('No email'), v)
    pid = await pg.evaluate("EMPLOYEES[5].id")
    st0 = await pg.evaluate("id=>{const b=document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"] .star-btn');return [b.getAttribute('aria-pressed'),getComputedStyle(b.querySelector('path')).fill]}", pid)
    await pg.evaluate("id=>document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"] .star-btn').click()", pid); await pg.wait_for_timeout(500)
    st1 = await pg.evaluate("id=>{const b=document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"] .star-btn');return [b.getAttribute('aria-pressed'),getComputedStyle(b.querySelector('path')).fill]}", pid)
    ok('the star says its state to VoiceOver and fills when chosen', st0[0] == 'false' and st0[1] == 'none' and st1[0] == 'true' and st1[1] != 'none', [st0, st1])

    # ── Privacy: favourites belong to the person ──
    ls = await pg.evaluate("id=>({mine:JSON.parse(localStorage.getItem('dir_favorites:u1')||'[]').includes(id),shared:localStorage.getItem('dir_favorites'),key:pvxN503Favs.key()})", pid)
    ok('a favourite is kept under the signed-in person, not for the whole browser', ls['mine'] and ls['shared'] is None and ls['key'] == 'dir_favorites:u1', ls)
    await pg.evaluate("pvxN503Favs.adopt({uid:'u2'})"); await pg.wait_for_timeout(400)
    b = await pg.evaluate("id=>({favs:favorites.length,cards:document.querySelectorAll('#favGrid .emp-card').length,star:document.querySelector('#empGrid .emp-card[data-id=\"'+id+'\"] .star-btn').getAttribute('aria-pressed')})", pid)
    ok('the next person to sign in on the same computer doesn’t see them', b['favs'] == 0 and b['cards'] == 0 and b['star'] == 'false', b)
    await pg.evaluate("pvxN503Favs.adopt({uid:'u1'})"); await pg.wait_for_timeout(400)
    a = await pg.evaluate("id=>({has:favorites.includes(id),cards:document.querySelectorAll('#favGrid .emp-card').length})", pid)
    ok('and the first person finds theirs again', a['has'] and a['cards'] >= 1, a)
    # forms about a colleague
    f = await pg.evaluate("['f-firstName','f-lastName','f-phone','f-ext','f-email','f-reportsTo'].map(i=>document.getElementById(i).getAttribute('autocomplete'))")
    ok('Add contact takes nothing from, and leaves nothing in, the browser’s form history (autocomplete off)', all(x == 'off' for x in f), f)
    await pg.evaluate("openDrawer(EMPLOYEES[2].id)"); await pg.wait_for_timeout(800)
    await pg.evaluate("openReport(EMPLOYEES[2].id)"); await until(pg, "!!document.getElementById('rp-reporter')", 3000)
    await pg.evaluate("document.getElementById('rp-reporter').focus()"); await pg.wait_for_timeout(100); await pg.evaluate("document.getElementById('rp-suggest').focus()"); await pg.wait_for_timeout(100)
    r = await pg.evaluate("[document.getElementById('rp-reporter').getAttribute('autocomplete'),document.getElementById('rp-suggest').getAttribute('autocomplete')]")
    ok('Report a problem: your own name may autofill, the colleague’s details may not', r == ['name', 'off'], r)
    ok('no page errors', not errs, errs[:2]); await ctx.close()

    # the old shared list goes to the first person who signs in, then is gone
    ctx, pg, errs = await dir503(br, pre="try{if(!sessionStorage.getItem('t503')){sessionStorage.setItem('t503','1');localStorage.setItem('dir_favorites','[4]')}}catch(e){}")
    m = await pg.evaluate("({mine:localStorage.getItem('dir_favorites:u1'),shared:localStorage.getItem('dir_favorites'),has:favorites.includes(4),cards:document.querySelectorAll('#favGrid .emp-card').length})")
    ok('stars saved before this build go to the first person who signs in, and the shared list is removed', m['mine'] == '[4]' and m['shared'] is None and m['has'] and m['cards'] == 1, m)
    await ctx.close()
    ctx, pg, errs = await dir503(br, reduce=True, wait=False)
    got = []
    for _ in range(10):
        got += await pg.evaluate(CARDS503); await pg.wait_for_timeout(40)
    ok('Reduce Motion: no card moves at launch', not got, got[:4]); await ctx.close()
