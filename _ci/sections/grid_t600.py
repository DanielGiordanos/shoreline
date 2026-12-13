"""n600 · Grid against the HIG: Design principles, Accessibility, App icons (round 1 of Grid's own pass)."""
import json, struct
from core import *
from helpers import *

U600 = '{"uid":"u-d","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
# a synthetic week for the Reports panel: pet first names and visit IDs only, no owner anywhere
W600 = {"week_id": "2026-10-12", "status": "ready", "labels": {"short": "Oct 12–18", "long": "Week of Oct 12–18, 2026"},
        "verdict": "A steady week, with longer waits on Saturday.", "flag_line": ["Door to doctor", "was above its usual range."], "flags": ["door-to-doctor"],
        "services": {"ER": {"name": "Emergency & Critical Care", "stats": [["142", "Patients seen", 0], ["24 min", "Door to doctor", 1], ["3h 10m", "ER visit length", 0], ["31", "Admitted", 0]]}},
        "looks": [["p1", "Saturday", "door to doctor reached 41 min at 6 PM."]],
        "history": {"weeks": ["Aug 24", "Aug 31", "Sep 7", "Sep 14", "Sep 21", "Sep 28", "Oct 5", "Oct 12"], "this": [142, 24, 190, None, 31, 18, 0.8, 22],
                    "patients": [130, 128, 140, 136, 133, 139, 141], "door-to-doctor": [15, 17, 16, 18, 14, 16, 17]},
        "acts": [], "missing": ["Left before seen"],
        "drill": {"door-to-doctor": [{"pet": "Biscuit", "species": "Canine", "code": "V-1001", "when": "2026-10-17T22:10:00Z", "tri": "P2", "value": "41 min", "sub": "door to doctor"},
                                     {"pet": "Juniper", "species": "Feline", "code": "V-1002", "when": "2026-10-17T20:00:00Z", "tri": "P4", "value": "35 min", "sub": "door to doctor"}]}}
SEED600 = "(function(){var s=%s; for (var k in s) window.__fs[k]=s[k];})();" % json.dumps({"grid_reports/2026-10-12": W600})

CR = """(el)=>{ function rgb(s){return (s.match(/[\\d.]+/g)||[0,0,0,0]).map(Number);}
  function lum(c){const a=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2];}
  let bg=null; for(let e=el;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor); if(c.length<4)c[3]=1; if(c[3]>0){bg=c;break;}}
  const fg=rgb(getComputedStyle(el).color), x=lum(fg), y=lum(bg); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }"""
CTLS = """(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length && getComputedStyle(e).visibility!=='hidden')
  .map(e=>{const r=e.getBoundingClientRect(); return [(e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,24), Math.round(r.width), Math.round(r.height)]})"""


async def g600(br, vp=(1440, 900), touch=False, dark=True, hash='', engine=True):
    ctx, pg, errs = await new_page(br, user=U600, vp=vp, dark=dark, seed=False, touch=touch)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + hash)
    if engine: await until(pg, "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'", 90000)
    await until(pg, "!!document.getElementById('rp-pill') && !document.getElementById('rp-pill').hidden", 8000)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


@section(id='t600', title='n600 · Grid: Design principles, Accessibility, App icons (its own icon, 44 pt on touch, contrast, messages, the report panel holds focus, rem text)',
         apps=['grid'], topics=['accessibility', 'icons', 'hig'], engines=('chromium', 'webkit'))
