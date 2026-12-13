"""SGVP — the n544 build's own checks (Dec 11 2026): HIG Typography, Writing, Charting data. Assets is left out (Daniel is updating it).
The profile's case-log trend drew a made-up rising curve when it had less than three days of history, and "+N this week" was read
off that curve (40 cases logged on the first day showed "+38 This Week"). The trend and the profile's bars had nothing for
VoiceOver. Icons beside text didn't grow with the text. Title Case labels, "Click … again" on touch screens and Mentors' all-caps
"EDIT MODE" banner were left over."""
from core import *
from helpers import *

INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
PROF = 'sgvp/interns/kristi-wenger/'

# give the profile 40 logged cases and a history (days back -> count), then redraw the case log
SEED = r"""(h)=>{const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const t=new Date();t.setHours(0,0,0,0);
  BAKED_DATA.casesLogged='40';const el=document.querySelector('[data-key="casesLogged"]');el.textContent='40';if(el.dataset.apFinal)el.dataset.apFinal='40';
  let d={};try{d=JSON.parse(localStorage.getItem(STORE_KEY)||'{}')}catch(e){}
  BAKED_DATA.caseHistory=h.map(([k,v])=>({d:iso(new Date(t.getTime()-k*86400000)),v}));d.caseHistory=BAKED_DATA.caseHistory;
  localStorage.setItem(STORE_KEY,JSON.stringify(d));updateCaseProgress();
  const host=document.getElementById('clSpark'),dw=document.getElementById('caseDelta');
  return {svg:!!host.querySelector('svg'),wait:(host.querySelector('.pvx-cl-wait')||{}).textContent||'',role:host.getAttribute('role'),label:host.getAttribute('aria-label')||'',
    delta:getComputedStyle(dw).display==='none'?'':document.getElementById('caseDeltaTxt').textContent,days:document.getElementById('clDays').getAttribute('aria-hidden')}}"""

OLD = ['Remember Me', 'Begin Day', 'Current Rotation', 'Next Rotation', 'Add Update', 'Edit Updates', 'New Update', 'Days Remaining',
       'Projected Graduation', 'Needs Information', ' Remaining', '75 Cases', 'Good Afternoon', 'Cases This Week', 'Business Cards Delivered']
TEXT = """()=>{let s='';const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.parentElement.closest('script,style'))s+=n.textContent+'\\n'}
  document.querySelectorAll('[placeholder],[data-placeholder]').forEach(e=>s+=(e.getAttribute('placeholder')||'')+(e.getAttribute('data-placeholder')||'')+'\\n');return s}"""


async def page(br, path, user=INTERN, vp=(1440, 900), touch=False, wait=2600):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, touch=touch)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(wait)
    return ctx, pg, errs


async def sizes(pg, sels):
    return await pg.evaluate("(sels)=>sels.map(s=>{const e=[...document.querySelectorAll(s)].find(x=>x.getBoundingClientRect().width);return e?Math.round(e.getBoundingClientRect().width):0})", sels)


@section(id='s544', title='n544 · SGVP · Typography, Writing, Charting data: the case trend shows recorded days only and is described for VoiceOver; icons grow with the text; sentence case and the right verb',
         apps=['sgvp'], topics=['typography', 'writing', 'charts'], engines=('chromium', 'webkit'))
