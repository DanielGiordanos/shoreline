"""SGVP — the n560 build's own checks (Dec 22 2026): HIG Ornaments, Pop-up buttons, Pull-down buttons, The menu bar. An update for
"Specific intern" with no intern chosen went to all seven; pop-ups started on the first person or service as if it had been
chosen; seven curricula had one window title."""
from core import *
from helpers import *
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
KRISTI = '{"uid":"u7","email":"kristi.wenger@vca.com","displayName":"Kristi Wenger"}'
N = {'alexa-vander-ploeg': 'Alexa Vander Ploeg', 'benjamin-kerns': 'Benjamin Kerns', 'jordan-hanson': 'Jordan Hanson', 'kristi-wenger': 'Kristi Wenger', 'marissa-peck': 'Marissa Peck', 'rachel-eberle': 'Rachel Eberle', 'sarah-herron': 'Sarah Herron'}


async def page(br, path, user=ADMIN, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s560', title='n560 · SGVP · pop-ups never choose a person for you; an update for one intern never goes to all; window titles name the page',
         apps=['sgvp'], topics=['pop-ups', 'titles'], engines=('chromium', 'webkit'))
async def s_s560(br):
    errs, bad = [], []
    want = {'sgvp/': 'Overview · Graduate Veterinarian Program', 'sgvp/mentors/': 'Mentors · Graduate Veterinarian Program', 'sgvp/shadow-schedule/': 'Shadow schedule · Graduate Veterinarian Program'}
    for k, v in N.items(): want[f'sgvp/interns/{k}/'] = v + ' · Profile'; want[f'sgvp/interns/{k}/curriculum/'] = v + ' · Curriculum'
    for path, t in want.items():
        ctx, pg, e = await page(br, path)
        if await pg.title() != t: bad.append((path, await pg.title()))
        if path.count('/') == 3:   # each profile: who sees an update meant for one intern
            r = await pg.evaluate("""(()=>{const b={title:'x',status:'published',audience_type:'intern'};FA_PREVIEW=true;const o=[feedVisible(b),feedVisible({...b,audience_id:PROFILE_SLUG}),feedVisible({...b,audience_id:'someone-else'}),feedVisible({...b,audience_type:'rotation'}),feedVisible({...b,audience_type:'all'})];FA_PREVIEW=false;return o.concat(feedVisible(b))})()""")
            if r != [False, True, False, False, True, True]: bad.append((path, r))
        errs += e; await ctx.close()
    ok('The menu bar and Window list · 17 pages: the title names the page; an update for one intern or rotation with none chosen shows only to a director', not bad, bad)

    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/')
    r = await pg.evaluate("""(async()=>{const $=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n)),vis=i=>!!$(i).closest('.fx-f').offsetParent;const calls=[];const fw=window.feedWrite;window.feedWrite=async(x,k)=>{calls.push([x.audience_type,x.audience_id]);return {data:x}};
      fxOpen(null);await w(200);const o={start:[vis('fxAudId'),vis('fxCustom')]};$('fxT').value='Test';$('fxT').dispatchEvent(new Event('input'));$('fxAud').value='intern';fxAudChanged();o.pick=[vis('fxAudId'),$('fxAudId').closest('.fx-f').querySelector('label').textContent,$('pvxAudPick').value];
      await fxSave('published');o.stop=[calls.length,$('fxAudErr').textContent,document.activeElement.id,$('fxScrim').classList.contains('show')];
      $('pvxAudPick').value='marissa-peck';$('pvxAudPick').dispatchEvent(new Event('change'));await fxSave('published');o.sent=calls;window.feedWrite=fw;return o})()""")
    ok('Pop-up buttons · New update: who it’s for is asked only when it matters, and it won’t publish until an intern is chosen', r == {'start': [False, False], 'pick': [True, 'Intern', ''], 'stop': [0, 'Choose an intern.', 'pvxAudPick', True], 'sent': [['intern', 'marissa-peck']]}, r)
    errs += e; await ctx.close()

    SH = "document.querySelector('.pvx-sh')"
    ctx, pg, e = await page(br, 'sgvp/')
    await pg.evaluate("document.getElementById('pvxAddOff').click()"); await pg.wait_for_timeout(400)
    r = await pg.evaluate(f"(()=>{{const s={SH},k=s.querySelector('[name=k]');s.querySelector('[name=from]').value='2027-01-11';s.querySelector('[name=from]').dispatchEvent(new Event('change',{{bubbles:true}}));const p=s.querySelector('.pvx-sh-p');p.click();return [k.value,k.selectedOptions[0].text,p.getAttribute('aria-disabled'),s.querySelector('.pvx-sh-err').textContent,[...s.querySelector('[name=type]').options].map(o=>o.text).join()]}})()")
    ok('Pop-up buttons · Add time off starts with no one chosen, and says so', r == ['', 'Choose…', 'true', 'Choose an intern.', 'Vacation,Continuing education,Interview'], r)
    await pg.evaluate(f"(()=>{{const k={SH}.querySelector('[name=k]');k.value='KW';k.dispatchEvent(new Event('change',{{bubbles:true}}))}})()")
    ok('Pop-up buttons · with an intern chosen, it can be added', await pg.evaluate(f"{SH}.querySelector('.pvx-sh-p').getAttribute('aria-disabled')") == 'false')
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/curriculum/', KRISTI)
    await pg.evaluate("document.getElementById('pvxReqBtn').click()"); await pg.wait_for_timeout(400)
    r = await pg.evaluate(f"(()=>{{const s={SH},p=s.querySelector('.pvx-sh-p'),o=[s.querySelector('[name=with]').value,p.getAttribute('aria-disabled')];s.querySelector('[data-k=change]').click();o.push(s.querySelector('[name=to]').value,p.getAttribute('aria-disabled'));const t=s.querySelector('[name=to]');t.value=[...t.options].filter(x=>x.value&&!x.disabled)[0].value;t.dispatchEvent(new Event('change',{{bubbles:true}}));o.push(p.getAttribute('aria-disabled'));const b=s.querySelector('[name=block]');b.dispatchEvent(new Event('change',{{bubbles:true}}));return o}})()")
    ok('Pop-up buttons · an intern’s change request: who to swap with and where to move start unchosen, and Send waits for them', r == ['', 'true', '', 'true', 'false'], r)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
