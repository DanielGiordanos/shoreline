"""n510 · Directory against the HIG: Playing haptics, Printing, Ratings and reviews."""
import os, tempfile
from core import *
from helpers import *

U510 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
WIN510 = "Object.defineProperty(Navigator.prototype,'platform',{get:()=>'Win32',configurable:true});Object.defineProperty(Navigator.prototype,'userAgent',{get:()=>'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',configurable:true})"
SCHED510 = "try{localStorage.setItem('dir_sched_v1',JSON.stringify({'Heather Galano':[{off:true},{start:480,end:1080},{start:480,end:1080},{off:true},{start:600,end:1320},{start:480,end:1080},{off:true}]}))}catch(e){}"
BEFORE = "window.dispatchEvent(new Event('beforeprint'))"
AFTER = "window.dispatchEvent(new Event('afterprint'))"
SHOWN = """(()=>{const r=document.getElementById('n510-print');if(!r)return null;const kids=[...document.body.children].filter(e=>e!==r&&!['SCRIPT','STYLE','LINK','TEMPLATE','NOSCRIPT'].includes(e.tagName));
  const lum=c=>{const m=c.match(/[\\d.]+/g).map(Number);return (0.2126*m[0]+0.7152*m[1]+0.0722*m[2])/255};
  const cs=getComputedStyle(r),bs=getComputedStyle(document.body);
  return {root:cs.display,others:kids.filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id||e.className).slice(0,5),ink:lum(cs.color),paper:lum(bs.backgroundColor),
    ctrls:r.querySelectorAll('button,input,select,textarea,a[href]').length,kind:r.dataset.kind,h1:(r.querySelector('h1')||{}).textContent,text:r.textContent}})()"""


async def dir510(br, init=(), vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=U510, vp=vp, dark=True)
    await ctx.add_init_script(PINJS)
    for i in init:
        await ctx.add_init_script(i)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t510', title='n510 · Directory: ⌘P prints what you’re looking at on white paper — the list as a table, the open profile on one page, the reporting structure as an outline',
         apps=['directory'], topics=['printing', 'haptics', 'ratings'], engines=('chromium', 'webkit'))
