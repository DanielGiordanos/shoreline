"""Pravix Command Center — Pulse: the hospital now (cc13, Dec 10 2026).
Daniel: "The rest of Pulse (the hospital live). Who's in the waiting room and for how long, time from arrival to a doctor,
patients in hospital by ward, and the OR board."
cc13        Flow's visits and the open treatment sheets (with Pravix OR's cases on them) in the stand-in database on a fixed day
            (3:00 pm, Dec 8 2026): the four tiles; the waiting room in Flow's order with each wait and Flow's 2-hour line; arrival
            to a doctor today (median, by priority, the longest, a dot for each patient); the inpatients by ward; the OR board
            (booked, in the room, procedure, recovery, done; late, early, past its time, cancelled); another hospital, a closed
            sheet, a visit from yesterday left out; a visit and a move arriving while the page is open; nothing written.
cc13-index  without the visits index, the time to a doctor counts only the patients still in the building and says so; both
            appearances at desk and phone size.
No rule changed: the owner's account may already read visits and sheets."""
import os, json
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK

SEED13 = """(function(){ if(window.top!==window) return;
 function T(h,m,d){ return new Date(2026,11,d||8,h,m||0).toISOString(); }
 function V(id,o){ return Object.assign({id:id,tenant_id:'shoreline',patient_name:'',species:'Canine',priority:3,status:'Waiting',is_active:true,room_id:'Lobby',doctor_id:null,timeline:[]},o); }
 function S(id,o){ return Object.assign({tenant_id:'shoreline',status:'active',board:'IP',patient:{},created_at:T(9,0),admitted_at:T(9,0)},o); }
 Object.assign(window.__fs, {
  'visits/v1': V('v1',{patient_name:'Biscuit Hale',reason_for_visit:'Vomiting',arrival_time:T(14,0),last_at:T(14,0)}),
  'visits/v2': V('v2',{patient_name:'Rocco Bianchi',reason_for_visit:'Hit by car',priority:1,arrival_time:T(14,50),last_at:T(14,50),doctor_id:'shah'}),
  'visits/v3': V('v3',{patient_name:'Hazel Quinn',species:'Feline',reason_for_visit:'Ear infection',priority:4,arrival_time:T(12,30),last_at:T(12,30)}),
  'visits/v4': V('v4',{patient_name:'Mochi Tanaka',species:'Feline',priority:2,status:'Exam',room_id:'Room 3',doctor_id:'rivera',arrival_time:T(13,0),exam_started_at:T(13,25),exam_wait_min:25,last_at:T(13,25)}),
  'visits/v5': V('v5',{patient_name:'Pepper Walsh',status:'Diagnostics',room_id:'Room 1',doctor_id:'rivera',arrival_time:T(10,0),exam_wait_min:40,last_at:T(11,0)}),
  'visits/v6': V('v6',{patient_name:'Olive Chen',status:'Discharged',is_active:false,arrival_time:T(8,0),exam_wait_min:130,last_at:T(11,0)}),
  'visits/v7': V('v7',{patient_name:'Bear Kowalski',priority:1,status:'Admitted',is_active:false,arrival_time:T(9,0),exam_wait_min:50,last_at:T(10,0)}),
  'visits/v8': V('v8',{patient_name:'Daisy Brennan',status:'Discharged',is_active:false,arrival_time:T(23,0,7),exam_wait_min:55,last_at:T(1,0)}),
  'visits/v9': V('v9',{tenant_id:'another-hospital',patient_name:'Other Pet',arrival_time:T(14,0),last_at:T(14,0)}),
  'sheets/s1': S('s1',{patient:{name:'Pippa',last:'Novak',species:'Canine',doctor:'Dr. Shah',location:'ICU'},
     surgery:{id:'c2',date:'2026-12-08',roomId:'or2',procedure:'TPLO',laterality:'left',surgeonId:'galano',sched:480,dur:120,status:'complete',events:[{status:'in_room',t:482},{status:'procedure_started',t:500},{status:'out_of_room',t:610}]}}),
  'sheets/s2': S('s2',{patient:{name:'Ollie',last:'Grant',species:'Feline',doctor:'Dr. Rivera',location:'ICU'},
     surgery:{id:'c1',date:'2026-12-08',roomId:'or1',procedure:'Cystotomy',surgeonId:'giannetto',sched:780,dur:90,status:'procedure_started',events:[{status:'in_room',t:790},{status:'procedure_started',t:805}]}}),
  'sheets/s3': S('s3',{patient:{name:'Duke',last:'Ramos',species:'Canine',doctor:'Dr. Reed',location:'Wards'},
     surgery:{id:'c3',date:'2026-12-08',roomId:'or1',procedure:'Mass removal',surgeonId:'nolte',sched:960,dur:60,status:'scheduled',events:[]}}),
  'sheets/s4': S('s4',{patient:{name:'Cleo',last:'Sato',species:'Feline',doctor:'Dr. Reed'},
     surgery:{id:'c4',date:'2026-12-08',roomId:'or2',procedure:'Dental',surgeonId:'nolte',sched:840,dur:60,status:'preop',events:[]}}),
  'sheets/s5': S('s5',{board:'OP',patient:{name:'Gus',last:'Patel',species:'Feline'},
     surgery:{id:'c5',date:'2026-12-08',roomId:'or2',procedure:'Spay',surgeonId:'galano',sched:600,dur:60,status:'cancelled',events:[]}}),
  'sheets/s6': S('s6',{status:'closed',patient:{name:'Closed',last:'Sheet',location:'ICU'},surgery:{id:'c6',date:'2026-12-08',roomId:'or1',procedure:'Old',sched:500,dur:30,status:'complete',events:[]}}),
  'sheets/s7': S('s7',{tenant_id:'another-hospital',patient:{name:'Other',last:'Pet',location:'ICU'}}),
  'sheets/s8': S('s8',{patient:{name:'Ruby',last:'Haas',location:'Wards'},surgery:{id:'c8',date:'2026-12-07',roomId:'or1',procedure:'Yesterday',sched:600,dur:60,status:'complete',events:[]}})
 });
})();"""
NOINDEX13 = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='visits') return q; var w=q.where;
  q.where=function(f,o,v){ var r=w.call(q,f,o,v); var w2=r.where; r.where=function(f2,o2,v2){ var r2=w2.call(r,f2,o2,v2); if(f2==='last_at'){ r2.onSnapshot=function(ok,bad){ setTimeout(function(){ (typeof ok==='function'&&typeof bad==='function'?bad:arguments[1]||function(){})({code:'failed-precondition'}); },0); return function(){}; }; } return r2; }; return r; };
  return q; }; })();"""
READY13 = "!!document.getElementById('ccFloorOR')"
FL = """(()=>{const t=id=>{const e=document.getElementById(id);return e?e.textContent.replace(/\\s+/g,' ').trim():null};
  const tile=id=>{const e=document.getElementById(id);return e?[e.querySelector('.cc-stat-value').textContent,e.querySelector('.cc-stat-sub').textContent]:null};
  return {tiles:{in:tile('ccFloorIn'),wait:tile('ccFloorWait'),doc:tile('ccFloorDoc'),wards:tile('ccFloorWards')},
    waiting:[...document.querySelectorAll('#ccFloorWaiting .cc-fl-wait')].map(li=>[li.className.includes('is-over')?'over':'',li.querySelector('.cc-fl-prio').textContent,li.querySelector('.cc-fl-who b').textContent,li.querySelector('.cc-fl-who small').textContent,li.querySelector('.cc-fl-when b').textContent,li.querySelector('.cc-fl-when small').textContent].join('|')),
    over:t('ccFloorOver'),stats:[...document.querySelectorAll('#ccFloorDocStats > div')].map(d=>d.children[0].textContent+'|'+d.children[1].textContent),
    chart:(document.querySelector('#ccFloorDocChart .cc-fl-plot')||{getAttribute:()=>null}).getAttribute('aria-label'),dots:document.querySelectorAll('#ccFloorDocChart .cc-fl-dot').length,
    urgent:document.querySelectorAll('#ccFloorDocChart .cc-fl-dot.is-urgent').length,
    wardsSub:t('ccFloorWardsCard') && document.querySelector('#ccFloorWardsCard .cc-fl-head .cc-note').textContent,
    wards:[...document.querySelectorAll('#ccFloorWardsCard .cc-fl-ward')].map(w=>[w.dataset.ward,w.querySelector('.cc-fl-wardn').textContent].concat([...w.querySelectorAll('.cc-fl-pts li')].map(li=>li.textContent.replace(/\\s+/g,' ').trim())).join('|')),
    orSub:t('ccFloorORSub'),or:[...document.querySelectorAll('#ccFloorOR .cc-tb-rows > li')].map(li=>li.classList.contains('cc-or-room')?'# '+li.textContent.replace(/\\s+/g,' ').trim():[li.className.replace('cc-tb-row cc-or-case ',''),li.querySelector('.cc-tb-name').textContent,li.querySelector('.cc-tb-who small').textContent,li.querySelector('.cc-tb-state').textContent.replace(/\\s+/g,' ').trim(),li.querySelectorAll('.cc-tb-seg').length].join('|')),
    said:[...document.querySelectorAll('#ccFloorOR .cc-or-case .cc-sr')].map(x=>x.textContent),
    note:document.getElementById('ccFloorToDoc') ? [...document.querySelectorAll('#ccFloorToDoc .cc-ins-note')].map(x=>x.textContent) : null,
    sub:t('ccPulseSub'),anes:t('ccPulseAnesH'),text:document.getElementById('ccPulse').innerText}})()"""


@section(id='cc13', title='Command Center · Pulse, the hospital now: the waiting room, arrival to a doctor, inpatients by ward and the OR board, as each app saves them',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc13(br):
    c, p, e = await cc(br, extra=CLOCK + SEED13, path='#pulse')
    await opened(p); await wait(p, READY13, 12000)
    m = await p.evaluate(FL)
    ok('Pulse is now the hospital, with anesthesia under its own heading', m['sub'] == 'VCA Shoreline · the hospital, as it happens' and m['anes'] == 'Anesthesia', [m['sub'], m['anes']])
    ok('The four tiles: in the building by stage, the waiting room and its longest wait, the median minutes to a doctor today, the inpatients by ward',
       m['tiles'] == {'in': ['5', '3 waiting · 1 in exam · 1 in diagnostics'], 'wait': ['3', 'Longest 2 h 30 min, P4'], 'doc': ['45', 'Median minutes, 4 patients seen today'], 'wards': ['5', 'ICU 2 · Wards 2 · Treatment Area 1']}, m['tiles'])
    ok('The waiting room in Flow’s order (priority, then who came first), each wait, the room, whether a doctor is assigned, and Flow’s 2-hour line',
       m['waiting'] == ['|P1|Rocco Bianchi|Canine · Hit by car|10 min|Lobby · doctor assigned', '|P3|Biscuit Hale|Canine · Vomiting|1 h 0 min|Lobby · no doctor yet',
                        'over|P4|Hazel Quinn|Feline · Ear infection|2 h 30 min|Lobby · no doctor yet · over Flow’s 2 h target']
       and m['over'] == '1 patient has waited longer than Flow’s 2-hour target.', m['waiting'])
    ok('Arrival to a doctor today: the median, by priority, the longest and how many went past the line; yesterday’s visit and the open ones not yet seen left out',
       m['stats'] == ['Median today|45 min', 'Priority 1–2|38 min (2)', 'Priority 3–5|1 h 25 min (2)', 'Longest|2 h 10 min', 'Over Flow’s 2 h target|1'], m['stats'])
    ok('…a dot for each patient seen, the urgent ones apart, and the chart in words', m['dots'] == 4 and m['urgent'] == 2
       and m['chart'] == '4 patients seen today; median 45 min, longest 2 h 10 min, 1 over Flow’s 2-hour target.', [m['dots'], m['urgent'], m['chart']])
    ok('Inpatients by ward: Treatment Sheets’ three always, then anywhere else; an outpatient sheet, a closed one and another hospital’s left out (a case from yesterday does not take a patient off the ward); who is in surgery now',
       m['wards'] == ['ICU|2|Ollie GrantFeline · Dr. RiveraIn surgery|Pippa NovakCanine · Dr. Shah', 'Wards|2|Duke RamosCanine · Dr. Reed|Ruby Haas', 'Isolation|0', 'Treatment Area|1|Cleo SatoFeline · Dr. Reed']
       and m['wardsSub'] == '5 inpatients on open treatment sheets · 1 outpatient sheet open too', [m['wards'], m['wardsSub']])
    ok('The OR board: today’s cases by room, in booked order; yesterday’s and a closed sheet’s left out',
       m['orSub'] == '4 cases today · 1 in a room now · 1 out · 1 cancelled'
       and m['or'] == ['# OR 12 cases', 'is-procedure|Ollie Grant|1:00 PM · Cystotomy · Dr. Giannetto|Procedure startedStarted 10 min late|3',
                       'is-scheduled|Duke Ramos|4:00 PM · Mass removal · Dr. Nolte|Scheduled|1',
                       '# OR 22 cases', 'is-complete|Pippa Novak|8:00 AM · TPLO — left · Dr. Galano|CompleteStarted on time|3',
                       'is-cancelled|Gus Patel|10:00 AM · Spay · Dr. Galano|Cancelled|1', 'is-preop|Cleo Sato|2:00 PM · Dental · Dr. Nolte|Pre-opPast its booked time|1'], [m['orSub'], m['or']])
    ok('…each case said in one sentence for VoiceOver', m['said'][0] == 'OR 1, 1:00 PM: Ollie Grant, Cystotomy, Dr. Giannetto. Procedure started. Started 10 min late.', m['said'][:1])
    ok('Another hospital’s patient is nowhere, and the page wrote nothing', 'Other Pet' not in m['text'] and 'Other, Pet' not in m['text'] and await p.evaluate("window.__fsLog.length") == 0, await p.evaluate("window.__fsLog"))

    # while the page is open: a patient checks in at Flow, and Treatment Sheets moves one to the ICU
    await p.evaluate("""firebase.firestore().collection('visits').doc('v10').set({id:'v10',tenant_id:'shoreline',patient_name:'Luna Ortiz',species:'Feline',reason_for_visit:'Straining to urinate',priority:1,status:'Waiting',is_active:true,room_id:'Lobby',arrival_time:new Date(2026,11,8,14,59).toISOString(),last_at:new Date(2026,11,8,14,59).toISOString(),timeline:[]})""")
    await wait(p, "(document.querySelector('#ccFloorWait .cc-stat-value')||{}).textContent==='4'", 4000)
    m = await p.evaluate(FL)
    ok('A patient checking in at Flow appears at once, in Flow’s order', m['tiles']['wait'][0] == '4' and m['waiting'][1].startswith('|P1|Luna Ortiz|') and m['tiles']['in'][0] == '6', m['waiting'])
    await p.evaluate("firebase.firestore().collection('sheets').doc('s4').set(Object.assign({},window.__fs['sheets/s4'],{patient:Object.assign({},window.__fs['sheets/s4'].patient,{location:'ICU'})}))")
    await wait(p, "(document.querySelector('#ccFloorWards .cc-stat-sub')||{}).textContent==='ICU 3 · Wards 2'", 4000)
    ok('A patient moved to the ICU in Treatment Sheets moves here too', (await p.evaluate(FL))['tiles']['wards'] == ['5', 'ICU 3 · Wards 2'])
    ok('The waits move with the clock, without a redraw', await p.evaluate("""(()=>{const b=document.querySelector('#ccFloorWaiting [data-since]');b.textContent='x';ccPulse.tick(Date.now());return b.textContent})()""") in ('10 min', '11 min'))
    st = await p.evaluate("ccFloor.state()")
    ok('It listens to the open visits, today’s visits and the open sheets', st['on'] and st['open'] == 6 and st['today'] == 9 and st['sheets'] == 6, [st['open'], st['today'], st['sheets']])
    ok('No script failed', e == [], e)
    await c.close()


@section(id='cc13-index', title='Command Center · Pulse, the hospital now: without the visits index it says what it counts; both appearances at desk and phone size',
         apps=['command'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc13_index(br):
    c, p, e = await cc(br, extra=CLOCK + SEED13 + NOINDEX13, path='#pulse')
    await opened(p); await wait(p, READY13, 12000)
    m = await p.evaluate(FL)
    ok('Without the index: only the patients still in the building are timed, and the card says why',
       m['tiles']['doc'] == ['33', 'Median minutes, 2 patients seen today'] and m['note'] == ['Only patients still in the building are counted: today’s other visits need an index in the database (visits: tenant_id, last_at), the one Flow also uses.'], [m['tiles']['doc'], m['note']])
    ok('No script failed', e == [], e)
    await c.close()
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED13, path='#pulse')
        await opened(p); await wait(p, READY13, 12000)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccFloorTiles, #ccFloorTiles *, #ccFloorRow, #ccFloorRow *, #ccFloorWardsCard, #ccFloorWardsCard *, #ccFloorOR, #ccFloorOR *')"))
        fit = await p.evaluate("(()=>{const r=document.getElementById('ccPulse').getBoundingClientRect();return {inside:r.left>=0&&r.right<=innerWidth+1,sw:document.documentElement.scrollWidth<=innerWidth+1}})()")
        taps = await p.evaluate(TAPS) if touch else []
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc13-floor-{name}.png'), full_page=True)
        ok(f'{name}: the page fits, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        if touch: ok(f'{name}: everything pressed is big enough for a finger', [t for t in taps if t[0].startswith('ccFloor')] == [], taps)
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
