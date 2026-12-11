"""Pravix Command Center — Insights: length of stay and census, staffing ahead, doctor scorecards, notes on charts (cc15, Dec 10 2026).
Daniel: "Length of stay and census. Average days in hospital by service, how full the hospital is each day, and patients past the
usual stay for their service." · "Staffing ahead. Open shifts over the next 14 days, relief cost already on the books, and nights
where expected load is above what's staffed." · "Doctor scorecards, turned on by you. […] off by default." · "Notes on charts.
Mark the date of a price change or a new hire on the charts."
cc15         treatment sheets, anesthesia records, a published schedule with its rates and eight weeks of visits on a fixed day
             (3:00 pm, Tuesday Dec 8 2026): stays by service, the usual stay, who is past it (no patient named), the census and
             the beds he counts; the next 14 nights, open shifts, relief on the books; scorecards off, then on, each figure beside
             the hospital's, never in the export; a note added, marked on every chart that covers its day (Insights and Money),
             removed; his own document the only thing written.
cc15-layout  before the rules are published; the wall; both appearances at desk and phone size.
His preferences live in pvx_config/{hospital}/owner/insights (see firestore.rules and security/command-center.test.cjs)."""
import os
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS, REFUSE
from command_cc4 import CLOCK

DOC = 'pvx_config/shoreline/owner/insights'
SEED15 = """(function(){ if(window.top!==window) return;
 function I(d,h,mi,m){ return new Date(2026,m==null?11:m,d,h||0,mi||0).toISOString(); }
 function S(id,o){ window.__fs['sheets/'+id]=Object.assign({tenant_id:'shoreline',status:'active',board:'IP',patient:{}},o); }
 function CL(id,dr,svc,a,z,total,extra){ var zd=new Date(z), on=zd.getFullYear()+('0'+(zd.getMonth()+1)).slice(-2)+('0'+zd.getDate()).slice(-2);
   S(id,Object.assign({status:'closed',patient:{name:'Pet',last:id,doctor:dr,service:svc},created_at:a,admitted_at:a,closed_at:z,closed_on:on,
     charge_check:Object.assign({at:z,by:'CN',lines:5,total:total,entered:total,open:[],waived:[]},extra||{})})); }
 CL('c1','Dr. Shah','ER',I(1,12),I(2,12),1000,{entered:900,open:[{key:'o0',code:'LAB1',name:'CBC',q:1,amt:100}]});
 CL('c2','Dr. Shah','ER',I(2,12),I(3,12),500);
 CL('c3','Dr. Shah','ER',I(3,12),I(5,12),1500,{waived:[{key:'w0',code:'INJ1',name:'Injection',why:'Doctor waived',amt:200}]});
 CL('c4','Dr. Shah','ER',I(3,12),I(7,12),2000);
 CL('c5','Dr. Reed','Surgery',I(1,12),I(4,12),3000,{entered:2700,open:[{key:'o0',code:'RAD2',name:'Radiographs',q:1,amt:300}]});
 CL('c6','Dr. Reed','Surgery',I(30,12,0,10),I(5,12),5000);
 CL('c7','Dr. Shah','ER',I(6,10),I(6,12),1000); window.__fs['sheets/c7'].board='OP';
 S('a1',{patient:{name:'Named',last:'Patient',doctor:'Dr. Shah',service:'ER',location:'ICU'},created_at:I(5,15),admitted_at:I(5,15)});
 S('a2',{patient:{name:'Other',last:'Animal',doctor:'Dr. Reed',service:'Surgery',location:'Wards'},created_at:I(4,3),admitted_at:I(4,3)});
 S('a3',{patient:{name:'Third',last:'One',doctor:'Dr. Shah',service:'ER'},created_at:I(8,9),admitted_at:I(8,9)});
 S('a4',{board:'OP',patient:{name:'Out',last:'Patient',doctor:'Dr. Shah',service:'ER'},created_at:I(8,10),admitted_at:I(8,10)});
 S('x1',{tenant_id:'another-hospital',patient:{name:'Else',doctor:'Dr. Else',service:'ER'},created_at:I(1,1),admitted_at:I(1,1)});
 /* anesthesia: one on Dr. Shah's sheet with everything done, one on Dr. Reed's with the patient not confirmed and signed late, one on no sheet */
 var TO=['identity','procedure','code','allergies','abx','machine','emergency','plan'], H=3600000;
 function A(id,sheet,d,o){ var st=new Date(2026,11,d,9,0).getTime(), en=st+2*H;
   window.__fs['anesia_records/'+id]=Object.assign({v:1,id:id,tenant_id:'shoreline',kind:'case',sheet_id:sheet,status:'signed',patient:{name:'P',species:'dog',weights:[]},procedure:'Procedure',start:st,end:en,created_at:st-H,updated_at:en,
     confirmed:{at:st-600000,by:'x'},timeouts:[{id:'t',at:st-300000,by:'x',items:TO}],events:[{id:'i',at:st+900000,kind:'incision'}],recovery:{start:en,marks:{},checks:[],end:en+H,endBy:'x',dest:'Wards'},signed:{at:en+2*H,by:'x'},
     drugs:[],doses:[],infusions:[],gases:[],vitals:[],outputs:[],addenda:[],devices:[],vents:[],staff:[]},o||{}); }
 A('r1','c3',3); A('r2','c5',2,{confirmed:null,signed:{at:new Date(2026,11,4,18,0).getTime(),by:'x'}}); A('r3',null,4);
 /* eight weeks of nights: one pet at 8:30 PM every night; on Tuesdays two more */
 var n=0; for(var k=1;k<=60;k++){ var d=new Date(2026,11,8-k), tue=d.getDay()===2;
   [[20,30]].concat(tue?[[20,35],[26,30]]:[]).forEach(function(hm){ var a=new Date(d.getFullYear(),d.getMonth(),d.getDate(),hm[0],hm[1]).toISOString();
     window.__fs['visits/n'+(++n)]={id:'n'+n,tenant_id:'shoreline',patient_name:'Night '+n,arrival_time:a,arrival_type:'walkin',status:'Discharged',is_active:false,last_at:a,discharged_at:a,timeline:[]}; }); }
 /* the schedule: Rivera days and Shah nights every day; a relief night on Dec 10; open shifts on Dec 9 and Dec 12 */
 function SH(id,date,label,type,start,end,hours,name,o){ return Object.assign({id:id,date:date,label:label,type:type,start:start,end:end,hours:hours,name:name,open:!name,relief:false,holiday:''},o||{}); }
 [['2026-10',31],['2026-11',30],['2026-12',31]].forEach(function(m){ var list=[], i=0;
   for(var dd=1; dd<=m[1]; dd++){ var iso=m[0]+'-'+('0'+dd).slice(-2);
     list.push(SH(++i,iso,'DAY','day','7:00 AM','7:00 PM',12,'Rivera')); list.push(SH(++i,iso,'7-7','night','7:00 PM','7:00 AM',12,'Shah'));
     if(iso==='2026-12-10') list.push(SH(++i,iso,'7-7','night','7:00 PM','7:00 AM',12,'Okafor',{relief:true}));
     if(iso==='2026-12-09') list.push(SH(++i,iso,'12-12','swing','12:00 PM','12:00 AM',12,''));
     if(iso==='2026-12-12') list.push(SH(++i,iso,'DAY','day','7:00 AM','7:00 PM',12,'')); }
   window.__fs['dsched_pub/'+m[0]]={year:+m[0].slice(0,4),month:+m[0].slice(5),shifts:JSON.stringify(list),version:1,at:I(1,9),by:'kelley.harpin@vca.com'}; });
 window.__fs['dsched_private/2026']={finance:JSON.stringify({budget:90000,rates:[{day:200,swing:200,overnight:250,holiday:300,effective:'2026-01-01'}],overrides:[],bonuses:[]})};
})();"""
READY15 = "!!document.getElementById('ccStay') && !!document.getElementById('ccAheadNights') && !!document.getElementById('ccScore')"
T = "(id)=>{const e=document.getElementById(id);return e?e.innerText.replace(/\\s+/g,' ').trim():null}"
STAT = "(id)=>{const e=document.getElementById(id);return e?[e.querySelector('.cc-mo-big').textContent,(e.querySelector('small')||{}).textContent||'']:null}"
LIST = "(id)=>[...document.querySelectorAll('#'+id+' .cc-mx-list li')].map(li=>[...li.querySelectorAll('b,small')].map(x=>x.textContent).join('|'))"
BARS = "(id)=>[...document.querySelectorAll('#'+id+' .cc-bars li')].map(li=>li.querySelector('.cc-bars-name b').textContent+'|'+li.querySelector('.cc-bars-val').textContent+'|'+(li.querySelector('.cc-bars-name small')||{}).textContent)"
MARKS = "(id)=>({n:document.querySelectorAll('#'+id+' .cc-mark').length,said:[...document.querySelectorAll('#'+id+' .cc-marks-list li')].map(li=>li.textContent)})"
SC = """[...document.querySelectorAll('#ccScoreGrid .cc-sc')].map(c=>[c.querySelector('header b').textContent,c.querySelector('header small').textContent].concat([...c.querySelectorAll('dl > div')].map(d=>d.querySelector('dd b').textContent+' / '+d.querySelector('dd small').textContent+((d.querySelector('dt small')||{}).textContent?' ('+d.querySelector('dt small').textContent+')':''))).join(' | '))"""


