"""Pravix Command Center — Insights (cc4, Dec 8 2026).
The owner's figures for a period (/command/#insights): pets through the door and total cases (Flow and Treatment Sheets),
the charges on closed treatment sheets (their charge check, priced by their codes), relief doctors (the published doctor
schedule at its rates), the OR, the doctors who saw the most and the technicians who did the most.
cc4         every figure on the page against records put in the stand-in database on a fixed day (Dec 8 2026): the
            tiles (the leading one, their meters, the press that goes to a card), the day chart with its lit day and
            its table, when they arrive by weekday and hour, the ledger, the ranked lists, the CSV export; another
            period, counting again, what the page says when the database has no index for recent visits or can't be
            reached; that it writes nothing and draws no patient's name; both appearances at desk and phone size.
cc4-relief  the relief arithmetic against the doctor schedule's own (scheduling/doctors: monthFinance), month by month,
            with an override and bonuses of each kind added to the schedule's real 2026 year.
No rule changed for this page: the owner's account may already read every record it reads."""
import os, json
from core import ok, section, new_page, PORT
from command_cc1 import cc, wait, go, opened, SCAN, TAPS, OWNER
from command_cc3 import M_, W_

# the page's clock: 3:00 pm on Tuesday Dec 8 2026, and running from there
CLOCK = ("(function(){ if(window.top!==window) return; var R=Date, t0=new R(2026,11,8,15,0,0).getTime(), s=R.now();"
         " function D(){ return arguments.length?new (R.bind.apply(R,[null].concat([].slice.call(arguments)))):new R(t0+(R.now()-s)); }"
         " D.prototype=R.prototype; D.now=function(){ return t0+(R.now()-s); }; D.parse=R.parse; D.UTC=R.UTC; window.Date=D; })();")
PEOPLE4 = {'staff_members/u-tech1': M_('technician'), 'staff_members/u-tech2': M_('technician'),
           'pvx_people/shoreline/who/u-tech1': W_('u-tech1', 'jamie.c@vca.com', 'Jamie Cisneros'),
           'pvx_people/shoreline/who/u-tech2': W_('u-tech2', 'nyla.c@vca.com', 'Nyla Chase')}
FIN4 = {'budget': 90000, 'warnPct': 80, 'critPct': 95,
        'rates': [{'day': 200, 'swing': 200, 'overnight': 250, 'holiday': 300, 'effective': '2026-01-01'}],
        'overrides': [{'doctor': 'Provost', 'from': '2026-12-01', 'to': '', 'applies': ['swing'], 'rate': 260}],
        'bonuses': [{'type': 'flat', 'amount': 100, 'status': 'approved', 'date': '2026-12-02', 'doctor': 'Provost', 'label': 'Day'},
                    {'type': 'flat', 'amount': 999, 'status': 'pending', 'date': '2026-12-03', 'doctor': 'Roche', 'label': 'Overnight'}]}
SH_ = lambda i, date, label, typ, hours, name, relief=True, open_=False: {'id': i, 'date': date, 'label': label, 'type': typ, 'hours': hours, 'name': name, 'relief': relief, 'open': open_, 'holiday': ''}
SHIFTS4 = [SH_(1, '2026-12-02', 'Day', 'day', 12, 'Provost'), SH_(2, '2026-12-03', 'Overnight', 'night', 10, 'Roche'), SH_(3, '2026-12-05', 'Swing', 'swing', 8, 'Provost'),
           SH_(4, '2026-12-06', 'Day', 'day', 12, 'Harpin', relief=False), SH_(5, '2026-12-07', 'Day', 'day', 12, '', open_=True), SH_(6, '2026-12-20', 'Day', 'day', 12, 'Roche')]
