"""Pravix Command Center — Money: what each doctor's shifts bring in, and relief month by month (cc21, Dec 11 2026).
Daniel, of the ten ideas for the financials: "Add 5 and 6": what each shift earns against what it costs, and relief spend over
time. Pravix doesn't keep the hour a charge was made, so a shift's worth is counted by doctor: the charges on the sheets a
doctor was on, against their hours on the published schedule, and for relief against what those shifts cost.
cc21         cc11's month at 3:00 pm, Tuesday Dec 8 2026, with cases for the two relief doctors and shifts for two staff doctors,
             and January published with a relief shift: the table by doctor; relief against staff per hour; relief month by month
             (worked, still booked, the budget, charges on relief doctors' cases), months not published, what is booked ahead.
cc21-layout  both appearances at desk and phone size.
No rule changed. The schedule of every month the weeks touch, and of the two months ahead, is now read (one record a month)."""
import os, json
from core import ok, section
from command_cc1 import cc, wait, opened, SCAN, TAPS
from command_cc4 import CLOCK
from command_cc11 import SEED11, SHIFTS11, FIN11

SHIFTS21 = SHIFTS11 + [
    {'id': 21, 'date': '2026-12-03', 'label': 'Day', 'type': 'day', 'hours': 10, 'name': 'Lee', 'relief': False, 'open': False, 'holiday': ''},
    {'id': 22, 'date': '2026-12-02', 'label': 'Day', 'type': 'day', 'hours': 12, 'name': 'Patel', 'relief': False, 'open': False, 'holiday': ''}]
JAN21 = [{'id': 1, 'date': '2027-01-05', 'label': 'Day', 'type': 'day', 'hours': 12, 'name': 'Roche', 'relief': True, 'open': False, 'holiday': ''}]
SEED21 = """(function(){ if(window.top!==window) return; var F=window.__fs;
 function T(mo,d,h){ return new Date(2026,mo-1,d,h||12,0).toISOString(); }
 function S(mo,d,dr,total){ return {tenant_id:'shoreline',status:'closed',board:'IP',closed_at:T(mo,d),closed_on:'2026'+('0'+mo).slice(-2)+('0'+d).slice(-2),patient:{name:'Case',doctor:dr,service:'ER'},charge_check:{at:T(mo,d),by:'KH',lines:3,total:total,entered:total,open:[],waived:[]}}; }
 F['sheets/w1']=S(12,2,'Dr. Provost',4000); F['sheets/w2']=S(12,3,'Dr. Roche',1500); F['sheets/w3']=S(11,10,'Roche',2400);
 F['dsched_pub/2026-12'].shifts=%(dec)s;
 F['dsched_pub/2027-01']={year:2027,month:1,shifts:%(jan)s,version:1};
 F['dsched_private/2027']={finance:%(fin)s,audit:'[]'};
})();""" % {'dec': json.dumps(json.dumps(SHIFTS21)), 'jan': json.dumps(json.dumps(JAN21)), 'fin': json.dumps(json.dumps(FIN11))}
READY21 = "!!document.getElementById('ccMoWorthTable') && !!document.getElementById('ccMoRelmTable')"
TABLE = "(id)=>[...document.querySelectorAll('#'+id+' tbody tr')].map(r=>[...r.children].map(c=>c.textContent).join('|'))"


@section(id='cc21', title='Command Center · Money: what each doctor’s shifts bring in against their hours and cost, and relief month by month with what is booked ahead',
         apps=['command'], topics=['behaviour', 'data', 'accessibility'], engines=('chromium', 'webkit'))
