"""Pravix Command Center — people and roles (cc3, Dec 8 2026).
cc3        the owner's page: People (who is who, role, suspend and reactivate, an end time, a password reset email, a
           record for a new sign-in) and Roles (what each role can open: turned on, changed, fixed and turned off), with
           what each change writes: the person's record and its entry in the people log, in one write, eight people to
           a write at most; and what the page says when its rules aren't published or a write stops half way.
cc3-scope  what a record's answers change on a staff page (assets/pvx-scope.js): nothing until roles are on; then a
           closed area's links leave the top bar and its pages are covered by a card, and the record decides who may
           admit; the once-a-day note of who an account is; the owner looking at Pravix as a role.
The Firestore rules themselves are checked in the emulator (security/people-roles.test.cjs)."""
import os, re, json
from core import ok, section, until, PORT, INIT, FAKE, WRAP, SEED, BUILD as SITE
from command_cc1 import cc, wait, go, opened, SCAN, TAPS, FS, LIVE, DRAFT, _doc, OWNER
from command_cc2 import mock, publish_to, APP2

M_ = lambda role, **kw: dict({'active': True, 'tenant_id': 'shoreline', 'role': role, 'kura_owner': False, 'review_manager': False}, **kw)
W_ = lambda uid, email, name: {'uid': uid, 'email': email, 'name': name, 'seen_at': '2026-12-08T17:00:00Z'}
PEOPLE = {
    'staff_members/t1': M_('technician'), 'staff_members/t2': M_('technician'), 'staff_members/t3': M_('technician'),
    'staff_members/t4': M_('technician'), 'staff_members/t5': M_('technician'),
    'staff_members/d1': M_('staff'),                                  # the Directory lists this person as a doctor
    'staff_members/m1': M_('management', review_manager=True),
    'staff_members/r1': M_('reviewer'),
    'staff_members/x1': M_('doctor', active=False),                   # suspended
    'staff_members/e1': M_('intern', until='2020-01-01T00:00:00.000Z'),   # an end time that has passed
    'staff_members/n1': M_('liaison'),                                # has never opened Pravix: no name yet
    'staff_members/z9': {'active': True, 'tenant_id': 'another-hospital', 'role': 'doctor'},
    'pvx_people/shoreline/who/t1': W_('t1', 'tech.a@vca.com', 'Tech A'), 'pvx_people/shoreline/who/t2': W_('t2', 'tech.b@vca.com', 'Tech B'),
    'pvx_people/shoreline/who/t3': W_('t3', 'tech.c@vca.com', 'Tech C'), 'pvx_people/shoreline/who/t4': W_('t4', 'tech.d@vca.com', 'Tech D'),
    'pvx_people/shoreline/who/t5': W_('t5', 'tech.e@vca.com', ''),
    'pvx_people/shoreline/who/d1': W_('d1', 'demo.doctor@vca.com', 'Demo Doctor'),
    'pvx_people/shoreline/who/m1': W_('m1', 'demo.manager@vca.com', 'Demo Manager'),
    'pvx_people/shoreline/who/r1': W_('r1', 'demo.reviewer@vca.com', 'Demo Reviewer'),
    'pvx_people/shoreline/who/x1': W_('x1', 'demo.away@vca.com', 'Demo Away'),
    'pvx_people/shoreline/who/e1': W_('e1', 'demo.intern@vca.com', 'Demo Intern'),
}
# the Directory's list (assets/pvx-admit.js) says demo.doctor@ is a doctor; everyone else is asked of the real list
DIRECTORY = ("(function(){ if(window.top!==window) return; var real; Object.defineProperty(window,'PvxRoles',{configurable:true,get:function(){ return real; },"
             "set:function(v){ var r=v.resolve; v.resolve=function(e,n,x){ return /^demo\\.doctor@/.test(String(e||'').toLowerCase())?Promise.resolve('doctor'):r.call(v,e,n,x); }; real=v; }}); })();")
# the stand-in database gains: the people, an end time that survives being stored, and a count of each write's documents
# (window.__failBatch = n makes the n-th write from now fail once, the way a refusal does; window.__failAfter = k lets k more
# writes through and then refuses every one, until it is set back to -1)
SETUP = ("(function(){ if(window.top!==window) return; Object.assign(window.__fs, %s); var fsn=firebase.firestore, db=fsn(), b0=db.batch;"
         " fsn.Timestamp.fromDate=function(d){ return d.toISOString(); }; window.__batches=[]; window.__failBatch=0; window.__failAfter=-1;"
         " db.batch=function(){ var b=b0.call(db), n=0, s=b.set, c=b.commit; b.set=function(){ n++; return s.apply(b,arguments); };"
         "  b.commit=function(){ if(window.__failAfter===0) return Promise.reject({code:'permission-denied'}); if(window.__failAfter>0) window.__failAfter--; if(window.__failBatch>0&&--window.__failBatch===0) return Promise.reject({code:'permission-denied'}); window.__batches.push(n); return c.apply(b,arguments); }; return b; }; })();") % json.dumps(PEOPLE)
# the database refuses the people's records, as it does until the cc3 rules are published (the owner's own record still reads)
REFUSE3 = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
  function no(a,b){ var e=typeof b==='function'?b:null; setTimeout(function(){ if(e) e({code:'permission-denied'}); },0); return function(){}; }
  db.collection=function(n){ var q=col.call(db,n);
    if(n==='staff_members'){ q.where=function(){ return {onSnapshot:no}; }; return q; }
    if(n!=='pvx_people') return q; var d0=q.doc;
    q.doc=function(id){ var d=d0.call(q,id), c0=d.collection; d.collection=function(m){ var qq=c0.call(d,m); qq.onSnapshot=no; qq.orderBy=function(){ return qq; }; qq.limit=function(){ return qq; }; return qq; }; return d; }; return q; }; })();"""
TPL = {'admin': {'care': True, 'admit': True, 'program': True}, 'management': {'care': True, 'admit': True, 'program': True}, 'doctor': {'care': True, 'admit': True, 'program': True},
       'intern': {'care': True, 'admit': True, 'program': True}, 'liaison': {'care': True, 'admit': True, 'program': True},
       'technician': {'care': True, 'admit': False, 'program': True}, 'staff': {'care': True, 'admit': False, 'program': True}}
YES, NO_ADMIT = {'care': True, 'admit': True, 'program': True}, {'care': True, 'admit': False, 'program': True}
ROWS = """(()=>[...document.querySelectorAll('#ccPeople > li')].map(li=>({uid:li.dataset.uid,name:li.querySelector('.cc-row-title span').textContent,sub:li.querySelector('.cc-row-sub').textContent,
  tags:[...li.querySelectorAll('.cc-person-tags .cc-tag')].map(t=>t.textContent),you:!!li.querySelector('.cc-row-title .cc-tag'),role:(li.querySelector('select')||{}).value||null,
  fixed:(li.querySelector('.cc-role-fixed')||{}).textContent||null,manage:!!li.querySelector('button[id$="-more"]'),warn:(li.querySelector('.cc-row-main > .cc-warn-text')||{}).textContent||''})))()"""
SHEET = "(()=>{const d=document.getElementById('ccConfirm');return {open:d.open,title:document.getElementById('ccConfirmTitle').textContent,text:document.getElementById('ccConfirmText').textContent,lines:[...document.querySelectorAll('#ccConfirmList li')].map(l=>l.textContent),go:document.getElementById('ccConfirmGo').textContent,danger:document.getElementById('ccConfirmGo').classList.contains('is-danger'),err:document.getElementById('ccConfirmErr').textContent}})()"
MATRIX = "(()=>{const o={};document.querySelectorAll('#ccMatrix tbody tr[data-role]').forEach(tr=>{o[tr.dataset.role]=[...tr.querySelectorAll('input')].map(i=>i.disabled?(i.checked?'ON-locked':'locked'):i.checked)});return o})()"
LOGS = "(()=>Object.keys(window.__fs).filter(k=>k.indexOf('pvx_people/shoreline/log/')===0).map(k=>Object.assign({id:k.split('/').pop()},window.__fs[k])))()"
TOAST = "(document.querySelector('.cc-toast')||{}).textContent||''"
SELECTS = "(()=>[...document.querySelectorAll('select')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return [e.id,Math.round(r.width),Math.round(r.height)]}).filter(x=>x[2]<44||x[1]<44))()"


async def sheet(p): return await p.evaluate(SHEET)


async def confirm(p, done):
    """press the sheet's button and wait until it has closed and `done` holds"""
    await p.click('#ccConfirmGo')
    return await wait(p, f"!document.getElementById('ccConfirm').open && ({done})", 8000)