# the hospital's records, written in the page so every time is on the page's own clock
SEED4 = """(function(){ if(window.top!==window) return;
 function T(mo,d,h,mi){ return new Date(2026,mo-1,d,h||0,mi||0).toISOString(); }
 function CT(){ return {assignments:[].slice.call(arguments).map(function(a,i){ return {id:'a'+i,role:a[0],status:a[2]||'current',staff_name:a[1],staff_kind:a[0]==='primary'?'doctor':'manual'}; })}; }
 function V(id,at,type,status,o){ return Object.assign({id:id,tenant_id:'shoreline',patient_name:'Biscuit Whiskerton',arrival_time:at,arrival_type:type,status:status,last_at:at,timeline:[],is_active:status==='Waiting'},o||{}); }
 function S(o){ return Object.assign({tenant_id:'shoreline',status:'active',board:'IP',patient:{name:'Biscuit',last:'Whiskerton'}},o); }
 function CC(lines,total,entered,open,waived){ return {at:T(12,4,12),by:'KH',lines:lines,total:total,entered:entered,open:(open||[]).map(function(a){ return {key:'k',code:'C',name:'n',q:1,amt:a}; }),waived:(waived||[]).map(function(a){ return {key:'k',code:'C',name:'n',why:'w',amt:a}; }),anyway:null}; }
 function M(uid,by,st){ var m={status:st||'completed',at:T(12,2,9)}; if(uid) m.uid=uid; if(by) m.by=by; return m; }
 Object.assign(window.__fs, %(people)s, {
  'visits/v1':V('v1',T(12,1,9),'walkin','Discharged',{exam_wait_min:20,care_team:CT(['primary','Kelley Harpin'],['technician','Jamie Cisneros','ended'],['technician','Jamie Cisneros'])}),
  'visits/v2':V('v2',T(12,2,10),'walkin','Admitted',{exam_wait_min:40,care_team:CT(['primary','Kelley Harpin'],['technician','Nyla Chase'])}),
  'visits/v3':V('v3',T(12,2,14),'transfer','Discharged',{timeline:[{label:'Admitted',at:T(12,2,15),meta:''}],care_team:CT(['primary','Amber Koch'],['technician','Jamie Cisneros'],['technician','Tech Pending','pending'])}),
  'visits/v4':V('v4',T(12,5,8),'hospitalized','Hospitalized',{doctor_id:'amber-koch'}),
  'visits/v5':V('v5',T(12,8,11),'walkin','Waiting'),
  'visits/v6':V('v6',T(11,28,9),'walkin','Admitted',{last_at:T(12,3,9),care_team:CT(['primary','Kelley Harpin'])}),
  'visits/v7':V('v7',T(11,10,9),'walkin','Discharged',{last_at:T(11,11,9)}),
  'visits/v8':V('v8',T(12,3,9),'walkin','Discharged',{tenant_id:'another-hospital'}),
  'sheets/s1':S({visit_id:'v2',status:'closed',closed_at:T(12,4,12),closed_on:'20261204',admitted_at:T(12,2,10,30),charge_check:CC(6,1200,1000,[150,50],[80]),charge_review:true,level_lowered_amt:25,
                 surgery:{id:'c1',date:'2026-12-03',status:'complete',surgeonId:'galano',service:'Surgery'}}),
  'sheets/s2':S({visit_id:'v3',status:'closed',closed_at:T(12,3,18),closed_on:'20261203',admitted_at:T(12,2,15),charge_check:CC(3,450.25,450.25)}),
  'sheets/s3':S({visit_id:'v4',admitted_at:T(12,5,8,30),surgery:{id:'c2',date:'2026-12-08',status:'scheduled',surgeonId:'nolte',service:'Surgery'}}),
  'sheets/s4':S({visit_id:'v6',admitted_at:T(11,28,10),surgery:{id:'c3',date:'2026-12-02',status:'cancelled',surgeonId:'galano',service:'Surgery'}}),
  'sheets/s5':S({visit_id:null,status:'closed',closed_at:T(12,6,12),closed_on:'20261206',admitted_at:T(12,6,8),charge_check:CC(2,0,0)}),
  'sheets/s6':S({visit_id:'v1',status:'closed',closed_at:T(12,7,12),closed_on:'20261207',admitted_at:T(12,1,10)}),
  'sheets/s7':S({visit_id:null,status:'closed',closed_at:T(11,20,12),closed_on:'20261120',admitted_at:T(11,19,8),charge_check:CC(4,999,999)}),
  'sheets/s8':S({tenant_id:'another-hospital',status:'closed',closed_at:T(12,4,12),closed_on:'20261204',admitted_at:T(12,3,8),charge_check:CC(9,5000,5000)}),
  'sheets/s9':S({visit_id:null,status:'closed',closed_at:T(12,2,12),closed_on:'20261202',admitted_at:T(11,30,8),charge_check:CC(1,100,100),
                 surgery:{id:'c4',date:'2026-12-01',status:'recovery_complete',surgeonId:'galano',service:'Dentistry'}}),
  'sheets/s1/days/20261202':{marks:{a:M('u-tech1','JC'),b:M('u-tech1','JC'),c:M('u-tech1','JC','skipped'),d:M('u2','RA')}},
  'sheets/s1/days/20261203':{marks:{a:M('u-tech2','NC')}},
  'sheets/s2/days/20261203':{marks:{a:M('','')}},
  'sheets/s3/days/20261206':{marks:{a:M('','zz'),b:M('u-tech1','JC')}},
  'sheets/s4/days/20261128':{marks:{a:M('u-tech1','JC')}},
  'sheets/s4/days/20261201':{marks:{a:M('u-tech2','NC')}},
  'dsched_pub/2026-12':{year:2026,month:12,shifts:%(shifts)s,version:1,at:T(12,1,8),by:'kelley.harpin@vca.com'},
  'dsched_private/2026':{finance:%(fin)s,audit:'[]',updatedAt:T(12,1,8),updatedBy:'kelley.harpin@vca.com'}
 }); })();""" % {'people': json.dumps(PEOPLE4), 'shifts': json.dumps(json.dumps(SHIFTS4)), 'fin': json.dumps(json.dumps(FIN4))}
# the database has no index for "saved since": it answers that question the way Firestore does, with the address that creates it
NOINDEX = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='visits') return q;
  (function wrap(x){ var w=x.where; x.where=function(a,op,c){ var y=w.call(x,a,op,c);
    if(a==='last_at'){ y.get=function(){ return Promise.reject({code:'failed-precondition',message:'The query requires an index. You can create it here: https://console.firebase.google.com/v1/r/project/shoreline-flow/firestore/indexes?create_composite=abc'}); }; return y; }
    wrap(y); return y; }; })(q); return q; }; })();"""
# while window.__down is set, the visits can't be read at all
DOWN = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='visits') return q;
  (function wrap(x){ var w=x.where, g=x.get; x.get=function(){ return window.__down?Promise.reject({code:'unavailable'}):g.call(x); };
    x.where=function(a,op,c){ var y=w.call(x,a,op,c); wrap(y); return y; }; })(q); return q; }; })();"""
