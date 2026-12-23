"""SGVP — the n550 build's own checks (Dec 16 2026): the curriculum's printed version (L1 · Classic ledger) and LIU removed.
Daniel: "Update the actual Shoreline Curriculum and remove LIU alltogether" (print style L1 · Classic; LIU out everywhere
in SGVP). Before: the curriculum printed as the page itself restyled (n549), and LIU students sat in Internal Medicine and
Emergency cells, the legend, Ask and the profiles' rotation timelines."""
import re
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
SLUGS = ['alexa-vander-ploeg', 'benjamin-kerns', 'jordan-hanson', 'kristi-wenger', 'marissa-peck', 'rachel-eberle', 'sarah-herron']
NOLIU = r"""(()=>{const t=document.body.innerText; const c=[...document.querySelectorAll('.cell-initials,[data-init]')].filter(x=>/LIU/.test((x.dataset.init||'')+x.textContent+(x.title||''))).length;
  return {text:/\bLIU\b|Long Island|Caroline Smith|Madison Graham|Aysha Trout/.test(t), cells:c, liu:(window.PVX_LIU||[]).length,
    map:typeof INTERN_MAP!=='undefined'&&('LIU' in INTERN_MAP), data:(typeof PVX_CURR!=='undefined'?JSON.stringify(PVX_CURR.gridByDate):'').indexOf('LIU')}; })()"""
CLEAN = {'text': False, 'cells': 0, 'liu': 0, 'map': False, 'data': -1}
SAVE_LIU = """(async()=>{ await firebase.firestore().collection('curriculum').doc('grid').set({gridByDate:{im:{'2026-10-19':'LIU|SH','2027-03-15':'LIU'}, em1:{'2027-01-04':'LIU|MP'}}}, {merge:true});
  await new Promise(r=>setTimeout(r,700)); })()"""


async def page(br, path, user=INTERN, dark=True):
    ctx, pg, errs = await new_page(br, user=user, dark=dark)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


async def printing(pg):
    await pg.evaluate("window.dispatchEvent(new Event('beforeprint'))")
    await pg.emulate_media(media='print'); await pg.wait_for_timeout(300)


@section(id='s550', title='n550 · SGVP · the curriculum prints as a ledger (L1 · Classic); LIU is out of the curriculum',
         apps=['sgvp'], topics=['printing', 'behaviour'], engines=('chromium', 'webkit'))
