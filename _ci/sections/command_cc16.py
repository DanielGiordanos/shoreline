"""Pravix Command Center — Pulse: where patients are, load per doctor, today so far with charges, code status, rewinding the day (cc16, Dec 11 2026).
Daniel, shown twelve more things Pravix could put on Pulse: "Do 2 to 7": charges today, code status, where patients are stuck,
load per doctor, today's ins and outs, rewind the day.
cc16         cc13's hospital and cc14's schedule and history on a fixed day (3:00 pm, Tuesday Dec 8 2026), with Flow's moves,
             code status and today's charges added: each stage and who has been longest in one; each doctor's open visits and
             inpatients and whether they are on; arrivals, admissions and discharges hour by hour with the charges; code status
             in the building and in hospital and who has none; then the day rewound to two moments, played, and back to live;
             leaving Pulse ends a rewind; nothing written.
cc16-layout  both appearances at desk and phone size, live and rewound.
No rule changed: everything comes from records Pulse and Insights already read."""
import os
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc13 import SEED13, READY13
from command_cc14 import SEED14, READY14

SEED16 = """(function(){ if(window.top!==window) return;
 function I(h,m,d){ return new Date(2026,11,d||8,h,m||0).toISOString(); }
 var F=window.__fs;
 Object.assign(F['visits/v1'],{resus_pref:'CPR'});
 Object.assign(F['visits/v4'],{resus_pref:'CPR',timeline:[{label:'Exam started',at:I(13,25),meta:'Moved from Waiting'}]});
 Object.assign(F['visits/v5'],{resus_pref:'DNR',exam_started_at:I(10,40),waiting_on:{text:'bloodwork',at:I(11,10),by:'CN'},
   timeline:[{label:'Exam started',at:I(10,40),meta:'Moved from Waiting'},{label:'Diagnostics started',at:I(11,0),meta:'Moved from Exam'},{label:'Moved from Room 2 to Room 1',at:I(11,0),meta:''}]});
 Object.assign(F['visits/v6'],{discharged_at:I(11,0)}); Object.assign(F['visits/v7'],{discharged_at:I(10,0)}); Object.assign(F['visits/v8'],{discharged_at:I(1,0)});
 F['sheets/s1'].patient.code='CPR'; F['sheets/s2'].patient.code='ALS'; F['sheets/s3'].patient.code='DNR'; F['sheets/s8'].patient.code='—';
 F['charge_live/s1']={tenant_id:'shoreline',dk:'20261208',status:'open',today:500,entered:200,lines:4,unpriced:0,at:I(14,30)};
 F['charge_live/s2']={tenant_id:'shoreline',dk:'20261208',status:'open',today:300,entered:300,lines:2,unpriced:0,at:I(14,50)};
})();"""
READY16 = "!!document.getElementById('ccFloorLoadList') && !!document.getElementById('ccFloorCodes') && (document.querySelector('#ccFloorDayCharges .cc-mo-big')||{}).textContent==='$800'"
ROWS = "(id)=>[...document.querySelectorAll('#'+id+' .cc-fl-wait')].map(li=>[li.querySelector('.cc-fl-prio').textContent,li.querySelector('.cc-fl-who b').textContent,li.querySelector('.cc-fl-who small').textContent,li.querySelector('.cc-fl-when b').textContent,li.querySelector('.cc-fl-when small').textContent].join('|'))"
STAT = "(id)=>{const e=document.getElementById(id);return e?[e.querySelector('.cc-mo-big').textContent,(e.querySelector('small')||{}).textContent||'']:null}"
TILE = "(id)=>{const e=document.getElementById(id);return e?[e.querySelector('.cc-stat-value').textContent,e.querySelector('.cc-stat-sub').textContent]:null}"
SEEK = "(t)=>{const s=document.getElementById('ccDayRwRange');s.value=String(t);s.dispatchEvent(new Event('input',{bubbles:true}))}"


