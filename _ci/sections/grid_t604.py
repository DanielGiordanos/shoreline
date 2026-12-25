"""n604 · Grid against the HIG: Typography, Writing, Charting data (round 5 of Grid's own pass)."""
import re
from core import *
from helpers import *
from grid_t600 import U600, SEED600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
# a week with no figure twice in "Admitted", and eight identical weeks of surgeries
MORE = """(function(){ var h=window.__fs['grid_reports/2026-10-12'].history; h.admitted=[28,30,null,33,27,null,30]; h.surgeries=[18,18,18,18,18,18,18]; })();"""


async def g604(br, hash='#trend/door-to-doctor/2026-10-12', vp=(1440, 900), touch=False, dark=False):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=dark, seed=False, touch=touch)
    await ctx.add_init_script(SEED600); await ctx.add_init_script(MORE)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash)
    await until(pg, "!!document.getElementById('rp-pill') && !document.getElementById('rp-pill').hidden", 8000)
    if hash: await until(pg, OPEN, 6000)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await until(pg, OPEN, 4000); await pg.wait_for_timeout(350)


async def text(pg, pct):
    await pg.evaluate("p=>{document.documentElement.style.fontSize=p?p+'%':''}", pct); await pg.wait_for_timeout(350)


@section(id='t604', title='n604 · Grid: Typography, Writing, Charting data (larger text keeps the report readable, the report button never cuts its text, recipients\' mistakes are shown in place, blank screens have a way on, the eight-week chart is labelled and described)',
         apps=['grid'], topics=['typography', 'writing', 'charts', 'hig'], engines=('chromium', 'webkit'))
