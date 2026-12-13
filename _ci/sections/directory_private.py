"""Directory — staff phone numbers out of the public file (Dec 12 2026; security audit of Dec 7, finding H1).
The page's own copy has no phone numbers. Signed-in staff get the whole roster, phones included, from Firestore
(tenants/shoreline/directory/roster, staff-only), held in memory: it is never saved on the computer, and signing out forgets
it. The shared roster can't be created from this copy (it would have no phones), and Publish follows the same membership
the database rule checks. All phone numbers here are synthetic (555-1xxx)."""
import json, os, re
from core import ok, section, until, PORT, INIT, FAKE, WRAP

HERE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = open(os.path.join(HERE, 'directory', 'index.html'), encoding='utf-8').read()
_i = SRC.index('const EMPLOYEES = ['); EMP = json.loads(SRC[_i + len('const EMPLOYEES = '):SRC.index('];', _i) + 1])
ROSTER = [dict(e, phone='(203) 555-1%03d' % n) for n, e in enumerate(EMP)]
OWNER = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
STAFF = '{"uid":"u2","email":"tech.one@vca.com","displayName":"Tech One"}'
REAL = r'\((?!000\)|203\) 555)\d{3}\) ?\d{3}-\d{4}|tel:\+1(?!203555)\d{10}'


def seed(roster=True, role='owner', uid='u1'):
    d = {'staff_members/' + uid: {'active': True, 'tenant_id': 'shoreline', 'role': role}}
    if roster: d['tenants/shoreline/directory/roster'] = {'tenant_id': 'shoreline', 'records': ROSTER, 'revision': 3}
    return json.dumps(d)


async def page(br, user=OWNER, sd=None, no_roster=False):
    c = await br.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Los_Angeles', locale='en-US')
    for s in ('window.__noDirRoster=true;' if no_roster else '', INIT.replace('@@USER@@', user).replace('@@SEED@@', sd or seed()), FAKE, WRAP,
              "try{ sessionStorage.setItem('T_loads', String(1+Number(sessionStorage.getItem('T_loads')||0))); }catch(e){}"):
        if s: await c.add_init_script(s)
    async def route(r):
        u = r.request.url
        if u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else: await r.fulfill(status=204, body='')
    await c.route('**/*', route)
    p = await c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x)[:200]))
    await p.goto(f'http://127.0.0.1:{PORT}/directory/'); await p.wait_for_timeout(3000)
    return c, p, e

PHONES = "EMPLOYEES.filter(e=>String(e.phone||'').trim()).length"
STATE = "(document.querySelector('.pv-connect [role=status]')||{}).textContent||''"
PUB = "(()=>{ const b=document.getElementById('pv-publish'); return b?!b.disabled:null; })()"


@section(id='directory-private', title='Directory · no phone numbers in the public file; signed-in staff get them from the shared roster, in memory only; signing out forgets them; the roster can’t be created from the public copy',
         apps=['directory'], topics=['security', 'sign-in'], engines=('chromium', 'webkit'))
async def s_directory_private(br):
    ok('The public Directory file holds no real phone number (only the (000) and 555 placeholders)', not re.findall(REAL, SRC), re.findall(REAL, SRC)[:3])
    ok('…and every person in its own copy has an empty phone (all ' + str(len(EMP)) + ')', all(not e.get('phone') for e in EMP))
    ok('The old test copy of the Directory (directory-probe) is no longer served', not os.path.exists(os.path.join(HERE, 'directory-probe')))

    # signed out
    c, p, e = await page(br, user='null')
    html = await p.content()
    ok('Signed out · no phone number anywhere on the page', await p.evaluate(PHONES) == 0 and not re.findall(r'555-1\d{3}', html), (await p.evaluate(PHONES), re.findall(r'.{80}555-1\d{3}', html)[:2]))
    await c.close()

    # signed in, the shared roster exists
    c, p, e = await page(br)
    got = await until(p, PHONES + "===" + str(len(ROSTER)), 8000)
    txt = await p.evaluate("document.getElementById('empGrid').innerText")
    ok('Signed in · the roster comes from the shared directory, phones included, and the cards show them', got and '(203) 555-1000' in txt, (await p.evaluate(PHONES), await p.evaluate(STATE)))
    saved = await p.evaluate("localStorage.getItem('dir_employees')")
    ok('…held in memory only: nothing with a phone number is saved on this computer', not saved or '555-1' not in saved, (saved or '')[:120])
    ok('…and the owner can publish changes (the same membership the database rule checks)', await p.evaluate(PUB) is True, await p.evaluate(STATE))
    await p.keyboard.press('Meta+z' if 'Mac' in await p.evaluate('navigator.platform') else 'Control+z'); await p.wait_for_timeout(600)
    ok('…and Undo can’t bring back the copy without phone numbers (getting the shared roster isn’t a step to undo)', await p.evaluate(PHONES) == len(ROSTER), await p.evaluate(PHONES))
    await p.evaluate("localStorage.setItem('dir_employees', JSON.stringify([{id:1,phone:'(203) 555-0999'}]))")
    await p.evaluate("firebase.auth().signOut()"); await until(p, "sessionStorage.getItem('T_loads')==='2'", 8000); await p.wait_for_timeout(1500)
    left = await p.evaluate("localStorage.getItem('dir_employees')")
    ok('Signing out forgets the roster: the page reloads and nothing saved on this computer keeps a phone number', await p.evaluate("sessionStorage.getItem('T_loads')") == '2' and (not left or '555-0' not in left), left)
    ok('No page errors', not [x for x in e if 'cb is not a function' not in x and 'collectionGroup' not in x], e[:3])
    await c.close()

    # a copy saved by the earlier page (phones included) is dropped
    c, p, e = await page(br, user='null')
    await p.evaluate("localStorage.setItem('dir_employees_v','2026-09-11-rosterUpdate'); localStorage.setItem('dir_employees', JSON.stringify([{id:1,phone:'(203) 555-0777'}]))")
    await p.reload(); await p.wait_for_timeout(2500)
    ok('A copy the earlier Directory saved on this computer, phones included, is dropped the first time the new page opens', await p.evaluate("localStorage.getItem('dir_employees')") is None and await p.evaluate(PHONES) == 0)
    await c.close()

    # the shared roster doesn't exist yet
    c, p, e = await page(br, sd=seed(roster=False), no_roster=True)
    await until(p, STATE + ".indexOf('one-time import')>-1", 8000)
    ok('No shared roster yet · the page says so and Publish stays off, so a roster without phones is never created', 'one-time import' in await p.evaluate(STATE) and await p.evaluate(PUB) is False, (await p.evaluate(STATE), await p.evaluate(PUB)))
    await c.close()

    # a staff member without the editor membership
    c, p, e = await page(br, user=STAFF, sd=seed(role='technician', uid='u2'))
    await until(p, PHONES + "===" + str(len(ROSTER)), 8000)
    ok('A technician sees the phones but can’t publish (not owner, admin or directory editor)', await p.evaluate(PHONES) == len(ROSTER) and await p.evaluate(PUB) is False)
    await c.close()
