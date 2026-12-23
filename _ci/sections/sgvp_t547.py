"""SGVP — the n547 build's own checks (Dec 14 2026): HIG Launching, Loading, Managing accounts. Assets left out.
A profile drew itself, then hid and faded back in, with its figures counting up from 0. Curricula forgot their view and filters on
reload. Signed out, the top bar said "Logout" on every page, and the profile's sign-in said "Login", offered a "Register" that
only opened a note, and showed raw Firebase errors."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
LABEL = "(()=>{const b=document.getElementById('logoutBtn');const l=b&&b.querySelector('.logout-label');return b?[(l&&l.textContent)||'',b.getAttribute('aria-label'),getComputedStyle(b).visibility]:null})()"


async def page(br, path, user=INTERN, wait=2800):
    ctx, pg, errs = await new_page(br, user=user)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(wait)
    return ctx, pg, errs


@section(id='s547', title='n547 · SGVP · Launching, Loading, Managing accounts: a profile is drawn once with real figures; views remembered; "Sign in" when signed out',
         apps=['sgvp'], topics=['launching', 'loading', 'accounts'], engines=('chromium', 'webkit'))
async def s_s547(br):
    errs = []
    # 1. a profile, once drawn, stays drawn: nothing hides and fades back in; figures are real from the start
    ctx, pg, e = await new_page(br, user=INTERN)
    await ctx.add_init_script("""(()=>{window.__n547=[];const t0=performance.now();function s(){const h=document.querySelector('.hero-name-block');
      if(h){let o=1,x=h;while(x&&x!==document.documentElement){o*=+getComputedStyle(x).opacity;x=x.parentElement}
      const c=[...document.querySelectorAll('#heroPct,[data-key="currentWeek"]')].map(x=>x.textContent.trim()).join(' / ');window.__n547.push([Math.round(performance.now()-t0),o,c])}
      if(performance.now()-t0<2500)setTimeout(s,30)};setTimeout(s,0)})()""")
    await pg.goto(f'http://127.0.0.1:{PORT}/sgvp/interns/kristi-wenger/'); await pg.wait_for_timeout(2800)
    r = await pg.evaluate('window.__n547')
    seen = [x for x in r if x[1] > 0.95]
    hid = seen and any(x[1] < 0.5 for x in r if x[0] > seen[0][0])
    ok('Launching · a profile: once its name is shown it doesn\'t vanish and fade back in', bool(seen) and not hid, [x for x in r if x[1] < 0.95][:3])
    # the profile's own data arriving (hydrateAll, as after a Firestore pull) doesn't drop the figures to 0 and count them up
    r = await pg.evaluate("""(async()=>{const sel='#heroPct,[data-key="currentWeek"],#toxVacRem';const get=()=>[...document.querySelectorAll(sel)].map(x=>x.textContent.trim()).join(' / ');
      const before=get();const seen=new Set();hydrateAll();const t0=performance.now();while(performance.now()-t0<1500){seen.add(get());await new Promise(r=>requestAnimationFrame(r))}
      return [before,[...seen]]})()""")
    ok('Loading · a profile: when its data arrives, figures change straight to their value (no count-up from 0)', r[1] == [r[0]], r)
    errs += e; await ctx.close()
    # 2. a curriculum remembers its view and filters on reload
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/curriculum/')
    await pg.evaluate("setView('all'); setCurrFilter('surg')")
    await pg.reload(); await pg.wait_for_timeout(2500)
    r = await pg.evaluate("[document.getElementById('btnAllCurr').classList.contains('active'),pvxF.svc,document.getElementById('viewLabel').textContent]")
    ok('Launching · a curriculum opens the way it was left (Entire class, Surgery)', r[0] is True and r[1] == 'surg' and r[2] == 'Entire class', r)
    await pg.evaluate("setView('my'); setCurrFilter('svcall')")
    await pg.reload(); await pg.wait_for_timeout(2500)
    r = await pg.evaluate("[document.getElementById('btnMyCurr').classList.contains('active'),pvxF.svc]")
    ok('Launching · …and back to My curriculum, all services', r == [True, 'all'], r)
    errs += e; await ctx.close()
    # 3. signed out: the top bar's button says "Sign in" on every page; signed in, it still names the person
    for path in ('sgvp/', 'sgvp/interns/kristi-wenger/', 'sgvp/interns/kristi-wenger/curriculum/', 'sgvp/mentors/', 'sgvp/shadow-schedule/'):
        ctx, pg, e = await page(br, path, 'null')
        r = await pg.evaluate(LABEL)
        ok(f'Managing accounts · {path} signed out: the top bar reads “Sign in”, not “Logout”', r and r[0] == 'Sign in' and r[1] == 'Sign in' and r[2] == 'visible', r)
        errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/', INTERN)
    r = await pg.evaluate(LABEL)
    ok('Managing accounts · signed in, the button still names the person and logs out', r and 'Log out' in r[0] and 'Resident A' in r[0] and r[2] == 'visible', r)
    errs += e; await ctx.close()
    # 4. before sign-in is known, the button isn't shown saying "Logout"
    ctx, pg, e = await new_page(br, user='null')
    await ctx.add_init_script("""(()=>{window.__n547b=[];function s(){const b=document.getElementById('logoutBtn');if(b){const l=b.querySelector('.logout-label');
      if(getComputedStyle(b).visibility==='visible')window.__n547b.push(l?l.textContent:'')}if(window.__n547b.length<400)setTimeout(s,15)};setTimeout(s,0)})()""")
    await pg.goto(f'http://127.0.0.1:{PORT}/sgvp/shadow-schedule/'); await pg.wait_for_timeout(2500)
    r = await pg.evaluate('[...new Set(window.__n547b)]')
    ok('Managing accounts · the button never shows “Logout” to someone signed out, even while sign-in is being checked', r == ['Sign in'], r)
    errs += e; await ctx.close()
    # 5. Sign in from Mentors: the Overview's sign-in, then back to Mentors
    ctx, pg, e = await page(br, 'sgvp/mentors/', 'null')
    await pg.click('#logoutBtn'); await pg.wait_for_timeout(2500)
    at = await pg.evaluate('location.pathname')
    has = await pg.evaluate("!!document.querySelector('.pvx-si input[name=email]')")
    await pg.fill('.pvx-si input[name=email]', 'resident.a@vca.com'); await pg.fill('.pvx-si input[name=password]', 'right-password')
    await pg.click('.pvx-si-go'); await pg.wait_for_timeout(2500)
    back = await pg.evaluate('location.pathname')
    ok('Managing accounts · “Sign in” on Mentors opens the Overview\'s sign-in, then returns to Mentors', at == '/sgvp/' and has and back == '/sgvp/mentors/', [at, has, back])
    errs += e; await ctx.close()
    # 6. the profile's sign-in: says what it's for, no fake Register link, problems in words
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', 'null')
    r = await pg.evaluate("""(()=>{const o=document.getElementById('loginOverlay');return [getComputedStyle(o).display,o.querySelector('.login-title').textContent,
      o.querySelector('.login-btn').textContent,o.innerText.includes('VCA Shoreline staff'),/Register/.test(o.innerText),
      document.getElementById('loginUser').getAttribute('aria-label'),document.getElementById('loginPass').getAttribute('aria-label'),document.getElementById('loginError').getAttribute('role')]})()""")
    ok('Managing accounts · a profile signed out: “Sign in”, says who it\'s for, no Register link, named fields',
       r == ['flex', 'Sign in', 'Sign in', True, False, 'Email', 'Password', 'alert'], r)
    await pg.fill('#loginUser', 'resident.a@vca.com'); await pg.fill('#loginPass', 'wrong'); await pg.click('.login-btn'); await pg.wait_for_timeout(800)
    r = await pg.evaluate("document.getElementById('loginError').textContent")
    ok('Managing accounts · a wrong password is said in words, not a Firebase code', 'don’t match' in r and 'Firebase' not in r and 'auth/' not in r, r)
    errs += e; await ctx.close()
    ok('n547 pages: no script errors', not errs, errs[:3])
