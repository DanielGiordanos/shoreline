"""n535 · Directory: Patient assignments, redrawn (one count, the week, patients on a timeline, light motion)."""
from core import *
from helpers import *

U535 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
# training visits for the first person: two in the hospital now, one finished today, one yesterday, one on Monday, one long ago, and 33 older
V535 = """(()=>{const F=window.__fs=window.__fs||{},H=36e5,n=Date.now(),t=h=>new Date(n-h*H).toISOString();
const mk=(id,name,sp,pr,role,from,to,act)=>{F['visits/'+id]={tenant_id:'shoreline',patient_name:name,visit_code:id.toUpperCase(),species:sp,priority:pr,is_active:act,status:act?'Treatment':'Discharged',arrival_time:t(from+1),discharged_at:act?null:t(to),care_team:{assignments:[{staff_id:'shoreline-staff-1',role:role,start_at:t(from),end_at:act?null:t(to),status:act?'current':'ended',updated_by:'Test'}]}};};
mk('t535-a','Test Biscuit','Dog',2,'primary',1,0,true);mk('t535-b','Test Mango','Cat',1,'supervising',3,0,true);mk('t535-c','Test Olive','Cat',2,'consulting',6,4,false);
mk('t535-d','Test Rocket','Dog',3,'primary',26,22,false);mk('t535-e','Test Moose','Dog',2,'primary',98,74,false);mk('t535-f','Test Waffles','Rabbit',null,'primary',1000,990,false);
for(let i=0;i<33;i++)mk('t535-z'+i,'Test Old '+i,'Dog',3,'primary',2000+i*24,1990+i*24,false);})();"""
CR535 = r"""(el)=>{const P=s=>{let m;if((m=/color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)/.exec(s)))return[+m[1]*255,+m[2]*255,+m[3]*255,m[4]==null?1:+m[4]];
  m=s.match(/[\d.]+/g)||[0,0,0,0];return[+m[0],+m[1],+m[2],m.length>3?+m[3]:1]};
 const over=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);
 const st=[];for(let e=el;e;e=e.parentElement){const c=P(getComputedStyle(e).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}
 let bg=[255,255,255,1];for(let i=st.length-1;i>=0;i--)bg=over(st[i],bg);
 const fg=over(P(getComputedStyle(el).color),bg);
 const L=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const a=L(fg),b=L(bg);return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100}"""
STATE = "(()=>{const q=s=>[...document.querySelectorAll(s)];return {num:document.getElementById('pa-num').textContent,say:document.getElementById('pa-say').textContent,per:(document.querySelector('.pa-segb[aria-checked=true]')||{}).textContent,rows:q('#pv-log a.pa-row').map(a=>[a.getAttribute('href'),a.classList.contains('live'),a.querySelector('.pa-when').textContent,a.querySelector('.pa-name').textContent]),days:q('#pv-log .pa-day').map(h=>h.textContent),chips:q('.pa-chip').map(c=>c.textContent+(c.getAttribute('aria-checked')==='true'?'*':'')),cls:document.getElementById('pv-activity').className,roll:document.getElementById('pa-num').classList.contains('pa-roll')}})()"


async def dir535(br, vp=(1440, 900), dark=True, touch=False, reduce=False):
    ctx, pg, errs = await new_page(br, user=U535, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS); await ctx.add_init_script(V535)
    if reduce: await pg.emulate_media(reduced_motion='reduce')
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    await pg.evaluate("openDrawer(1)"); await until(pg, "document.querySelector('.pvx-assign')", 4000)
    await pg.evaluate("document.querySelector('.pvx-assign').open=true"); await until(pg, "document.querySelector('#pv-log a.pa-row')", 4000); await pg.wait_for_timeout(700)
    return ctx, pg, errs


async def per535(pg, name):
    await pg.evaluate("(n)=>[...document.querySelectorAll('.pa-segb')].find(b=>b.textContent===n).click()", name); await pg.wait_for_timeout(60)


