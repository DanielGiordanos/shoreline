"""Pravix Command Center — Pulse: anesthesia, live (cc5, Dec 8 2026).
The owner sees every anesthesia record that is planned, under way or just ended, as Anesia saves it (/command/#pulse).
cc5  anesthesia records in the stand-in database on a fixed day (3:00 pm, Dec 8 2026): the count on the tab, the tiles,
     a case's card (who, how long, the latest of each vital, what is running, who is on it), a training record, a patient
     in recovery, what is planned and finished; then a reading, a start and an end arriving while the page is open, the
     minutes moving, another section left alone, sign-out, a refusal, no records; both appearances at desk and phone size.
No rule changed for this page: the owner's account may already read anesia_records."""
import os
from core import ok, section
from command_cc1 import cc, wait, go, opened, SCAN, TAPS
from command_cc4 import CLOCK

SEED5 = """(function(){ if(window.top!==window) return;
 function T(h,m,d){ return new Date(2026,11,d||8,h,m||0).getTime(); }
 function R(id,status,o){ return Object.assign({v:1,id:id,tenant_id:'shoreline',kind:'case',sheet_id:'s3',status:status,patient:{name:'',species:'dog',weights:[]},confirmed:null,procedure:'',team:{resident:'',supervisor:''},
   created_at:T(13,30),created_by:'u2',updated_at:T(13,30),updated_by:'u2',start:null,end:null,drugs:[],doses:[],infusions:[],gases:[],vitals:[],events:[],outputs:[],addenda:[],devices:[],vents:[],timeouts:[],staff:[],recovery:null,audit:[],signed:null},o); }
 function V(id,h,m,o){ return Object.assign({id:id,at:T(h,m),by:'RA',ca:T(h,m)},o); }
 window.__T=T; window.__V=V;
 Object.assign(window.__fs, {
  'anesia_records/a1': R('a1','active',{patient:{name:'Biscuit',species:'dog',breed:'Labrador',asa:'II',emergency:false,weights:[{id:'w1',at:T(13,40),kg:28.4}]},procedure:'Dental with extractions',start:T(13,48),
     drugs:[{id:'d1',name:'Fentanyl',kind:'drug',conc:0.05},{id:'d2',name:'Cefazolin',kind:'drug',conc:100,redoseMin:90}], doses:[{id:'x1',drugId:'d2',at:T(13,50),dose:22,unit:'mg/kg'}],
     infusions:[{id:'i1',drugId:'d1',unit:'mcg/kg/h',rate:5,start:T(13,55),end:null,changes:[]}],
     gases:[{id:'g1',agent:'iso',at:T(13,50),value:2},{id:'g2',agent:'iso',at:T(14,20),value:1.5},{id:'g3',agent:'o2',at:T(13,50),value:1},{id:'g4',agent:'iso',at:T(14,30),value:9,void:true}],
     vents:[{id:'vt1',mode:'vc',at:T(13,52),tv:280,rate:10}],
     vitals:[V('v1',13,50,{hr:110,rr:14,spo2:99,etco2:38,map:82,temp:100.2}),V('v2',14,10,{hr:98,rr:12,spo2:98,etco2:40,map:76,temp:99.6}),V('v3',14,40,{hr:95,rr:12,spo2:98,etco2:41,map:70}),V('vX',14,50,{hr:300,void:true}),V('v4',14,57,{hr:92,rr:12,spo2:98,etco2:41,map:74,temp:99.1})],
     events:[{id:'e1',at:T(13,45),kind:'induction'},{id:'e2',at:T(13,48),kind:'anesthesia_start'},{id:'e3',at:T(14,14),kind:'incision'},{id:'e4',at:T(14,50),kind:'note',note:'x'}],
     staff:[{id:'st1',name:'Robin Amar',role:'resident',from:T(13,40),to:null},{id:'st2',name:'Kelley Harpin',role:'supervisor',from:T(13,40),to:null},{id:'st3',name:'Gone Early',role:'technician',from:T(13,40),to:T(14,0)}]}),
  'anesia_records/a2': R('a2','active',{kind:'training',sheet_id:null,patient:{name:'Practice Cat',species:'cat',breed:'',asa:'I',weights:[{id:'w1',at:T(14,20),kg:4.2}]},procedure:'Spay',start:T(14,30),team:{resident:'Sam',supervisor:''},vitals:[V('v1',14,45,{hr:160,sap:110})]}),
  'anesia_records/a3': R('a3','ended',{patient:{name:'Mochi',species:'cat',breed:'DSH',asa:'III',emergency:true,weights:[{id:'w1',at:T(13,0),kg:5}]},procedure:'Exploratory laparotomy',start:T(13,0),end:T(14,40),
     recovery:{start:T(14,40),by:'RA',marks:{extubation:{at:T(14,44),by:'RA'}},checks:[{id:'r1',at:T(14,50),temp:99.1,hr:88,rr:20,spo2:97,mentation:'quiet'}],end:null,endBy:'',dest:''}}),
  'anesia_records/a4': R('a4','planned',{patient:{name:'Pepper',species:'dog',breed:'Beagle',weights:[]},procedure:'Mass removal',created_at:T(14,50),updated_at:T(14,50)}),
  'anesia_records/a5': R('a5','planned',{patient:{name:'Old Plan',weights:[]},created_at:T(9,0,1),updated_at:T(9,0,1)}),
  'anesia_records/a6': R('a6','ended',{patient:{name:'Juniper',weights:[]},procedure:'Dental',start:T(11,0),end:T(12,10),recovery:{start:T(12,10),marks:{},checks:[],end:T(12,50),endBy:'RA',dest:'Wards'}}),
  'anesia_records/a7': R('a7','signed',{patient:{name:'Signed Already',weights:[]},start:T(9,0),end:T(10,0)}),
  'anesia_records/a8': R('a8','active',{tenant_id:'another-hospital',patient:{name:'Elsewhere',weights:[]},start:T(14,0)}),
  'anesia_records/a9': R('a9','ended',{patient:{name:'Yesterday',weights:[]},start:T(11,0,7),end:T(12,0,7),recovery:{start:T(12,0,7),marks:{},checks:[],end:T(12,30,7),dest:'ICU'}})
 }); })();"""