async def asked(p):
    return await wait(p, "document.getElementById('ccConfirm').open")


def rec(p, uid): return p.evaluate(FS, 'staff_members/' + uid)


@section(id='cc3', title='Command Center · people and roles: who is who, role, suspend, end time, reset email, a new record; what each role can open, turned on, changed, fixed and turned off; every change with its log entry',
         apps=['command'], topics=['behaviour', 'security', 'accounts', 'data-entry', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc3(br):
    src = open(os.path.join(SITE, 'command', 'index.html'), encoding='utf-8').read()
    ok('The page has People and Roles between Home and Settings, and loads the Directory’s list of who may admit from this site',
       re.findall(r'data-view="([a-z]+)"', src) == ['home', 'pulse', 'insights', 'money', 'people', 'roles', 'settings', 'activity'] and '<script src="/assets/pvx-admit.js"></script>' in src)

    c, p, e = await cc(br, extra=DIRECTORY + SETUP)
    await opened(p)
    await wait(p, "ccApp.state().people>0")
    home = await p.evaluate("(()=>{const a=document.getElementById('ccPeopleStat');return a?[a.getAttribute('href'),a.querySelector('.cc-stat-value').textContent,a.querySelector('.cc-stat-sub').textContent]:null})()")
    ok('Home shows how many people there are, how many are without access, and that roles are off; it opens People', home == ['#people', '14', '2 without access · Roles are off'], home)

    # 1 · People: the hospital's records, each with who it is
    await go(p, 'people'); await wait(p, "!!document.getElementById('ccPeople')")
    await wait(p, "/Directory lists/.test(document.getElementById('ccPeople').textContent)")
    rows = await p.evaluate(ROWS); by = {r['uid']: r for r in rows}
    ok('People lists this hospital’s 14 records and not another hospital’s: the owner first, then any other owner, then everyone by name', len(rows) == 14 and 'z9' not in by and [r['uid'] for r in rows[:2]] == ['u1', 'u-daniel.giordano@pravix.app']
       and [r['name'] for r in rows[2:]] == sorted([r['name'] for r in rows[2:]], key=str.lower), [(r['uid'], r['name']) for r in rows])
    ok('The count and how many are without access head the list', await p.evaluate("[document.getElementById('ccPeopleH').textContent,(document.getElementById('ccPeopleOff')||{}).textContent]") == ['14 people', '2 without access'])
    ok('A person is named from their own record; without a name, from their address; without a record, the row says why',
       by['t1']['name'] == 'Tech A' and by['t1']['sub'] == 'tech.a@vca.com' and by['t5']['name'] == 'Tech E' and by['n1']['name'] == 'Account n1' and by['n1']['sub'].startswith('No name yet'), [by['t1'], by['t5'], by['n1']])
    ok('The owner’s own row says You, with their name and address, and neither it nor another owner’s can be changed here',
       by['u1']['you'] and by['u1']['name'] == 'Daniel Giordano' and by['u1']['sub'] == 'daniel.giordano@pravix.app' and by['u1']['fixed'] == 'Owner' and not by['u1']['manage'] and by['u1']['role'] is None
       and by['u-daniel.giordano@pravix.app']['fixed'] == 'Owner' and not by['u-daniel.giordano@pravix.app']['manage'], [by['u1'], by['u-daniel.giordano@pravix.app']])
    ok('Each row says where the account stands in words: Active, Suspended, Access ended; and the special flags',
       by['t1']['tags'] == ['Active'] and by['x1']['tags'] == ['Suspended'] and by['e1']['tags'][0].startswith('Access ended ') and by['m1']['tags'] == ['Active', 'Review manager'] and by['u1']['tags'] == ['Owner'], [by[k]['tags'] for k in ('t1', 'x1', 'e1', 'm1', 'u1')])
    ok('Everyone else has their role in a menu, and Manage', all(by[k]['role'] and by[k]['manage'] for k in by if k not in ('u1', 'u-daniel.giordano@pravix.app')) and by['t1']['role'] == 'technician' and by['r1']['role'] == 'reviewer')
    ok('Where the Directory lists someone as a doctor but their account’s role couldn’t admit, the row says so',
       by['d1']['warn'] == 'The Directory lists Demo Doctor as a doctor. As Staff, they couldn’t admit once roles are on.' and not by['t1']['warn'] and not by['m1']['warn'], by['d1']['warn'])
    ok('The role menu is labelled with the person’s name', await p.evaluate("document.getElementById('ccP-t1-role').getAttribute('aria-label')") == 'Role for Tech A')

    # 2 · a role: asked first; cancelled, nothing is written and the menu goes back
    await p.select_option('#ccP-t1-role', 'doctor'); await asked(p)
    s = await sheet(p)
    ok('Changing a role asks first, in plain words', s['title'] == 'Change Tech A to Doctor?' and s['lines'] == ['Role: Technician → Doctor'] and s['go'] == 'Change role' and not s['danger'], s)
    await p.click('#ccConfirmCancel'); await wait(p, "!document.getElementById('ccConfirm').open && document.getElementById('ccP-t1-role').value==='technician'")
    ok('Cancelled: the menu is back on Technician and nothing was written', await p.evaluate("document.getElementById('ccP-t1-role').value") == 'technician' and (await rec(p, 't1'))['role'] == 'technician' and await p.evaluate(LOGS) == [])
    await p.select_option('#ccP-t1-role', 'doctor'); await asked(p)
    ok('Confirmed: the record changes', await confirm(p, "(window.__fs['staff_members/t1']||{}).role==='doctor'"))
    r = await rec(p, 't1'); logs = await p.evaluate(LOGS)
    ok('The record keeps its hospital and flags, and names who changed it and its log entry',
       r['role'] == 'doctor' and r['active'] is True and r['tenant_id'] == 'shoreline' and r['kura_owner'] is False and r['review_manager'] is False and r['changed_by_uid'] == 'u1' and bool(r['changed_at'])
       and 'access' not in r and 'until' not in r and len(logs) == 1 and r['log_id'] == logs[0]['id'], [r, logs])
    L = logs[0]
    ok('The log entry says who was changed, by whom, and the role before and after', L['uid'] == 't1' and L['who'] == 'Tech A' and L['kind'] == 'role' and L['by'] == 'daniel.giordano@pravix.app' and L['by_uid'] == 'u1'
       and L['before']['role'] == 'technician' and L['after']['role'] == 'doctor' and bool(L['at']), L)
    ok('The record and its entry went in one write', await p.evaluate("window.__batches") == [2])
    ok('The page says it is done', await p.evaluate(TOAST) == 'Tech A is now Doctor.')
    await p.select_option('#ccP-m1-role', 'admin'); await asked(p); await confirm(p, "(window.__fs['staff_members/m1']||{}).role==='admin'")
    ok('A review manager keeps that flag through a role change', (await rec(p, 'm1'))['review_manager'] is True)
    await p.select_option('#ccP-t2-role', 'reviewer'); await asked(p)
    ok('Making someone a reviewer says what that means', (await sheet(p))['lines'] == ['Role: Technician → Reviewer', 'A reviewer opens Intern reviews and nothing else.'])
    await p.click('#ccConfirmCancel'); await wait(p, "!document.getElementById('ccConfirm').open")

    # 3 · Manage: suspend and reactivate
    await p.click('#ccP-t1-more'); await wait(p, "!!document.getElementById('ccP-t1-panel')")
    ok('Manage opens the person’s panel, says so to assistive technology, and keeps the keyboard on its button',
       await p.evaluate("(()=>{const b=document.getElementById('ccP-t1-more');return [b.getAttribute('aria-expanded'),b.getAttribute('aria-controls'),b.textContent,document.activeElement===b,document.getElementById('ccP-t1-panel').getAttribute('aria-label')]})()")
       == ['true', 'ccP-t1-panel', 'Close', True, 'Manage Tech A'])
    await p.click('#ccP-t1-suspend'); await asked(p); s = await sheet(p)
    ok('Suspending asks first, says it takes effect at once and removes nothing, and its button is the red one',
       s['title'] == 'Suspend Tech A?' and 'at once' in s['text'] and 'Nothing they entered is removed' in s['text'] and s['go'] == 'Suspend' and s['danger'], s)
    ok('Confirmed: the record is inactive', await confirm(p, "(window.__fs['staff_members/t1']||{}).active===false"))
    await wait(p, "!!document.getElementById('ccP-t1-reactivate')")
    ok('The row says Suspended, the count goes up, and the panel offers Reactivate',
       (await p.evaluate(ROWS))[[x['uid'] for x in await p.evaluate(ROWS)].index('t1')]['tags'] == ['Suspended'] and await p.evaluate("document.getElementById('ccPeopleOff').textContent") == '3 without access')
    ok('…with a log entry of its own kind', [x['kind'] for x in await p.evaluate(LOGS) if x['uid'] == 't1'].count('suspend') == 1)
    await p.click('#ccP-t1-reactivate'); await asked(p)
    ok('Reactivating is not a red button', not (await sheet(p))['danger'] and (await sheet(p))['title'] == 'Reactivate Tech A?')
    ok('Reactivated: active again', await confirm(p, "(window.__fs['staff_members/t1']||{}).active===true") and (await rec(p, 't1'))['role'] == 'doctor')

    # 4 · an end time: must be ahead; set, then removed
    past, ahead = await p.evaluate("(()=>{const f=t=>{const d=new Date(t),p=n=>('0'+n).slice(-2);return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())};return [f(Date.now()-3600e3),f(Date.now()+3*86400e3)]})()")
    ok('With no end time typed, Set end time is off and there is nothing to remove', await p.evaluate("[document.getElementById('ccP-t1-until-set').disabled,!!document.getElementById('ccP-t1-until-clear')]") == [True, False])
    await p.fill('#ccP-t1-until', past); await p.dispatch_event('#ccP-t1-until', 'change'); await wait(p, "!!document.getElementById('ccP-t1-past')")
    ok('A time that has passed is refused in words, tied to the field', await p.evaluate("[document.getElementById('ccP-t1-past').textContent,document.getElementById('ccP-t1-past').getAttribute('role'),document.getElementById('ccP-t1-until').getAttribute('aria-describedby'),document.getElementById('ccP-t1-until-set').disabled]")
       == ['That time has already passed.', 'alert', 'ccP-t1-past', True])
    await p.fill('#ccP-t1-until', ahead); await p.dispatch_event('#ccP-t1-until', 'change'); await wait(p, "!document.getElementById('ccP-t1-until-set').disabled")
    await p.click('#ccP-t1-until-set'); await asked(p)
    ok('Setting an end time asks first', (await sheet(p))['title'].startswith('End access for Tech A ') and (await sheet(p))['go'] == 'Set end time')
    ok('Confirmed: the record carries the end time', await confirm(p, "!!(window.__fs['staff_members/t1']||{}).until"))
    await wait(p, "/^Access ends /.test((document.querySelector('#ccPeople > li[data-uid=t1] .cc-person-tags .cc-tag')||{}).textContent||'')")
    r = await rec(p, 't1')
    ok('…as a time, three days ahead, and the row says when access ends', abs(await p.evaluate("Date.parse(window.__fs['staff_members/t1'].until)-Date.now()") - 3 * 86400e3) < 120e3
       and await p.evaluate("[...document.querySelectorAll('#ccPeople > li[data-uid=t1] .cc-person-tags .cc-tag')].map(t=>t.textContent)[0].indexOf('Access ends ')") == 0, r)
    await wait(p, "!!document.getElementById('ccP-t1-until-clear')")
    await p.click('#ccP-t1-until-clear'); await asked(p)
    ok('Removed: the record has no end time at all, and both changes are in the log', await confirm(p, "!('until' in (window.__fs['staff_members/t1']||{}))")
       and [x['kind'] for x in await p.evaluate(LOGS) if x['uid'] == 't1'].count('until') == 2)

    # 5 · the password reset email
    await p.click('#ccP-t1-reset'); await asked(p); s = await sheet(p)
    ok('A reset email asks first and says where it goes', s['title'] == 'Send Tech A a password reset email?' and 'tech.a@vca.com' in s['text'] and s['go'] == 'Send email', s)
    await confirm(p, "(window.__fsResets||[]).length===1")
    ok('It is sent to the person’s address, and the page says so', await p.evaluate("window.__fsResets") == ['tech.a@vca.com'] and await p.evaluate(TOAST) == 'Reset email sent to tech.a@vca.com.')
    await p.click('#ccP-t1-more'); await p.click('#ccP-n1-more'); await wait(p, "!!document.getElementById('ccP-n1-panel')")
    ok('One panel is open at a time, and an account with no address yet can’t be sent one (the panel says why)',
       await p.evaluate("[!!document.getElementById('ccP-t1-panel'),document.getElementById('ccP-n1-reset').disabled,/how its address is known/.test(document.getElementById('ccP-n1-panel').textContent)]") == [False, True, True])
    ok('The panel ends with the account’s ID', await p.evaluate("document.querySelector('#ccP-n1-panel .cc-id').textContent") == 'Account ID n1')
    await p.click('#ccP-n1-more')

    # 6 · a record for a new sign-in
    await p.click('#ccAddGo'); await wait(p, "document.getElementById('ccAddErr').textContent.length>0")
    ok('Add a person with nothing typed says what to paste', await p.evaluate("document.getElementById('ccAddErr').textContent") == 'Paste the account’s User UID.')
    await p.fill('#ccAddUid', 'not a uid'); await p.click('#ccAddGo'); await wait(p, "/28 letters/.test(document.getElementById('ccAddErr').textContent)")
    ok('…a UID that can’t be one says what one looks like', await p.evaluate("document.getElementById('ccAddErr').textContent") == 'A User UID is 28 letters and digits, with no spaces.')
    NEW = 'Zq7Hn2Lk9Pw4Xc6Vb1Mt8Rs3Yd5F'
    n0 = len(await p.evaluate(LOGS))
    await p.fill('#ccAddUid', NEW); await p.select_option('#ccAddRole', 'technician'); await p.click('#ccAddGo'); await asked(p); s = await sheet(p)
    ok('A valid one asks first, with the account and the role', s['title'] == 'Add this account as Technician?' and s['lines'] == ['Account ID: ' + NEW] and s['go'] == 'Add person', s)
    ok('Confirmed: the record exists', await confirm(p, f"!!window.__fs['staff_members/{NEW}']"))
    r = await rec(p, NEW); L = [x for x in await p.evaluate(LOGS) if x['uid'] == NEW]
    ok('The new record is an active technician of this hospital with both flags off, and its log entry has no "before"',
       r['active'] is True and r['role'] == 'technician' and r['tenant_id'] == 'shoreline' and r['kura_owner'] is False and r['review_manager'] is False and len(L) == 1 and L[0]['kind'] == 'add' and 'before' not in L[0] and r['log_id'] == L[0]['id'], [r, L])
    await wait(p, "document.getElementById('ccPeopleH').textContent==='15 people'")
    ok('The list has 15 people now and the form is empty again', await p.evaluate("[document.getElementById('ccPeopleH').textContent,document.getElementById('ccAddUid').value]") == ['15 people', ''])
    await p.fill('#ccAddUid', NEW); await p.click('#ccAddGo'); await wait(p, "/already/.test(document.getElementById('ccAddErr').textContent)")
    ok('The same account can’t be added twice', await p.evaluate("document.getElementById('ccAddErr').textContent") == 'That account is already in the list.' and len(await p.evaluate(LOGS)) == n0 + 1)
    await p.fill('#ccAddUid', '')
    ok('The page says what it can’t do yet, and why', await p.evaluate("/Create a sign-in or delete an account/.test(document.getElementById('ccLimH').parentElement.textContent) && /paid Firebase plan/.test(document.getElementById('ccLimH').parentElement.textContent)"))

    # 7 · Roles: off, with the matrix where it starts
    await go(p, 'roles'); await wait(p, "!!document.getElementById('ccMatrix')")
    m = await p.evaluate(MATRIX)
    ok('Roles starts off, and says what that means', await p.evaluate("[document.getElementById('ccRolesState').textContent,document.getElementById('ccRolesText').textContent]")
       == ['Off', 'Roles are off. Every staff account opens what it always did, and who may admit follows the Directory.'])
    ok('The matrix starts with everything open, except that technicians and staff don’t admit', m == {k: [True, True, True] if k not in ('technician', 'staff') else [True, False, True] for k in TPL}, m)
    ok('Each row counts its people; Owner and Reviewer are there and can’t be changed',
       await p.evaluate("[...document.querySelectorAll('#ccMatrix tbody tr')].map(tr=>tr.querySelector('th').textContent+'|'+(tr.dataset.role?'':tr.querySelector('td').textContent))")
       == ['Admin1 person|', 'Management0 people|', 'Doctor3 people|', 'Intern1 person|', 'Liaison1 person|', 'Technician5 people|', 'Staff1 person|', 'Owner2 people|Everything, always. It can’t be changed here.', 'Reviewer1 person|Intern reviews only.'])
    ok('Every tick is labelled with its role and what it opens', await p.evaluate("document.getElementById('ccM-technician-admit').getAttribute('aria-label')") == 'Technician: Admit patients')
    await p.click('label[for=ccM-liaison-care]'); await wait(p, "document.getElementById('ccM-liaison-admit').disabled")
    ok('Closing the patient care apps for a role takes admitting with it, and the page says the change isn’t applied',
       (await p.evaluate(MATRIX))['liaison'] == [False, 'locked', True] and await p.evaluate("!!document.querySelector('#ccRolesH + .cc-warn-text') && !!document.getElementById('ccRolesReset')"))
    await p.click('#ccRolesReset'); await wait(p, "!document.getElementById('ccRolesReset')")
    ok('Reset puts the matrix back', await p.evaluate(MATRIX) == m)
    ok('There is nothing to look at "as a role" while roles are off', not await p.evaluate("!!document.getElementById('ccViewAs')"))

    # 8 · turned on: the setting is published, then every person's three answers are written, eight people to a write
    await go(p, 'settings'); await wait(p, "!!document.querySelector('#ccSet-system-test_note')")
    await p.fill('#ccSet-system-test_note', 'kept'); await p.click('#ccSet-system-test_note-stage'); await wait(p, f"!!window.__fs['{DRAFT}']")
    ok('What each role can open has no row in Settings', not await p.evaluate("!!document.querySelector('[data-setting=\"access.roles\"]')"))
    await go(p, 'roles'); await wait(p, "!!document.getElementById('ccRolesOn')")
    await p.evaluate("window.__batches=[]"); n0 = len(await p.evaluate(LOGS))
    await p.click('#ccRolesOn'); await asked(p); s = await sheet(p)
    ok('Turning roles on asks first and says who loses what: the doctor whose account is Staff, by name, with what to do about it; and who couldn’t be checked',
       s['title'] == 'Turn roles on?' and s['go'] == 'Turn on' and s['lines'] == ['Can no longer admit patients: Demo Doctor', 'Can admit patients: Demo Intern, Demo Manager, Tech A, Demo Away',
       'Not checked against the Directory, because they haven’t opened Pravix since this list began, and won’t be able to admit: Account Zq7Hn2',
       'The Directory says Demo Doctor admits. If that’s right, change their role in People first.'], s)
    ok('Turned on', await confirm(p, f"(window.__fs['{LIVE}']||{{}}).seq===1 && ccApp.state().rolesOn && ccApp.state().drift===0"))
    live = await p.evaluate(FS, LIVE)
    ok('The matrix is published as version 1 of the live settings, with its log entry', live['values'] == {'access': {'roles': TPL}} and (await p.evaluate(FS, 'pvx_config/shoreline/log/000001'))['changes'][0]['id'] == 'access.roles', live)
    ok('…the public copy holds none of it', (await p.evaluate(FS, 'pvx_public/shoreline'))['values'] == {})
    ok('…and what was staged in Settings is still staged', (await p.evaluate(FS, DRAFT))['items'] == [{'id': 'system.test_note', 'value': 'kept'}])
    recs = {u: await rec(p, u) for u in ['t1', 't2', 't3', 't4', 't5', NEW, 'd1', 'm1', 'x1', 'e1', 'n1', 'u2', 'r1', 'u1']}
    ok('Every staff record now carries its role’s three answers',
       recs['t1']['access'] == YES and recs['t2']['access'] == NO_ADMIT and recs[NEW]['access'] == NO_ADMIT and recs['d1']['access'] == NO_ADMIT and recs['m1']['access'] == YES and recs['x1']['access'] == YES
       and recs['e1']['access'] == YES and recs['n1']['access'] == YES and recs['u2']['access'] == YES, {k: v.get('access') for k, v in recs.items()})
    ok('A reviewer’s and the owner’s records are left alone', 'access' not in recs['r1'] and 'access' not in recs['u1'] and 'log_id' not in recs['u1'])
    ok('What a record already had is kept: a suspension, an end time, a flag', recs['x1']['active'] is False and recs['e1']['until'] == '2020-01-01T00:00:00.000Z' and recs['m1']['review_manager'] is True)
    b = await p.evaluate("window.__batches"); added = [x for x in (await p.evaluate(LOGS)) if x['kind'] == 'access']
    ok('12 people were written with 12 log entries, never more than eight people in one write', sum(b) == 24 and max(b) <= 16 and len(b) == 2 and len(added) == 12 and len(await p.evaluate(LOGS)) == n0 + 12, b)
    ok('Each entry names its person and the answers after', all(x['after']['access'] in (YES, NO_ADMIT) and x['before']['access'] is None and recs[x['uid']]['log_id'] == x['id'] for x in added))
    await wait(p, "document.getElementById('ccRolesState').textContent==='On'")
    ok('Roles says it is on and that everyone matches', await p.evaluate("[document.getElementById('ccRolesState').textContent,document.getElementById('ccRolesText').textContent,!!document.getElementById('ccRolesOn'),!!document.getElementById('ccRolesOff')]")
       == ['On', 'Roles are on. Everyone matches their role.', False, True])
    links = await p.evaluate("[...document.querySelectorAll('#ccViewAs a')].map(a=>[a.textContent,a.getAttribute('href'),a.target,a.rel,a.getAttribute('aria-label')])")
    ok('Now each role can be looked at: a link per role that opens Flow in a new tab', [x[1] for x in links] == ['/?pvx-as=' + k for k in list(TPL) + ['reviewer']] and all(x[2] == '_blank' and x[3] == 'noopener' for x in links)
       and links[5][4] == 'See Pravix as Technician', links)

    # 9 · with roles on, a role change and a new record carry the role's answers
    await go(p, 'people'); await wait(p, "!!document.getElementById('ccP-d1-role')")
    ok('The Directory warning now says what is true today', (await p.evaluate(ROWS))[[x['uid'] for x in await p.evaluate(ROWS)].index('d1')]['warn'] == 'The Directory lists Demo Doctor as a doctor. As Staff, they can’t admit.')
    await p.select_option('#ccP-d1-role', 'doctor'); await asked(p)
    ok('Changing a role now also says which answers change', (await sheet(p))['lines'] == ['Role: Staff → Doctor', 'Admit patients: no → yes'])
    await confirm(p, "(window.__fs['staff_members/d1']||{}).role==='doctor'")
    ok('…and the record gets the new role’s answers in the same write', (await rec(p, 'd1'))['access'] == YES)
    await wait(p, "!document.querySelector('#ccPeople > li[data-uid=d1] .cc-row-main > .cc-warn-text')")
    ok('…so the warning is gone', True)
    NEW2 = 'Ab1Cd2Ef3Gh4Ij5Kl6Mn7Op8Qr9S'
    await p.fill('#ccAddUid', NEW2); await p.select_option('#ccAddRole', 'staff'); await p.click('#ccAddGo'); await asked(p)
    ok('Adding someone now says what they won’t be able to do', (await sheet(p))['lines'] == ['Account ID: ' + NEW2, 'Admit patients: no'])
    await confirm(p, f"!!window.__fs['staff_members/{NEW2}']")
    ok('…and their record starts with their role’s answers', (await rec(p, NEW2))['access'] == NO_ADMIT)
    await p.select_option('#ccP-t2-role', 'reviewer'); await asked(p); await confirm(p, "(window.__fs['staff_members/t2']||{}).role==='reviewer'")
    ok('Someone made a reviewer has no answers on their record: a reviewer opens Intern reviews only', 'access' not in await rec(p, 't2'))

    # 10 · a record that doesn't match (added in the Firebase console) is found and fixed, without a new settings version
    await p.evaluate("firebase.firestore().collection('staff_members').doc('c1').set({active:true,tenant_id:'shoreline',role:'technician'})")
    await go(p, 'roles'); await wait(p, "!!document.getElementById('ccRolesFix')")
    ok('Roles notices a record that doesn’t match its role, and offers to fix it', await p.evaluate("[document.getElementById('ccRolesState').textContent,document.getElementById('ccRolesText').textContent,document.getElementById('ccRolesFix').textContent]")
       == ['Needs attention', '1 person doesn’t match their role yet.', 'Fix 1 person'])
    await p.click('#ccRolesFix'); await asked(p); s = await sheet(p)
    ok('Fixing asks first', s['title'] == 'Fix 1 person?' and s['go'] == 'Fix', s)
    ok('Fixed, and the settings are still version 1', await confirm(p, "ccApp.state().drift===0") and (await rec(p, 'c1'))['access'] == NO_ADMIT and (await p.evaluate(FS, LIVE))['seq'] == 1)

    # 11 · the matrix is changed: a new version, and only the people it touches are written
    await p.evaluate("window.__batches=[]")
    await p.click('label[for=ccM-technician-admit]'); await wait(p, "!!document.getElementById('ccRolesApply')")
    await p.click('#ccRolesApply'); await asked(p); s = await sheet(p)
    ok('Applying a change says who gains what', s['title'] == 'Apply these changes?' and len(s['lines']) == 1 and s['lines'][0].startswith('Can admit patients: ') and 'Tech C' in s['lines'][0] and 'Tech A' not in s['lines'][0], s)
    ok('Applied as version 2', await confirm(p, f"(window.__fs['{LIVE}']||{{}}).seq===2 && ccApp.state().drift===0"))
    ok('Technicians admit now, staff still don’t, and only the five technicians’ records were written',
       (await rec(p, 't3'))['access'] == YES and (await rec(p, NEW2))['access'] == NO_ADMIT and (await p.evaluate(FS, LIVE))['values']['access']['roles']['technician'] == YES and await p.evaluate("window.__batches") == [10], await p.evaluate("window.__batches"))

    # 12 · a write that stops half way says how far it got, and the rest can be finished
    await p.click('label[for=ccM-technician-program]'); await p.click('label[for=ccM-doctor-program]'); await p.click('label[for=ccM-intern-program]'); await p.click('label[for=ccM-admin-program]'); await p.click('label[for=ccM-liaison-program]')
    await wait(p, "!!document.getElementById('ccRolesApply')")
    await p.click('#ccRolesApply'); await asked(p)
    ok('Closing the program for five roles lists everyone who loses it', (await sheet(p))['lines'][0].startswith('Can no longer open the graduate program: ') and (await sheet(p))['lines'][0].endswith(' more'), (await sheet(p))['lines'])
    await p.evaluate("window.__failAfter=1; window.__batches=[]")
    await p.click('#ccConfirmGo'); await wait(p, "document.getElementById('ccConfirmErr').textContent.length>0", 8000)
    ok('The second write is refused, and so is each person tried alone after it: the sheet says how many people were saved and where to finish', (await sheet(p))['err'] == 'Saved for 8 people, then stopped. Open Roles to finish.' and (await sheet(p))['open'], (await sheet(p))['err'])
    await p.click('#ccConfirmCancel'); await wait(p, "!!document.getElementById('ccRolesFix')")
    left = (await p.evaluate("ccApp.state()"))['drift']
    ok('The new matrix is live (version 3), and Roles shows who is left to do', (await p.evaluate(FS, LIVE))['seq'] == 3 and left >= 1 and await p.evaluate("document.getElementById('ccRolesFix').textContent") == f"Fix {left} {'person' if left == 1 else 'people'}", left)
    ok('…eight people were saved in the one write that went through', await p.evaluate("window.__batches") == [16] and left == 4, [await p.evaluate("window.__batches"), left])
    await p.evaluate("window.__failAfter=-1; window.__failBatch=1; window.__batches=[]")
    await p.click('#ccRolesFix'); await asked(p)
    ok('Fix finishes them without another version', await confirm(p, "ccApp.state().drift===0") and (await p.evaluate(FS, LIVE))['seq'] == 3 and (await rec(p, 't3'))['access'] == {'care': True, 'admit': True, 'program': False})
    ok('…and when the database refuses a write of several people, the page goes on one person to a write', await p.evaluate("window.__batches") == [2, 2, 2, 2], await p.evaluate("window.__batches"))

    # 13 · Activity has both logs; then roles are turned off
    await go(p, 'activity'); await wait(p, "!!document.getElementById('ccPLog')")
    act = await p.evaluate("({settings:[...document.querySelectorAll('#ccLog > li .cc-row-title')].map(x=>x.textContent),people:[...document.querySelectorAll('#ccPLog > li .cc-row-title')].map(x=>x.textContent),"
                           "lines:[...document.querySelectorAll('#ccPLog > li')].filter(li=>/Tech A · Role changed/.test(li.textContent)).map(li=>[...li.querySelectorAll('.cc-change')].map(c=>c.textContent)),"
                           "applied:[...document.querySelectorAll('#ccPLog > li')].filter(li=>/Account c1 · Role applied/.test(li.textContent)).slice(-1).map(li=>[...li.querySelectorAll('.cc-change')].map(c=>c.textContent))[0],"
                           "sub:document.querySelector('#ccView .cc-sub').textContent})")
    ok('Activity lists the three versions of the settings and, apart, every change to a person in words',
       act['settings'] == ['Version 3 · Published', 'Version 2 · Published', 'Version 1 · Published'] and 'Tech A · Suspended' in act['people'] and 'Tech A · Reactivated' in act['people'] and 'Demo Doctor · Role applied' in act['people']
       and any(x.endswith(' · Added') for x in act['people']) and act['lines'] == [['Role: Technician → Doctor']] and act['applied'] == ['Admit patients: no'] and act['sub'].startswith('Every published setting and every change to a person'), act)
    await go(p, 'roles'); await wait(p, "!!document.getElementById('ccRolesOff')")
    await p.click('#ccRolesOff'); await asked(p); s = await sheet(p)
    ok('Turning roles off asks first, says what goes back, and is a red button', s['title'] == 'Turn roles off?' and 'the Directory’s list' in s['text'] and s['danger'] and re.match(r'^\d+ people will have their answers cleared\.$', s['lines'][0]), s)
    ok('Turned off', await confirm(p, f"(window.__fs['{LIVE}']||{{}}).seq===4 && !ccApp.state().rolesOn && ccApp.state().drift===0"))
    ok('The setting is gone from the live settings and no staff record carries answers any more',
       (await p.evaluate(FS, LIVE))['values'] == {} and await p.evaluate("Object.keys(window.__fs).filter(k=>k.indexOf('staff_members/')===0&&window.__fs[k].access).length") == 0)
    ok('…and what was staged in Settings is still staged', (await p.evaluate(FS, DRAFT))['items'] == [{'id': 'system.test_note', 'value': 'kept'}])
    ok('Nothing on the page threw, and its policy refused nothing', not e and await p.evaluate("window.__csp") == [], [e, await p.evaluate("window.__csp")])
    await c.close()

    # 14 · a sign-in older than 15 minutes: the password first, then the change
    c, p, e = await cc(br, extra=DIRECTORY + SETUP + 'window.__ccStale=1;', path='#people')
    await opened(p); await wait(p, "!!document.getElementById('ccP-t1-more')")
    await p.click('#ccP-t1-more'); await p.click('#ccP-t1-suspend'); await asked(p); await p.click('#ccConfirmGo')
    await wait(p, "document.getElementById('ccPass').open")
    ok('On an old sign-in, a change to a person asks for the password first, and nothing is written yet', await p.evaluate("document.getElementById('ccPass').open") and (await rec(p, 't1'))['active'] is True)
    await p.fill('#ccPassInput', 'wrong'); await p.click('#ccPassGo'); await wait(p, "document.getElementById('ccPassErr').textContent.length>0")
    ok('A wrong password changes nothing', (await rec(p, 't1'))['active'] is True and await p.evaluate("document.getElementById('ccPassErr').textContent") == 'That password didn’t work.')
    await p.fill('#ccPassInput', 'right-password'); await p.click('#ccPassGo')
    ok('The right one lets the change through', await wait(p, "(window.__fs['staff_members/t1']||{}).active===false && !document.getElementById('ccConfirm').open", 8000))
    await c.close()

    # 15 · the rules for people aren't published yet: the page says so, and the rest still works
    c, p, e = await cc(br, extra=DIRECTORY + SETUP + REFUSE3)
    await opened(p); await wait(p, "ccApp.state().pblocked")
    ok('Home says the people figure needs the database rules', await p.evaluate("[...document.querySelectorAll('#ccPeopleStat > div')].map(x=>x.textContent)") == ['People', '–', 'Needs the database rules'])
    await go(p, 'people'); await wait(p, "!!document.querySelector('.cc-banner')")
    ok('People says why it is empty and how to fix it, and offers nothing that would fail',
       await p.evaluate("[/People and roles can’t load yet/.test(document.querySelector('.cc-banner').textContent),/Publish Firestore rules/.test(document.querySelector('.cc-banner').textContent),!!document.getElementById('ccPeople'),document.getElementById('ccAddGo').disabled]") == [True, True, False, True])
    await go(p, 'roles'); await wait(p, "!!document.getElementById('ccMatrix')")
    ok('Roles shows the matrix but nothing in it can be pressed', await p.evaluate("[document.getElementById('ccRolesOn').disabled,[...document.querySelectorAll('#ccMatrix input')].every(i=>i.disabled),document.getElementById('ccRolesText').textContent]")
       == [True, True, 'Not available until the database rules are published.'])
    await go(p, 'settings')
    ok('Settings still opens', await wait(p, "!!document.querySelector('#ccSet-system-test_note')") and not e, e)
    await c.close()

    # 16 · both appearances, desk and phone: nothing clipped, every word readable, every target big enough
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=DIRECTORY + SETUP, path='#people')
        await opened(p); await wait(p, "!!document.getElementById('ccP-t1-more')")
        await p.click('#ccP-t1-more'); await wait(p, "!!document.getElementById('ccP-t1-panel')"); await p.wait_for_timeout(200)
        s1 = await p.evaluate(SCAN); t1 = await p.evaluate(TAPS) + await p.evaluate(SELECTS)
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc3-people-{name}.png'), full_page=True)
        tabs = await p.evaluate("[...document.querySelectorAll('#ccTabs a')].map(a=>Math.round(a.getBoundingClientRect().top))")
        await go(p, 'roles'); await wait(p, "!!document.getElementById('ccMatrix')"); await p.wait_for_timeout(200)
        s2 = await p.evaluate(SCAN); t2 = await p.evaluate(TAPS)
        ticks = await p.evaluate("[...document.querySelectorAll('#ccMatrix .cc-check')].map(l=>{const r=l.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]}).filter(x=>x[0]<44||x[1]<44)")
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc3-roles-{name}.png'), full_page=True)
        ok(f'{name} · People (a panel open) and Roles fit the screen, with no word under 11 pt or under the contrast it needs',
           s1['sw'] <= s1['cw'] and s2['sw'] <= s2['cw'] and not s1['low'] and not s2['low'] and not s1['small'] and not s2['small'], [s1, s2])
        ok(f'{name} · everything that can be pressed is at least 44 pt, the role menus and the matrix’s ticks included', not t1 and not t2 and not ticks, [t1, t2, ticks])
        ok(f'{name} · the sections sit on one row (eight, with cc4’s Insights, cc5’s Pulse and cc11’s Money)', len(set(tabs)) == 1 and len(tabs) == 8, tabs)
        ok(f'{name} · no errors', not e, e)
        await c.close()


# ── what a record's answers change on a staff page ──
TECH = '{"uid":"t1","email":"Tech.A@vca.com","displayName":"Tech A"}'
DOC = '{"uid":"d1","email":"demo.doctor@vca.com","displayName":"Demo Doctor"}'
OWN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
URL = f'http://127.0.0.1:{PORT}'
ST = """(()=>{const d=document.documentElement,b=document.querySelector('.pvx-scope-box'),s=window.pvxScope||{},bar=document.getElementById('pvxScopeAs');
  const vis=el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden'};
  return {role:s.role,enforced:s.enforced,access:s.access,viewAs:s.viewAs,ro:s.reviewOnly,box:!!b,title:b?b.querySelector('h1').textContent:'',text:b?b.querySelector('p').textContent:'',
    go:b?[b.querySelector('a').textContent,b.querySelector('a').getAttribute('href')]:null,out:b?b.querySelector('button').textContent:'',off:d.classList.contains('pvx-scope-off'),
    open:[...document.body.children].filter(c=>c!==b&&c!==bar&&!/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(c.tagName)&&!c.hasAttribute('inert')&&vis(c)).length,
    closed:[...document.querySelectorAll('[data-pvx-noaccess]')].map(a=>a.id).sort(),shown:[...document.querySelectorAll('nav.topnav .nav-item[id]')].filter(vis).map(a=>a.id),
    admit:typeof window.pvxCanAdmit==='function'?window.pvxCanAdmit():null,bar:bar?bar.querySelector('span').textContent:null,hint:localStorage.getItem('pvx_scope_ro')}})()"""
CARE = ['navAnesia', 'navFlow', 'navForms', 'navOR', 'navRounds', 'navTreatment', 'navUltrasound']


async def staff(br, user, path, state, vp=(1440, 900), dark=True, ctx=None):
    """a staff page, signed in as `user`, whose own record is state['rec'] (None: the database refuses it); the page's
    requests to Firestore's REST address are answered from `state` and noted in state['calls']"""
    M, rest = state['M'], state['rest']
    if ctx is None:
        ctx = await br.new_context(viewport={'width': vp[0], 'height': vp[1]}, timezone_id='America/Los_Angeles', locale='en-US', color_scheme='dark' if dark else 'light')
        if not dark: await ctx.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': URL + '/'}])
        for s in (INIT.replace('@@USER@@', user).replace('@@SEED@@', SEED), FAKE, WRAP, APP2, DIRECTORY): await ctx.add_init_script(s)

        async def route(r):
            rq = r.request; u = rq.url
            if u.startswith('https://firestore.googleapis.com/'):
                if '/documents/staff_members/' in u:
                    state['calls'].append(('record', u.split('/staff_members/')[-1]))
                    if state['rec'] is None: return await r.fulfill(status=403, content_type='application/json', body='{"error":{"code":403}}')
                    return await r.fulfill(status=200, content_type='application/json', body=_doc(state['rec']))
                if u.endswith('documents:commit'):
                    state['calls'].append(('commit', rq.headers.get('authorization', ''), json.loads(rq.post_data or '{}')))
                    return await r.fulfill(status=200, content_type='application/json', body='{}')
                return await rest(r)
            if u.startswith('https://www.gstatic.com/'): return await r.fulfill(status=200, content_type='application/javascript', body='')
            if u.startswith(URL + '/'): return await r.continue_()
            await r.fulfill(status=204, body='')
        await ctx.route('**/*', route)
    p = await ctx.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x)))
    await p.goto(URL + path)
    await until(p, "!!window.pvxScope && document.readyState==='complete'", 8000)
    await p.wait_for_timeout(1900)
    return ctx, p, e