@section(id='t535', title='n535 · Directory: Patient assignments shows one count, the week and patients on a timeline; colour means role, priority or “in the hospital now”; motion only when you change something',
         apps=['directory'], topics=['layout', 'color', 'motion', 'lists', 'accessibility'], engines=('chromium', 'webkit'))
async def s_t535(br):
    ctx, pg, errs = await dir535(br)
    src = open(os.path.join(BUILD, 'directory', 'index.html'), encoding='utf-8').read()
    css = src[src.index('<style id="pvx-n535-css">'):]

    # ── one count, and what it counts ──
    s = await pg.evaluate(STATE)
    ok('Patient assignments opens on one number: the patients in the hospital now', s['num'] == '2' and s['say'] == 'in the hospital now' and s['per'] == 'Active', s)
    ok('each patient is a row that opens in Flow, newest first', [r[0] for r in s['rows']] == ['/#open=t535-a', '/#open=t535-b'], s['rows'])
    ok('a patient in the hospital now is marked live and says since when', all(r[1] and r[2].startswith('Since ') for r in s['rows']), s['rows'])
    ok('the five tiles of equal weight are gone, and the fine print waits behind the info button',
       await pg.evaluate("!document.querySelector('.pv-metric')&&document.getElementById('pa-note').hidden&&document.getElementById('pa-info').getAttribute('aria-expanded')==='false'"))
    await pg.evaluate("document.querySelector('.pvx-assign').scrollIntoView({block:'start'})"); await shot(pg, 't535-active-dark')

    # ── periods: a radio group, the count follows, with motion only now ──
    seg = await pg.evaluate("(()=>{const g=document.getElementById('pa-seg');return [g.getAttribute('role'),g.getAttribute('aria-label'),[...g.querySelectorAll('[role=radio]')].map(b=>b.textContent),[...g.querySelectorAll('[role=radio]')].filter(b=>b.tabIndex===0).length]})()")
    ok('the periods are one radio group with one Tab stop: Active, Today, Week, Month, All', seg == ['radiogroup', 'Period', ['Active', 'Today', 'Week', 'Month', 'All'], 1], seg)
    ok('opening the section raises the week’s bars once', 'pa-rise' in s['cls'], s['cls'])
    await per535(pg, 'Today'); t = await pg.evaluate(STATE)
    ok('Today counts the three assigned today, and the one that ended is not live and shows its times', t['num'] == '3' and t['say'] == 'assigned today' and [r[1] for r in t['rows']] == [True, True, False] and '–' in t['rows'][2][2], t)
    ok('choosing a period brings the rows in and rolls the number (motion after a change)', 'pa-in' in t['cls'] and t['roll'], t['cls'])
    an = await pg.evaluate("(()=>{const r=document.querySelector('#pv-log a.pa-row');const c=getComputedStyle(r);return [c.animationName,parseFloat(c.animationDuration)]})()")
    ok('the rows’ entrance is brief (0.4 s or less)', an[0] == 'paIn' and an[1] <= 0.4, an)
    await per535(pg, 'Week'); w = await pg.evaluate(STATE)
    ok('Week groups patients by day, like a timeline: Today, Yesterday, Earlier this week', w['num'] == '5' and w['days'] == ['Today', 'Yesterday', 'Earlier this week'], w)
    rail = await pg.evaluate("[...document.querySelectorAll('#pv-log a.pa-row')].map(a=>(a.classList.contains('first')?'f':'')+(a.classList.contains('last')?'l':''))")
    ok('the timeline’s line starts and ends with each day', rail == ['f', '', 'l', 'fl', 'fl'], rail)
    await pg.evaluate("document.querySelector('.pvx-assign').scrollIntoView({block:'start'})"); await shot(pg, 't535-week-dark')
    pill = await pg.evaluate("getComputedStyle(document.querySelector('.pa-pill')).getPropertyValue('--p').trim()")
    ok('the selection pill sits on the chosen period', pill == '2', pill)

    # ── the week at a glance ──
    wk = await pg.evaluate("(()=>{const k=document.getElementById('pa-week');return [k.getAttribute('role'),k.getAttribute('aria-label'),[...k.querySelectorAll('.pa-bar')].map(b=>b.className.replace('pa-bar','').trim())]})()")
    ok('the week strip is one image to VoiceOver that says each day’s count (the pinned clock is a Friday)', wk[0] == 'img' and wk[1] == 'This week: Monday 1, Tuesday 1, Wednesday none, Thursday 1, today 3', wk[1])
    ok('seven days: today solid, an empty day flat, the weekend dashed', wk[2] == ['', '', 'none', '', 'now', 'next', 'next'], wk[2])

    # ── roles: colour with a meaning, and a filter ──
    ok('the role filter offers only the roles this person has had', w['chips'] == ['All*', 'Primary', 'Supervising', 'Consulting'], w['chips'])
    await pg.evaluate("document.querySelector('.pa-chip[data-role=supervising]').click()"); await pg.wait_for_timeout(60); r = await pg.evaluate(STATE)
    ok('choosing Supervising narrows the count and the rows', r['num'] == '1' and [x[0] for x in r['rows']] == ['/#open=t535-b'] and 'Supervising*' in r['chips'], r)
    await pg.evaluate("document.querySelector('.pa-chip[data-role=consulting]').click()"); await per535(pg, 'Active'); e = await pg.evaluate("document.querySelector('#pv-log .pa-empty').innerText")
    ok('nothing to show says so, naming the period and role', 'No patients in the hospital now as consulting' in e and 'Try another period or All.' in e, e)
    await pg.evaluate("document.querySelector('.pa-chip[data-role=\"\"]').click()"); await per535(pg, 'Week')
    tint = await pg.evaluate("[...document.querySelectorAll('#pv-log a.pa-row')].map(a=>[a.querySelector('.pa-tile').className.replace('pa-tile','').trim(),a.querySelector('.pa-role').className.replace('pa-role','').trim(),(a.querySelector('.pa-pr')||{}).textContent||'',!!a.querySelector('.pa-tile svg')])")
    ok('each patient’s tile and role chip share the role’s colour, with Flow’s priority beside the name', [x[:3] for x in tint] == [['pri', 'pri', 'P2'], ['sup', 'sup', 'P1'], ['con', 'con', 'P2'], ['pri', 'pri', 'P3'], ['pri', 'pri', 'P2']] and all(x[3] for x in tint), tint)

    # ── keyboard ──
    await pg.focus(".pa-segb[aria-checked=true]"); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(60)
    kb = await pg.evaluate("[document.activeElement.textContent,document.querySelector('.pa-segb[aria-checked=true]').textContent,document.getElementById('pa-num').textContent,document.getElementById('drawer').classList.contains('open')]")
    ok('the arrow keys move through the periods and choose (the profile stays open)', kb[0] == 'Month' and kb[1] == 'Month' and kb[3], kb)
    await pg.keyboard.press('End'); await pg.wait_for_timeout(60)
    al = await pg.evaluate("[document.activeElement.textContent,document.getElementById('pa-num').textContent,document.querySelectorAll('#pv-log a.pa-row').length,(document.getElementById('pa-more')||{}).textContent]")
    ok('All lists the first 30 and offers the rest (39 on record)', al == ['All', '39', 30, 'Show all 39'], al)
    await pg.click('#pa-more'); await pg.wait_for_timeout(60)
    ok('Show all lists every one, and focus lands on the first new row', await pg.evaluate("document.querySelectorAll('#pv-log a.pa-row').length===39&&!document.getElementById('pa-more')&&document.activeElement===document.querySelectorAll('#pv-log a.pa-row')[30]"))
    other = await pg.evaluate("[...document.querySelectorAll('#pv-log a.pa-row')].find(a=>a.getAttribute('href')==='/#open=t535-f').querySelector('.pa-tile').innerHTML.includes('ellipse')")
    ok('a species that is neither dog nor cat gets a paw', other)

    # ── the info button ──
    await pg.click('#pa-info'); inf = await pg.evaluate("[document.getElementById('pa-info').getAttribute('aria-expanded'),document.getElementById('pa-note').hidden,document.getElementById('pa-note').textContent,document.getElementById('pa-info').title]")
    ok('the info button shows what is counted, and says it is open', inf[0] == 'true' and not inf[1] and 'workload score' in inf[2] and inf[3] == 'Hide what is counted', inf)
    await pg.click('#pa-info')

    # ── a refresh redraws without motion and keeps the choice ──
    await per535(pg, 'Today'); await pg.wait_for_timeout(500)
    await pg.evaluate("render()"); await pg.wait_for_timeout(500); q = await pg.evaluate(STATE)
    ok('a refresh from the database redraws in place: no motion, the period kept', q['per'] == 'Today' and q['num'] == '3' and 'pa-in' not in q['cls'] and not q['roll'], q['cls'])

    # ── contrast, sizes, no sideways scroll ──
    SEL = ['.pa-say', '.pa-segb', '.pa-chip', '.pa-day', '.pa-name', '.pa-code', '.pa-pr', '.pa-role', '.pa-when', '.pa-days b', '#pa-num']
    await per535(pg, 'Week'); await pg.wait_for_timeout(500)
    async def contrast(p):
        out = []
        for sel in SEL:
            for h in await p.query_selector_all('#pv-activity ' + sel): out.append((sel, await h.evaluate(CR535)))
        return out
    cd = await contrast(pg); bad = [x for x in cd if x[1] < 4.5]
    ok('every word in the section is 4.5:1 or better in dark', len(cd) > 30 and not bad, bad[:6])
    fs = await pg.evaluate("[...document.querySelectorAll('#pv-activity *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.getClientRects().length).map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(v=>v<11)")
    ok('nothing is under 11 pt', fs == [], fs)
    ok('no color-mix(), and the section adds no script errors', 'color-mix' not in css and not errs, errs[:2])
    await ctx.close()

    ctx, pg, errs = await dir535(br, dark=False)
    await per535(pg, 'Week'); await pg.wait_for_timeout(500)
    cl = []
    for sel in SEL:
        for h in await pg.query_selector_all('#pv-activity ' + sel): cl.append((sel, await h.evaluate(CR535)))
    bad = [x for x in cl if x[1] < 4.5]
    ok('and in light', len(cl) > 30 and not bad, bad[:6])
    await pg.evaluate("document.querySelector('.pvx-assign').scrollIntoView({block:'start'})"); await shot(pg, 't535-week-light'); await ctx.close()

    # ── iPhone: fits, 44 pt targets ──
    ctx, pg, errs = await dir535(br, vp=(390, 844), touch=True)
    await per535(pg, 'Week'); await pg.wait_for_timeout(500)
    sz = await pg.evaluate("[...document.querySelectorAll('.pa-segb,.pa-chip,#pa-info,#pv-log a.pa-row')].map(e=>{const r=e.getBoundingClientRect();return [e.className.split(' ')[0]||e.id,Math.round(r.width),Math.round(r.height)]}).filter(v=>v[2]<44||v[1]<44)")
    ok('on an iPhone every control in the section is 44 pt or more', sz == [], sz)
    ov = await pg.evaluate("(()=>{const s=document.getElementById('pv-activity'),R=s.getBoundingClientRect();return [...s.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>R.right+1||r.left<R.left-1)}).map(e=>e.className).slice(0,5)})()")
    ok('and nothing runs past the section’s edges (chips wrap, long names are cut with an ellipsis)', ov == [] and await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), ov)
    await pg.evaluate("document.querySelector('.pvx-assign').scrollIntoView({block:'start'})"); await shot(pg, 't535-week-iphone'); await ctx.close()

    # ── Reduce Motion ──
    ctx, pg, errs = await dir535(br, reduce=True)
    await per535(pg, 'Today')
    rm = await pg.evaluate("[getComputedStyle(document.querySelector('#pv-log a.pa-row')).animationName,getComputedStyle(document.getElementById('pa-num')).animationName,getComputedStyle(document.querySelector('.pa-pill')).transitionDuration]")
    ok('with Reduce Motion the rows and the number only fade, and the pill doesn’t glide', rm == ['paFade', 'paFade', '0s'], rm)
    await ctx.close()