# the database refuses the owner's listener on anesthesia records
REFUSE5 = """(function(){ if(window.top!==window) return; var db=firebase.firestore(), col=db.collection;
 db.collection=function(n){ var q=col.call(db,n); if(n!=='anesia_records'||!window.__refuse5) return q;
  (function wrap(x){ var w=x.where; x.where=function(a,op,c){ var y=w.call(x,a,op,c); wrap(y); return y; }; x.onSnapshot=function(okf,err){ setTimeout(function(){ err({code:'permission-denied'}); },0); return function(){}; }; })(q); return q; }; })();"""
# another computer saves a change to a record, as Anesia does
BOARD = """(()=>{const t=document.getElementById('ccPulseToday');if(!t)return null;const g=t.querySelector('.cc-tb-grid').getBoundingClientRect(),n=t.querySelector('.cc-tb-now').getBoundingClientRect();
  return {rows:[...t.querySelectorAll('.cc-tb-row')].map(r=>r.querySelector('.cc-tb-name').textContent+':'+[...r.querySelectorAll('.cc-tb-seg')].map(x=>x.className.replace('cc-tb-seg ','')+(x.dataset.live?'*':'')).join(',')+(r.querySelector('.cc-tb-done')?'+done':'')+'|'+r.querySelector('.cc-tb-state b').textContent+'|'+(r.querySelector('.cc-tb-state small')||{}).textContent),
    said:[...t.querySelectorAll('.cc-tb-row > .cc-sr')].map(x=>x.textContent),head:t.querySelector('.cc-tb-head .cc-note').textContent,key:[...t.querySelectorAll('.cc-tb-key li')].map(x=>x.textContent),
    ticks:[...t.querySelectorAll('.cc-tb-ticks > span')].map(x=>x.textContent),minor:[...t.querySelectorAll('.cc-tb-ticks > span.is-minor')].map(x=>x.textContent),
    now:t.querySelector('.cc-tb-now').style.left,nowTall:Math.round(n.height)>=Math.round(g.height)}})()"""