@section(id='cc15', title='Command Center · Insights: length of stay and census, staffing two weeks ahead, doctor scorecards off until he turns them on, and his notes on the charts',
         apps=['command'], topics=['behaviour', 'data', 'accessibility', 'security'], engines=('chromium', 'webkit'))
async def s_cc15(br):
    c, p, e = await cc(br, extra=CLOCK + SEED15, path='#insights')
    await opened(p); await wait(p, READY15, 15000)
    st = [await p.evaluate(STAT, i) for i in ('ccStayNow', 'ccStayAvg', 'ccStayPeak', 'ccStayPastN')]
    ok('Stays: who is in now, the average stay of the six that ended, the fullest day, and how many are past the usual stay; outpatient sheets and another hospital’s left out',
       st == [['3', 'Inpatient treatment sheets open'], ['2.7 days', '6 stays ended · half were within 2.5 days'], ['5', 'Dec 3 · 3.9 a day on average'], ['2', 'Of 3 patients in hospital now']], st)
    svc = await p.evaluate(BARS, 'ccStaySvc')
    ok('Average stay by service, with the usual stay only where a service has four stays', svc == ['Emergency & Critical Care|2 days|4 stays · half within 1.5 days · usual up to 2.5 days · longest 4 days', 'Surgery|4 days|2 stays · half within 4 days · longest 5 days'], svc)
    past = await p.evaluate(LIST, 'ccStayPast')
    ok('Past the usual stay: the furthest past first, by service, doctor and ward; Surgery falls back to the hospital’s usual stay',
       past == ['Surgery · Dr. Reed|Wards · admitted Dec 4|Day 5|usual up to 3.8 days, all services', 'Emergency & Critical Care · Dr. Shah|ICU · admitted Dec 5|Day 3|usual up to 2.5 days'], past)
    cen = await p.evaluate("document.querySelector('#ccStayCensus .cc-mo-plot').getAttribute('aria-label')")
    await p.evaluate("document.getElementById('ccStayDays').open=true")
    rows = await p.evaluate("[...document.querySelectorAll('#ccStayDays tbody tr')].map(r=>r.textContent)")
    ok('The census: every inpatient sheet open at any time each day, said in words and as a table',
       cen == 'Inpatients in the hospital each day, December 2026, so far. Most: 5, on Dec 3. On average 3.9 a day. The same figures are in the table Day by day.'
       and rows == ['Dec 83', 'Dec 73', 'Dec 63', 'Dec 55', 'Dec 45', 'Dec 35', 'Dec 24', 'Dec 13'], [cen, rows])
    card = await p.evaluate(T, 'ccStay')
    ok('No patient is named in the card', not any(x in card for x in ('Named', 'Other Animal', 'Third')))

    # the beds he counts
    await p.fill('#ccStayBeds', '4'); await p.dispatch_event('#ccStayBeds', 'input')
    await wait(p, f"(window.__fs['{DOC}']||{{}}).beds===4 && document.querySelectorAll('#ccStayCensus .cc-mo-col.is-over').length===3", 4000)
    doc = await p.evaluate(f"window.__fs['{DOC}']")
    ok('He sets the beds he counts: saved in his own document, today 75% full, the three days over them amber, and the field keeps the focus',
       doc and doc['beds'] == 4 and doc['notes'] == [] and doc['scorecards'] is False and sorted(doc.keys()) == ['beds', 'notes', 'scorecards', 'updated_at', 'updated_by_uid']
       and (await p.evaluate(STAT, 'ccStayNow'))[1] == '75% of 4 beds' and await p.evaluate("document.activeElement.id") == 'ccStayBeds'
       and await p.evaluate("document.querySelector('#ccStayCensus .cc-mx-line').textContent") == '4 beds', doc)
    await p.fill('#ccStayBeds', '2.5'); await p.dispatch_event('#ccStayBeds', 'input')
    ok('Half a bed is refused in words and changes nothing', await p.evaluate("document.getElementById('ccStayBedsE').textContent") == 'Beds: a whole number from 0 to 500.' and (await p.evaluate(f"window.__fs['{DOC}']"))['beds'] == 4)
    await p.fill('#ccStayBeds', '4'); await p.dispatch_event('#ccStayBeds', 'input')

    # staffing ahead
    ah = [await p.evaluate(STAT, i) for i in ('ccAheadOpenN', 'ccAheadRelief', 'ccAheadOverN')]
    ok('Staffing ahead: the open shifts of the next 14 days, the relief already scheduled at the schedule’s own rate, and the nights above staffing',
       ah == [['2', 'No doctor on them yet'], ['$3,000', '1 relief shift · 12 hours'], ['2', 'Of 14, at least 10% busier per doctor than a usual night']], ah)
    ok('…the two Tuesday nights, each 133% busier per doctor than a usual night', await p.evaluate(LIST, 'ccAheadOver') == ['Tuesday, Dec 8|Dr. Rivera, Dr. Shah|133% busier|about 3 pets', 'Tuesday, Dec 15|Dr. Rivera, Dr. Shah|133% busier|about 3 pets'], await p.evaluate(LIST, 'ccAheadOver'))
    ok('…each open shift with its day and hours, and relief by doctor', await p.evaluate(LIST, 'ccAheadOpen') == ['Wednesday, Dec 9|Swing shift|12:00 PM to 12:00 AM', 'Saturday, Dec 12|Day shift|7:00 AM to 7:00 PM']
       and await p.evaluate(BARS, 'ccAheadDocs') == ['Dr. Okafor|$3,000|1 shift · 12 hours'], [await p.evaluate(LIST, 'ccAheadOpen'), await p.evaluate(BARS, 'ccAheadDocs')])
    nights = await p.evaluate("(()=>{document.getElementById('ccAheadTable').open=true;return [...document.querySelectorAll('#ccAheadTable tbody tr')].map(r=>[...r.children].map(c=>c.textContent).join('|'))})()")
    ok('Night by night: 14 nights, the relief night well under a usual one', len(nights) == 14 and nights[0] == 'Tue, Dec 8|3|Dr. Rivera, Dr. Shah|+133%' and nights[1] == 'Wed, Dec 9|1|Dr. Rivera, Dr. Shah|−22%'
       and nights[2] == 'Thu, Dec 10|1|Dr. Okafor, Dr. Rivera, Dr. Shah|−58%' and await p.evaluate("document.querySelectorAll('#ccAheadNights .cc-mo-col.is-over').length") == 2, nights[:4])

    # scorecards: off until he turns them on
    off = await p.evaluate("({sw:document.getElementById('ccScoreSwitch').getAttribute('aria-checked'),role:document.getElementById('ccScoreSwitch').getAttribute('role'),grid:!!document.getElementById('ccScoreGrid'),tag:document.querySelector('#ccScore .cc-card-head .cc-note').textContent})")
    ok('Scorecards are off by default: a switch, what it would show, and no doctor’s figure', off == {'sw': 'false', 'role': 'switch', 'grid': False, 'tag': 'Off'} and 'Dr.' not in await p.evaluate(T, 'ccScore'), off)
    await p.click('#ccScoreSwitch'); await wait(p, "!!document.getElementById('ccScoreGrid')", 3000)
    await wait(p, f"(window.__fs['{DOC}']||{{}}).scorecards===true", 3000)
    sc = await p.evaluate(SC)
    ok('Turned on (and saved): each doctor on the sheet with cases, charges per case, the share left off and given away, and the safety checks, each beside the hospital’s',
       sc == ['Dr. Shah | 5 cases | $1,200 / Hospital $2,000 | 2% / Hospital 3% ($100) | 3% / Hospital 1% ($200) | 100% / Hospital 67% (1 anesthesia case) | 100% / Hospital 67% (of 1)',
              'Dr. Reed | 2 cases · too few to compare fairly | $4,000 / Hospital $2,000 | 4% / Hospital 3% ($300) | 0% / Hospital 1% | 0% / Hospital 67% (1 anesthesia case) | 0% / Hospital 67% (of 1)',
              'Not linked to a doctor’s sheet | 0 cases | — / Hospital $2,000 | — / Hospital 3% | — / Hospital 1% | 100% / Hospital 67% (1 anesthesia case) | 100% / Hospital 67% (of 1)'], sc)
    ok('…the hospital in a sentence, the switch on and still holding the focus', await p.evaluate(T, 'ccScoreHosp') == 'The hospital in this period: 7 cases, $2,000 a case; 3% left off the invoice; 1% given away; 67% of 3 anesthesia cases with both checks.'
       and await p.evaluate("document.getElementById('ccScoreSwitch').getAttribute('aria-checked')+'|'+document.activeElement.id") == 'true|ccScoreSwitch')
    csv = await p.evaluate("(()=>{let got='';const o=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>{window.__csv=t});return o.call(URL,b)};document.getElementById('ccInsExport').click();return new Promise(r=>setTimeout(()=>r(window.__csv||''),400))})()")
    ok('The export has no scorecard in it', csv and 'Charges per case' not in csv and 'scorecard' not in csv.lower(), csv[:200])

    # notes on charts
    await p.click('#ccInsNotes'); await wait(p, "!!document.getElementById('ccNotesWin')", 3000)
    ed = await p.evaluate("({role:document.getElementById('ccNotesWin').getAttribute('role'),modal:document.getElementById('ccNotesWin').getAttribute('aria-modal'),focus:document.activeElement.id,date:document.getElementById('ccNotesDate').value,none:(document.querySelector('#ccNotesList .cc-al-none')||{}).textContent,inert:document.getElementById('ccMain').inert})")
    ok('Notes opens as a window over the page: today’s date ready, the words to type, none yet', ed == {'role': 'dialog', 'modal': 'true', 'focus': 'ccNotesText', 'date': '2026-12-08', 'none': 'No notes yet.', 'inert': True}, ed)
    await p.click('#ccNotesAddBtn')
    ok('A note with no words is refused in words', await p.evaluate("document.getElementById('ccNotesErr').textContent") == 'Write a few words: what changed that day.' and not (await p.evaluate(f"window.__fs['{DOC}']"))['notes'])
    await p.fill('#ccNotesDate', '2026-12-03'); await p.fill('#ccNotesText', 'Exam fee raised to $95'); await p.keyboard.press('Enter')
    await wait(p, f"((window.__fs['{DOC}']||{{}}).notes||[]).length===1", 4000)
    doc = await p.evaluate(f"window.__fs['{DOC}']")
    ok('A date and a line, added with Enter, saved with the rest; the field is ready for the next', doc['notes'][0]['date'] == '2026-12-03' and doc['notes'][0]['text'] == 'Exam fee raised to $95' and doc['beds'] == 4 and doc['scorecards'] is True
       and await p.evaluate("document.activeElement.id+'|'+document.getElementById('ccNotesText').value+'|'+document.querySelector('#ccNotesList .cc-nt-note').textContent") == 'ccNotesText||Dec 3Exam fee raised to $95', doc)
    await p.keyboard.press('Escape'); await wait(p, "!document.getElementById('ccNotesWin')", 2000); await p.wait_for_timeout(200)
    ok('Escape closes it and the Notes button, now counting one, takes the focus back', await p.evaluate("document.activeElement.id+'|'+document.getElementById('ccInsNotes').textContent") == 'ccInsNotes|Notes (1)')
    mk = {i: await p.evaluate(MARKS, i) for i in ('ccInsArrivals', 'ccStayCensus', 'ccChecksChart', 'ccAheadNights')}
    ok('The note is a mark on every chart that covers Dec 3, each with it in words underneath; the nights ahead don’t reach back to it',
       all(mk[i] == {'n': 1, 'said': ['Dec 3Exam fee raised to $95']} for i in ('ccInsArrivals', 'ccStayCensus', 'ccChecksChart')) and mk['ccAheadNights'] == {'n': 0, 'said': []}, mk)
    ok('…on the day’s own column of the arrivals chart', await p.evaluate("document.querySelector('#ccInsDays .cc-mark').parentElement.getAttribute('data-day')") == '2026-12-03')
    await p.click('#ccTabs a[data-view=money]'); await wait(p, "!!document.getElementById('ccMoChart') && !!document.getElementById('ccMoLeakChart')", 15000)
    mm = {i: await p.evaluate(MARKS, i) for i in ('ccMoChart', 'ccMoLeakChart', 'ccMoGiveChart')}
    ok('Money’s charts carry it too: on its day of the month’s pace, and in its week', all(v == {'n': 1, 'said': ['Dec 3Exam fee raised to $95']} for v in mm.values())
       and await p.evaluate("document.getElementById('ccMoNotes').textContent") == 'Notes (1)', mm)
    await p.click('#ccMoNotes'); await wait(p, "!!document.getElementById('ccNotesWin')", 3000)
    await p.click('#ccNotesList .cc-al-del'); await wait(p, f"((window.__fs['{DOC}']||{{}}).notes||[]).length===0", 4000)
    await p.keyboard.press('Escape'); await wait(p, "!document.getElementById('ccNotesWin') && !document.querySelector('#ccMoney .cc-mark, #ccMo .cc-mark, .cc-mark')", 3000)
    ok('Removed, it leaves every chart', await p.evaluate("document.querySelectorAll('.cc-mark, .cc-marks-list').length") == 0)
    log = await p.evaluate("[...new Set(window.__fsLog.map(x=>x[1]))]")
    ok('Nothing was written but his own Insights document', log == [DOC], log)
    ok('No script failed', e == [], e)
    await c.close()


