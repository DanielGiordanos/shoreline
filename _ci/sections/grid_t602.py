"""n602 · Grid against the HIG: Icons, Layout, Materials (round 3 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600, g600

OPEN = "!document.getElementById('rp').hidden && !!document.querySelector('#rp h2')"
TYPED = """()=>{ const out=[], w=document.createTreeWalker(document.getElementById('rp'),NodeFilter.SHOW_TEXT); let n;
  while(n=w.nextNode()){ if(!n.parentElement.getClientRects().length) continue; const m=n.textContent.match(/[×✕✖●•◆▲►▸]/g); if(m) out.push(n.textContent.trim().slice(0,30)); }
  return out; }"""
WORST = """()=>{ const p=document.getElementById('rp'), R=p.getBoundingClientRect(); let worst=0;
  p.querySelectorAll('*').forEach(e=>{ const r=e.getBoundingClientRect(); if(r.width) worst=Math.max(worst, r.right-R.right, R.left-r.left); });
  const b=p.querySelector('.rp-b'); return [Math.round(worst), b ? b.scrollWidth-b.clientWidth : 0]; }"""
EDGES = """()=>{ const R=document.getElementById('rp').getBoundingClientRect();
  return [Math.round(R.top), Math.round(innerWidth-R.right), Math.round(innerHeight-R.bottom), getComputedStyle(document.getElementById('rp')).borderTopLeftRadius]; }"""
MAT = """()=>{ const f=e=>{ const c=getComputedStyle(e); return [c.backgroundColor, c.backdropFilter||c.webkitBackdropFilter||'none']; };
  const s=getComputedStyle(document.getElementById('rp-scrim'));
  return {pill:f(document.getElementById('rp-pill')), toast:f(document.getElementById('rp-toast')), scrim:[s.backgroundColor, s.backdropFilter||s.webkitBackdropFilter||'none']}; }"""
PILL = """()=>{ const b=document.getElementById('rp-pill').getBoundingClientRect(), s=document.querySelector('#rp-pill span').getBoundingClientRect();
  return [Math.round(b.top), Math.round(b.bottom), Math.round(s.top), Math.round(s.bottom)]; }"""


async def report(pg):
    await pg.evaluate("location.hash='#report/2026-10-12'"); await until(pg, OPEN, 4000); await pg.wait_for_timeout(400)


def glass(v, solid=False):
    bg, f = v
    if solid: return 'blur' not in f and bg.replace(' ', '') in ('rgb(255,255,255)', 'rgb(23,36,64)')
    return 'blur(12px)' in f and bg.replace(' ', '').endswith(',0.86)')


@section(id='t602', title='n602 · Grid: Icons, Layout, Materials (drawn Close and warning glyphs, rows that wrap at large text, the floating drawer, the glass on the report button and messages)',
         apps=['grid'], topics=['icons', 'layout', 'materials', 'hig'], engines=('chromium', 'webkit'))
async def s_t602(br):
    # ── Mac, dark: icons, the floating drawer, the glass ──
    ctx, pg, errs = await g600(br, dark=True)
    m0 = await pg.evaluate(MAT)
    ok('n602: the Weekly report button wears the suite\'s glass (.86, blur 12)', glass(m0['pill']), m0['pill'])
    await report(pg)
    x = await pg.evaluate("(()=>{const b=document.querySelector('#rp .rp-x'),s=b.querySelector('svg');return [b.textContent.trim(), b.getAttribute('aria-label'), !!s && s.getAttribute('aria-hidden')==='true', s?Math.round(s.getBoundingClientRect().width):0]})()")
    ok('n602: Close is a drawn glyph (no typed ×), named "Close", hidden from VoiceOver', x[0] == '' and x[1] == 'Close' and x[2] and x[3] >= 16, x)
    typed = await pg.evaluate(TYPED)
    ok('n602: no typed characters stand in for icons in the weekly report (×, ●…)', typed == [], typed)
    fl = await pg.evaluate("(()=>{const a=document.querySelector('.rp-tt.un');if(!a)return null;const w=a.querySelector('.rp-warn');return [a.textContent.indexOf('Outside the usual range')===0, !!w && w.getAttribute('aria-hidden')==='true', !!w && w.getBoundingClientRect().width>0]})()")
    ok('n602: a tile outside its usual range shows the warning glyph and its name says "Outside the usual range"', fl == [True, True, True], fl)
    ed = await pg.evaluate(EDGES)
    ok('n602: on Mac the report drawer floats 12 pt from the window\'s edges with 20 pt corners', ed == [12, 12, 12, '20px'], ed)
    m1 = await pg.evaluate(MAT)
    ok('n602: the scrim behind the report dims at the suite\'s one strength (.42) and doesn\'t blur', m1['scrim'][0].replace(' ', '') == 'rgba(8,14,26,0.42)' and 'blur' not in m1['scrim'][1], m1['scrim'])
    await pg.evaluate("document.querySelectorAll('#rp-recip [data-k=email]').forEach(i=>i.value='')")
    await pg.click('[data-save="recip"]'); await until(pg, "!document.getElementById('rp-toast').hidden", 4000); await pg.wait_for_timeout(300)
    t = await pg.evaluate("(()=>{const c=getComputedStyle(document.getElementById('rp-toast'),'::before');return [c.content, (c.maskImage||c.webkitMaskImage||'').indexOf('svg')>0]})()")
    m2 = await pg.evaluate(MAT)
    ok('n602: an error message leads with the warning glyph, not only a red edge', t[1] and t[0] not in ('none', 'normal'), t)
    ok('n602: messages wear the suite\'s glass (no inverted ink block)', glass(m2['toast']), m2['toast'])
    tr = await pg.evaluate("(()=>{const a=document.getElementById('rp').getBoundingClientRect(),t=document.getElementById('rp-toast').getBoundingClientRect();return [Math.round(a.left),Math.round(a.right),Math.round(t.left),Math.round(t.right)]})()")
    ok('n602: while the drawer is open, the message sits over the drawer\'s column, not across its edge', tr[2] >= tr[0] and tr[3] <= tr[1], tr)
    ok('n602: no page errors (Mac)', not errs, errs[:2])
    await ctx.close()

    # ── iPad portrait: the drawer floats; iPhone: full screen ──
    ctx, pg, errs = await g600(br, vp=(820, 1180), touch=True, dark=False)
    await report(pg); ed = await pg.evaluate(EDGES)
    ok('n602: on iPad the report drawer floats 12 pt from the edges too', ed == [12, 12, 12, '20px'], ed)
    await ctx.close()

    ctx, pg, errs = await g600(br, vp=(390, 844), touch=True, dark=False)
    await report(pg); ed = await pg.evaluate(EDGES)
    ok('n602: on iPhone the report stays a full-screen sheet', ed == [0, 0, 0, '0px'], ed)
    await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(400)
    wv = await pg.evaluate(WORST)
    ok('n602: at 200 % text on iPhone nothing in the report runs past its edge (subscriber rows wrap)', wv[0] <= 1 and wv[1] <= 1, wv)
    ok('n602: no page errors (iPhone)', not errs, errs[:2])
    await ctx.close()

    # ── the report button grows with its text ──
    ctx, pg, errs = await g600(br, dark=False)
    await pg.evaluate("document.documentElement.style.fontSize='300%'"); await pg.wait_for_timeout(400)
    pb = await pg.evaluate(PILL)
    ok('n602: at the largest text size the Weekly report button grows to hold its label', pb[2] >= pb[0] and pb[3] <= pb[1], pb)
    await ctx.close()

    # ── solid glass: Increase Contrast, Reduce Transparency (Chromium) and a slow device ──
    ctx, pg, errs = await g600(br, dark=True)
    await pg.emulate_media(contrast='more'); await pg.wait_for_timeout(300)
    m = await pg.evaluate(MAT)
    ok('n602: with Increase Contrast the report button is solid', glass(m['pill'], solid=True), m['pill'])
    if br.browser_type.name == 'chromium':
        await pg.emulate_media(contrast='no-preference')
        cdp = await ctx.new_cdp_session(pg)
        await cdp.send('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-transparency', 'value': 'reduce'}]}); await pg.wait_for_timeout(300)
        m = await pg.evaluate(MAT)
        ok('n602: with Reduce Transparency the report button is solid', glass(m['pill'], solid=True), m['pill'])
    await ctx.close()
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600); await ctx.add_init_script("try{localStorage.setItem('anesia:v1:blur','0')}catch(e){}")
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/'); await until(pg, "(document.getElementById('grid-live')||{}).textContent==='Grid is open.'", 90000)
    await until(pg, "!!document.getElementById('rp-pill') && !document.getElementById('rp-pill').hidden", 8000); await pg.wait_for_timeout(300)
    m = await pg.evaluate(MAT); nb = await pg.evaluate("document.documentElement.classList.contains('pvx-noblur')")
    ok('n602: on a device the suite found too slow for blur (shared setting), Grid\'s glass is solid too', nb and glass(m['pill'], solid=True), (nb, m['pill']))
    await ctx.close()