def world(rec):
    M, rest = mock()
    return {'M': M, 'rest': rest, 'rec': rec, 'calls': []}


R_ = lambda role, access=None: dict({'active': True, 'tenant_id': 'shoreline', 'role': role}, **({'access': access} if access else {}))
newerr = lambda e: [x for x in e if 'cb is not a function' not in x and 'collectionGroup' not in x]


@section(id='cc3-scope', title='Command Center · a record’s answers on a staff page: nothing until roles are on; then closed areas leave the top bar and are covered, the record decides who admits; who an account is, once a day; the owner looking as a role',
         apps=['command', 'flow', 'topbar', 'sgvp', 'directory'], topics=['behaviour', 'security', 'accounts', 'navigation', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc3_scope(br):
    # 1 · roles off: a record without answers changes nothing
    w = world(R_('technician'))
    c, p, e = await staff(br, TECH, '/', w)
    s = await p.evaluate(ST)
    ok('Roles off · a technician’s record has no answers: Flow is not covered, no link is removed, and everything reads as open',
       s['role'] == 'technician' and s['enforced'] is False and s['access'] == {'care': True, 'admit': True, 'program': True} and not s['box'] and not s['closed'] and s['hint'] is None, s)
    ok('…who may admit is still the Directory’s answer: not this technician', s['admit'] is False, s['admit'])
    commits = [x for x in w['calls'] if x[0] == 'commit']
    ok('The page notes who this account is, once, as that person', len(commits) == 1 and commits[0][1] == 'Bearer fake-token', w['calls'])
    wr = commits[0][2]['writes'][0] if commits else {}
    ok('…their own record in the people list: their ID, their address in lower case, their name, and the server’s time for "last seen"',
       wr.get('update', {}).get('name', '').endswith('/documents/pvx_people/shoreline/who/t1') and wr['update']['fields'] == {'uid': {'stringValue': 't1'}, 'email': {'stringValue': 'tech.a@vca.com'}, 'name': {'stringValue': 'Tech A'}}
       and wr.get('updateTransforms') == [{'fieldPath': 'seen_at', 'setToServerValue': 'REQUEST_TIME'}], wr)
    await p.close()
    c, p, e2 = await staff(br, TECH, '/directory/', w, ctx=c)
    ok('…and not again on the next page the same day', len([x for x in w['calls'] if x[0] == 'commit']) == 1)
    ok('No errors', not newerr(e) and not newerr(e2), [e, e2])
    await c.close()

    w = world(None)
    c, p, e = await staff(br, TECH, '/', w)
    s = await p.evaluate(ST)
    ok('An account with no staff record is not noted anywhere, and nothing is covered', not [x for x in w['calls'] if x[0] == 'commit'] and not s['box'] and s['role'] is None, [s, w['calls']])
    await c.close()

    # 2 · roles on: the record's own answer decides who admits, either way
    w = world(R_('technician', {'care': True, 'admit': True, 'program': True}))
    c, p, e = await staff(br, TECH, '/', w)
    s = await p.evaluate(ST)
    ok('Roles on · a technician whose record says they admit, admits (the Directory’s list no longer decides)', s['enforced'] is True and s['admit'] is True and not s['box'] and not s['closed'], s)
    await c.close()
    w = world(R_('staff'))
    c, p, e = await staff(br, DOC, '/', w)
    ok('Roles off · a doctor on the Directory’s list admits, whatever the account’s role', (await p.evaluate(ST))['admit'] is True)
    await c.close()
    w = world(R_('staff', {'care': True, 'admit': False, 'program': True}))
    c, p, e = await staff(br, DOC, '/', w)
    s = await p.evaluate(ST)
    ok('Roles on · the same doctor, whose record says no, does not: the screen now agrees with what the database would refuse', s['admit'] is False and s['enforced'] is True, s)
    ok('No errors', not newerr(e), e)
    await c.close()

    # 3 · the patient care apps closed
    w = world(R_('staff', {'care': False, 'admit': False, 'program': True}))
    c, p, e = await staff(br, TECH, '/', w)
    s = await p.evaluate(ST)
    ok('Care closed · Flow is covered by one card that says so, names the account, and offers the Directory or Log out',
       s['box'] and s['title'] == 'Patient care apps aren’t open to this account' and s['text'].startswith('Tech.A@vca.com is set up without Flow, Rounds, Ultrasound, OR, Treatment, Anesia and Forms.')
       and s['go'] == ['Open the Directory', '/directory/'] and s['out'] == 'Log out', s)
    ok('…nothing behind the card can be reached, and the card is a dialog with the keyboard on its way out',
       s['off'] and s['open'] == 0 and await p.evaluate("(()=>{const b=document.querySelector('.pvx-scope-box');return [b.getAttribute('role'),b.getAttribute('aria-modal'),document.activeElement&&document.activeElement.id]})()") == ['dialog', 'true', 'pvxScopeGo'], s)
    ok('…and this browser remembers, so the next visit doesn’t flash the app first', s['hint'] == 'c', s['hint'])
    await p.close()
    for path in ('/rounds/', '/treatment/', '/or/', '/anesia/'):
        c, p, e2 = await staff(br, TECH, path, w, ctx=c)
        ok(f'Care closed · {path} is covered too', (await p.evaluate(ST))['title'] == 'Patient care apps aren’t open to this account')
        await p.close()
    c, p, e2 = await staff(br, TECH, '/directory/', w, ctx=c)
    s = await p.evaluate(ST)
    ok('Care closed · the Directory is open, and its top bar has lost the seven patient care links and kept the rest',
       not s['box'] and s['closed'] == CARE and not [x for x in s['shown'] if x in CARE] and 'navSchedule' in s['shown'] and 'navCurriculum' in s['shown'] + await p.evaluate("[...document.querySelectorAll('.pvx-more-menu .nav-item')].map(a=>a.id)"), s)
    ok('…none of them is hiding in More either', not [x for x in await p.evaluate("[...document.querySelectorAll('.pvx-more-menu .nav-item')].filter(a=>getComputedStyle(a).display!=='none').map(a=>a.id)") if x in CARE])
    await p.close()
    c, p, e2 = await staff(br, TECH, '/sgvp/', w, ctx=c)
    ok('Care closed · the graduate program is open', not (await p.evaluate(ST))['box'])
    ok('No errors on the covered pages', not newerr(e), e)
    await c.close()

    # 4 · the graduate program closed
    w = world(R_('technician', {'care': True, 'admit': False, 'program': False}))
    c, p, e = await staff(br, TECH, '/sgvp/', w)
    s = await p.evaluate(ST)
    ok('Program closed · the program’s pages are covered by a card that says so', s['box'] and s['title'] == 'The graduate program isn’t open to this account' and s['go'] == ['Open the Directory', '/directory/'] and s['hint'] == 'p', s)
    await p.close()
    c, p, e2 = await staff(br, TECH, '/sgvp/assessment/', w, ctx=c)
    ok('Program closed · Intern reviews is not part of it', not (await p.evaluate(ST))['box'])
    await p.close()
    c, p, e2 = await staff(br, TECH, '/', w, ctx=c)
    s = await p.evaluate(ST)
    ok('Program closed · Flow is open, and its top bar has lost Curriculum and Assets only', not s['box'] and s['closed'] == ['navAssets', 'navCurriculum'] and 'navFlow' in s['shown'], s)
    await p.close()
    w['rec'] = R_('technician', {'care': True, 'admit': False, 'program': True})
    c, p, e2 = await staff(br, TECH, '/', w, ctx=c)
    s = await p.evaluate(ST)
    ok('Opened again by the owner · the next page has every link back and nothing remembered', not s['box'] and not s['closed'] and s['hint'] is None, s)
    await c.close()

    # 5 · the owner looks at Pravix as a role
    w = world(R_('owner'))
    publish_to(w['M'], 3, {'access': {'roles': dict(TPL, technician={'care': True, 'admit': False, 'program': False})}})
    c, p, e = await staff(br, OWN, '/?pvx-as=technician', w)
    await until(p, "window.pvxScope && pvxScope.viewAs==='technician' && pvxScope.enforced", 8000)
    s = await p.evaluate(ST)
    ok('As a role · the owner opens Flow as a technician: a bar says so, and the screen follows the technician’s answers',
       s['viewAs'] == 'technician' and s['role'] == 'owner' and s['bar'] == 'Viewing as Technician' and s['enforced'] and s['access'] == {'care': True, 'admit': False, 'program': False}
       and s['admit'] is False and s['closed'] == ['navAssets', 'navCurriculum'] and not s['box'], s)
    ex = await p.evaluate("(()=>{const b=document.getElementById('pvxScopeAsExit'),r=b.getBoundingClientRect();return [b.textContent,Math.round(r.height)>=44,Math.round(r.width)>=44,document.getElementById('pvxScopeAs').getAttribute('role')]})()")
    ok('…the bar is a status with an Exit button of at least 44 pt', ex == ['Exit', True, True, 'status'], ex)
    ok('…the owner’s own browser remembers nothing about it', s['hint'] is None)
    await p.close()
    c, p, e2 = await staff(br, OWN, '/sgvp/', w, ctx=c)
    s = await p.evaluate(ST)
    ok('As a role · a new tab doesn’t inherit it', s['viewAs'] is None and not s['box'] and s['bar'] is None, s)
    await p.close()
    c, p, e2 = await staff(br, OWN, '/?pvx-as=technician', w, ctx=c)
    await until(p, "window.pvxScope && pvxScope.viewAs==='technician' && pvxScope.enforced", 8000)
    await p.goto(URL + '/sgvp/'); await until(p, "!!document.querySelector('.pvx-scope-box') && !!document.getElementById('pvxScopeAs')", 8000); await p.wait_for_timeout(600)
    s = await p.evaluate(ST)
    ok('As a role · it stays for the tab: the program’s page is covered as it would be for a technician, in the role’s name, and the bar is still within reach',
       s['box'] and s['title'] == 'The graduate program isn’t open to this account' and s['text'].startswith('The Technician role is set up without') and s['out'] == 'Stop viewing as Technician'
       and s['bar'] == 'Viewing as Technician' and not await p.evaluate("document.getElementById('pvxScopeAs').hasAttribute('inert')"), s)
    await p.click('#pvxScopeAsExit'); await until(p, "window.pvxScope && pvxScope.role==='owner' && !document.getElementById('pvxScopeAs') && !document.querySelector('.pvx-scope-box') && document.readyState==='complete'", 8000)
    await p.wait_for_timeout(800)
    s = await p.evaluate(ST)
    ok('Exit ends it: the page is the owner’s again, with nothing covered and nothing removed', s['viewAs'] is None and not s['box'] and s['bar'] is None and not s['closed'] and await p.evaluate("sessionStorage.getItem('pvx_as')") is None and 'pvx-as' not in p.url, [s, p.url])
    await p.close()
    c, p, e2 = await staff(br, OWN, '/?pvx-as=reviewer', w, ctx=c)
    await until(p, "!!document.querySelector('.pvx-scope-box')", 8000)
    s = await p.evaluate(ST)
    ok('As a reviewer · every app but Intern reviews is covered, and the card’s second button ends the look', s['title'] == 'Intern reviews only' and s['text'].startswith('The Reviewer role is set up to review interns.') and s['out'] == 'Stop viewing as Reviewer' and s['bar'] == 'Viewing as Reviewer', s)
    await p.click('#pvxScopeOut'); await until(p, "window.pvxScope && pvxScope.role==='owner' && !document.querySelector('.pvx-scope-box') && document.readyState==='complete'", 8000)
    ok('…and it does, without logging the owner out', await p.evaluate("!!firebase.auth().currentUser && !document.getElementById('pvxScopeAs')"))
    ok('No errors', not newerr(e) and not newerr(e2), [e, e2])
    await c.close()

    w = world(R_('owner'))
    c, p, e = await staff(br, OWN, '/?pvx-as=technician', w)
    await until(p, "!!document.getElementById('pvxScopeAs')", 8000)
    s = await p.evaluate(ST)
    ok('As a role, with roles off · the bar says nothing is closed, and nothing is', s['bar'] == 'Viewing as Technician · roles are off, so nothing is closed' and not s['closed'] and not s['box'] and s['admit'] is True, s)
    await c.close()
    w = world(R_('technician'))
    c, p, e = await staff(br, TECH, '/?pvx-as=reviewer', w)
    s = await p.evaluate(ST)
    ok('Anyone but the owner who adds ?pvx-as= to an address gets nothing from it', s['viewAs'] is None and s['bar'] is None and not s['box'] and s['role'] == 'technician', s)
    await c.close()
    w = world(R_('owner', {'care': False, 'admit': False, 'program': False}))
    c, p, e = await staff(br, OWN, '/', w)
    s = await p.evaluate(ST)
    ok('The owner is never limited on screen, whatever their record holds', not s['box'] and not s['closed'] and s['enforced'] is False and s['admit'] is True, s)
    await c.close()
