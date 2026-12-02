"""n507 · Directory against the HIG: Launching, Loading, Managing accounts."""
from core import *
from helpers import *

U507 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
ST507 = "({view:dirView,filter:activeFilter,q:document.getElementById('searchInput').value,y:Math.round(scrollY),drawer:document.getElementById('drawer').classList.contains('open'),url:location.pathname+location.search,shown:document.querySelectorAll('#empGrid .emp-card:not(.search-hidden)').length,chip:(document.querySelector('.chip.active')||{}).textContent})"
BTN507 = "(()=>{const b=document.getElementById('logoutBtn');return {label:b.querySelector('.logout-label').textContent.trim(),aria:b.getAttribute('aria-label')}})()"


async def dir507(br, user=U507, vp=(1440, 900), path='/directory/'):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=True)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}{path}')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t507', title='n507 · Directory: comes back where it was left, says Sign in when nobody is, and has no second password',
         apps=['directory'], topics=['launching', 'loading', 'accounts'], engines=('chromium', 'webkit'))
async def s_t507(br):
    ctx, pg, errs = await dir507(br)
    # ── Launching ──
    await pg.click('.chip[onclick^="setFilter(\'Doctors\'"]'); await pg.fill('#searchInput', 'a'); await pg.wait_for_timeout(300)
    await pg.evaluate("window.scrollTo(0,500)"); await pg.wait_for_timeout(500)
    eid = await pg.evaluate("+document.querySelector('#empGrid .emp-card:not(.search-hidden)').dataset.id")
    await pg.evaluate(f"openDrawer({eid})"); await pg.wait_for_timeout(500)
    before = await pg.evaluate(ST507)
    ok('an open profile is in the address (?profile=…), so a reload or a copied address opens it', before['url'] == f'/directory/?profile={eid}', before)
    await pg.reload(); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(1400)
    r = await pg.evaluate(ST507)
    ok('after a reload: the same group, search, list and open profile (all were lost)', r['filter'] == 'Doctors' and r['q'] == 'a' and r['shown'] == before['shown'] and r['drawer'] and r['url'] == before['url'] and 'Doctors' in (r['chip'] or ''), [before, r])
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)
    c = await pg.evaluate(ST507)
    ok('closing the profile takes it out of the address', c['url'] == '/directory/' and not c['drawer'], c)
    await pg.evaluate("window.scrollTo(0,420)"); await pg.wait_for_timeout(500)
    await pg.evaluate("sessionStorage.clear()")   # a new launch: a new window, nothing from the last one but what was kept
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/'); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(1400)
    n = await pg.evaluate(ST507)
    ok('a new launch: the group and the place in the list come back; the search doesn’t carry over to a new window', n['filter'] == 'Doctors' and n['q'] == '' and abs(n['y'] - 420) <= 40, n)
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(400)
    await pg.evaluate("sessionStorage.clear()"); await pg.reload(); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(1400)
    o = await pg.evaluate(ST507)
    ok('Organization comes back as Organization', o['view'] == 'org', o)
    await pg.evaluate("setView('directory')"); await pg.evaluate("[...document.querySelectorAll('.chip')].find(c=>/^All/.test(c.textContent.trim())).click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("localStorage.setItem('dir_place:v1',JSON.stringify({view:'org',filter:'Doctors',y:900,at:Date.now()-13*3600e3}))")
    await pg.evaluate("sessionStorage.clear()"); await pg.reload(); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(1400)
    old = await pg.evaluate(ST507)
    ok('after 12 hours Directory opens fresh, with everyone', old['view'] == 'directory' and old['filter'] == 'all', old)

    # ── Loading: the list is there at once ──
    await pg.evaluate("sessionStorage.clear()")
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/', wait_until='domcontentloaded')
    first = await pg.evaluate("document.querySelectorAll('.emp-card').length")
    ok('the list is drawn as soon as the page is (nothing to wait for)', first > 20, first)
    await pg.wait_for_timeout(1200)

    # ── Managing accounts ──
    b = await pg.evaluate(BTN507)
    ok('signed in, the button is Log out, naming who is signed in (n263)', b['aria'] == 'Log out Daniel Giordano' and b['label'].endswith('Log out') and 'Sign in' not in b['label'], b)
    pw = await pg.evaluate("[document.querySelectorAll('input[type=password]').length, !!document.getElementById('pwInput'), /Editor Access/.test(document.body.innerHTML)]")
    ok('no second password: the old “Editor Access” box is gone', pw == [0, False, False], pw)
    ok('no page errors', not errs, errs[:2]); await ctx.close()

    ctx, pg, errs = await dir507(br, user='null', path='/directory/?profile=3')
    b = await pg.evaluate(BTN507)
    ok('signed out, the same button says Sign in, to VoiceOver too (it said Logout)', b == {'label': 'Sign in', 'aria': 'Sign in'}, b)
    nav = []
    pg.on('request', lambda r: nav.append(r.url) if r.is_navigation_request() and 'shoreline.pravix.app' in r.url else None)
    await pg.route('https://shoreline.pravix.app/**', lambda r: r.fulfill(status=200, content_type='text/html', body='<p>sign in</p>'))
    await pg.evaluate("pvxLogoutClick()"); await pg.wait_for_timeout(800)
    ok('Sign in opens Pravix sign-in and comes back to this profile afterwards', nav[:1] == ['https://shoreline.pravix.app/?next=%2Fdirectory%2F%3Fprofile%3D3'], nav)
    ok('no page errors (signed out)', not errs, errs[:2]); await ctx.close()
