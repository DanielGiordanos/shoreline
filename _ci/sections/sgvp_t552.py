"""SGVP — the n552 build's own checks (Dec 21 2026): HIG Ratings and reviews, Searching, Settings. Assessment and Assets left out.
Search matched any run of letters anywhere: "er" found every service (Herron, Surgery, General…) and Mentors' "im" found pairs
through "Diplomate" and "Small Animal"; IM, GP and ER 2 found nothing; "Dr. Kraenzlin", "Dr. Lipsitz" and "Dr. Galano" found
nothing, though the app writes doctors that way; a director's name showed the service with every cell emptied. Now every word
counts from the start of a word, "Dr." is ignored and hospital shorthand works."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
ROWS = "(()=>{const t=[...document.querySelectorAll('#currTbody tr')].filter(r=>r.querySelector('.svc-name')); return t.map(r=>[r.querySelector('.svc-name').textContent.trim(), r.querySelectorAll('.cell-initials').length]); })()"
PAIRS = "[...new Set([...document.querySelectorAll('.pair-row,.pair-card,.mentor-card,article')].filter(x=>x.offsetParent!==null).map(x=>(x.querySelector('h3,.mentor-name,.pair-mentor-name,strong')||x).textContent.trim().replace(/\\s+/g,' ')))]"


async def page(br, path):
    ctx, pg, errs = await new_page(br, user=ADMIN)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


async def plan(pg, q):
    await pg.fill('#currSearch', q); await pg.wait_for_timeout(300)
    return await pg.evaluate(ROWS)


@section(id='s552', title='n552 · SGVP · Searching: every word from the start of a word; Dr. ignored; IM, ER, GP and ER 2 work; a director shows the whole service',
         apps=['sgvp'], topics=['searching'], engines=('chromium', 'webkit'))
async def s_s552(br):
    errs = []
    for path in ('sgvp/', 'sgvp/interns/kristi-wenger/curriculum/'):
        ctx, pg, e = await page(br, path)
        await pg.evaluate("(document.getElementById('btnAllCurr')||{click(){}}).click()"); await pg.wait_for_timeout(300)
        names = lambda r: [x[0] for x in r]
        r = {q: await plan(pg, q) for q in ('Emergency Medicine I', 'General Practice', 'im', 'gp', 'ER 2', 'er', 'ed', 'onc', 'Dr. Kraenzlin', 'dr lipsitz', 'kristi', 'KW', 'Wenger', 'zzz')}
        ok(f'Searching · {path}: hospital shorthand — IM, GP, ER 2 find their service', names(r['im']) == ['Internal Medicine'] and names(r['gp']) == ['General Practice'] and names(r['ER 2']) == ['Emergency Medicine II'], {k: names(r[k]) for k in ('im', 'gp', 'ER 2')})
        ok(f'Searching · {path}: “er” and “ed” find the two Emergency services, not every name with “er” in it; “onc” finds Oncology',
           names(r['er']) == ['Emergency Medicine I', 'Emergency Medicine II'] == names(r['ed']) and names(r['onc']) == ['Oncology'], {k: names(r[k]) for k in ('er', 'ed', 'onc')})
        ok(f'Searching · {path}: “Dr. Kraenzlin” and “dr lipsitz” find their service, with every intern in it (not emptied cells)',
           r['Dr. Kraenzlin'] == r['Emergency Medicine I'][:1] and r['Dr. Kraenzlin'][0][1] >= 3 and r['dr lipsitz'] == r['General Practice'] and r['dr lipsitz'][0][1] >= 3, (r['Dr. Kraenzlin'], r['dr lipsitz']))
        kw = r['kristi']
        ok(f'Searching · {path}: an intern (first name, initials, last name) still finds every service they rotate through, showing only them',
           len(kw) == 7 and all(n == 1 or n == 2 for _, n in kw) and r['KW'] == kw == r['Wenger'], kw)
        ok(f'Searching · {path}: no match still says so', r['zzz'] == [] and 'No services or interns match' in await pg.evaluate("document.getElementById('currTbody').innerText"))
        lay = await pg.evaluate("(()=>{const i=document.getElementById('currSearch'),w=i.parentNode,s=w.querySelector('.search-icon').getBoundingClientRect(),b=w.querySelector('.pvx-clear'),c=b.getBoundingClientRect(),r=i.getBoundingClientRect();return [!b.hidden, s.right<=c.left, s.left-r.left<20, parseFloat(getComputedStyle(i).paddingLeft)>=s.right-r.left]})()")
        ok(f'Searching · {path}: with text typed, the magnifier leads and Clear sits at the end — they no longer draw on top of each other', lay == [True, True, True, True], lay)
        await pg.fill('#currSearch', ''); await pg.wait_for_timeout(250)
        ok(f'Searching · {path}: clearing the search shows the whole plan; nothing typed is kept', len(await pg.evaluate(ROWS)) == 8
           and await pg.evaluate("!Object.keys(localStorage).concat(Object.keys(sessionStorage)).some(k=>/search|recent|query/i.test(k))"))
        errs += e; await ctx.close()

    ctx, pg, e = await page(br, 'sgvp/mentors/')
    res = {}
    for q in ('dr. galano', 'Dr Galano', 'surg', 'kristi', 'zzz'):
        await pg.fill('#searchInput', q); await pg.wait_for_timeout(300)
        res[q] = [await pg.evaluate(PAIRS), await pg.evaluate("(document.querySelector('[role=status]')||{}).textContent||''")]
    ok('Searching · Mentors: “Dr. Galano” and “Dr Galano” find her pair (they found nothing)', len(res['dr. galano'][0]) == 1 and 'Galano' in res['dr. galano'][0][0] and res['Dr Galano'][0] == res['dr. galano'][0], res)
    ok('Searching · Mentors: “surg” no longer finds the neurologist through “Neurosurgery”; the count is still said',
       not any('Galano' in x for x in res['surg'][0]) and res['surg'][1].strip() == f"{len(res['surg'][0])} pairs match" and len(res['kristi'][0]) == 1 and res['zzz'][0] == [], res)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