SAVE = "([id,fn])=>{ const db=firebase.firestore(), r=JSON.parse(JSON.stringify(window.__fs['anesia_records/'+id])); new Function('r','T','V',fn)(r,window.__T,window.__V); return db.collection('anesia_records').doc(id).set(r); }"
TILES5 = "(()=>{const o={};document.querySelectorAll('#ccPulseTiles .cc-stat').forEach(t=>{o[t.id.replace('ccPulse','')]=[t.querySelector('.cc-stat-value').textContent,t.querySelector('.cc-stat-sub').textContent]});return o})()"
CARD = "id=>{const c=document.getElementById('ccCase-'+id); if(!c) return null; const q=s=>[...c.querySelectorAll(s)].map(x=>x.textContent); return {name:c.querySelector('h3').firstChild.textContent,tag:q('h3 .cc-tag').join(),about:q('.cc-case-who .cc-note').join(),proc:q('.cc-case-proc').join(),state:q('.cc-live').join(),time:q('.cc-case-time b').join(),side:q('.cc-case-time .cc-note').join(),vit:[...c.querySelectorAll('.cc-vital')].map(v=>v.querySelector('dt').textContent+' '+v.querySelector('b').textContent+' '+v.querySelector('small').textContent),lines:[...c.querySelectorAll('.cc-spark')].map(s=>s.querySelector('path')?1:0).join(''),ago:q('.cc-case-ago').join(),late:!!c.querySelector('.cc-case-ago.is-late'),chips:q('.cc-chips li'),notes:q('.cc-ins-note'),foot:q('.cc-case-foot .cc-note').join(),href:c.querySelector('.cc-case-foot a').getAttribute('href'),fresh:c.classList.contains('is-new')}}"
BADGE = "(()=>{const b=document.getElementById('ccPulseCount');return b.hidden?'':b.textContent})()"
READY5 = "!!document.getElementById('ccPulseTiles')"