async def s_cc21(br):
    c, p, e = await cc(br, extra=CLOCK + SEED11 + SEED21, path='#money')
    await opened(p); await wait(p, READY21, 12000)
    ok('Relief in one sentence: what it cost, what its doctors’ cases brought in, and that for each dollar', await p.evaluate("document.getElementById('ccMoWorthSay').textContent")
       == 'Relief doctors cost $9,480 and their cases brought in $7,900: $0.83 for each $1.', await p.evaluate("document.getElementById('ccMoWorthSay').textContent"))
    vs = await p.evaluate("[...document.querySelectorAll('#ccMoWorthVs > div')].map(d=>d.children[0].textContent+'|'+d.children[1].textContent)")
    ok('…relief against staff, charges per scheduled hour', vs == ['Relief doctors, charges per scheduled hour|$188', 'Staff doctors, charges per scheduled hour|$212'], vs)
    rows = await p.evaluate(TABLE, 'ccMoWorthTable')
    ok('By doctor, most charges first: shifts and hours worked so far on the published schedule (a shift still to come isn’t counted), charges on their cases matched by last name, per hour; relief with its cost (rates, an override, an approved bonus) and what came back for each dollar',
       rows == ['Dr. Lee|1|10|$5,700|$570|Not in Pravix|—', 'Dr. ProvostRelief|2|20|$4,000|$200|$4,580|$0.87', 'Dr. RocheRelief|2|22|$3,900|$177|$4,900|$0.80',
                'Dr. Patel|1|12|$1,500|$125|Not in Pravix|—', 'Dr. Harpin|1|12|$0|$0|Not in Pravix|—'], rows)
    ok('…and charges on a sheet with no doctor are said, not hidden', '$6,000 on 1 sheet with no doctor on it isn’t in the table.' in await p.evaluate("document.getElementById('ccMoWorth').textContent"))
    lead = await p.evaluate("[document.getElementById('ccMoRelmBooked').textContent,document.getElementById('ccMoRelmSub').textContent]")
    ok('Relief already booked from tomorrow on, by month', lead == ['$4,800', 'Dec ’26 $2,400 · Jan ’27 $2,400'], lead)
    rows = await p.evaluate(TABLE, 'ccMoRelmTable')
    ok('Month by month: shifts, worked, still booked, the budget, charges on that month’s relief doctors’ cases and what came back for each dollar; months with no published schedule say so; a month ahead has only what is booked',
       rows == ['September 2026|Schedule not published', 'October 2026|Schedule not published', 'November 2026|1|$2,400|—|$90,000|$2,400|$1.00',
                'December 2026 (so far)|4|$7,080|$2,400|$90,000|$5,500|$0.78', 'January 2027|1|—|$2,400|$90,000|—|—', 'February 2027|Schedule not published'], rows)
    bars = await p.evaluate("[...document.querySelectorAll('#ccMoRelmBars li')].map(li=>li.className+'|'+li.querySelector('.cc-mo-mname').textContent+'|'+li.querySelector('.cc-mo-mval').textContent+'|'+[...li.querySelectorAll('i')].map(i=>i.style.width).join(','))")
    ok('…and as bars on one scale: worked and booked', bars[2] == 'is-past|Nov ’26|$2,400|25.3%,0%' and bars[3] == 'is-now|Dec ’26|$9,480|74.7%,25.3%' and bars[4] == 'is-ahead|Jan ’27|$2,400|0%,25.3%' and bars[0].endswith('Not published|'), bars)
    await p.select_option('#ccMoWin', '4w'); await wait(p, "document.querySelectorAll('#ccMoRelmTable tbody tr').length===4", 8000)
    rows = await p.evaluate(TABLE, 'ccMoRelmTable'); w = await p.evaluate(TABLE, 'ccMoWorthTable')
    ok('Fewer weeks: the months follow them (last month is always there), and the doctors’ table counts only those weeks',
       [r.split('|')[0] for r in rows] == ['November 2026', 'December 2026 (so far)', 'January 2027', 'February 2027'] and 'Dr. RocheRelief|1|10|$1,500|$150|$2,500|$0.60' in w and 'Dr. Lee|1|10|$2,700|$270|Not in Pravix|—' in w, [rows, w])
    ok('Nothing was written', await p.evaluate("window.__fsLog.length") == 0, await p.evaluate("window.__fsLog"))
    ok('No script failed', e == [], e)
    await c.close()

    c, p, e = await cc(br, extra=CLOCK + SEED11.replace("'dsched_pub/2026-12'", "'dsched_pub/2026-13'").replace("'dsched_pub/2026-11'", "'dsched_pub/2026-14'"), path='#money')
    await opened(p); await wait(p, "!!document.getElementById('ccMoRelm')", 12000)
    ok('With no schedule published, both cards say so', 'No relief shift on a published schedule in these months.' in await p.evaluate("document.getElementById('ccMoRelm').textContent")
       and await p.evaluate("(document.getElementById('ccMoWorthSay')||{}).textContent") == 'No relief doctor worked in these weeks.', await p.evaluate("document.getElementById('ccMoWorth').textContent"))
    await c.close()


@section(id='cc21-layout', title='Command Center · Money, cc21: the doctors’ table and relief by month in both appearances at desk and phone size',
         apps=['command'], topics=['layout', 'color', 'accessibility', 'dark-mode'], engines=('chromium', 'webkit'))
async def s_cc21_layout(br):
    for name, vp, dark, touch in (('desk-dark', (1440, 900), True, False), ('desk-light', (1440, 900), False, False), ('phone-dark', (390, 844), True, True), ('phone-light', (390, 844), False, True)):
        c, p, e = await cc(br, vp=vp, dark=dark, touch=touch, extra=CLOCK + SEED11 + SEED21, path='#money')
        await opened(p); await wait(p, READY21, 12000); await p.wait_for_timeout(800)
        s = await p.evaluate(SCAN.replace("document.querySelectorAll('body *')", "document.querySelectorAll('#ccMoWorth, #ccMoWorth *, #ccMoRelm, #ccMoRelm *')"))
        fit = await p.evaluate("(()=>{const r=[...document.querySelectorAll('#ccMoWorth, #ccMoRelm')].map(e=>e.getBoundingClientRect());return {inside:r.every(b=>b.left>=0&&b.right<=innerWidth+1),sw:document.documentElement.scrollWidth<=innerWidth+1}})()")
        for i in ('ccMoWorth', 'ccMoRelm'):
            await p.locator('#' + i).screenshot(path=os.path.join(os.environ['PVX_SHOTS'], f'cc21-{i}-{name}.png'))
        ok(f'{name}: the cards fit the page (a wide table scrolls inside its card), the text has contrast and is 11 pt or more', fit == {'inside': True, 'sw': True} and s['low'] == [] and s['small'] == [], [fit, s['low'][:4], s['small'][:4]])
        ok(f'{name}: no script failed', e == [], e)
        await c.close()