async def s_s550(br):
    errs = []
    # 1. LIU: gone from the Overview, every curriculum (Entire class) and every profile's rotation timeline
    bad = []
    for path in ['sgvp/'] + [f'sgvp/interns/{s}/curriculum/' for s in SLUGS] + [f'sgvp/interns/{s}/' for s in SLUGS]:
        ctx, pg, e = await page(br, path, user=ADMIN)
        await pg.evaluate("(document.getElementById('btnAllCurr')||{click(){}}).click()"); await pg.wait_for_timeout(300)
        r = await pg.evaluate(NOLIU)
        if r != CLEAN: bad.append((path, r))
        errs += e; await ctx.close()
    ok('LIU · no LIU cell, student, legend entry or text on the Overview, the 7 curricula and the 7 profiles', not bad, bad)
    # …and an LIU entry still in the saved grid is dropped as the page reads it (the other people in that cell stay)
    ctx, pg, e = await page(br, 'sgvp/', user=ADMIN)
    sh0 = await pg.evaluate("document.querySelectorAll('#currTbody .cell-initials[data-init=SH]').length")
    await pg.evaluate(SAVE_LIU)
    r = await pg.evaluate(NOLIU); sh1 = await pg.evaluate("document.querySelectorAll('#currTbody .cell-initials[data-init=SH]').length")
    ok('LIU · a saved “LIU|SH” cell shows SH only; saved LIU cells show nothing', r['cells'] == 0 and not r['text'] and sh1 >= sh0, (r, sh0, sh1))
    ask = await pg.evaluate("(async()=>{const i=document.getElementById('pvxAskIn'); if(!i) return null; i.value='What is LIU?'; i.dispatchEvent(new Event('input',{bubbles:true})); i.form.requestSubmit(); await new Promise(r=>setTimeout(r,300)); return document.getElementById('pvxAskOut').textContent; })()")
    ok('LIU · Ask no longer explains LIU', ask is not None and 'Long Island' not in ask and 'LIU is' not in ask, ask)
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/interns/sarah-herron/', user=ADMIN)
    await pg.evaluate(SAVE_LIU)
    ok('LIU · a profile’s rotation timeline drops a saved LIU entry too', (await pg.evaluate(NOLIU))['text'] is False)
    errs += e; await ctx.close()

    # 2. Printing: the ledger, built from the page at print time
    for path, title, hl in (('sgvp/', 'Graduate Veterinarian Program', False), ('sgvp/interns/kristi-wenger/curriculum/', 'Kristi Wenger', True)):
        ctx, pg, e = await page(br, path)
        await printing(pg)
        r = await pg.evaluate("""(()=>{const p=document.getElementById('pvxPrint'); if(!p) return null; const vis=e=>!!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0;
          const cols=[...document.querySelectorAll('#currTable thead th')].length-1, rows=[...document.querySelectorAll('#currTbody tr')].filter(t=>t.querySelector('.svc-name')).length;
          const others=[...document.body.children].filter(x=>x!==p&&vis(x)).map(x=>x.id||x.className||x.tagName);
          const cur=p.querySelector('thead th.is-cur .n'), pl=[...p.querySelectorAll('.pill')];
          return {pp:document.documentElement.classList.contains('pvx-pp'), shown:vis(p), others, h1:p.querySelector('h1').textContent, eb:p.querySelector('.pp-eb').textContent,
            printed:/Printed /.test(p.querySelector('.pp-meta').textContent), cols:p.querySelectorAll('thead th').length-1, want:cols, rows:p.querySelectorAll('.pp-led tbody tr').length, wantRows:rows,
            cur:cur?[cur.textContent,getComputedStyle(cur).backgroundColor,getComputedStyle(cur).color]:null, pills:pl.length, dim:pl.filter(x=>x.classList.contains('dim')).length,
            mine:pl.filter(x=>!x.classList.contains('dim')).map(x=>x.textContent).filter((v,i,a)=>a.indexOf(v)===i), legend:p.querySelectorAll('.pp-leg span').length,
            liu:/LIU/.test(p.textContent), p2:!!p.querySelector('.pp-p2 h2'), sub:p.querySelector('.pp-sub').textContent}; })()""")
        ok(f'Printing · {path}: printed, only the ledger shows (nothing else on the page)', r and r['pp'] and r['shown'] and r['others'] == [], r and (r['pp'], r['shown'], r['others']))
        ok(f'Printing · {path}: heading — VCA Shoreline · 2026 – 2027 internship curriculum, “{title}”, the date printed', r['h1'] == title and r['eb'] == 'VCA Shoreline · 2026 – 2027 internship curriculum' and r['printed'], r)
        ok(f'Printing · {path}: every block and every service from the page ({r["want"]} × {r["wantRows"]}), the current block in a navy pill', r['cols'] == r['want'] >= 10 and r['rows'] == r['wantRows'] >= 7
           and r['cur'] and r['cur'][0].startswith('Block') and r['cur'][1] == 'rgb(14, 46, 94)' and r['cur'][2] == 'rgb(255, 255, 255)', r)
        if hl:
            ok(f'Printing · {path}: My curriculum prints Kristi’s own rotations (as on screen)', r['mine'] == ['KW'] and r['pills'] >= 8 and 'own rotations highlighted' in r['sub'], (r['mine'], r['pills'], r['sub']))
            await pg.emulate_media(media='screen'); await pg.evaluate("document.getElementById('btnAllCurr').click()"); await pg.wait_for_timeout(400); await printing(pg)
            ec = await pg.evaluate("[document.querySelector('#pvxPrint .pp-sub').textContent, document.querySelectorAll('#pvxPrint .pill').length, document.querySelectorAll('#pvxPrint .pill.dim').length]")
            ok(f'Printing · {path}: Entire class prints the whole class in colour', 'entire class' in ec[0] and ec[1] > 40 and ec[2] == 0, ec)
        else:
            ok(f'Printing · {path}: the whole class in colour, the initials legend, no LIU', r['dim'] == 0 and r['pills'] > 40 and r['legend'] >= 8 and not r['liu'] and 'entire class' in r['sub'], r)
        if ENGINE == 'chromium':
            pdf = await pg.pdf(format='Letter', print_background=True, prefer_css_page_size=True)
            pages = len(re.findall(rb'/Type\s*/Page[^s]', pdf))
            ok(f'Printing · {path}: a real PDF — the plan on page 1{", holidays and time off on page 2" if r["p2"] else ""}', pages == (2 if r['p2'] else 1), (pages, r['p2']))
        await pg.emulate_media(media='screen'); await pg.evaluate("window.dispatchEvent(new Event('afterprint'))"); await pg.wait_for_timeout(200)
        ok(f'Printing · {path}: after printing, the page is as it was (dark, the ledger hidden)', await pg.evaluate("document.body.classList.contains('dark') && getComputedStyle(document.getElementById('pvxPrint')).display==='none'"))
        errs += e; await ctx.close()
    # filters follow onto paper
    ctx, pg, e = await page(br, 'sgvp/')
    await pg.evaluate("(document.querySelector('#currProgChips [data-f=current]')||{click(){}}).click()"); await pg.wait_for_timeout(300)
    await printing(pg)
    sub = await pg.evaluate("document.querySelector('#pvxPrint .pp-sub').textContent")
    ok('Printing · a filter shows on paper (“Showing: …”)', 'Showing:' in sub, sub)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