async def s_t600(br):
    # ── App icons: Grid's own icon, touch icon and manifest ──
    G = os.path.join(BUILD, 'grid')
    def png(name):
        p = os.path.join(G, name)
        if not os.path.exists(p): return None
        b = open(p, 'rb').read(); w, h = struct.unpack('>II', b[16:24]); return w, h, b[25]   # colour type 2 = RGB, no alpha
    sizes = {n: png(n) for n in ['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']}
    ok('n600: Grid has its own icons at 180, 192 and 512 px (and a maskable 512), square and opaque',
       sizes['icon-180.png'] == (180, 180, 2) and sizes['icon-192.png'] == (192, 192, 2) and sizes['icon-512.png'] == (512, 512, 2) and sizes['icon-maskable-512.png'] == (512, 512, 2), sizes)
    mf = os.path.join(G, 'manifest.webmanifest'); m = json.load(open(mf)) if os.path.exists(mf) else {}
    ok('n600: the manifest names Grid, opens /grid/ and stays in it, with the three icons',
       m.get('short_name') == 'Grid' and m.get('start_url') == '/grid/' and m.get('scope') == '/grid/' and m.get('display') == 'standalone'
       and {i.get('src') for i in m.get('icons', [])} == {'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'}, m)

    ctx, pg, errs = await g600(br)
    head = await pg.evaluate("""async()=>{ const q=s=>document.querySelector(s); const out={};
      for (const [k,s] of [['icon','link[rel=icon]'],['touch','link[rel=apple-touch-icon]'],['manifest','link[rel=manifest]']]) {
        const l=q(s); out[k]=l?(await fetch(l.href)).status+' '+l.getAttribute('href').split('?')[0]:null; }
      out.title=(q('meta[name=apple-mobile-web-app-title]')||{}).content||null; return out; }""")
    ok('n600: the tab icon, touch icon and manifest are linked and load; the Home Screen title is "Grid"',
       head == {'icon': '200 icon-192.png', 'touch': '200 icon-180.png', 'manifest': '200 manifest.webmanifest', 'title': 'Grid'}, head)

    # ── the report panel keeps the focus, the sheet is inert, closing returns the focus ──
    await pg.focus('#rp-pill'); await pg.keyboard.press('Enter')
    await until(pg, "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')", 4000); await pg.wait_for_timeout(300)
    where = []
    for i in range(45):
        await pg.keyboard.press('Tab'); where.append(await pg.evaluate("!!document.activeElement.closest('#rp')"))
    for i in range(5):
        await pg.keyboard.press('Shift+Tab'); where.append(await pg.evaluate("!!document.activeElement.closest('#rp')"))
    inert = await pg.evaluate("document.querySelector('main.stage').inert===true")
    ok('n600: Tab and Shift-Tab stay inside the weekly report while it is open, and the sheet behind is inert', all(where) and inert, (where.count(False), inert))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    back = await pg.evaluate("[document.activeElement.id, document.querySelector('main.stage').inert]")
    ok('n600: closing the report puts the focus back on the Weekly report button and the sheet is usable again', back == ['rp-pill', False], back)

    # ── messages: an error stays until Close; a success stays at least 4 s ──
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, "!document.getElementById('rp').hidden", 4000); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelectorAll('#rp-recip [data-k=email]').forEach(i=>i.value='')")
    await pg.click('[data-save="recip"]'); await pg.wait_for_timeout(5200)
    e = await pg.evaluate("(()=>{const t=document.getElementById('rp-toast');const c=t.querySelector('button');return [!t.hidden, t.getAttribute('role'), !!c && c.getClientRects().length>0]})()")
    ok('n600: an error message ("Add at least one email…") is an alert that is still there after 5 s, with Close', e == [True, 'alert', True], e)
    if e[2]: await pg.click('#rp-toast button'); await pg.wait_for_timeout(200)
    gone = await pg.evaluate("document.getElementById('rp-toast').hidden")
    ok('n600: Close takes the error away', gone, gone)
    await pg.click('[data-save="commit"]'); await pg.wait_for_timeout(3800)
    s = await pg.evaluate("(()=>{const t=document.getElementById('rp-toast');return [!t.hidden, t.getAttribute('role')]})()")
    await pg.wait_for_timeout(2600)
    s2 = await pg.evaluate("document.getElementById('rp-toast').hidden")
    ok('n600: a success ("Saved…") is a status, still there at 3.8 s (it left at 3.6 s) and gone by 6.4 s', s == [True, 'status'] and s2, (s, s2))

    # ── contrast ──
    c = await pg.evaluate("el=>(" + CR + ")(el)", await pg.query_selector('#rp [data-act=review]'))
    ok('n600: Mark reviewed reads at 4.5 : 1 or more (white on its green was 4.4)', c >= 4.5, round(c, 2))

    # ── text follows the person's text size (rem) ──
    a = await pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#rp h2')).fontSize)")
    await pg.evaluate("document.documentElement.style.fontSize='150%'"); await pg.wait_for_timeout(200)
    b = await pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#rp h2')).fontSize)")
    nb = await pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#rp .rp-k')).fontSize)")
    ok('n600: the report follows the text size: at 150 % its title is 1.5× and its smallest text 16.5 pt (it stayed 18 and 11)', abs(b - a * 1.5) < .6 and nb >= 16, (a, b, nb))
    ok('n600: no page errors (Mac)', not errs, errs[:2])
    await ctx.close()

    # ── 44 pt on touch (iPhone), the badge contrast in the visits list ──
    ctx, pg, errs = await g600(br, vp=(390, 844), touch=True, dark=False)
    pill = await pg.evaluate(CTLS, '#rp-pill')
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, "!document.getElementById('rp').hidden && !!document.querySelector('#rp .rp-seg')", 4000); await pg.wait_for_timeout(300)
    small = [x for x in await pg.evaluate(CTLS, '#rp button, #rp a.rp-btn, #rp a.rp-flag, #rp .rp-weeks a, #rp input:not([type=checkbox]), #rp select, #rp label.rp-chk') if x[2] < 44]
    small += [x for x in pill if x[2] < 44]
    xw = await pg.evaluate(CTLS, '#rp .rp-x')
    ok('n600: on an iPhone every control in the weekly report and the Weekly report button is 44 pt tall or more, Close 44 × 44', not small and xw and xw[0][1] >= 44, (small[:8], xw))
    await pg.evaluate("location.hash='#visits/2026-10-12/door-to-doctor'"); await until(pg, "!!document.querySelector('#rp .rp-rec .tri.p2')", 4000); await pg.wait_for_timeout(200)
    vs = [x for x in await pg.evaluate(CTLS, '#rp a.rp-btn, #rp .rp-x') if x[2] < 44]
    p2 = await pg.evaluate("el=>(" + CR + ")(el)", await pg.query_selector('#rp .tri.p2'))
    nt = await pg.evaluate("el=>(" + CR + ")(el)", await pg.query_selector('#rp .rp-rec .tri:not(.p1):not(.p2):not(.p3):not(:empty)'))
    ok('n600: the visits list: controls 44 pt on touch, the P2 badge 4.5 : 1 or more (white on amber was 3.1), a badge with no level too',
       not vs and p2 >= 4.5 and nt >= 4.5, (vs, round(p2, 2), round(nt, 2)))
    ok('n600: no page errors (iPhone)', not errs, errs[:2])
    await ctx.close()

    # ── the gate: "Sign in with another account" is 44 pt on touch ──
    ctx, pg, errs = await new_page(br, user='{"uid":"u-o","email":"resident.a@vca.com","displayName":"Resident A"}', vp=(390, 844), seed=False, touch=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, "document.getElementById('gate').classList.contains('on') && !document.getElementById('gate-out').hidden", 6000)
    g = await pg.evaluate(CTLS, '#gate-out')
    eng = await pg.evaluate("performance.getEntriesByType('resource').filter(r=>/engine\\.part|gridcraft_web/.test(r.name)).length")
    ok('n600: the gate still keeps other accounts out (no engine fetched), and its "Sign in with another account" is 44 pt on touch (it was 21–24)',
       g and g[0][2] >= 44 and eng == 0, (g, eng))
    await ctx.close()