TILES = "(()=>{const o={};document.querySelectorAll('#ccInsTiles .cc-stat').forEach(t=>{o[t.id.replace('ccIns','')]=[t.querySelector('.cc-stat-value').textContent,t.querySelector('.cc-stat-sub').textContent]});return o})()"
BARS = "id=>[...document.querySelectorAll('#'+id+' .cc-bars')].map(ol=>[...ol.children].map(li=>[li.querySelector('b').textContent,li.querySelector('.cc-bars-val').textContent,(li.querySelector('small')||{}).textContent||'',parseInt(li.querySelector('i').style.width)]))"
NOTES = "id=>[...document.querySelectorAll('#'+id+' .cc-ins-note')].map(n=>n.textContent)"
TXT = "id=>(document.getElementById(id)||{}).textContent||''"
READY = "!!document.getElementById('ccInsTiles')"


@section(id='cc4', title='Command Center · Insights: pets through the door, total cases, charges from treatment sheets, relief doctors, the OR, doctors and technicians; another period, counting again, a missing index, no connection; nothing written, no patient named; both appearances',
         apps=['command'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode', 'data'], engines=('chromium', 'webkit'))
async def s_cc4(br):
    # 1 · the periods
    c, p, e = await cc(br, extra=CLOCK + SEED4, path='#insights')
    await opened(p)
    per = await p.evaluate("(()=>{const C=ccInsightsCore,n=new Date(),f=x=>{const q=C.period(x,n);return [q.label,q.days.length,q.days[0],q.days[q.days.length-1],C.months(q).map(m=>m.key+(m.whole?'*':'')).join(' ')]};return {m:f('month'),l:f('last-month'),w:f('7d'),q:f('90d')}})()")
    ok('This month runs from the 1st through today; last month is the whole month before', per['m'] == ['December 2026, so far', 8, '2026-12-01', '2026-12-08', '2026-12'] and per['l'] == ['November 2026', 30, '2026-11-01', '2026-11-30', '2026-11*'], per)
    ok('7 days and 90 days end today, and know which months they touch', per['w'][1:4] == [7, '2026-12-02', '2026-12-08'] and per['q'][1:] == [90, '2026-09-10', '2026-12-08', '2026-09 2026-10* 2026-11* 2026-12'], per)

    # 2 · the page opens on this month and counts it
    ok('Insights follows Home and Pulse, and opens counting this month', await wait(p, READY, 8000)
       and await p.evaluate("[...document.querySelectorAll('#ccTabs a')].map(a=>a.textContent.trim()).join()") == 'Home,Pulse,Insights,Money,People,Roles,Settings,Activity'
       and await p.evaluate("document.querySelector('#ccTabs [aria-current=page]').textContent") == 'Insights'
       and await p.evaluate("document.title") == 'Insights · Command Center · Pravix'
       and await p.evaluate(TXT, 'ccInsSub') == 'VCA Shoreline · December 2026, so far' and await p.evaluate("document.getElementById('ccInsPer').value") == 'month', await p.evaluate(TXT, 'ccInsSub'))
    t = await p.evaluate(TILES)
    ok('Pets through the door: the five visits that arrived this month, not the one saved this month that arrived before it, nor another hospital’s', t['Door'] == ['5', '0.6 a day · 3 admitted'], t)
    ok('Total cases adds the three patients on a treatment sheet this month who didn’t arrive in it', t['Cases'] == ['8', '5 arrived · 3 more on treatment sheets'], t)
    ok('Charges: the charge checks of the sheets closed this month', t['Charges'] == ['$1,750', '5 closed sheets · $200 not entered'], t)
    ok('Relief doctors: three relief shifts so far, at the schedule’s rates', t['Relief'] == ['$7,080', '3 shifts · 30 hours · 8% of budget'], t)
    ok('OR cases: three, a cancelled one apart', t['OR'] == ['3', '2 finished · 1 cancelled, not counted'], t)
    lead = await p.evaluate("(()=>{const t=[...document.querySelectorAll('#ccInsTiles .cc-tile')];return {order:t.map(x=>x.id.replace('ccIns','')).join(),lead:t.filter(x=>x.classList.contains('is-lead')).map(x=>x.id).join(),m:t.map(x=>{const m=x.querySelector('.cc-tile-meter');return m.classList.contains('is-none')?null:parseInt(m.firstChild.style.width)}),wide:Math.round(t[0].getBoundingClientRect().width/t[1].getBoundingClientRect().width*10)/10}})()")
    ok('Charges is the first tile, the one that is filled, and twice as wide; each tile has a thin line for the share its words name', lead == {'order': 'Charges,Door,Cases,Relief,OR', 'lead': 'ccInsCharges', 'm': [89, 60, 63, 8, 67], 'wide': 2.1}, lead)
    await p.click('#ccInsRelief')
    ok('Pressing a tile goes to its card', await wait(p, "document.activeElement && document.activeElement.id==='ccInsReliefCardH' && (()=>{const r=document.getElementById('ccInsReliefCardH').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()", 4000),
       await p.evaluate("[document.activeElement.id, Math.round(document.getElementById('ccInsReliefCardH').getBoundingClientRect().top), innerHeight]"))
    await p.evaluate("window.scrollTo(0,0)")
    st = await p.evaluate("ccInsights.state()")
    ok('It says what the figures are, when they were counted and from how many records', await p.evaluate(TXT, 'ccInsNote') == 'Management figures from Pravix’s own records, not accounting figures. Counted today at 3:00 PM from about 24 records.' and st['reads'] == 24, [await p.evaluate(TXT, 'ccInsNote'), st['reads']])

    # 3 · through the door
    days = await p.evaluate("[...document.querySelectorAll('#ccInsDays .cc-day')].map(d=>[d.dataset.day.slice(8),+d.dataset.n,parseInt(d.firstChild.style.height)])")
    ok('One column a day, as tall as its share of the busiest day', days == [['01', 1, 50], ['02', 2, 100], ['03', 0, 0], ['04', 0, 0], ['05', 1, 50], ['06', 0, 0], ['07', 0, 0], ['08', 1, 50]], days)
    chip = "(()=>{const c=document.getElementById('ccInsChip'),on=[...document.querySelectorAll('#ccInsDays .is-on')];return {t:c&&c.isConnected?[c.firstChild.textContent,c.lastChild.textContent]:null,on:on.map(x=>x.dataset.day.slice(8)),at:c&&c.parentElement?c.parentElement.dataset.day.slice(8):null,above:c&&c.isConnected&&on[0]?c.getBoundingClientRect().bottom<=on[0].firstChild.getBoundingClientRect().top:null}})()"
    c0 = await p.evaluate(chip)
    ok('Every day is quiet but the busiest, which is lit with its count and date above it', c0 == {'t': ['2', 'Wed, Dec 2'], 'on': ['02'], 'at': '02', 'above': True}, c0)
    ok('Dates run under the days', await p.evaluate("[...document.querySelectorAll('#ccInsArrivals .cc-days-axis span')].map(x=>x.textContent)") == ['Dec 1', '2', '3', '4', '5', '6', '7', '8'])
    ok('The chart says the busiest day to a screen reader', await p.evaluate(TXT, 'ccInsDay') == 'Most in a day: 2, on Wednesday, December 2.'
       and await p.evaluate("document.getElementById('ccInsDays').getAttribute('aria-label')") == 'Pets through the door each day, December 2026, so far. Most in a day: 2, on Wednesday, December 2.', await p.evaluate(TXT, 'ccInsDay'))
    await p.hover('#ccInsDays .cc-day:nth-child(5)')
    over = await p.evaluate(TXT, 'ccInsDay'); c1 = await p.evaluate(chip)
    await p.hover('#ccInsArrivalsH')
    ok('A day under the pointer is the lit one, with its own count; the busiest is lit again after', over == 'Saturday, December 5: 1 pet' and c1 == {'t': ['1', 'Sat, Dec 5'], 'on': ['05'], 'at': '05', 'above': True}
       and await p.evaluate(chip) == c0 and await p.evaluate(TXT, 'ccInsDay') == 'Most in a day: 2, on Wednesday, December 2.', [over, c1])
    await p.click('#ccInsDayTable summary')
    rows = await p.evaluate("[...document.querySelectorAll('#ccInsDayTable tbody tr')].map(r=>r.textContent)")
    ok('The same figures as a table, day by day', len(rows) == 8 and rows[1] == 'Wednesday, December 22' and rows[2] == 'Thursday, December 30', rows[:3])
    b = await p.evaluate("[...document.querySelectorAll('#ccInsTypes li')].map(l=>[...l.childNodes].map(x=>x.textContent).join('|'))")
    ok('How they arrived, largest first', b == ['3|Walk-in|60%', '1|Direct admit|20%', '1|Transfer|20%'], b)

    # 3b · when they arrive
    hm = await p.evaluate("(()=>{const c=[...document.querySelectorAll('#ccInsHeat .cc-heat-grid i')];return {n:c.length,lit:c.filter(x=>!x.classList.contains('l0')).map(x=>x.dataset.d+'-'+x.dataset.h+'-'+x.className.replace(/[^0-9]/g,'')),days:[...document.querySelectorAll('#ccInsHeat .cc-heat-days span')].map(x=>x.textContent).join(),hours:[...document.querySelectorAll('#ccInsHeat .cc-heat-hours span')].map(x=>x.textContent).join()}})()")
    ok('When they arrive: a square for each hour of each weekday, deeper the busier; two Tuesdays in the period make a Tuesday hour an average of both', hm == {'n': 168, 'lit': ['1-9-2', '1-11-2', '2-10-4', '2-14-4', '5-8-4'],
       'days': 'Mon,Tue,Wed,Thu,Fri,Sat,Sun', 'hours': '12 AM,3 AM,6 AM,9 AM,12 PM,3 PM,6 PM,9 PM'}, hm)
    ok('Under it: the busiest hour, and the same to a screen reader', await p.evaluate(TXT, 'ccInsHeatRead') == 'Busiest: Wednesdays, 10 AM to 11 AM, about 1 pet an hour.'
       and await p.evaluate("document.getElementById('ccInsHeat').getAttribute('aria-label')") == 'When pets arrive, by weekday and hour, December 2026, so far. Busiest: Wednesdays, 10 AM to 11 AM, about 1 pet an hour.', await p.evaluate(TXT, 'ccInsHeatRead'))
    await p.hover('#ccInsHeat .cc-heat-grid i[data-d="1"][data-h="9"]')
    h1 = await p.evaluate(TXT, 'ccInsHeatRead')
    await p.hover('#ccInsHeat .cc-heat-grid i[data-d="6"][data-h="3"]')
    h2 = await p.evaluate(TXT, 'ccInsHeatRead')
    await p.hover('#ccInsArrivalsH')
    ok('An hour under the pointer is read out, with what the average is made of', h1 == 'Tuesdays, 9 AM to 10 AM: about 0.5 pets an hour (1 pet in 2 Tuesdays).' and h2 == 'Sundays, 3 AM to 4 AM: none.'
       and await p.evaluate(TXT, 'ccInsHeatRead') == 'Busiest: Wednesdays, 10 AM to 11 AM, about 1 pet an hour.', [h1, h2])
    await p.click('#ccInsHeatTop summary')
    top = await p.evaluate("[document.querySelector('#ccInsHeatTop summary').textContent].concat([...document.querySelectorAll('#ccInsHeatTop tbody tr')].map(r=>[...r.children].map(x=>x.textContent).join('|')))")
    ok('The busiest hours as a table', top == ['The five busiest hours', 'Wednesdays, 10 AM to 11 AM|1', 'Wednesdays, 2 PM to 3 PM|1', 'Saturdays, 8 AM to 9 AM|1', 'Tuesdays, 9 AM to 10 AM|0.5', 'Tuesdays, 11 AM to 12 PM|0.5'], top)
    ok('The exam wait is an average of the visits that have one', await p.evaluate(NOTES, 'ccInsArrivals') == ['Average wait for an exam: 30 minutes, from the 2 visits where Flow recorded it.'], await p.evaluate(NOTES, 'ccInsArrivals'))

    # 4 · charges
    led = await p.evaluate("[...document.querySelectorAll('#ccInsMoney .cc-ledger > div')].map(d=>[d.querySelector('dt').textContent,d.querySelector('dd').textContent])")
    ok('The ledger: entered and not entered make the charged total; waived and the lowered care level stand apart', led == [['Entered in the medical record', '$1,550.25'], ['Not entered when the sheet closed (1 sheet sent to review)', '$200.00'],
       ['Charged', '$1,750.25'], ['Waived, not in the total', '$80.00'], ['Care level billed lower than charted', '$25.00']], led)
    split = await p.evaluate("(()=>{const s=document.querySelector('#ccInsMoney .cc-split'),k=[...s.children].map(i=>i.getBoundingClientRect().width),w=s.getBoundingClientRect().width;return {a:s.getAttribute('aria-label'),share:Math.round(k[0]/(k[0]+k[1])*100),gap:Math.round(w-k[0]-k[1])}})()")
    ok('The bar splits the total the same way, with a gap between its two parts', split == {'a': '$1,550 entered in the medical record, $200 not entered, of $1,750 charged.', 'share': 89, 'gap': 2}, split)
    n = await p.evaluate(NOTES, 'ccInsMoney')
    ok('It says what isn’t counted: open sheets, a sheet whose codes have no price, a closed sheet with no charge check', n == ['From the charge check of 4 sheets closed in this period (12 lines). A sheet that is still open isn’t counted until it closes.',
       '1 sheet has items but no dollars, because their codes have no price in Treatment Sheets.', '1 closed sheet has no charge check, so nothing is counted for it.'], n)

    # 5 · relief doctors
    ok('The month’s budget, and how much of it the shifts so far used', await p.evaluate("[...document.querySelectorAll('#ccInsBudget .cc-meter-top > *')].map(x=>x.textContent)") == ['$7,080 of $90,000', '8% of the month’s budget']
       and await p.evaluate("parseInt(document.querySelector('#ccInsBudget i').style.width)") == 8, await p.evaluate(TXT, 'ccInsBudget'))
    b = await p.evaluate(BARS, 'ccInsReliefCard')
    ok('Each relief doctor: an override on swing shifts and an approved bonus are in the cost; a staff doctor’s shift, an open shift, a pending bonus and a shift after today are not', b == [[['Provost', '$4,580', '2 shifts · 20 hours', 100], ['Roche', '$2,500', '1 shift · 10 hours', 55]]]
       and await p.evaluate(NOTES, 'ccInsReliefCard') == ['Includes $100 in approved bonuses.'], [b, await p.evaluate(NOTES, 'ccInsReliefCard')])

    # 6 · doctors, technicians, the OR
    b = await p.evaluate(BARS, 'ccInsDoctors')
    ok('Doctors by cases as primary clinician, named Dr. and last name; a visit with only a doctor on it counts for that doctor', b == [[['Dr. Harpin', '2', '40% of arrivals', 100], ['Dr. Koch', '2', '40% of arrivals', 100]]]
       and await p.evaluate(NOTES, 'ccInsDoctors') == ['1 arrival has no primary clinician.'], [b, await p.evaluate(NOTES, 'ccInsDoctors')])
    b = await p.evaluate(BARS, 'ccInsTechs')
    ok('Technicians by treatments marked done this month, with the patients they were on the care team for; initials alone are a row of their own', b == [[['Jamie Cisneros', '3', '3 treatments · 2 patients', 100], ['Nyla Chase', '2', '2 treatments · 1 patient', 67], ['ZZ', '1', '1 treatment · 0 patients', 33]]], b)
    ok('A treatment a doctor marked is counted apart; one from before the month, a skipped one and a pending assignment aren’t counted', await p.evaluate(NOTES, 'ccInsTechs') == ['1 treatment was marked by doctors and isn’t in this list.']
       and st['fig']['marks']['total'] == 8 and st['fig']['marks']['unknown'] == 1, [await p.evaluate(NOTES, 'ccInsTechs'), st['fig']['marks']])
    b = await p.evaluate(BARS, 'ccInsORCard')
    ok('The OR by surgeon and by service', b == [[['Dr. Galano', '2', '67% of cases', 100], ['Dr. Nolte', '1', '33% of cases', 50]], [['Surgery', '2', '', 100], ['Dentistry', '1', '', 50]]], b)
    av = await p.evaluate("['ccInsDoctors','ccInsTechs','ccInsReliefCard','ccInsORCard'].map(id=>[...document.querySelectorAll('#'+id+' .cc-bars li')].map(l=>(l.classList.contains('is-top')?'*':'')+((l.querySelector('.cc-bars-av')||{}).textContent||'-')).join(' '))")
    ok('In each list the first row leads, and people have their initials', av == ['*H K', '*JC NC ZZ', '*P R', '*G N *- -'], av)

    # 6b · export
    csv = (await p.evaluate("ccInsights.csv()")).split('\r\n')
    want = ['Pravix Insights,VCA Shoreline', 'Period,"December 2026, so far",2026-12-01,2026-12-08', 'Counted,2026-12-08 15:00', 'Section,Item,Figure,Detail', 'Summary,Pets through the door,5,3 admitted', 'Summary,Charges on treatment sheets,1750.25,5 closed sheets',
            'Summary,Charges not entered when the sheet closed,200,', 'Summary,Relief doctors,7080,"3 shifts, 30 hours"', 'Pets through the door by day,2026-12-02,2,', 'How they arrived,Walk-in,3,', 'When they arrive,Tuesday 9 AM,0.5,average an hour; 1 pet in 2 days',
            'Doctors,Dr. Harpin,2,cases as primary clinician', 'Technicians,Jamie Cisneros,3,treatments marked done; 2 patients on the care team', 'Relief doctors,Provost,4580,"2 shifts, 20 hours"', 'OR cases by surgeon,Dr. Galano,2,', 'OR cases by service,Dentistry,1,']
    ok('Export CSV holds the period, the figures and every list, and no patient', all(x in csv for x in want) and not any('Biscuit' in x or 'Whiskerton' in x for x in csv) and len(csv) > 40, [x for x in want if x not in csv])
    async with p.expect_download() as dl:
        await p.click('#ccInsExport')
    d = await dl.value
    body = open(await d.path(), encoding='utf-8-sig', newline='').read()
    ok('Pressing Export CSV saves that file, named for the period, and says so', d.suggested_filename == 'Pravix Insights 2026-12-01 to 2026-12-08.csv' and body.split('\r\n') == csv
       and await wait(p, "!!document.querySelector('.cc-toast')") and await p.evaluate("document.querySelector('.cc-toast').textContent") == 'Exported Pravix Insights 2026-12-01 to 2026-12-08.csv.', d.suggested_filename)

    # 7 · the page only reads, and draws no patient's name
    ok('Nothing was written, and no patient is named on the page', await p.evaluate("window.__fsLog.length") == 0 and not await p.evaluate("/Biscuit|Whiskerton/.test(document.getElementById('ccView').textContent)"), await p.evaluate("window.__fsLog.slice(0,3)"))

    # 8 · another period, and back
    await p.select_option('#ccInsPer', 'last-month')
    ok('Last month counts November', await wait(p, "document.getElementById('ccInsSub').textContent==='VCA Shoreline · November 2026' && " + READY, 8000), await p.evaluate(TXT, 'ccInsSub'))
    t = await p.evaluate(TILES)
    ok('November: two arrivals, two more on sheets, the sheet closed that month', t['Door'][0] == '2' and t['Cases'] == ['4', '2 arrived · 2 more on treatment sheets'] and t['Charges'] == ['$999', '1 closed sheet · all entered'], t)
    ok('A month the schedule hasn’t published is named, not counted as zero spending', t['Relief'] == ['$0', 'No relief shifts'] and await p.evaluate(NOTES, 'ccInsReliefCard') == ['Not published, so not counted: November 2026.'], [t['Relief'], await p.evaluate(NOTES, 'ccInsReliefCard')])
    ok('The table stays open across a redraw', await p.evaluate("document.getElementById('ccInsDayTable').open") and await p.evaluate("document.querySelectorAll('#ccInsDayTable tbody tr').length") == 30)
    await p.evaluate("window.__gets=0; (function(){ var db=firebase.firestore(), col=db.collection; db.collection=function(n){ window.__gets++; return col.call(db,n); }; })()")
    await p.select_option('#ccInsPer', 'month'); await p.wait_for_timeout(150)
    ok('Going back to a period already counted reads nothing again', (await p.evaluate(TILES))['Door'][0] == '5' and await p.evaluate("window.__gets") == 0 and sorted((await p.evaluate("ccInsights.state()"))['loaded']) == ['last-month', 'month'], await p.evaluate("window.__gets"))

    # 9 · count again
    await p.evaluate("window.__fs['visits/v9']=Object.assign({},window.__fs['visits/v5'],{id:'v9'})")
    ok('A new visit isn’t on the page until it is counted again', (await p.evaluate(TILES))['Door'][0] == '5')
    await p.click('#ccInsAgain')
    ok('Count again reads the period afresh', await wait(p, "(document.querySelector('#ccInsDoor .cc-stat-value')||{}).textContent==='6' && !document.getElementById('ccInsAgain').disabled", 8000), await p.evaluate(TILES))
    await p.click('#ccLogout')
    ok('Logging out lets go of everything that was read', await wait(p, "!document.getElementById('ccSignIn').hidden") and (await p.evaluate("ccInsights.state()"))['loaded'] == [] and await p.evaluate("document.getElementById('ccView').children.length") == 0)
    ok('No script error', e == [], e)
    await c.close()

    # 10 · the database has no index for recent visits
    c, p, e = await cc(br, extra=CLOCK + SEED4 + NOINDEX, path='#insights')
    await opened(p); await wait(p, READY, 8000)
    bn = await p.evaluate("(()=>{const b=document.getElementById('ccInsIndex'),a=b&&b.querySelector('a');return b?{t:b.firstChild.textContent,href:a&&a.href,target:a&&a.target,rel:a&&a.rel}:null})()")
    ok('Without the index it counts from the whole list, the same figures, and says so with the address that creates the index', (await p.evaluate(TILES))['Door'] == ['5', '0.6 a day · 3 admitted'] and (await p.evaluate("ccInsights.state()"))['reads'] == 25
       and bn and bn['t'].startswith('Every visit was read to count these.') and bn['href'].startswith('https://console.firebase.google.com/v1/r/project/shoreline-flow/firestore/indexes?create_composite=') and bn['target'] == '_blank' and bn['rel'] == 'noopener', bn)
    await c.close()

    # 11 · no connection
    c, p, e = await cc(br, extra=CLOCK + SEED4 + DOWN + "window.__down=1;", path='#insights')
    await opened(p)
    ok('When the records can’t be read it says so, with nothing made up', await wait(p, "!!document.getElementById('ccInsFail')", 8000) and await p.evaluate("document.getElementById('ccInsFail').firstChild.textContent") == 'Couldn’t reach Pravix. Check the connection, then try again.'
       and not await p.evaluate(READY), await p.evaluate(TXT, 'ccInsFail'))
    await p.evaluate("window.__down=0"); await p.click('#ccInsRetry')
    ok('Try again counts once the connection is back', await wait(p, READY, 8000) and (await p.evaluate(TILES))['Door'][0] == '5' and not await p.evaluate("!!document.getElementById('ccInsFail')"))
    await p.evaluate("window.__down=1"); await p.click('#ccInsAgain')
    ok('If a recount fails, the last figures stay, with when they are from', await wait(p, "!!document.getElementById('ccInsFail')", 8000) and (await p.evaluate(TILES))['Door'][0] == '5'
       and await p.evaluate(TXT, 'ccInsFail') == 'Couldn’t reach Pravix. Check the connection, then try again. These are the figures from today at 3:00 PM.', await p.evaluate(TXT, 'ccInsFail'))
    await c.close()

    # 12 · a hospital with nothing recorded yet
    c, p, e = await cc(br, extra=CLOCK, path='#insights')
    await opened(p); await wait(p, READY, 8000)
    t = await p.evaluate(TILES)
    ok('With no records every figure is zero and says why, and nothing breaks', t == {'Door': ['0', 'No arrivals in Flow'], 'Cases': ['0', 'No patients in this period'], 'Charges': ['$0', 'No sheets closed'], 'Relief': ['$0', 'No relief shifts'], 'OR': ['0', 'None booked']}
       and await p.evaluate(TXT, 'ccInsDay') == 'No arrivals in this period.' and e == [], [t, e])
    await c.close()

    # 13 · both appearances, desk and phone
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED4, path='#insights')
        await opened(p); await wait(p, READY, 8000); await p.wait_for_timeout(900)      # the chart has drawn itself
        s = await p.evaluate(SCAN); taps = await p.evaluate(TAPS)
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc4-insights-{name}.png'), full_page=True)
        tabs = await p.evaluate("(()=>{const n=document.getElementById('ccTabs'),r=n.getBoundingClientRect(),c=n.querySelector('[aria-current=page]').getBoundingClientRect();return {tops:[...new Set([...n.querySelectorAll('a')].map(a=>Math.round(a.getBoundingClientRect().top)))].length,h:Math.round(r.height),seen:c.left>=r.left-1&&c.right<=r.right+1,scrolls:n.scrollWidth>n.clientWidth}})()")
        ok(f'{name}: text has contrast, nothing under 11 pt, nothing wider than the screen', s['low'] == [] and s['small'] == [] and s['sw'] <= s['cw'] and s['n'] > 60, {'low': s['low'][:4], 'small': s['small'][:4], 'sw': s['sw'], 'cw': s['cw']})
        ok(f'{name}: the sections are one row, with the open one in view', tabs['tops'] == 1 and tabs['seen'] and tabs['h'] <= 60, tabs)
        if not touch:
            across = await p.evaluate("(()=>{const c=[...document.querySelectorAll('#ccInsHeat .cc-heat-grid i')],r=x=>x.getBoundingClientRect(),t=[...document.querySelectorAll('#ccInsTiles .cc-tile')].map(x=>Math.round(r(x).top));return [r(c[1]).left>r(c[0]).left,Math.round(r(c[1]).top-r(c[0]).top),r(c[24]).top>r(c[0]).top,new Set(t).size]})()")
            ok(f'{name}: at a desk the hours run across, and the five tiles are one row', across == [True, 0, True, 1], across)
        if touch:
            pills = await p.evaluate("[...document.querySelectorAll('#ccIns .cc-pill, #ccIns .cc-tile, #ccIns .cc-more > summary')].map(l=>{const r=l.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]}).filter(x=>x[0]<44||x[1]<44)")
            ok(f'{name}: everything pressed is finger-sized', taps == [] and pills == [] and await p.evaluate("document.querySelectorAll('#ccIns .cc-pill, #ccIns .cc-tile').length") == 9, [taps, pills])      # cc15: the Notes button is the ninth
            turned = await p.evaluate("(()=>{const c=[...document.querySelectorAll('#ccInsHeat .cc-heat-grid i')],r=x=>x.getBoundingClientRect();return [Math.round(r(c[1]).left-r(c[0]).left),r(c[1]).top>r(c[0]).top,r(c[24]).left>r(c[0]).left,Math.round(r(c[24]).top-r(c[0]).top)]})()")
            ok(f'{name}: on a phone the week runs across and the day runs down', turned == [0, True, True, 0], turned)
            await go(p, 'activity'); await p.wait_for_timeout(250)
            seen = await p.evaluate("(()=>{const n=document.getElementById('ccTabs'),r=n.getBoundingClientRect(),c=n.querySelector('[aria-current=page]').getBoundingClientRect();return [c.left>=r.left-1&&c.right<=r.right+1,n.scrollWidth>n.clientWidth,n.querySelector('[aria-current=page]').textContent]})()")
            ok(f'{name}: the row of sections scrolls sideways and brings the last one into view', seen == [True, True, 'Activity'], seen)
        ok(f'{name}: no script error', e == [], e)
        await c.close()


@section(id='cc4-relief', title='Command Center · Insights: relief cost month by month against the doctor schedule’s own arithmetic, with an override and bonuses of each kind',
         apps=['command', 'scheduling'], topics=['behaviour', 'data'], engines=('chromium',))
async def s_cc4_relief(br):
    ctx, pg, errs = await new_page(br, user=OWNER, seed=False)
    await pg.goto(f'http://127.0.0.1:{PORT}/scheduling/doctors/')
    await pg.wait_for_function("typeof monthFinance==='function' && typeof SHIFTS!=='undefined' && SHIFTS.length>0", timeout=15000)
    # the schedule's real year, plus one override and one bonus of each kind on relief shifts it holds
    made = await pg.evaluate("""(()=>{ const rel=SHIFTS.filter(s=>s.relief&&!s.open); const pick=(f)=>rel.find(f);
      const a=rel[0], b=pick(s=>s.name!==a.name)||rel[1], c=pick(s=>s.type==='night'&&s!==a&&s!==b)||rel[2], d=pick(s=>s!==a&&s!==b&&s!==c&&s.name!==a.name)||rel[3];
      FIN.overrides.push({doctor:a.name,from:a.date,to:'',applies:[a.type==='night'?'overnight':a.type],rate:333});
      FIN.bonuses.push({type:'flat',amount:150,status:'approved',date:b.date,doctor:b.name,label:b.label});
      FIN.bonuses.push({type:'hourly',amount:12.5,status:'approved',date:c.date,doctor:c.name,label:c.label,sid:c.id});
      FIN.bonuses.push({type:'percent',amount:10,status:'approved',date:d.date,doctor:d.name,label:d.label});
      FIN.bonuses.push({type:'flat',amount:5000,status:'pending',date:a.date,doctor:a.name,label:a.label});
      FIN.rates.push({day:210,swing:215,overnight:275,holiday:320,effective:ROSTER_YEAR+'-07-01'});
      return {relief:rel.length,year:ROSTER_YEAR,holiday:rel.filter(s=>s.holiday).length}; })()""")
    await pg.add_script_tag(url=f'http://127.0.0.1:{PORT}/command/insights-core.js')
    cmp_ = await pg.evaluate("""(()=>{ const C=ccInsightsCore, Y=ROSTER_YEAR, out=[], r2=n=>Math.round(n*100)/100;
      for(let m=1;m<=12;m++){ const f=monthFinance(m), last=new Date(Y,m,0).getDate(), days=[]; for(let d=1;d<=last;d++) days.push(iso(m,d));
        const per={days:days,start:new Date(Y,m-1,1),end:new Date(Y,m,1),today:'9999-12-31'};
        // what Scheduling publishes for the month (its monthShifts), through JSON as the database stores it
        const pub=JSON.parse(JSON.stringify(SHIFTS.filter(s=>s.m===m).map(s=>({id:s.id,date:s.date,label:s.label,type:s.type,start:s.start,end:s.end,hours:s.hours,disp:s.disp,name:s.name||'',open:!!s.open,relief:!!s.relief,meta:s.meta||'',holiday:s.holiday||''}))));
        const g=C.relief(pub,{[Y]:JSON.parse(JSON.stringify(FIN))},per), docs={}; Object.keys(f.byDoc).forEach(k=>{ docs[k]=r2(f.byDoc[k].base+f.byDoc[k].bonus); });
        const mine={}; Object.keys(g.doctors).forEach(k=>{ mine[g.doctors[k].name]=g.doctors[k].cost; });
        out.push({m:m,theirs:[f.shifts,r2(f.hours),r2(f.base),r2(f.bonus),r2(f.total)],mine:[g.shifts,g.hours,g.base,g.bonus,g.total],docs:JSON.stringify(Object.keys(docs).sort().map(k=>[k,docs[k]]))===JSON.stringify(Object.keys(mine).sort().map(k=>[k,mine[k]])),budget:g.budget===FIN.budget}); }
      return out; })()""")
    year = [sum(x['theirs'][i] for x in cmp_) for i in range(5)]
    ok('The schedule’s year has relief shifts to compare, and the additions took', made['relief'] > 20 and year[0] == made['relief'] and year[3] > 0, [made, year])
    bad = [x for x in cmp_ if x['theirs'] != x['mine']]
    ok('Every month: shifts, hours, base pay, bonuses and total equal the schedule’s own', bad == [], bad[:3])
    ok('Every month: each relief doctor’s cost equals the schedule’s, and the month’s budget is the schedule’s', all(x['docs'] and x['budget'] for x in cmp_), [x['m'] for x in cmp_ if not (x['docs'] and x['budget'])])
    await ctx.close()
