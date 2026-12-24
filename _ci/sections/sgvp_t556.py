"""SGVP — the n556 build's own checks (Dec 22 2026): HIG Disclosure controls, Labels, Lists and tables. Assessment and Assets
left out. A service's schedule was four floating columns of initials ("JH|RE") in the service's colour (dark red on navy),
skipped blocks with no one, and wrote its director without "Dr."; Close sat on the service's icon; a cell opened its service
without saying which block. Lists with no bullets weren't lists in Safari; past rotations lit up under the pointer."""
from core import *
from helpers import *

INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
SLUGS = ['alexa-vander-ploeg', 'benjamin-kerns', 'jordan-hanson', 'kristi-wenger', 'marissa-peck', 'rachel-eberle', 'sarah-herron']
CONTRAST = """const L=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]},P=s=>(s.match(/[\\d.]+/g)||[]).map(Number);
  const bg=P(getComputedStyle(document.getElementById('svcDrawer')).backgroundColor).slice(0,3); const R=e=>{const a=L(P(getComputedStyle(e).color).slice(0,3)),b=L(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};"""


async def page(br, path, dark=True):
    ctx, pg, errs = await new_page(br, user=INTERN, dark=dark)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s556', title='n556 · SGVP · Lists and tables: a service’s schedule is a real table of names; lists are lists; “Show all” names what it opens',
         apps=['sgvp'], topics=['lists', 'labels', 'disclosure'], engines=('chromium', 'webkit'))
async def s_s556(br):
    errs = []
    for path in ('sgvp/', 'sgvp/interns/kristi-wenger/curriculum/'):
        for dark in (True, False):
            ctx, pg, e = await page(br, path, dark)
            r = await pg.evaluate("(async()=>{openSvcDrawer('em2');await new Promise(r=>setTimeout(r,700));" + CONTRAST + """
              const d=document.getElementById('svcDrawer'),t=d.querySelector('table.pvx-dt'),rows=[...t.tBodies[0].rows].map(x=>[x.cells[0].firstChild.textContent,x.cells[1].innerText.replace(/\\n/g,', '),x.cells[2].textContent]);
              const c=d.querySelector('.svc-drawer-close').getBoundingClientRect(),i=d.querySelector('.drawer-svc-icon').parentElement.getBoundingClientRect(),h=d.querySelector('#svcDrawerTitle').getBoundingClientRect();
              return {name:document.getElementById(t.getAttribute('aria-labelledby')).textContent,cols:[...t.tHead.rows[0].cells].map(x=>x.scope+':'+x.textContent),rows,heads:[...t.tBodies[0].rows].every(x=>x.cells[0].scope==='row'),
                low:Math.min(...[...t.querySelectorAll('th,td,th span')].map(R)),clear:c.left>=i.right&&c.left>=h.right,dir:d.querySelector('.drawer-field-val').textContent,dept:(d.innerText.match(/Critical Care/g)||[]).length,
                xs:[1,2].map(n=>new Set([...t.rows].map(x=>Math.round(x.cells[n].getBoundingClientRect().left))).size)}})()""")
            R = {x[0]: x[1:] for x in r['rows']}
            tag = f'{path} · {"dark" if dark else "light"}'
            ok(f'Tables · {tag}: a service’s schedule is a table (Block, Intern, Status) named by its heading, its columns lined up',
               r['name'] == 'Schedule in this service' and r['cols'] == ['col:Block', 'col:Intern', 'col:Status'] and r['heads'] and r['xs'] == [1, 1], r)
            ok(f'Tables · {tag}: names, not initials; a coming block with no one says so', R.get('Block 05', [''])[0] == 'Jordan Hanson, Rachel Eberle' and R.get('Block 06', [''])[0] == 'No intern', R)
            ok(f'Labels · {tag}: every word in it is at least 4.5:1; the director is “Dr.”, the department is said once, and Close is off the icon', r['low'] >= 4.5 and r['dir'] == 'Dr. Sarah Schiff' and r['dept'] == 1 and r['clear'], r)
            errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/')
    k = await pg.evaluate("(async()=>{document.querySelector('td[data-svc=\"em2\"][data-block=\"08\"] .block-cell').click();await new Promise(r=>setTimeout(r,800));const p=[...document.querySelectorAll('.pvx-dt tr.is-picked')];const r=p[0]&&p[0].getBoundingClientRect();const o=[p.length,p[0]&&p[0].dataset.block,p[0]&&p[0].getAttribute('aria-current'),!!r&&r.top>=0&&r.bottom<=innerHeight];closeSvcDrawer();return o})()")
    ok('Lists · a cell in the plan opens its service with that block marked and in view', k == [1, '08', 'true', True], k)
    el = await pg.evaluate("document.querySelector('.drawer-field-val')&&(openSvcDrawer('elec'),document.querySelector('.drawer-field-val').textContent)")
    ok('Labels · Elective’s director isn’t a doctor, so no “Dr.”', el == 'Daniel Giordano', el)
    await pg.evaluate("closeSvcDrawer()")
    d = await pg.evaluate("(()=>{const b=document.querySelector('#pvxCheck .pvx-ck-more'),l=document.getElementById(b.getAttribute('aria-controls'));const n=l.children.length;b.click();const b2=document.querySelector('#pvxCheck .pvx-ck-more'),l2=document.getElementById(b2.getAttribute('aria-controls'));return [n<l2.children.length,b2.getAttribute('aria-expanded'),b2.textContent,document.activeElement===b2]})()")
    ok('Disclosure · “Show all” points at the list it opens, says it’s open, and keeps the focus', d == [True, 'true', 'Show fewer', True], d)
    h = await pg.evaluate("[[...document.querySelectorAll('#currThead th')].every(t=>t.scope==='col'), document.querySelector('#currThead th').textContent, [...document.querySelectorAll('ul,ol')].filter(l=>l.offsetParent&&!l.closest('nav')&&getComputedStyle(l).listStyleType==='none'&&l.getAttribute('role')!=='list').map(l=>l.className), [...document.querySelectorAll('.legend-card')].filter(c=>c.offsetParent&&!c.getAttribute('aria-labelledby')).length]")
    ok('Lists · the plan’s heads are column heads (“Service”, not “SERVICE”); every list without bullets says it’s a list; legends are named groups', h == [True, 'Service', [], 0], h)
    errs += e; await ctx.close()
    bad = []
    for s in SLUGS:
        ctx, pg, e = await page(br, f'sgvp/interns/{s}/')
        r = await pg.evaluate("[['#timelineContainer','.qh-list','.tox-list'].map(q=>{const l=document.querySelector(q);return l.getAttribute('role')==='list'&&[...l.children].every(c=>c.getAttribute('role')==='listitem')&&l.children.length>=3}), [...document.querySelectorAll('.timeline-item[aria-current]')].map(x=>x.className.includes('is-current'))]")
        await pg.locator('.timeline-item').first.hover(); await pg.wait_for_timeout(350)
        r.append(await pg.evaluate("getComputedStyle(document.querySelector('.timeline-item')).backgroundColor"))
        if r != [[True] * 3, [True], 'rgba(0, 0, 0, 0)']: bad.append((s, r))
        errs += e; await ctx.close()
    ok('Lists · 7 profiles: rotations, quick help and time off are lists; the current rotation says so; a rotation doesn’t light up under the pointer', not bad, bad)
    ok('no page errors', not errs, errs[:3])