@section(id='cc16', title='Command Center · Pulse: where patients are, load per doctor, today so far and its charges, code status, and the day rewound',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc16(br):
    c, p, e = await cc(br, extra=CLOCK + SEED13 + SEED14 + SEED16, path='#pulse')
    await opened(p); await wait(p, READY13, 12000); await wait(p, READY14, 8000); await wait(p, READY16, 8000)
    stages = await p.evaluate("[...document.querySelectorAll('#ccFloorStages > div')].map(d=>d.dataset.stage+'|'+d.querySelector('dd b').textContent+'|'+d.querySelector('dd small').textContent)")
    ok('Where patients are: each stage past the waiting room with how many and the longest in it', stages == ['Exam|1|longest 1 h 35 min', 'Diagnostics|1|longest 4 h', 'Ultrasound|0|no one', 'Procedure|0|no one'], stages)
    rows = await p.evaluate(ROWS, 'ccFloorStuckList')
    ok('…and who has been longest in theirs, from the moves Flow wrote, with what staff said they are waiting on',
       rows == ['P3|Pepper Walsh|Diagnostics · Room 1 · waiting on bloodwork|4 h 0 min|in diagnostics since 11:00 AM', 'P2|Mochi Tanaka|Exam · Room 3|1 h 35 min|in exam since 1:25 PM'], rows)
    load = await p.evaluate("[...document.querySelectorAll('#ccFloorLoadList li')].map(li=>[li.querySelector('.cc-fl-who b').textContent,li.querySelector('.cc-fl-who small').textContent,li.querySelector('.cc-fl-loadn').textContent].join('|'))")
    ok('Load per doctor: open visits and inpatients matched by last name across Flow, the sheets and the schedule; who is on and until when; a doctor with patients who is not on is marked',
       load == ['Dr. Rivera|2 visits · 1 inpatient · on until 7:00 PM|3', 'Dr. Reed|0 visits · 2 inpatients · on until 4:00 PM|2', 'Dr. ShahNot on now|1 visit · 1 inpatient|2', 'Dr. Okafor|0 visits · 0 inpatients · on until 10:00 PM|0']
       and await p.evaluate("document.getElementById('ccFloorLoadNone').textContent") == '2 open visits have no doctor yet; 1 inpatient sheet has no doctor on it.', load)
    ok('…each row said in a sentence', await p.evaluate("document.querySelector('#ccFloorLoadList li .cc-sr').textContent") == 'Dr. Rivera: 2 open visits, 1 inpatient, on now')
    day = [await p.evaluate(STAT, i) for i in ('ccFloorDayIn', 'ccFloorDayAdm', 'ccFloorDayHome', 'ccFloorDayCharges')]
    ok('Today so far: who arrived since midnight, who was admitted, who went home (one of them after arriving yesterday), and today’s charges from Treatment Sheets',
       day == [['7', '5 in the building now'], ['1', 'Moved into the hospital'], ['2', 'Discharged from Flow'], ['$800', '$500 entered on the invoice · 2 sheets']], day)
    said = await p.evaluate("document.querySelector('#ccFloorDayChart .cc-mo-plot').getAttribute('aria-label')")
    hours = await p.evaluate("(()=>{document.getElementById('ccFloorDayTable').open=true;return [...document.querySelectorAll('#ccFloorDayTable tbody tr')].map(r=>[...r.children].map(c=>c.textContent).join('|'))})()")
    ok('…hour by hour, as a chart said in words and a table', said == 'Arrivals each hour today: 7 patients so far, the most 2 from 2 PM to 3 PM. The same figures are in the table Hour by hour.'
       and len(hours) == 16 and hours[0] == '3 PM|0|0|0' and hours[1] == '2 PM|2|0|0' and hours[4] == '11 AM|0|0|1' and hours[5] == '10 AM|1|1|0' and hours[14] == '1 AM|0|0|1', [said, hours[:6]])
    codes = await p.evaluate("['ccFloorCodesFlow','ccFloorCodesHosp'].map(i=>[...document.querySelectorAll('#'+i+' > div')].map(d=>d.children[0].textContent+' '+d.children[1].textContent))")
    miss = await p.evaluate("['ccFloorCodesMissFlow','ccFloorCodesMissHosp'].map(i=>[...document.querySelectorAll('#'+i+' li')].map(li=>li.querySelector('b').textContent+'|'+li.querySelector('small').textContent))")
    ok('Code status: Flow’s CPR or DNR for the patients in the building, the sheet’s code for the inpatients, and who has none',
       codes == [['CPR 2', 'DNR 1', 'Not recorded 2'], ['CPR 1', 'ALS 1', 'DNR 1', 'Not recorded 2']]
       and sorted(miss[0]) == ['Hazel Quinn|Waiting', 'Rocco Bianchi|Waiting'] and sorted(miss[1]) == ['Cleo Sato|Treatment Area', 'Ruby Haas|Wards'], [codes, miss])

    # rewinding the day
    b = await p.evaluate("(()=>{const b=document.getElementById('ccPulseDayRw');return [b.textContent,b.getAttribute('aria-pressed')]})()")
    await p.click('#ccPulseDayRw'); await wait(p, "!!document.getElementById('ccDayRw') && !!document.getElementById('ccFloorRwNote')", 3000)
    bar = await p.evaluate("""(()=>{const s=document.getElementById('ccDayRwRange');return {role:document.getElementById('ccDayRw').getAttribute('role'),name:document.getElementById('ccDayRw').getAttribute('aria-label'),focus:document.activeElement.id,
      span:(+s.max-+s.min)/3600000,max:new Date(+s.max).getHours(),at:document.getElementById('ccDayRwAt').textContent,btn:document.getElementById('ccPulseDayRw').textContent,inPage:document.getElementById('ccView').contains(document.getElementById('ccDayRw'))}})()""")
    ok('Rewind the day opens a bar at the foot of the screen, outside the page: the last 24 hours on a slider, starting at now, with the focus on it',
       b == ['Rewind the day', 'false'] and bar == {'role': 'group', 'name': 'Rewind the day', 'focus': 'ccDayRwRange', 'span': 24, 'max': 15, 'at': '3:00 PM · now', 'btn': 'Back to live', 'inPage': False}, [b, bar])
    await p.evaluate(SEEK, await p.evaluate("new Date(2026,11,8,12,45).getTime()"))
    await wait(p, "(document.querySelector('#ccFloorIn .cc-stat-value')||{}).textContent==='2'", 3000)
    t1 = {i: await p.evaluate(TILE, i) for i in ('ccFloorIn', 'ccFloorWait', 'ccFloorDoc', 'ccFloorWards')}
    ok('At 12:45 PM: two in the building (one waiting 15 minutes, one in diagnostics), three seen by then with a median of 50 minutes; the wards say they aren’t kept by the hour',
       t1 == {'ccFloorIn': ['2', '1 waiting · 1 in diagnostics'], 'ccFloorWait': ['1', 'Longest 15 min, P4'], 'ccFloorDoc': ['50', 'Median minutes, 3 patients seen today'], 'ccFloorWards': ['—', 'The wards aren’t kept by the hour']}
       and await p.evaluate("document.getElementById('ccDayRwAt').textContent") == '12:45 PM · 2 h 15 min ago', [t1, await p.evaluate("document.getElementById('ccDayRwAt').textContent")])
    orr = await p.evaluate("[...document.querySelectorAll('#ccFloorOR .cc-or-case')].map(li=>li.querySelector('.cc-tb-name').textContent+'|'+li.querySelector('.cc-tb-state b').textContent)")
    ok('…the OR board as it stood: the morning case out of the room (its last timed step), the one o’clock case still only booked',
       'Pippa Novak|Out of room' in orr and 'Ollie Grant|Scheduled' in orr and 'Cleo Sato|Scheduled' in orr, orr)
    rw = await p.evaluate("({note:document.getElementById('ccFloorRwNote').textContent.slice(0,40),attn:!!document.getElementById('ccPulseAttn'),anes:!!document.getElementById('ccPulseAnesH'),load:!!document.getElementById('ccFloorLoad'),codes:!!document.getElementById('ccFloorCodes'),stuck:!!document.getElementById('ccFloorStuck'),day:document.getElementById('ccFloorDayH').textContent,charges:!!document.getElementById('ccFloorDayCharges')})")
    ok('…with a line saying what moment it is; what isn’t kept by the hour (load, code status, charges, anesthesia, what needs attention) is off the page',
       rw == {'note': 'The hospital as it stood at 12:45 PM, fr', 'attn': False, 'anes': False, 'load': False, 'codes': False, 'stuck': True, 'day': 'The day up to then', 'charges': False}, rw)
    await p.evaluate(SEEK, await p.evaluate("new Date(2026,11,8,10,30).getTime()"))
    await wait(p, "(document.querySelector('#ccFloorWaiting .cc-fl-who b')||{}).textContent==='Pepper Walsh'", 3000)
    w = await p.evaluate(ROWS, 'ccFloorWaiting')
    who = await p.evaluate("[...document.querySelectorAll('#ccFloorWhoList li .cc-fl-who b')].map(b=>b.textContent)")
    ok('At 10:30 AM: Pepper is still waiting, in the room she was in before she was moved, and the doctors on are the morning’s',
       w == ['P3|Pepper Walsh|Canine|30 min|Room 2 · doctor assigned'] and who == ['Dr. Reed', 'Dr. Rivera']
       and await p.evaluate(TILE, 'ccFloorIn') == ['2', '1 waiting · 1 in exam'], [w, who, await p.evaluate(TILE, 'ccFloorIn')])
    await p.evaluate("ccPulse.tick(Date.now())")
    ok('The minutes are counted to that moment, not to now', (await p.evaluate(ROWS, 'ccFloorWaiting'))[0].split('|')[3] == '30 min')
    await p.click('#ccDayRwPlay'); await p.wait_for_timeout(1300)
    playing = await p.evaluate("[document.getElementById('ccDayRwPlay').getAttribute('aria-label'), ccFloor.at() > new Date(2026,11,8,10,30).getTime()]")
    await p.click('#ccDayRwPlay')
    ok('Play moves it forward (five minutes a second) and Pause holds it', playing == ['Pause', True] and await p.evaluate("document.getElementById('ccDayRwPlay').getAttribute('aria-label')") == 'Play', playing)
    await p.evaluate(SEEK, await p.evaluate("new Date(2026,11,7,23,30).getTime()"))
    await wait(p, "/^Yesterday, 11:30 PM/.test(document.getElementById('ccDayRwAt').textContent)", 3000)
    ok('Before midnight it says Yesterday: Daisy, who came in at 11 PM, is in the waiting room', await wait(p, "(document.querySelector('#ccFloorWaiting .cc-fl-who b')||{}).textContent==='Daisy Brennan'", 3000)
       and 'For yesterday, the OR board has only' in await p.evaluate("document.getElementById('ccFloorRwNote').textContent"), await p.evaluate(ROWS, 'ccFloorWaiting'))
    await p.keyboard.press('Escape') if await p.evaluate("document.getElementById('ccDayRwRange').focus()||true") else None
    await wait(p, "!document.getElementById('ccDayRw') && !!document.getElementById('ccFloorLoad')", 3000); await p.wait_for_timeout(200)
    ok('Escape goes back to live: the bar is gone, the whole page is back, and the button takes the focus', await p.evaluate("document.activeElement.id+'|'+document.getElementById('ccPulseDayRw').textContent+'|'+!!document.getElementById('ccPulseAnesH')") == 'ccPulseDayRw|Rewind the day|true'
       and await p.evaluate(TILE, 'ccFloorIn') == ['5', '3 waiting · 1 in exam · 1 in diagnostics'])
    await p.click('#ccPulseDayRw'); await wait(p, "!!document.getElementById('ccDayRw')", 3000)
    await p.click('#ccTabs a[data-view=home]')
    ok('Leaving Pulse ends a rewind by itself', await wait(p, "!document.getElementById('ccDayRw') && !ccFloor.at()", 4000))
    ok('Nothing was written', await p.evaluate("window.__fsLog.length") == 0, await p.evaluate("window.__fsLog"))
    ok('No script failed', e == [], e)
    await c.close()


@section(id='cc16-layout', title='Command Center · Pulse, cc16: both appearances at desk and phone size, live and with the day rewound',
         apps=['command'], topics=['layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc16_layout(br):
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED13 + SEED14 + SEED16, path='#pulse')
        await opened(p); await wait(p, READY13, 12000); await wait(p, READY14, 8000); await wait(p, READY16, 8000)
        sel = "#ccFloorRow3, #ccFloorRow3 *, #ccFloorRow4, #ccFloorRow4 *, .cc-pulse-tools *"
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", f"document.querySelectorAll('{sel}')"))
        fit = await p.evaluate("(()=>{const r=document.getElementById('ccPulse').getBoundingClientRect();return {inside:r.left>=0&&r.right<=innerWidth+1,sw:document.documentElement.scrollWidth<=innerWidth+1}})()")
        taps = await p.evaluate(TAPS) if touch else []
        for i in ('ccFloorRow3', 'ccFloorRow4'):
            el = await p.query_selector('#' + i); await el.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc16-{i}-{name}.png'))
        ok(f'{name}: the page fits, the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        if touch: ok(f'{name}: everything pressed is big enough for a finger', taps == [], taps)
        await p.click('#ccPulseDayRw'); await wait(p, "!!document.getElementById('ccDayRw')", 3000)
        await p.evaluate(SEEK, await p.evaluate("new Date(2026,11,8,12,45).getTime()")); await wait(p, "!!document.getElementById('ccFloorRwNote')", 3000); await p.wait_for_timeout(200)
        s2 = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccDayRw, #ccDayRw *, #ccFloorRwNote, #ccFloorStuck, #ccFloorStuck *, #ccFloorDay, #ccFloorDay *')"))
        barfit = await p.evaluate("(()=>{const r=document.getElementById('ccDayRw').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()")
        taps2 = await p.evaluate(TAPS) if touch else []
        await p.screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc16-rewind-{name}.png'))
        ok(f'{name}: rewound, the bar fits the screen and has contrast, 11 pt text' + (' and finger-sized controls' if touch else ''), barfit and s2['low'] == [] and s2['small'] == [] and taps2 == [], [barfit, s2['low'][:4], s2['small'][:4], taps2[:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