async def s_s544(br):
    errs = []
    # 1. charting: the case-log trend
    ctx, pg, e = await page(br, PROF)
    r = await pg.evaluate(SEED, [[0, 40]])
    ok('Charting · a profile with 40 cases logged on its first day draws no made-up trend and doesn’t claim “+38 this week”; it says when the trend appears',
       not r['svg'] and 'two days of logging' in r['wait'] and r['delta'] == '' and r['role'] is None, r)
    r = await pg.evaluate(SEED, [[9, 30], [2, 35], [0, 40]])
    ok('Charting · with a history, the trend draws the recorded counts (30 carried into the week, 40 today) and the change is +10 this week',
       r['svg'] and r['delta'] == '+10 this week' and not r['wait'], r)
    ok('Charting · the trend has a summary for VoiceOver (“Cases logged this week: 30 on …, 40 today”) and the day letters are part of it',
       r['role'] == 'img' and r['label'].startswith('Cases logged this week: 30 on ') and r['label'].endswith(', 40 today') and r['days'] == 'true', r)
    await pg.wait_for_timeout(600)
    bars = await pg.evaluate("""[...document.querySelectorAll('.hero-prog-bar,.cl-track,.tox-track')].map(b=>[b.getAttribute('role'),b.getAttribute('aria-label'),b.getAttribute('aria-valuenow'),b.getAttribute('aria-valuetext')])
      .concat([[document.querySelector('.prog-ring').getAttribute('aria-hidden')]])""")
    ok('Charting · the profile’s internship bar, case-target bar and four time-off bars are progress bars with names and values, like the Overview’s; the ring repeats the bar, so VoiceOver reads it once',
       len(bars) == 7 and all(b[0] == 'progressbar' and b[1] and b[2] is not None and 'percent' in (b[3] or '') for b in bars[:6])
       and bars[0][1] == 'Internship progress' and 'week ' in bars[0][3] and bars[1][3].endswith('40 of 75 cases') and bars[2][1] == 'Vacation left' and bars[2][3] == '100 percent, 5 remaining, 0 of 5 used' and bars[6] == ['true'], bars)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, PROF, vp=(390, 844), touch=True)
    await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(500)
    await pg.evaluate(SEED, [[9, 30], [2, 35], [0, 40]]); await pg.wait_for_timeout(900)
    r = await pg.evaluate("""(()=>{const card=document.querySelector('.cl-top').closest('.glass-card').getBoundingClientRect();
      const out=[...document.querySelectorAll('#clDays span,.cl-fval')].filter(x=>{const q=x.getBoundingClientRect();return q.right>card.right+1||x.scrollWidth>x.clientWidth+1}).map(x=>x.textContent.trim());
      const sv=document.querySelector('#clSpark svg');return {out,chart:sv?Math.round(sv.getBoundingClientRect().width):0,card:Math.round(card.width)}})()""")
    ok('Typography · iPhone with larger text: the case log’s trend sits under the count at full width and nothing runs off the card (the day letters and “Today • 1…” did)',
       not r['out'] and r['chart'] > r['card'] * 0.6, r)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, PROF)
    # 2. writing on the profile
    txt = await pg.evaluate(TEXT)
    pops = await pg.evaluate("apBuildRingPop()+'\\n'+[...document.querySelectorAll('.cl-fval')].map(e=>e.textContent.replace(/\\s+/g,' ').trim()).join('\\n')")
    left = [w for w in OLD if w in txt or w in pops]
    ok('Writing · the profile’s labels are in sentence case (“Remember Me”, “Begin Day”, “Current Rotation”, “Edit Updates”, “Days Remaining”… were Title Case)', not left, left)
    errs += e; await ctx.close()
    for touch, vp, word in ((True, (390, 844), 'Tap'), (False, (1440, 900), 'Click')):
        ctx, pg, e = await page(br, PROF, vp=vp, touch=touch)
        c = await pg.evaluate("[document.getElementById('fxConfirm').textContent,document.getElementById('toDelConfirm').textContent]")
        ok(f'Writing · confirming a delete says “{word} Delete again” and “{word} Remove again” on {"an iPhone" if touch else "a Mac"} (it said Click on touch screens too)',
           c == [f'{word} Delete again to confirm.', f'{word} Remove again to confirm.'], c)
        errs += e; await ctx.close()
    # 3. writing on Mentors and the Shadow schedule
    ctx, pg, e = await page(br, 'sgvp/mentors/', user=ADMIN)
    await pg.evaluate("window.__pvxIsAdmin=true;enterEdit()"); await pg.wait_for_timeout(300)
    r = await pg.evaluate("[document.getElementById('editBanner').textContent.replace(/\\s+/g,' ').trim(),document.body.textContent.includes('Editing: click a mentor to change their details.'),document.body.textContent.includes('This Week')]")
    ok('Writing · Mentors’ edit banner reads “Editing: Click a mentor to change their details, then choose Save.” (it was “EDIT MODE — Click any mentor drawer to edit fields | Save when done”) and its toast matches',
       r[0] == 'Editing: Click a mentor to change their details, then choose Save.' and r[1] and not r[2], r)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/shadow-schedule/')
    t = await pg.evaluate(TEXT)
    ok('Writing · the Shadow schedule says “Current block” and “Edit access”', 'Current Block' not in t and 'Edit Access' not in t and 'Edit access' in t, [x for x in ('Current Block', 'Edit Access') if x in t])
    errs += e; await ctx.close()
    # 4. typography: icons grow with the text; the top bar and sub-nav don't
    for path, sels in (('sgvp/', ['.pvx-ck-i svg', '.svc-icon svg', '.pvx-td-i svg', '.pvx-act svg']),
                       (PROF, ['.cl-ficon svg', '.cl-banner-ic svg', '.hero-meta-item svg']),
                       ('sgvp/mentors/', ['.search-icon', '.read-bio .ic'])):
        ctx, pg, e = await page(br, path)
        fixed = ['#pvxTopnav svg', '#pvxSubnav .seg svg']
        a = await sizes(pg, sels + fixed)
        await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(500)
        b = await sizes(pg, sels + fixed)
        n = len(sels)
        ok(f'Typography · {path}: icons beside text grow with larger text (about 1.5 times) while the top bar and sub-nav keep theirs',
           all(x and y >= x * 1.4 and y <= x * 1.5 + 1 for x, y in zip(a[:n], b[:n])) and a[n:] == b[n:], [sels + fixed, a, b])
        errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/')
    a = await sizes(pg, ['.pvx-ck-i svg', '.svc-icon svg', '.pvx-td-i svg', '.pvx-act svg'])
    ok('Typography · at the normal text size the icons keep their sizes (18, 22, 16, 16)', a == [18, 22, 16, 16], a)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:4])
