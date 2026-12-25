"""n609 · Grid against the HIG: Offering help, Onboarding, Playing audio (round 10 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600
import re
# one admitted visit, so the list has a link to its treatment sheet (synthetic)
ADMIT = """(function(){ var w=window.__fs['grid_reports/2026-10-12']; if(!w) return; w.drill=w.drill||{};
  w.drill.admitted=[{pet:'Juniper', species:'Feline', code:'V-2001', id:'2001', when:'2026-10-14T03:20:00Z', tri:'P2', value:'Admitted', sub:'to the ICU'}]; })();"""

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
GATE = "document.getElementById('gate').classList.contains('on')"


def tip_ok(t):
    """Apple's tooltip rules: verb first, sentence case, no full stop, 75 characters at most."""
    return bool(t) and len(t) <= 75 and t[0].isupper() and not t.endswith('.') and t.split()[0] in ('Back', 'Open', 'See', 'Hide', 'Download', 'Print')


@section(id='t609', title='n609 · Grid: Offering help, Onboarding, Playing audio (the shell\'s Close, eye, Weekly report button and Sheet link say what they do on a Mac; help stays inline and device-neutral; no tutorial, no sound)',
         apps=['grid'], topics=['help', 'onboarding', 'audio', 'hig'], engines=('chromium', 'webkit'))
async def s_t609(br):
    # ── Offering help: tooltips on the report's controls ──
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600); await ctx.add_init_script(ADMIT)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, "!!document.getElementById('rp-pill') && !document.getElementById('rp-pill').hidden", 8000)
    pill = await pg.evaluate("document.getElementById('rp-pill').title")
    ok('n609 (HIG Offering help): the Weekly report button\'s tooltip says what pressing it does: "Open the report for Oct 12–18" (it had none)', pill == 'Open the report for Oct 12–18' and tip_ok(pill), pill)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 5000); await pg.wait_for_timeout(300)
    x = await pg.evaluate("[document.querySelector('#rp .rp-x').title, document.querySelector('#rp .rp-x').getAttribute('aria-label')]")
    ok('n609: the report\'s Close (an X) has the tooltip "Back to the sheet (Esc)" and keeps its name "Close" for VoiceOver', x == ['Back to the sheet (Esc)', 'Close'] and tip_ok(x[0]), x)
    await pg.evaluate("location.hash='#visits/2026-10-12/admitted'"); await pg.wait_for_timeout(700)
    s = await pg.evaluate("[...document.querySelectorAll('#rp .rp-rec a.go')].map(a=>[a.textContent, a.title])")
    ok('n609: a visit\'s Sheet link says where it goes: "Open in Treatment Sheets"', len(s) >= 1 and all(v == ['Sheet', 'Open in Treatment Sheets'] for v in s), s)
    await pg.evaluate("location.hash='#report/2026-10-12'"); await pg.wait_for_timeout(700)
    tips = await pg.evaluate("[...document.querySelectorAll('#rp [title], #rp-pill[title]')].map(e=>e.title)")
    ok('n609: every tooltip in the report starts with a verb, is in sentence case, has no full stop, and is at most 75 characters', tips and all(tip_ok(t) for t in tips), tips)
    words = await pg.evaluate("(document.getElementById('rp').innerText + ' ' + document.getElementById('rp-pill').innerText)")
    ok('n609 (HIG Offering help): the report\'s help is inline and names no device action ("click", "tap")', not re.search(r'\b(click|tap)', words, re.I) and 'usual range' in words, re.findall(r'\b(?:click|tap)\w*', words, re.I))
    ok('n609: no page errors (report)', not errs, errs[:3])
    await ctx.close()

    # ── Offering help: the sign-in card's eye ──
    ctx, pg, errs = await new_page(br, user='null', vp=(1440, 900), dark=False, seed=False)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, GATE, 8000); await pg.wait_for_timeout(300)
    e0 = await pg.evaluate("document.getElementById('gate-eye').title")
    await pg.click('#gate-eye'); await pg.wait_for_timeout(150)
    e1 = await pg.evaluate("[document.getElementById('gate-eye').title, document.getElementById('gate-eye').getAttribute('aria-label')]")
    ok('n609: the sign-in card\'s eye says what it does, and changes with it: "See what you typed", then "Hide what you typed"', [e0] + e1 == ['See what you typed', 'Hide what you typed', 'Hide password'], [e0] + e1)
    await ctx.close()

    # ── Onboarding and Playing audio ──
    src = ''.join(open(os.path.join(BUILD, 'grid', f), encoding='utf-8').read() for f in ('index.html', 'reports.js', 'gridcraft_web.js'))
    ok('n609 (HIG Onboarding): no tutorial, splash or permission request on first open (no Notification, geolocation, camera or microphone requests)',
       not re.search(r'requestPermission\(|getUserMedia\(|geolocation\.', src))
    ok('n609 (HIG Playing audio): Grid plays no sound (no audio element, Web Audio or media session)', not re.search(r'AudioContext|new Audio\(|<audio|mediaSession', src))