async def s_t604(br):
    # ── Typography: sizes, weights, one typeface, no tightened tracking (Mac and iPhone) ──
    INV = """()=>{ const out={small:[],light:[],fam:new Set(),tight:[]};
      document.querySelectorAll('#rp *, #rp-pill *').forEach(e=>{ if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())) return; if(!e.getClientRects().length||e.classList.contains('rp-vh')) return;
        const c=getComputedStyle(e); if(parseFloat(c.fontSize)<11) out.small.push(e.textContent.trim().slice(0,20)); if(+c.fontWeight<400) out.light.push(e.textContent.trim().slice(0,20));
        out.fam.add(c.fontFamily.split(',')[0]); if(parseFloat(c.letterSpacing)<0) out.tight.push(e.tagName+':'+c.letterSpacing); });
      return [out.small, out.light, [...out.fam].length, out.tight]; }"""
    ctx, pg, errs = await g604(br, hash='#report/2026-10-12')
    a = await pg.evaluate(INV)
    ok('n604: in the report nothing is under 11 pt or lighter than Regular, there is one typeface, and no text is tightened (the heading and the big figures were, at -.01em and -.02em; SF keeps its own tracking, n229)', a == [[], [], 1, []], a)

    # ── Writing: buttons say what they do; the kicker and heading don't borrow the email's wording ──
    b = await pg.evaluate("[[...document.querySelectorAll('#rp .rp-acts button')].map(x=>x.textContent.trim()), document.querySelector('#rp .rp-k.acc').textContent, [...document.querySelectorAll('#rp h4')].map(h=>h.textContent)]")
    verbs = all(re.match(r'^(Open|Download|Mark|Undo) |^Print…?$', t) for t in b[0])   # n610 added Print; n617 its ellipsis
    ok('n604: every button in the report starts with what it does ("Download draft ER PDF"; it was "Draft PDF · ER"), the service block is headed "This week in", and the list is "Who gets the report"',
       verbs and 'Download draft ER PDF' in b[0] and b[1] == 'This week in' and 'Who gets the report' in b[2] and 'Who gets it' not in b[2], b)
    note = await pg.evaluate("(()=>{const h=[...document.querySelectorAll('#rp h4')].find(x=>x.textContent==='Last 8 weeks'); const n=h&&h.nextElementSibling; return n&&n.classList.contains('rp-note')?n.textContent:''})()")
    ok('n604: the report says what the shaded band in each trend tile is (the usual range over the seven weeks before)', 'usual range' in note and 'seven weeks' in note, note)

    # ── Writing: recipients' mistakes are shown where they are, and nothing is saved until they're fixed ──
    rows = "#rp-recip .rp-row"
    await pg.fill(f'{rows}:nth-of-type(1) [data-k=email]', 'bob@vca'); await pg.fill(f'{rows}:nth-of-type(2) [data-k=email]', 'ann@vca.com')
    await pg.click('[data-save="recip"]'); await pg.wait_for_timeout(400)
    r = await pg.evaluate("""(()=>{ const e=[...document.querySelectorAll('#rp-recip .rp-err')], i=document.querySelector('#rp-recip [data-k=email]');
      return {msgs:e.map(x=>x.textContent), roles:e.map(x=>x.getAttribute('role')), under:e.map(x=>x.previousElementSibling.classList.contains('rp-row')), invalid:i.getAttribute('aria-invalid'),
        tied:!!i.getAttribute('aria-describedby') && i.getAttribute('aria-describedby')===(e[0]||{}).id, focus:document.activeElement===i, saved:!!window.__fs['grid_config/recipients'], toast:!document.getElementById('rp-toast').hidden,
        mark:e[0]?getComputedStyle(e[0],'::before').width:null}; })()""")
    ok('n604: saving recipients with a mistyped email and a person with no service ticked marks each row in place ("Enter the full email address, like name@vca.com.", "Tick at least one service for ann@vca.com."), as alerts tied to the field, with the focus on the first one, and saves nothing (both were dropped without a word and the rest saved)',
       r['msgs'] == ['Enter the full email address, like name@vca.com.', 'Tick at least one service for ann@vca.com.'] and r['roles'] == ['alert', 'alert'] and all(r['under']) and r['invalid'] == 'true' and r['tied'] and r['focus'] and not r['saved'] and not r['toast'] and r['mark'] not in (None, 'auto', '0px'), r)
    await pg.fill(f'{rows}:nth-of-type(1) [data-k=email]', 'bob@vca.com'); await pg.wait_for_timeout(150)
    one = await pg.evaluate("[document.querySelectorAll('#rp-recip .rp-err').length, document.querySelector('#rp-recip [data-k=email]').getAttribute('aria-invalid')]")
    await pg.evaluate("document.querySelectorAll('#rp-recip .rp-row')[1].querySelector('[data-s=ICU]').click()"); await pg.wait_for_timeout(150)
    await pg.click('[data-save="recip"]'); await pg.wait_for_timeout(400)
    s = await pg.evaluate("[document.querySelectorAll('#rp-recip .rp-err').length, ((window.__fs['grid_config/recipients']||{}).list||[]).map(x=>x.email+':'+x.services.join('+')), document.getElementById('rp-toast').getAttribute('role')]")
    ok('n604: a row\'s message goes as soon as the row is edited, and once both are fixed the list saves with everyone on it', one == [1, None] and s[0] == 0 and s[1] == ['bob@vca.com:ER+ICU+Surgery', 'ann@vca.com:ICU'] and s[2] == 'status', (one, s))
    await ctx.close()

    # ── Writing: blank screens have a way on; a trend that isn't kept says so ──
    ctx, pg, errs = await g604(br, hash='#visits/2030-01-01/patients')
    x = await pg.evaluate("[document.querySelector('#rp h2').textContent, [...document.querySelectorAll('#rp .rp-b a')].map(a=>a.textContent.trim()+'|'+a.getAttribute('href'))]")
    await go(pg, '#visits/2026-10-12/left-before-seen')
    y = await pg.evaluate("[document.querySelector('#rp h2').textContent, [...document.querySelectorAll('#rp .rp-b a')].map(a=>a.textContent.trim()+'|'+a.getAttribute('href'))]")
    await go(pg, '#trend/nope/2026-10-12')
    z = await pg.evaluate("[document.querySelector('#rp h2').textContent, (document.querySelector('#rp .rp-h p')||{}).textContent||'', [...document.querySelectorAll('#rp .rp-b a')].map(a=>a.textContent.trim()+'|'+a.getAttribute('href'))]")
    ok('n604: "Report not found" offers "Open the latest report", "Not recorded yet" offers "The whole report", and a trend Grid doesn\'t keep says "No trend for this figure" with why and the way back (all three were a heading over an empty panel; the last said only "Not found")',
       x == ['Report not found', ['Open the latest report|#report/2026-10-12']] and y == ['Not recorded yet', ['The whole report|#report/2026-10-12']] and z[0] == 'No trend for this figure' and 'eight-week trend' in z[1] and z[2] == ['The whole report|#report/2026-10-12'], (x, y, z))
    await go(pg, '#visits/2026-10-12/doctor-3')
    t = await pg.evaluate("document.querySelector('#rp h2').textContent")
    ok('n604: a list with no title of its own never shows its link name in lower case', t[:1] == t[:1].upper() and t[:1].isalpha(), t)
    # a read that fails while a link opens
    await pg.evaluate("(()=>{ const d=firebase.firestore(); window.__n604c=d.collection; d.collection=function(){ throw {code:'unavailable'}; }; })()")
    await pg.evaluate("document.getElementById('rp').hidden || window.__rpClose()"); await pg.wait_for_timeout(200)
    await pg.evaluate("location.hash='#visits/2030-02-02/patients'"); await pg.wait_for_timeout(900)
    f = await pg.evaluate("[!document.getElementById('rp').hidden, (document.querySelector('#rp h2')||{}).textContent||'', (document.getElementById('rp-again')||{}).textContent||'', document.activeElement.id]")
    await pg.evaluate("firebase.firestore().collection=window.__n604c")
    if f[2]: await pg.click('#rp-again'); await pg.wait_for_timeout(600)
    f2 = await pg.evaluate("(document.querySelector('#rp h2')||{}).textContent||''")
    ok('n604: when the reports can\'t be read while a link opens, the panel says "Grid can’t read the reports yet" with Try again in focus, and Try again opens the link (the failure was never caught: nothing appeared)',
       f == [True, 'Grid can’t read the reports yet', 'Try again', 'rp-again'] and f2 == 'Report not found', (f, f2))
    src = open(os.path.join(BUILD, 'grid', 'reports.js'), encoding='utf-8').read() + open(os.path.join(BUILD, 'grid', 'index.html'), encoding='utf-8').read()
    words = [w for w in ('That didn’t work', 'Check your connection', 'could not reach', 'Still opening —') if w in src]
    ok('n604: errors name what failed ("The file didn’t download."), and Grid has one wording for the connection ("Check the connection, then …")', not words and 'The file didn’t download.' in src and 'Check the connection, then try again.' in src, words)
    await ctx.close()

    # ── Charting data: the eight-week chart is labelled, keyed and described ──
    ctx, pg, errs = await g604(br, vp=(390, 844), touch=True)
    c = await pg.evaluate("""(()=>{ const f=document.querySelector('#rp .rp-big'), s=f.querySelector('svg'), fs=e=>parseFloat(getComputedStyle(e).fontSize);
      return {fig:f.tagName, role:s.getAttribute('role'), hidden:s.getAttribute('aria-hidden'), label:s.getAttribute('aria-label')||'', ax:[...f.querySelectorAll('.rp-ax span')].map(x=>x.textContent),
        key:[...f.querySelectorAll('.rp-lg span')].map(x=>x.textContent), sizes:[...f.querySelectorAll('.rp-ax span,.rp-lg span')].map(fs), sw:[...f.querySelectorAll('.rp-lg .k')].map(k=>k.getBoundingClientRect().width>8)}; })()""")
    ok('n604: the eight-week chart shows its first and last week ("Aug 24", "Oct 12 · this week") and a key ("Usual range 14 min–18 min", "This week 24 min") in text of 11 pt or more (it was the tile\'s sparkline enlarged, with no labels)',
       c['fig'] == 'FIGURE' and c['ax'] == ['Aug 24', 'Oct 12 · this week'] and c['key'] == ['Usual range 14 min–18 min', 'This week 24 min'] and min(c['sizes'] or [0]) >= 11 and c['sw'] == [True, True], c)
    ok('n604: …and VoiceOver reads it as an image with what it says: the figure, this week\'s value, the usual range and that this week is outside it (it was hidden, with no description)',
       c['role'] == 'img' and c['hidden'] is None and all(w in c['label'] for w in ('Door to doctor', 'This week 24 minutes', 'Usual range 14 to 18 minutes', 'outside')), c['label'])
    await go(pg, '#trend/admitted/2026-10-12')
    g = await pg.evaluate("[document.querySelectorAll('#rp .rp-big polyline').length, document.querySelectorAll('#rp .rp-big circle').length, [...document.querySelectorAll('#rp .rp-tbl td:last-child')].filter(t=>/^—(No figure)?$/.test(t.textContent)).length]")
    ok('n604: a week with no figure breaks the line (two missing weeks: three pieces, and "—" in the table); the line used to run straight across them', g == [3, 1, 2], g)
    await go(pg, '#trend/surgeries/2026-10-12')
    fl = await pg.evaluate("[+document.querySelector('#rp .rp-big circle.dot').getAttribute('cy'), [...new Set(document.querySelector('#rp .rp-big polyline').getAttribute('points').split(' ').map(p=>p.split(',')[1]))]]")
    ok('n604: a figure that didn\'t change in eight weeks is drawn through the middle of its chart (it sat on the bottom edge)', fl == [60, ['60.0']], fl)
    await go(pg, '#report/2026-10-12')
    tiles = await pg.evaluate("[...document.querySelectorAll('#rp .rp-tt svg')].map(s=>s.getAttribute('aria-hidden')+'|'+s.getAttribute('role'))")
    ok('n604: the small charts in the report\'s tiles stay decoration beside their figure (the tile\'s text carries the value)', len(tiles) >= 2 and set(tiles) == {'true|null'}, tiles)

    # ── Typography: the Weekly report button never cuts its text ──
    await pg.evaluate("window.__rpClose()"); await pg.wait_for_timeout(300)
    PILL = """()=>{ const b=document.getElementById('rp-pill'), s=b.querySelector('span'), r=b.getBoundingClientRect(), c=getComputedStyle(s);
      return {text:b.innerText.replace(/\\s+/g,' ').trim(), cut:s.scrollWidth>s.clientWidth+1 || c.textOverflow==='ellipsis', size:parseFloat(c.fontSize), inside:r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight, h:Math.round(r.height)}; }"""
    p1 = await pg.evaluate(PILL)
    await text(pg, 235); p2 = await pg.evaluate(PILL); await text(pg, 0)
    ok('n604 (iPhone): the Weekly report button reads "Weekly report · Ready for review" in full (it was cut at "Ready for re…", and at larger sizes at "Weekly report · …"); at the largest text size it wraps inside the screen and stops growing at 20 pt',
       p1['text'] == 'Weekly report · Ready for review' and not p1['cut'] and p1['inside'] and p2['text'] == p1['text'] and not p2['cut'] and p2['inside'] and p2['size'] <= 20 and p2['h'] >= 44, (p1, p2))

    # ── Typography: at the largest text size the report is still mostly report ──
    await go(pg, '#report/2026-10-12'); await text(pg, 235)
    big = await pg.evaluate("""(()=>{ const sc=[document.getElementById('rp-in'), document.querySelector('#rp .rp-b')].find(e=>e.scrollHeight>e.clientHeight+4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      sc.scrollTop=700; const h=document.querySelector('#rp h2').getBoundingClientRect(), x=document.querySelector('#rp .rp-x').getBoundingClientRect(), top=document.elementFromPoint(x.left+x.width/2, x.top+x.height/2);
      const r=[h.bottom<=0, x.top>=0 && x.bottom<=80 && !!top && !!top.closest('.rp-x'), sc.scrollWidth-sc.clientWidth, Math.round(sc.clientHeight/innerHeight*100)]; sc.scrollTop=0; return r; })()""")
    ok('n604 (iPhone, largest text): the report\'s heading scrolls away with the report while Close stays at the top, the whole screen is the reading area, and nothing scrolls sideways (the fixed heading kept 44 % of the screen, and a long email address scrolled the panel sideways)',
       big[0] and big[1] and big[2] <= 0 and big[3] >= 95, big)
    seg = await pg.evaluate("(()=>{ const s=document.querySelector('#rp .rp-seg').getBoundingClientRect(); return [...document.querySelectorAll('#rp .rp-seg button,#rp .rp-acts .rp-btn,#rp .rp-row input,#rp .rp-row select')].filter(e=>e.scrollHeight>e.clientHeight+2 || e.getBoundingClientRect().right>innerWidth).length + (s.right>innerWidth?1:0) })()")
    ok('n604 (iPhone, largest text): no button, field or switch in the report cuts its text or runs off the screen', seg == 0, seg)
    await text(pg, 0)
    await go(pg, '#visits/2026-10-12/door-to-doctor'); await text(pg, 235)
    v = await pg.evaluate("""(()=>{ const r=document.querySelector('#rp .rp-rec'), n=r.querySelector('.nm').getBoundingClientRect(), l=r.querySelector('.vl').getBoundingClientRect(), sm=r.querySelector('.nm small');
      return [l.top>=n.bottom-1, Math.round(sm.getBoundingClientRect().height/parseFloat(getComputedStyle(sm).lineHeight||'0')||sm.getBoundingClientRect().height/(parseFloat(getComputedStyle(sm).fontSize)*1.45)), Math.round(n.width)]; })()""")
    ok('n604 (iPhone, largest text): a visit puts its value under its name, so its details read in two or three lines (the four columns left them eight lines, a word a line, in an 82 pt column)', v[0] and v[1] <= 3 and v[2] >= 220, v)
    await text(pg, 0)
    await ctx.close()

    # ── Typography: the gate's fields and button have room around their text at the largest size ──
    ctx, pg, errs = await new_page(br, user='null', vp=(390, 844), dark=False, seed=False, touch=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, "document.getElementById('gate').classList.contains('on')", 8000); await text(pg, 235)
    gt = await pg.evaluate("""(()=>{ const m=e=>{const r=e.getBoundingClientRect(), f=parseFloat(getComputedStyle(e).fontSize); return Math.round(r.height-f*1.2)};
      const c=document.querySelector('.gate-card').getBoundingClientRect(); return [m(document.getElementById('gate-go')), m(document.getElementById('gate-email')), c.top>=0, getComputedStyle(document.querySelector('.gate-card h1')).letterSpacing]; })()""")
    ok('n604 (iPhone, largest text): "Sign in" and the fields grow with their text (they kept 44 pt, 2 pt more than a line of the text), the card\'s top stays on the screen, and "Grid" isn\'t tightened',
       gt[0] >= 12 and gt[1] >= 12 and gt[2] and gt[3] in ('normal', '0px'), gt)
    await ctx.close()

    # ── Mac: the button keeps the week; nothing changed at the normal size ──
    ctx, pg, errs = await g604(br, hash='')
    m = await pg.evaluate("(()=>{ const b=document.getElementById('rp-pill'); return [b.innerText.replace(/\\s+/g,' ').trim(), Math.round(b.getBoundingClientRect().height), parseFloat(getComputedStyle(b).fontSize)] })()")
    await go(pg, '#report/2026-10-12')
    hts = await pg.evaluate("[...document.querySelectorAll('#rp .rp-acts .rp-btn, #rp .rp-form .rp-btn')].map(b=>Math.round(b.getBoundingClientRect().height)).concat([Math.round(document.querySelector('#rp .rp-seg button').getBoundingClientRect().height), Math.round(document.querySelector('#rp .rp-row input').getBoundingClientRect().height)])")
    ok('n604 (Mac): the Weekly report button still names the week ("Weekly report · Oct 12–18 · Ready for review") on one 36 pt line, and buttons and links (36), the service switch (30) and fields (38) keep their heights at the normal text size',
       m == ['Weekly report · Oct 12–18 · Ready for review', 36, 13] and set(hts[:-2]) == {36} and hts[-2:] == [30, 38], (m, hts))
    ok('n604: no page errors', not [e for e in errs if 'unavailable' not in str(e)], errs[:3])
    await ctx.close()