async def s_t510(br):
    eng = br.browser_type.name
    ctx, pg, errs = await dir510(br, init=(WIN510, SCHED510))
    html = await pg.content()
    ok('no haptics: Directory never calls navigator.vibrate (nothing to make optional)', 'navigator.vibrate' not in html and '.vibrate(' not in html, '')
    ok('no rating or review prompt anywhere (an internal hospital app)', await pg.evaluate("!/rate (us|this app)|review us|app store|leave a review/i.test(document.body.innerText)") and 'requestReview' not in html, '')
    ok('a print layer is ready and hidden on screen', await pg.evaluate("(()=>{const r=document.getElementById('n510-print');return !!r && getComputedStyle(r).display==='none'})()"), '')

    # ── the list, in dark mode ──
    t0 = await pg.title()
    await pg.evaluate(BEFORE)
    await pg.emulate_media(media='print', color_scheme='dark')
    s = await pg.evaluate(SHOWN)
    ok('⌘P on the list prints only the printout: the top bar, search, chips, A–Z rail and cards are left out (it printed the whole screen)', s and s['root'] == 'block' and s['others'] == [], s and s['others'])
    ok('printed from dark mode it is dark ink on white paper (names came out light grey on white)', s and s['ink'] < 0.25 and s['paper'] > 0.95, s and (round(s['ink'], 2), round(s['paper'], 2)))
    ok('no buttons, fields or links on paper', s and s['ctrls'] == 0, s and s['ctrls'])
    n_cards = await pg.evaluate("(()=>{const ids=new Set();document.querySelectorAll('#favGrid .emp-card:not(.search-hidden),#empGrid .emp-card:not(.search-hidden)').forEach(c=>ids.add(c.dataset.id));return ids.size})()")
    n_rows = await pg.evaluate("document.querySelectorAll('#n510-print .n510-list tbody tr:not(.n510-letter)').length")
    ok('the printed list is the list on screen: one row per person shown, A–Z with letter headings', n_rows == n_cards and n_rows > 20 and await pg.evaluate("document.querySelectorAll('#n510-print .n510-letter').length>5"), (n_rows, n_cards))
    hdr = await pg.evaluate("[...document.querySelectorAll('#n510-print .n510-list thead th')].map(t=>t.textContent)")
    ok('the table has Name, Department, Phone, Ext. and Email, and its heading repeats on each page', hdr == ['Name', 'Department', 'Phone', 'Ext.', 'Email'] and await pg.evaluate("getComputedStyle(document.querySelector('#n510-print thead')).display==='table-header-group'"), hdr)
    ok('it says what was printed and when, and leaves out today’s on/off status (it goes stale on paper)', 'All team members · ' in s['text'] and 'Printed ' in s['text'] and 'Off today' not in s['text'] and 'On today' not in s['text'], s['text'][:120])
    ok('the file is named for what’s printed while printing, “Directory · All team members”', await pg.title() == 'Directory · All team members', await pg.title())
    await pg.emulate_media(media='null')
    await pg.evaluate(AFTER)
    ok('after printing, the title and the screen come back and the printout is emptied', await pg.title() == t0 and await pg.evaluate("document.getElementById('n510-print').innerHTML===''&&!document.body.classList.contains('n510-printing')"), await pg.title())
    if eng == 'chromium':
        f = tempfile.mktemp(suffix='.pdf'); await pg.pdf(path=f); pages_list = open(f, 'rb').read().count(b'/Type /Page') - open(f, 'rb').read().count(b'/Type /Pages')
        ok('the browser’s own print (Chrome’s print to PDF, which sends beforeprint/afterprint) gets the table: the whole team on a few pages (it was 17 pages of cards), title back after', 1 < pages_list <= 8 and await pg.title() == t0, (pages_list, await pg.title()))

    # ── a filtered list ──
    await pg.fill('#searchInput', 'onc'); await pg.wait_for_timeout(500)
    await pg.evaluate(BEFORE)
    sub = await pg.evaluate("document.querySelector('#n510-print .n510-sub').textContent")
    n_cards = await pg.evaluate("(()=>{const ids=new Set();document.querySelectorAll('#favGrid .emp-card:not(.search-hidden),#empGrid .emp-card:not(.search-hidden)').forEach(c=>ids.add(c.dataset.id));return ids.size})()")
    n_rows = await pg.evaluate("document.querySelectorAll('#n510-print .n510-list tbody tr:not(.n510-letter)').length")
    ok('a search prints only its matches and says so: “Matching “onc”” with the count', 'Matching “onc”' in sub and n_rows == n_cards and str(n_rows) in sub, (sub, n_rows, n_cards))
    await pg.evaluate(AFTER)
    await pg.fill('#searchInput', 'zzqx'); await pg.wait_for_timeout(400)
    await pg.evaluate(BEFORE)
    ok('when no one matches, the page says so instead of printing an empty table', await pg.evaluate("!document.querySelector('#n510-print table') && /No one matches/.test(document.getElementById('n510-print').textContent)"), '')
    await pg.evaluate(AFTER)
    await pg.fill('#searchInput', ''); await pg.wait_for_timeout(400)

    # ── an open profile ──
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(600)
    await pg.evaluate(BEFORE)
    await pg.emulate_media(media='print')
    s = await pg.evaluate(SHOWN)
    ok('with a profile open, ⌘P prints that profile, not the list behind it (it printed a floating panel beside an empty page)', s['kind'] == 'profile' and s['h1'] == 'Heather Galano' and s['others'] == [], (s['kind'], s['h1'], s['others']))
    ok('the profile on paper: contact, reporting, professional details and biography, with no buttons', all(x in s['text'] for x in ('Contact', '(475) 342-8546', 'Ext. 306', 'Heather.Galano@vca.com', 'Joe Beck', 'Professional', 'DACVIM', 'Biography')) and s['ctrls'] == 0, s['text'][:200])
    dr = await pg.evaluate("(()=>{const h=[...document.querySelectorAll('#n510-print h2')].find(x=>/^Direct reports/.test(x.textContent));return h&&[h.textContent,h.nextElementSibling.textContent.split(', ').length]})()")
    ok('their direct reports print too, as the profile lists them (“Direct reports · N”, every name)', dr and dr[0] == 'Direct reports · %d' % dr[1] and dr[1] > 5, dr)
    wk = await pg.evaluate("[...document.querySelectorAll('#n510-print .n510-week tr')].map(r=>r.textContent)")
    ok('the weekly schedule prints as seven days with hours, “Off” on days off', len(wk) == 7 and wk[0] == 'SundayOff' and wk[1].startswith('Monday8:00 AM') and 'Thursday10:00 AM' in wk[4], wk)
    ok('patient activity stays off paper', 'Patient' not in s['text'], '')
    ok('the file is named for the person: “Heather Galano · Directory profile”', await pg.title() == 'Heather Galano · Directory profile', await pg.title())
    await pg.emulate_media(media='null')
    if eng == 'chromium':
        f = tempfile.mktemp(suffix='.pdf'); await pg.pdf(path=f); b = open(f, 'rb').read()
        ok('the profile fits on one page', b.count(b'/Type /Page') - b.count(b'/Type /Pages') == 1, '')
    await pg.evaluate(AFTER)

    # ── Print… where people look: the Share sheet ──
    await pg.evaluate("window.__n510p=0;window.print=function(){window.__n510p++;};0")
    await pg.click('#drawer [onclick^="openShare"]'); await pg.wait_for_timeout(500)
    b = await pg.evaluate("(()=>{const b=document.querySelector('#shareScrim .dx-foot .n510-printb');return b&&{t:b.textContent.trim(),tip:b.title,first:b===b.parentNode.firstElementChild}})()")
    ok('the profile’s Share sheet has Print profile… (n516; was Print…), first in its row, its tooltip giving the key (Ctrl+P off a Mac)', b and b['t'] == 'Print profile…' and 'Ctrl+P' in b['tip'] and b['first'], b)
    await pg.click('#shareScrim .n510-printb'); await pg.wait_for_timeout(400)
    await until(pg, "document.getElementById('shareScrim').classList.contains('pvx-closed')", 2500)
    ok('Print… closes the sheet and opens printing, with the profile still open behind', await pg.evaluate("window.__n510p===1 && document.getElementById('shareScrim').classList.contains('pvx-closed') && document.getElementById('drawer').classList.contains('open')"),
       await pg.evaluate("[window.__n510p,document.getElementById('shareScrim').className]"))
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)

    # ── the shortcuts card ──
    await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
    row = await pg.evaluate("[...document.querySelectorAll('#shortcutsOverlay .kbd-row')].map(r=>r.textContent).find(t=>/Print/.test(t))")
    ok('the shortcuts card lists printing in this computer’s keys: “Ctrl P · Print the list or the open profile”', row == 'CtrlPPrint the list or the open profile', row)
    await pg.evaluate("toggleShortcuts(false)"); await pg.wait_for_timeout(200)

    # ── the reporting structure ──
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(700)
    await pg.focus('.oc-controls [data-zoom="in"]')
    await pg.evaluate("document.querySelector('.oc-viewport').scrollLeft=300")
    await pg.evaluate(BEFORE)
    await pg.emulate_media(media='print')
    s = await pg.evaluate(SHOWN)
    ok('in Organization, ⌘P prints the reporting structure as its outline, every team open (it printed one cut-off dark screen of the chart)', s['h1'] == 'Reporting structure' and s['others'] == [] and s['ctrls'] == 0 and all(x in s['text'] for x in ('Joe Beck', 'Gregory Lalka', 'Jordan Hanson')) and await pg.evaluate("!document.querySelector('#n510-print details')"), (s['h1'], s['others'], s['ctrls']))
    await pg.emulate_media(media='null')
    await pg.evaluate(AFTER)
    back = await pg.evaluate("[(document.querySelector('.oc-controls [data-oclist]').getAttribute('aria-checked')||document.querySelector('.oc-controls [data-oclist]').getAttribute('aria-pressed')),document.activeElement.getAttribute('data-zoom'),Math.round(document.querySelector('.oc-viewport').scrollLeft)]")
    ok('after printing, the chart on screen is as it was: still the chart, same place, focus on the same button', back[0] == 'false' and back[1] == 'in' and back[2] == 300, back)
    ok('no errors', not errs, errs)
    await ctx.close()

    # ── on a Mac the keys are ⌘ ──
    ctx, pg, errs = await dir510(br, init=("Object.defineProperty(Navigator.prototype,'platform',{get:()=>'MacIntel',configurable:true})",))
    await pg.evaluate("openDrawer(3)"); await pg.wait_for_timeout(500)
    await pg.click('#drawer [onclick^="openShare"]'); await pg.wait_for_timeout(400)
    ok('on a Mac the Print… tooltip says ⌘P', '⌘P' in (await pg.evaluate("document.querySelector('#shareScrim .n510-printb').title")), '')
    await ctx.close()
