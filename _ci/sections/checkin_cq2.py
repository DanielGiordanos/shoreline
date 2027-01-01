"""Client Check-In — what the page sends is what the rules accept (cq2, Jan 1 2027; second-hospital review, problem 2).
firestore.rules now refuses a check-in whose record carries a field the page never sends. If the page and that list
ever differ, every real check-in would be refused at the tablet, so this sends real check-ins from both copies of the
page and compares the saved record with the list in the rules, field for field."""
import re
from core import *
from helpers import *

PAGES = ('/checkin/', '/flow-client-checkin.html')


async def allowed(br):
    """the list, read from the firestore.rules of the site under test"""
    ctx, pg, _ = await new_page(br, vp=(820, 1180))
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/')
    text = await pg.evaluate("fetch('/firestore.rules').then(function(r){ return r.ok ? r.text() : ''; })")
    await ctx.close()
    m = re.search(r"record\.keys\(\)\.hasOnly\(\[([^\]]+)\]\)", text or '')
    return sorted(k.strip().strip("'") for k in m.group(1).split(',') if k.strip()) if m else None


async def send(br, path, rich):
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True)
    await pg.goto(f'http://127.0.0.1:{PORT}{path}'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    if rich:
        await pg.click('#langTrigger'); await pg.wait_for_timeout(300); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(400)
    await pg.fill('#petName', 'Biscuit')
    await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex'); await pg.fill('#last', 'Synthetic')
    if rich:
        await pg.evaluate("current=3;update()"); await pg.click('#reason'); await pg.keyboard.type('vomiting since last night and ate ibuprofen', delay=4); await pg.wait_for_timeout(900)
        await pg.evaluate("(function(){var u=document.getElementById('urgentInterrupt'); if(u&&u.classList.contains('show')){ var b=u.querySelector('button'); if(b) b.click(); } })()")
    await pg.evaluate("current=4;update()"); await pg.check('input[name=cpr][value=CPR]'); await pg.click('#sig1'); await pg.check('input[name=stab][value=AUTHORIZED]'); await pg.click('#sig2')
    await pg.evaluate("current=5;update()"); await pg.evaluate("document.getElementById('next').click()")
    try:
        await pg.wait_for_function("Object.keys(window.__fs||{}).some(function(k){ return k.indexOf('client_intakes/')===0; })", timeout=6000)
    except Exception:
        pass
    doc = await pg.evaluate("(function(){ var k=Object.keys(window.__fs||{}).filter(function(k){ return k.indexOf('client_intakes/')===0; })[0]; var d=k&&window.__fs[k]; return d?{top:Object.keys(d).sort(),rec:Object.keys(d.record||{}).sort(),patient:Object.keys((d.record||{}).patient||{}).sort(),client:Object.keys((d.record||{}).client||{}).sort(),bytes:JSON.stringify(d).length,lang:(d.record||{}).sourceLanguage}:null; })()")
    await ctx.close()
    return doc, errs


@section(id='c-cq2', title='cq2 · Check-In · every field a real check-in saves is on the list the rules accept, and the list names nothing the page does not send (both copies of the page, English and Spanish)',
         apps=['checkin'], topics=['security', 'behaviour'], engines=('chromium', 'webkit'))
async def s_c_cq2(br):
    lst = await allowed(br)
    ok('The rules limit a check-in record to a list of fields', bool(lst) and len(lst) >= 30, lst)
    seen = set()
    for path in PAGES:
        for rich in (False, True):
            d, e = await send(br, path, rich)
            what = f"{path} · {'Spanish, with a typed reason' if rich else 'English, the shortest way through'}"
            ok(f'{what} · the check-in is saved', bool(d), d)
            if not d: continue
            extra = [k for k in d['rec'] if k not in (lst or [])]
            ok(f'{what} · every field it saves is on the rules’ list (a field that is not would have the tablet refused)', not extra, extra)
            ok(f'{what} · the envelope, the pet and the owner hold only what the rules allow, and it is well under 128 KB',
               d['top'] == ['id', 'record', 'submittedAt', 'tenant_id']
               and set(d['patient']) <= {'name', 'species', 'speciesDisplay', 'breed', 'breedId', 'age', 'birthday', 'birthdayEstimated', 'approximateAge', 'sex', 'sexDisplay', 'weight'}
               and set(d['client']) <= {'first', 'last', 'phone', 'email'} and d['bytes'] < 100000, [d['top'], d['patient'], d['client'], d['bytes']])
            seen |= set(d['rec'])
    ok('The list names nothing the page does not send', sorted(set(lst or []) - seen) == [], sorted(set(lst or []) - seen))