@section(id='cc15-layout', title='Command Center · Insights, cc15: before the rules are published; nothing of it on the wall; both appearances at desk and phone size',
         apps=['command'], topics=['behaviour', 'layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc15_layout(br):
    c, p, e = await cc(br, extra=CLOCK + SEED15 + REFUSE, path='#insights')
    await opened(p); await wait(p, READY15, 15000)
    await p.click('#ccInsNotes'); await wait(p, "!!document.getElementById('ccNotesWin')", 3000)
    said = await p.evaluate("document.getElementById('ccNotesState').textContent")
    await p.fill('#ccNotesText', 'New hire'); await p.click('#ccNotesAddBtn'); await p.wait_for_timeout(300)
    await p.keyboard.press('Escape'); await wait(p, "!document.getElementById('ccNotesWin')", 2000)
    await p.click('#ccScoreSwitch'); await wait(p, "!!document.getElementById('ccScoreGrid')", 3000)
    ok('Before the rules are published the notes window says so, and what he sets still works on that screen: a note marked, scorecards on',
       said == 'Not available until the database rules are published. Notes added now stay on this screen until you sign out.'
       and await p.evaluate("document.querySelectorAll('#ccStayCensus .cc-mark').length") == 1 and await p.evaluate("!!document.getElementById('ccScoreGrid')"), said)
    ok('No script failed', e == [], e)
    await c.close()

    c, p, e = await cc(br, vp=(1920, 1080), extra=CLOCK + SEED15 + "window.__fs['pvx_config/shoreline/owner/insights']={notes:[],scorecards:true,beds:4,updated_at:1,updated_by_uid:'u'};", path='#insights')
    await opened(p); await wait(p, READY15, 15000); await wait(p, "!!document.getElementById('ccScoreGrid')", 4000)
    await p.click('#ccWallBtn'); await p.wait_for_timeout(600)
    for _ in range(4):
        if await p.evaluate("(document.querySelector('#ccView h1')||{}).textContent") == 'Insights': break
        await p.keyboard.press('ArrowRight'); await p.wait_for_timeout(400)
    wl = await p.evaluate("({h1:document.querySelector('#ccView h1').textContent,score:!!document.getElementById('ccScore'),shown:['ccStay','ccAhead','ccInsNotes'].filter(i=>{const x=document.getElementById(i);return x&&x.getClientRects().length})})")
    ok('On the wall’s Insights turn there are no scorecards (not even hidden in the page), no stays, no staffing and no Notes button', wl == {'h1': 'Insights', 'score': False, 'shown': []}, wl)
    ok('No script failed on the wall', e == [], e)
    await c.close()

    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED15 + "window.__fs['pvx_config/shoreline/owner/insights']={notes:[{id:'n1',date:'2026-12-03',text:'Exam fee raised to $95'},{id:'n2',date:'2026-12-06',text:'Dr. Okafor started relief nights'}],scorecards:true,beds:4,updated_at:1,updated_by_uid:'u'};", path='#insights')
        await opened(p); await wait(p, READY15, 15000); await wait(p, "!!document.getElementById('ccScoreGrid') && document.querySelectorAll('#ccStayCensus .cc-mark').length===2", 5000)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccStay, #ccStay *, #ccAhead, #ccAhead *, #ccScore, #ccScore *, .cc-marks-list, .cc-marks-list *, .cc-ins-tools *')"))
        fit = await p.evaluate("(()=>{const r=document.getElementById('ccIns').getBoundingClientRect();return {inside:r.left>=0&&r.right<=innerWidth+1,sw:document.documentElement.scrollWidth<=innerWidth+1}})()")
        taps = await p.evaluate(TAPS) if touch else []
        for i in ('ccStay', 'ccAhead', 'ccScore'):
            el = await p.query_selector('#' + i); await el.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc15-{i}-{name}.png'))
        ok(f'{name}: the page fits, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        if touch: ok(f'{name}: everything pressed is big enough for a finger', taps == [], taps)
        await p.click('#ccInsNotes'); await wait(p, "!!document.getElementById('ccNotesWin')", 3000)
        await p.evaluate("Promise.all(document.getElementById('ccNotes').getAnimations({subtree:true}).filter(a=>a.effect&&isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>0)))")
        s2 = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccNotesWin, #ccNotesWin *')"))
        taps2 = await p.evaluate(TAPS) if touch else []
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc15-notes-{name}.png'))
        ok(f'{name}: the notes window has contrast, 11 pt text' + (' and finger-sized controls' if touch else ''), s2['low'] == [] and s2['small'] == [] and taps2 == [], [s2['low'][:4], s2['small'][:4], taps2[:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