@section(id='cc5', title='Command Center · Pulse: live anesthesia cases from Anesia’s records; the count on the tab, a case’s card, recovery, planned and finished; a reading, a start and an end arriving; the minutes moving; nothing written; both appearances',
         apps=['command', 'anesia'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode', 'data'], engines=('chromium', 'webkit'))
async def s_cc5(br):
    c, p, e = await cc(br, extra=CLOCK + SEED5, path='#pulse')
    await opened(p)
    ok('Pulse is the second section and opens on the live cases', await wait(p, READY5, 8000)
       and await p.evaluate("[...document.querySelectorAll('#ccTabs a')].map(a=>a.dataset.view).join()") == 'home,pulse,insights,money,people,roles,settings,activity'
       and await p.evaluate("document.title") == 'Pulse · Command Center · Pravix' and await p.evaluate("document.getElementById('ccPulseSub').textContent") == 'VCA Shoreline · the hospital, as it happens')
    ok('The tab counts who is under anesthesia: this hospital’s two, not another hospital’s', await p.evaluate(BADGE) == '2' and await p.evaluate("document.getElementById('ccPulseCount').getAttribute('aria-label')") == '2 under anesthesia', await p.evaluate(BADGE))
    t = await p.evaluate(TILES5)
    ok('The tiles: under anesthesia now, in recovery, planned today, finished today and not signed', t == {'Now': ['2', 'Longest running 1 h 12 min'], 'Recov': ['1', 'Since anesthesia ended'], 'Plan': ['1', 'Set up in Anesia, not started'], 'Done': ['1', 'Ended, waiting to be signed']}, t)
    ok('It says it is live and when it last heard from Anesia', await p.evaluate("(()=>{const l=document.getElementById('ccPulseLive');return !!l&&l.childNodes[1].textContent==='Live'&&/^updated 3:00:\\d\\d PM$/.test(l.querySelector('small').textContent)})()"))
    a1 = await p.evaluate(CARD, 'a1')
    ok('A case: the patient, the procedure, how long it has run and since when', a1 and [a1['name'], a1['tag'], a1['about'], a1['proc'], a1['state'], a1['time'], a1['side']] == ['Biscuit', '', 'Dog · Labrador · 28.4 kg · ASA II', 'Dental with extractions', 'Under anesthesia', '1 h 12 min', 'since 1:48 PM'], a1)
    ok('The latest of each vital, each over its own trace; a voided reading is ignored', a1['vit'] == ['HR 92 bpm', 'RR 12 br/min', 'SpO₂ 98 %', 'EtCO₂ 41 mmHg', 'MAP 74 mmHg', 'Temp 99.1 °F'] and a1['lines'] == '111111' and a1['ago'] == 'Last vitals 3 min ago' and not a1['late'], [a1['vit'], a1['lines'], a1['ago']])
    ok('What is running now, from Anesia’s own engine: the gas in force (not a voided one), oxygen, ventilation, an infusion', a1['chips'] == ['Isoflurane 1.5%', 'O₂ 1 L/min', 'Volume control', 'Fentanyl 5 mcg/kg/h'] and a1['notes'] == ['Cefazolin redose in 20 min.'], [a1['chips'], a1['notes']])
    ok('The last event (not a note), who is on the case now (not someone who left), and the way into Anesia', a1['foot'] == 'Incision 2:14 PM · Intern Robin Amar · Supervisor Kelley Harpin' and a1['href'] == '/anesia/#r=a1', [a1['foot'], a1['href']])
    a2 = await p.evaluate(CARD, 'a2')
    ok('A training record is marked; a vital never written is a dash with no trace; systolic stands in when there is no mean', a2 and a2['tag'] == 'Training' and a2['about'] == 'Cat · 4.2 kg · ASA I' and a2['vit'] == ['HR 160 bpm', 'RR – br/min', 'SpO₂ – %', 'EtCO₂ – mmHg', 'SAP 110 mmHg', 'Temp – °F']
       and a2['lines'] == '000000' and a2['foot'] == 'No events yet · Intern Sam' and a2['time'] == '30 min', a2)
    # Dec 9: the four fixes (Daniel: "Do the first four fixes")
    # Dec 9: the Today board (Daniel: "One shared clock across the top, and every case as a bar: planned, anesthesia, surgery, recovery, done")
    tb = await p.evaluate(BOARD)
    ok('The Today board: every case of the day on one clock, in order, each as a bar of its phases with its state in words; a case signed earlier today is there (asked for once), another hospital’s and yesterday’s are not',
       tb and tb['rows'] == ['Signed Already:is-an+done|Done, signed|at 10:00 AM', 'Juniper:is-an,is-rec+done|Done, not signed|at 12:50 PM', 'Mochi:is-an,is-rec*|In recovery|since 2:40 PM',
                             'Biscuit:is-an*,is-surg*|In surgery|since 2:14 PM', 'Practice Cat:is-an*|Under anesthesia|since 2:30 PM', 'Pepper:is-plan*|Planned|set up 2:50 PM']
       and tb['head'] == '6 cases on one clock' and tb['key'] == ['Planned', 'Anesthesia', 'Surgery', 'Recovery', 'Done'], tb)
    ok('One shared clock across the top: the hours, now marked through every row; a phone shows every third hour',
       tb['ticks'] == ['9 AM', '11 AM', '1 PM', '5 PM'] and tb['minor'] == ['11 AM', '1 PM', '5 PM'] and tb['now'] in ('75%', '75.00%') and tb['nowTall'], {k: tb[k] for k in ('ticks', 'minor', 'now', 'nowTall')})
    ok('Each row is spoken as a sentence: the patient, the procedure, the state, then each phase with its times',
       tb['said'][3] == 'Biscuit, Dental with extractions: in surgery since 2:14 PM; anesthesia 1:48 PM on; surgery 2:14 PM on.'
       and tb['said'][1] == 'Juniper, Dental: done, not signed at 12:50 PM; anesthesia 11:00 AM to 12:10 PM; recovery 12:10 PM to 12:50 PM.'
       and tb['said'][4].startswith('Practice Cat, Spay, training: under anesthesia since 2:30 PM'), tb['said'])
    lead = await p.evaluate("(()=>{const l=document.getElementById('ccPulseNow');return [getComputedStyle(l).backgroundColor, !!l.querySelector('.cc-tb, .cc-tl')]})()")
    ok('The lead tile stays navy and holds only its count', lead == ['rgb(16, 34, 74)', False], lead)
    # the tick and the reading in one step: a repaint in between (a listener answering, the history arriving) draws the page's own time again
    moved = await p.evaluate("(()=>{ccPulse.tick(Date.now()+10*60000);return [document.querySelector('.cc-tb-now').style.left, document.querySelector('.cc-tb-nowlbl').style.left, document.querySelector('[data-rec=a1] .is-surg').style.width]})()")
    await p.evaluate("ccPulse.tick(Date.now())")      # back to the page's own time
    ok('On the clock, now and the live bars move on by themselves', moved[0].startswith('77.0') and moved[1] == moved[0] and moved[2].endswith('%'), moved)
    await p.click('[data-rec=a1] button.cc-tb-who')
    ok('A name on the board takes you to its case', await wait(p, "document.activeElement && document.activeElement.id==='ccCase-a1H'", 3000))
    tr = await p.evaluate("[...document.querySelectorAll('#ccCase-a1 .cc-vital')].map(v=>{const t=v.querySelector('.cc-trend');return v.dataset.k+':'+(t?t.textContent+'|'+t.getAttribute('aria-label'):'')})")
    ok('Each vital says which way it moved over the last 15 minutes, against the last reading at least that old, without judging it',
       tr == ['hr:↓ 3|down 3 in 15 minutes', 'rr:→ 0|no change in 15 minutes', 'spo2:→ 0|no change in 15 minutes', 'etco2:→ 0|no change in 15 minutes', 'map:↑ 4|up 4 in 15 minutes', 'temp:↓ 0.5|down 0.5 in 15 minutes']
       and await p.evaluate("document.querySelector('#ccCase-a1 .cc-trend-key').textContent") == 'Arrows: change over the last 15 min'
       and await p.evaluate("document.querySelectorAll('#ccCase-a2 .cc-trend').length") == 0, tr)
    ck = await p.evaluate("[...document.querySelectorAll('#ccCase-a1 .cc-checks li')].map(l=>l.dataset.check+':'+l.className+':'+l.textContent)")
    ok('The two checks before incision show on the card: patient confirmed, time-out', ck == ['confirm:is-open:Patient not confirmed', 'timeout:is-open:No time-out yet'], ck)
    a3 = await p.evaluate(CARD, 'a3')
    ok('A patient in recovery: how long, the milestones reached and not, the last check', a3 and [a3['name'], a3['about'], a3['state'], a3['time'], a3['side']] == ['Mochi', 'Cat · DSH · 5 kg · ASA IIIE', 'In recovery', '20 min', 'anesthesia 1 h 40 min']
       and a3['chips'] == ['Extubated2:44 PM', 'Head up', 'Sternal', 'Standing'] and await p.evaluate("document.querySelector('#ccCase-a3 .cc-case-head').parentElement.querySelectorAll(':scope > .cc-note')[0].textContent") == 'Checked 2:50 PM: Temp 99.1 °F, HR 88 bpm, RR 20 br/min, SpO₂ 97 %, quiet.', a3)
    lists = await p.evaluate("['ccPulsePlanned','ccPulseFinished'].map(id=>[...document.querySelectorAll('#'+id+' li')].map(l=>l.querySelector('b').textContent+' | '+l.querySelector('small').textContent))")
    ok('Planned today (not last week’s plan) and finished today (not yesterday’s, not a signed one)', lists == [['Pepper | Mass removal · set up 2:50 PM'], ['Juniper | Dental · ended 12:10 PM, 1 h 10 min, not signed']], lists)
    ok('Nothing was written', await p.evaluate("window.__fsLog.length") == 0, await p.evaluate("window.__fsLog.slice(0,2)"))
    await p.evaluate(SAVE, ['a1', "r.timeouts=[{id:'to1',at:__T(13,46),by:'KH',ca:__T(13,46),items:['identity','procedure','code','allergies','abx'],note:''}];"])
    part = await wait(p, "(document.querySelector('#ccCase-a1 [data-check=timeout]')||{}).textContent==='Time-out: 3 of 8 not done1:46 PM'", 4000)
    await p.evaluate(SAVE, ['a1', "r.confirmed={at:__T(13,44),by:'KH'}; r.timeouts.push({id:'to2',at:__T(13,47),by:'KH',ca:__T(13,47),items:['identity','procedure','code','allergies','abx','machine','emergency','plan'],note:''});"])
    full = await wait(p, "[...document.querySelectorAll('#ccCase-a1 .cc-checks li')].map(l=>l.className+':'+l.textContent).join()==='is-done:Patient confirmed1:44 PM,is-done:Time-out done1:47 PM'", 4000)
    ok('A time-out saved in Anesia shows what is still open, then done; a confirmation shows when', part and full)
    foot = await p.evaluate("(()=>{const f=document.querySelector('#ccCase-a1 .cc-case-foot'),t=f.querySelector('p').getBoundingClientRect(),a=f.querySelector('.cc-case-acts').getBoundingClientRect();return [Math.round(a.top)>=Math.round(t.bottom), Math.round(a.right)===Math.round(f.getBoundingClientRect().right)]})()")
    ok('Who is on the case has its own row, with the buttons under it at the end', foot == [True, True], foot)
    await p.evaluate(SAVE, ['a6', "r.status='signed';"])
    kept = await wait(p, "(()=>{const r=document.querySelector('#ccPulseToday [data-rec=a6] .cc-tb-state b');return !!r&&r.textContent==='Done, signed'})()", 4000)
    ok('A case signed while Pulse is open leaves the lists but stays on the board, as done and signed', kept and await p.evaluate("!document.getElementById('ccPulseFinished')"))

    # as it happens
    await p.evaluate(SAVE, ['a1', "r.vitals.push(V('v5',15,0,{hr:88,rr:11,spo2:99,etco2:42,map:71,temp:98.9}))"])
    ok('A reading written in Anesia is on the card at once, and the card shows that it just arrived', await wait(p, "(document.querySelector('#ccCase-a1 .cc-vital b')||{}).textContent==='88'", 4000) and (await p.evaluate(CARD, 'a1'))['fresh']
       and (await p.evaluate(CARD, 'a1'))['ago'] == 'Last vitals just now', await p.evaluate(CARD, 'a1'))
    await p.evaluate(SAVE, ['a4', "r.status='active'; r.start=T(15,0); r.events.push({id:'e9',at:T(15,0),kind:'anesthesia_start'})"])
    ok('A case that starts appears and is announced', await wait(p, "!!document.getElementById('ccCase-a4') && !!document.querySelector('.cc-toast')", 4000) and await p.evaluate("document.querySelector('.cc-toast').textContent") == 'Anesthesia started: Pepper.'
       and await p.evaluate(BADGE) == '3' and (await p.evaluate(TILES5))['Plan'][0] == '0', await p.evaluate(BADGE))
    await go(p, 'settings')
    await p.evaluate(SAVE, ['a2', "r.status='ended'; r.end=T(15,0); r.recovery={start:T(15,0),by:'RA',marks:{},checks:[],end:null,endBy:'',dest:''}"])
    ok('From another section the tab still counts, an end is still announced, and that section isn’t redrawn for it', await wait(p, BADGE + "==='2'", 4000) and await p.evaluate("document.querySelector('.cc-toast').textContent") == 'Anesthesia ended: Practice Cat.'
       and not await p.evaluate("!!document.getElementById('ccPulse')"), await p.evaluate(BADGE))
    await go(p, 'pulse'); await wait(p, READY5)
    ok('Back on Pulse the ended case is in recovery', (await p.evaluate(TILES5))['Recov'][0] == '2' and (await p.evaluate(CARD, 'a2'))['state'] == 'In recovery' and (await p.evaluate(TILES5))['Now'] == ['2', 'Longest running 1 h 12 min'])
    await p.evaluate("ccPulse.tick(Date.now()+15*60000)")
    a1 = await p.evaluate(CARD, 'a1')
    ok('The minutes move without a redraw, and vitals not written for ten minutes are pointed out', a1['time'] == '1 h 27 min' and a1['ago'] == 'Last vitals 15 min ago' and a1['late'], [a1['time'], a1['ago'], a1['late']])
    await p.click('#ccLogout')
    ok('Logging out stops listening and clears the count', await wait(p, "!document.getElementById('ccSignIn').hidden") and await p.evaluate("ccPulse.state()") == {'on': False, 'fail': '', 'n': None, 'watching': None, 'rewind': None} and await p.evaluate(BADGE) == '')
    ok('No script error', e == [], e)
    await c.close()

    # refused, then allowed
    c, p, e = await cc(br, extra=CLOCK + SEED5 + REFUSE5 + "window.__refuse5=1;", path='#pulse')
    await opened(p)
    ok('If the database refuses, it says so and shows no case', await wait(p, "!!document.getElementById('ccPulseFail')", 8000) and await p.evaluate("document.getElementById('ccPulseFail').firstChild.textContent") == 'Pravix refused to show anesthesia records to this account.'
       and not await p.evaluate(READY5) and await p.evaluate(BADGE) == '')
    await p.evaluate("window.__refuse5=0"); await p.click('#ccPulseRetry')
    ok('Try again connects', await wait(p, READY5, 8000) and await p.evaluate(BADGE) == '2')
    await c.close()

    # nothing in Anesia
    c, p, e = await cc(br, extra=CLOCK, path='#pulse')
    await opened(p); await wait(p, READY5, 8000)
    t = await p.evaluate(TILES5)
    ok('With no records it says no one is under anesthesia, and the tab has no count', t == {'Now': ['0', 'No one right now'], 'Recov': ['0', 'No one right now'], 'Plan': ['0', 'Nothing set up'], 'Done': ['0', 'None waiting to be signed']}
       and await p.evaluate("document.getElementById('ccPulseNone').textContent") == 'No one is under anesthesia right now. A case appears here the moment it starts in Anesia.' and await p.evaluate(BADGE) == '' and e == [], [t, e])
    await c.close()

    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED5, path='#pulse')
        await opened(p); await wait(p, READY5, 8000); await p.wait_for_timeout(300)
        s = await p.evaluate(SCAN); taps = await p.evaluate(TAPS)
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc5-pulse-{name}.png'), full_page=True)
        tabs = await p.evaluate("(()=>{const n=document.getElementById('ccTabs'),r=n.getBoundingClientRect(),c=n.querySelector('[aria-current=page]').getBoundingClientRect();return {n:n.querySelectorAll('a').length,tops:[...new Set([...n.querySelectorAll('a')].map(a=>Math.round(a.getBoundingClientRect().top)))].length,seen:c.left>=r.left-1&&c.right<=r.right+1}})()")
        ok(f'{name}: text has contrast, nothing under 11 pt, nothing wider than the screen', s['low'] == [] and s['small'] == [] and s['sw'] <= s['cw'] and s['n'] > 60, {'low': s['low'][:4], 'small': s['small'][:4], 'sw': s['sw'], 'cw': s['cw']})
        ok(f'{name}: the eight sections are one row, with the open one in view', tabs == {'n': 8, 'tops': 1, 'seen': True}, tabs)
        if touch:
            ok(f'{name}: everything pressed is finger-sized, and six vitals sit three to a row', taps == [] and await p.evaluate("new Set([...document.querySelectorAll('#ccCase-a1 .cc-vital')].map(v=>Math.round(v.getBoundingClientRect().top))).size") == 2, taps)
        ok(f'{name}: no script error', e == [], e)
        await c.close()
