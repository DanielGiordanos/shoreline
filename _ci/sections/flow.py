"""Flow — the patient board, Rounds and the shared shell."""
from core import *
from helpers import *


@section(id='n184', title='n184: Flow follows the HIG Layout page',
         apps=['flow', 'topbar'], topics=['layout'])
async def s_n184(br):
    FU = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
    async def flow_page(vp, touch=False, ua=None, extra=None, dark=True):
        kw = dict(viewport={'width': vp[0], 'height': vp[1]}, timezone_id='America/Los_Angeles', locale='en-US', color_scheme='dark' if dark else 'light')
        if touch: kw.update(has_touch=True, is_mobile=True)
        if ua: kw['user_agent'] = ua
        c = await br.new_context(**kw)
        if not dark: await c.add_cookies([{'name': 'pvx_theme', 'value': 'light', 'url': f'http://127.0.0.1:{PORT}/'}])
        await c.add_init_script(INIT.replace('@@USER@@', FU).replace('@@SEED@@', SEED)); await c.add_init_script(FAKE); await c.add_init_script(WRAP)
        if extra: await c.add_init_script(extra)
        p = await c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x)))
        async def route(r):
            u = r.request.url
            if u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
            elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
            else: await r.fulfill(status=204, body='')
        await p.route('**/*', route)
        await p.goto(f'http://127.0.0.1:{PORT}/'); await p.wait_for_selector('#subnavFlow .switcher.pvx-sw', state='attached'); await p.wait_for_timeout(2200)
        return c, p, e
    newerr = lambda e: [x for x in e if 'cb is not a function' not in x and 'collectionGroup' not in x]   # both come from the fake Firestore (n183 has them too)
    ctx, pg, errs = await flow_page((1440, 900))
    m = await pg.evaluate("(document.querySelector('meta[name=viewport]')||{}).content")
    ok('n184: viewport-fit=cover, so the safe-area insets apply', 'viewport-fit=cover' in m, m)
    bp = await pg.evaluate("""(()=>{const out=new Set();const walk=rs=>{for(const r of rs){if(r.media&&r.conditionText!==undefined&&/width/.test(r.conditionText))(r.conditionText.match(/(?:max|min)-width:\\s*\\d+px/g)||[]).forEach(x=>out.add(x.replace(/\\s/g,'')));if(r.cssRules)walk(r.cssRules)}};for(const s of document.styleSheets){try{walk(s.cssRules)}catch(e){}}return [...out]})()""")
    allowed = {f'max-width:{n}px' for n in (420, 700, 820, 1024, 1180, 1400, 1699)} | {f'min-width:{n}px' for n in (701, 1025, 1700)}
    topbar = {'max-width:1120px', 'max-width:1280px', 'max-width:1100px', 'min-width:761px', 'min-width:1101px', 'max-width:760px'}
    odd = sorted(set(bp) - allowed - topbar)
    ok('n184: width breakpoints are one set of size classes (420 / 700 / 820 / 1024 / 1180 / 1400 / 1700; the shared top bar keeps its own)', not odd, odd)
    px = await pg.evaluate("""(()=>{let n=0,ex=[];const TB=/topnav|nav-item|nav-center|nav-right|logout|pvx-word|pvx-powered|pvx-lockup|brandwrap|cobrand|theme-toggle|exit-arrow|door-glyph/;const walk=rs=>{for(const r of rs){if(r.style&&!TB.test(r.selectorText||'')){const f=r.style.getPropertyValue('font-size');if(/^\\d+(\\.\\d+)?px$/.test(f)){n++;ex.push(r.selectorText+' '+f)}}if(r.cssRules)walk(r.cssRules)}};for(const s of document.styleSheets){try{walk(s.cssRules)}catch(e){}}return [n,ex.slice(0,5)]})()""")
    ok('n184: no Flow text is sized in px any more (rem: the browser or system text size applies)', px[0] == 0, px)
    f1 = await pg.evaluate("[getComputedStyle(document.querySelector('.command-kpi__label')).fontSize, getComputedStyle(document.querySelector('.topnav .nav-item')).fontSize, getComputedStyle(document.querySelector('#switcher .seg')).fontSize]")
    await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(400)
    f2 = await pg.evaluate("[getComputedStyle(document.querySelector('.command-kpi__label')).fontSize, getComputedStyle(document.querySelector('.topnav .nav-item')).fontSize, getComputedStyle(document.querySelector('#switcher .seg')).fontSize, document.documentElement.scrollWidth>innerWidth+1, document.documentElement.classList.contains('pvx-text-l')]")
    ok('n184: at the default size text is exactly as before (card label 11 px, view 13 px)', f1[0] == '11px' and f1[2] == '13px', f1)
    ok('n184: at 200 % text Flow’s text doubles; the shared top bar stays as it is (like an iOS tab bar); no sideways scroll', f2[0] == '22px' and f2[2] == '26px' and f2[1] == f1[1] and not f2[3] and f2[4], [f1, f2])
    await pg.evaluate("document.documentElement.style.fontSize=''"); await pg.wait_for_timeout(300)
    # the + is a toolbar button in the sub-nav; its menu drops down from it
    fb = await pg.evaluate("(()=>{const b=document.querySelector('#fabAdd');const r=b.getBoundingClientRect();return {par:b.parentElement.id,pos:getComputedStyle(b).position,top:r.top,h:r.height,next:b.nextElementSibling.className}})()")
    ok('n184: the Operations + sits in Flow’s sub-nav beside search, not floating over the board', fb['par'] == 'subnavFlow' and fb['pos'] != 'fixed' and fb['next'] == 'search' and fb['top'] < 151, fb)
    await pg.click('#fabAdd'); await pg.wait_for_timeout(350)
    mn = await pg.evaluate("(()=>{const b=document.querySelector('#fabAdd').getBoundingClientRect(),m=document.querySelector('#opsMenu').getBoundingClientRect();return {open:document.querySelector('#opsMenu').classList.contains('open'),exp:document.querySelector('#fabAdd').getAttribute('aria-expanded'),below:m.top>=b.bottom&&m.top<=b.bottom+12,right:Math.abs(m.right-b.right)<2,inside:m.left>=0&&m.right<=innerWidth&&m.bottom<=innerHeight}})()")
    ok('n184: the menu drops down from the +, right-aligned to it and inside the window', mn['open'] and mn['exp'] == 'true' and mn['below'] and mn['right'] and mn['inside'], mn)
    await shot(pg, '110-flow-ops-menu')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('n184: Escape closes it', await pg.evaluate("!document.querySelector('#opsMenu').classList.contains('open') && document.querySelector('#fabAdd').getAttribute('aria-expanded')==='false'"))
    await pg.click('#fabAdd'); await pg.wait_for_timeout(300); await pg.click('#opsMenu [data-op=shift]'); await pg.wait_for_timeout(500)
    ok('n184: its items still work (Shift Setup opens)', await pg.evaluate("document.querySelector('#shiftModal').classList.contains('open')"))
    # n370: Shift setup has Cancel, so on a Mac its ✕ is gone (Brand §9.5); the Hospital alert with an alert on still has one
    await pg.evaluate("(()=>{ closeShiftSetup(); currentAlert={type:'limited',headline:'Limited Emergency Intake',message:'High volume',created_at:new Date().toISOString()}; openAlertModal(); })()"); await pg.wait_for_timeout(500)
    cz = await pg.evaluate("""(()=>{const b=document.querySelector('#alertClose'),r=b.getBoundingClientRect(),a=getComputedStyle(b,'::after');const h=r.height-parseFloat(a.top)-parseFloat(a.bottom),w=r.width-parseFloat(a.left)-parseFloat(a.right);const cx=r.left+r.width/2,cy=r.top+r.height/2;const hit=[[cx-13.5,cy],[cx+13.5,cy],[cx,cy-13.5],[cx,cy+13.5]].every(([x,y])=>b.contains(document.elementFromPoint(x,y)));return {w,h,hit}})()""")
    ok('n184: on Mac a Close button hits at least 28 × 28 pt', cz['w'] >= 28 and cz['h'] >= 28 and cz['hit'], cz)
    sm = await pg.evaluate("(()=>{const b=document.querySelector('#intakeClose'),a=getComputedStyle(b,'::after');return [b.offsetWidth,b.offsetHeight,parseFloat(a.top),parseFloat(a.left)]})()")
    ok('n184: the 31 × 24 Close (intake, assign) gets a 31 × 28 hit area', sm[1] - 2 * sm[2] >= 28 and sm[3] == 0, sm)
    ok('no new page errors (n184 Mac)', not newerr(errs), errs)
    await ctx.close()
    # size classes: the Command Center cards change at 700, not at 599
    for w, cols in ((690, 2), (720, 4)):
        ctx, pg, errs = await flow_page((w, 900))
        n = await pg.evaluate("getComputedStyle(document.querySelector('#kpiRow')).gridTemplateColumns.split(' ').length")
        ok(f'n184: at {w} pt the cards are {cols} across (compact width ends at 700)', n == cols, n)
        await ctx.close()
    # phone: sub-nav strip, + beside search, touch targets
    ctx, pg, errs = await flow_page((390, 844), touch=True)
    sw = await pg.evaluate("(()=>{const s=document.querySelector('#switcher'),m=document.querySelector('#subnavFlow .pvx-swmore');const segs=[...s.querySelectorAll('.seg')].map(x=>x.offsetHeight);return {cls:s.className,more:m&&m.classList.contains('on'),mask:getComputedStyle(s).webkitMaskImage||getComputedStyle(s).maskImage,segs,fab:document.querySelector('#fabAdd').offsetWidth,fabRow:Math.abs(document.querySelector('#fabAdd').getBoundingClientRect().top-document.querySelector('#subnavFlow .search').getBoundingClientRect().top)<10}})()")
    ok('n184/n212: phone — the views are a bottom tab bar now (no sideways strip, no chevron), every label on one line', 'ov-r' not in sw['cls'] and not sw['more'] and len(set([x for x in sw['segs'] if x])) == 1, sw)
    ok('n184: phone — the + is 44 pt, on the search row', sw['fab'] == 44 and sw['fabRow'], sw)
    await shot(pg, '111-flow-phone-subnav')
    await pg.evaluate("document.querySelector('#switcher .seg[data-view=rooms]').click()"); await pg.wait_for_timeout(600)
    vis = await pg.evaluate("(()=>{const s=document.querySelector('#switcher').getBoundingClientRect(),a=document.querySelector('#switcher .seg.active').getBoundingClientRect();return {in:a.left>=s.left-1&&a.right<=s.right+1,act:document.querySelector('#switcher .seg.active').dataset.view}})()")
    ok('n184: the current view is scrolled into sight', vis['in'] and vis['act'] == 'rooms', vis)
    await pg.evaluate("document.querySelector('#switcher .seg[data-view=dashboard]').click()"); await pg.wait_for_timeout(400)
    await pg.click('#fabAdd'); await pg.wait_for_timeout(300); await pg.click('#opsMenu [data-op=shift]'); await pg.wait_for_timeout(500)
    cz = await pg.evaluate("""(()=>{const b=document.querySelector('#shiftClose'),r=b.getBoundingClientRect(),a=getComputedStyle(b,'::after');return [r.width-parseFloat(a.left)-parseFloat(a.right),r.height-parseFloat(a.top)-parseFloat(a.bottom)]})()""")
    ok('n184: on touch a Close button hits 44 × 44 pt', cz[0] >= 44 and cz[1] >= 44, cz)
    ok('no new page errors (n184 phone)', not newerr(errs), errs)
    await ctx.close()
    # compact height: one slim sub-nav row
    hh = {}
    for vp in ((844, 390), (844, 900)):
        ctx, pg, errs = await flow_page(vp, touch=True)
        hh[vp[1]] = await pg.evaluate("(()=>{const s=document.querySelector('#subnavFlow').getBoundingClientRect(),q=document.querySelector('#subnavFlow .search').getBoundingClientRect(),w=document.querySelector('#switcher').getBoundingClientRect();return {bottom:Math.round(s.bottom),one:Math.abs(q.top-w.top)<12}})()")
        if vp[1] == 390: await shot(pg, '112-flow-compact-height')
        await ctx.close()
    ok('n184: compact height (844 × 390) — views, search and + on one row; the header ends by 140 pt (was 195)', hh[390]['one'] and hh[390]['bottom'] <= 140, hh)
    ok('n184: regular height at the same width keeps two rows', not hh[900]['one'], hh)
    # safe areas: simulate a notched phone in landscape (insets 47 left, 34 bottom)
    ctx, pg, errs = await flow_page((844, 390))
    await pg.evaluate("""((css)=>{const t=css.replace(/env\\(safe-area-inset-left,0px\\)/g,'47px').replace(/env\\(safe-area-inset-bottom,0px\\)/g,'21px').replace(/env\\(safe-area-inset-right,0px\\)/g,'0px');const s=document.createElement('style');s.textContent=t;document.body.appendChild(s)})""", flow_style('pvx-n184-css')); await pg.wait_for_timeout(300)   # n384: the block is in assets/flow/layers.css
    sa = await pg.evaluate("(()=>{const R=s=>document.querySelector(s).getBoundingClientRect();return {nav:[R('.topnav').left,R('.topnav').width],brand:R('.topnav .brandwrap').left,sub:R('#subnavFlow').left,seg:R('#switcher').left,stage:R('#stage').left,hs:document.documentElement.scrollWidth>innerWidth+1}})()")
    ok('n184: safe areas — the bars reach the screen edge, their content and the board start inside the inset', sa['nav'][0] == 0 and sa['nav'][1] == 844 and sa['sub'] == 0 and sa['brand'] >= 47 and sa['seg'] >= 47 and sa['stage'] >= 47 and not sa['hs'], sa)
    await ctx.close()
    # Dynamic Type on iPhone (-apple-system-body is 17 pt at the default size)
    stub = "(function(){var big=23.8;window.__dt=function(v){big=v};var cs=CSS.supports.bind(CSS);CSS.supports=function(p,v){return (p==='font'&&v==='-apple-system-body')||cs(p,v)};var g=window.getComputedStyle;window.getComputedStyle=function(el,ps){if(el&&el.style&&el.getAttribute('data-pvx-probe')){return {fontSize:big+'px'}}return g.call(window,el,ps)};})();"
    ctx, pg, errs = await flow_page((390, 844), touch=True, ua='Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', extra=stub)
    dt = await pg.evaluate("[getComputedStyle(document.documentElement).fontSize, document.documentElement.classList.contains('pvx-text-l'), getComputedStyle(document.querySelector('#kpiRow')).gridTemplateColumns.split(' ').length]")
    ok('n184: iPhone — the text follows Dynamic Type (body 23.8 pt → Flow at 140 %); cards go to one column at large sizes', dt[0] == '22.4px' and dt[1] and dt[2] == 1, dt)
    await pg.evaluate("window.__dt(17); Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(200)
    ok('n184: back from Settings at the default size, Flow is back to 100 %', await pg.evaluate("getComputedStyle(document.documentElement).fontSize") == '16px')
    await shot(pg, '113-flow-phone-default')
    ok('no new page errors (n184 Dynamic Type)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    ok('n184: on a Mac the Dynamic Type probe does nothing (root stays 16 px)', await pg.evaluate("getComputedStyle(document.documentElement).fontSize") == '16px')
    await ctx.close()


@section(id='n185', title="n185: Flow's floating layer wears Anesia's glass (HIG Materials)",
         apps=['anesia', 'flow', 'topbar'], topics=['materials'])
async def s_n185(br):
    FL = ['#opsMenu', '#searchResults', '#fvStalePill', '#flowNet', '#toast']
    GJ = "(qs=>qs.map(q=>{const e=document.querySelector(q);if(!e)return [q,null];const s=getComputedStyle(e);return [q,s.backgroundColor,s.backdropFilter]}))"
    for dark in (True, False):
        ctx, pg, errs = await new_page(br, dark=dark)
        await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(300)
        an = await pg.evaluate("(()=>{const b=getComputedStyle(document.body);const g=document.querySelector('.an-tools>.an-group');return {strong:b.getPropertyValue('--an-glass-strong').trim(),glass:b.getPropertyValue('--an-glass').trim(),blur:g&&getComputedStyle(g).backdropFilter}})()")
        await ctx.close()
        ctx, pg, errs = await flow_page((1440, 900), dark=dark)
        fv = await pg.evaluate("(()=>{const b=getComputedStyle(document.body);return {strong:b.getPropertyValue('--pvx-glass-strong').trim(),glass:b.getPropertyValue('--pvx-glass').trim()}})()")
        mode = 'dark' if dark else 'light'
        ok(f'n185 {mode}: Flow’s glass is Anesia’s (same fills, same blur)', fv['strong'] == an['strong'] and fv['glass'] == an['glass'] and an['blur'] == 'blur(12px) saturate(1.6)', [fv, an])
        await pg.evaluate("toast('Saved'); document.querySelector('#flowNet').classList.add('show'); document.querySelector('#fvStalePill').classList.add('show')")
        await pg.click('#fabAdd'); await pg.wait_for_timeout(400)
        g = await pg.evaluate(GJ + "(%s)" % json.dumps(FL))
        want = 'rgba(23, 35, 56, 0.86)' if dark else 'rgba(255, 255, 255, 0.86)'
        ok(f'n185 {mode}: one material on the menu, search results, pills and toasts', all(x[1] == want and x[2] == 'blur(12px) saturate(1.6)' for x in g), g)
        sc = await pg.evaluate("[getComputedStyle(document.querySelector('#opsScrim')).backgroundColor, getComputedStyle(document.querySelector('#opsScrim')).pointerEvents]")
        ok(f'n185 {mode}: the menu doesn’t dim the page (its scrim is clear but still catches the click)', sc[0] == 'rgba(0, 0, 0, 0)' and sc[1] == 'auto', sc)
        if dark: await shot(pg, '114-flow-glass-dark')
        else: await shot(pg, '115-flow-glass-light')
        await pg.mouse.click(300, 650); await pg.wait_for_timeout(300)
        ok(f'n185 {mode}: a click outside closes the menu', not await pg.evaluate("document.querySelector('#opsMenu').classList.contains('open')"))
        so = await pg.evaluate("['#drawer','#shiftModal','.command-kpi','.panel','.topnav'].map(q=>{const s=getComputedStyle(document.querySelector(q));const m=s.backgroundColor.match(/[\\d.]+/g)||[];return [q,s.backdropFilter,m.length<4||+m[3]===1||+m[3]===0]})")
        ok(f'n185 {mode}: content, the top bar, the drawer and pop-up windows stay solid (no blur)', all(x[1] == 'none' and (x[2] or x[0] == '.topnav') for x in so), so)   # light top bar is 96 % white, as before; nothing scrolls under it
        await pg.evaluate("document.documentElement.classList.add('pvx-noblur')"); await pg.wait_for_timeout(600)   # the toast transitions 'all' over .4 s
        nb = await pg.evaluate(GJ + "(['#opsMenu','#toast'])")
        ok(f'n185 {mode}: on a slow device the glass turns solid', all(x[2] == 'none' and x[1] == ('rgb(23, 36, 64)' if dark else 'rgb(255, 255, 255)') for x in nb), nb)
        ok(f'no new page errors (n185 {mode})', not newerr(errs), errs)
        await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.emulate_media(forced_colors='active'); await pg.wait_for_timeout(200)
    fc = await pg.evaluate(GJ + "(['#opsMenu'])")
    await pg.emulate_media(forced_colors='none', contrast='more'); await pg.wait_for_timeout(700)   # the toast transitions 'all' over .4 s
    hc = await pg.evaluate(GJ + "(['#opsMenu','#toast'])")
    ok('n185: Increase Contrast and forced colours make the glass solid', fc[0][2] == 'none' and all(x[2] == 'none' and x[1] == 'rgb(23, 36, 64)' for x in hc), [fc, hc])
    rt = await pg.evaluate("(()=>{let n=0;const walk=rs=>{for(const r of rs){if(r.conditionText&&/reduced-transparency/.test(r.conditionText)&&/opsMenu/.test(r.cssText)&&/toast/.test(r.cssText))n++;if(r.cssRules)walk(r.cssRules)}};for(const s of document.styleSheets){try{walk(s.cssRules)}catch(e){}}return n})()")
    ok('n185: Reduce Transparency covers the whole floating layer', rt >= 1, rt)
    sb = await pg.evaluate("(()=>{const a=document.createElement('div');a.className='luna-announcement-backdrop';document.body.appendChild(a);const w=document.createElement('div');w.id='fvStale';const b=document.createElement('div');b.className='fs-scrim';w.appendChild(b);document.body.appendChild(w);const r=[getComputedStyle(a).backdropFilter,getComputedStyle(a).backgroundColor,getComputedStyle(b).backdropFilter];a.remove();w.remove();return r})()")
    ok('n185: scrims dim, they don’t blur (L.U.N.A. announcement 62 %, stale-data sheet)', sb[0] == 'none' and sb[1] == 'rgba(5, 12, 26, 0.62)' and sb[2] == 'none', sb)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900), extra="try{localStorage.setItem('anesia:v1:blur','0')}catch(e){}")
    ok('n185: the slow-device setting is shared with Anesia (off there → solid here)', await pg.evaluate("document.documentElement.classList.contains('pvx-noblur')"))
    await ctx.close()


@section(id='n186', title='n186: Flow typography (HIG Typography)',
         apps=['flow', 'topbar'], topics=['typography'])
async def s_n186(br):
    ctx, pg, errs = await flow_page((1440, 900))
    T = "(()=>{const q=s=>document.querySelector(s),cs=s=>getComputedStyle(q(s));const small=[...document.querySelectorAll('body *')].filter(e=>{if(!e.getClientRects().length||e.closest('.topnav'))return false;const t=[...e.childNodes].some(x=>x.nodeType===3&&x.textContent.trim());if(!t)return false;const s=getComputedStyle(e);return parseFloat(s.fontSize)<=12&&parseFloat(s.letterSpacing)<0}).map(e=>e.className+' '+getComputedStyle(e).letterSpacing);return {seg:Math.round(q('#switcher .seg svg').getBoundingClientRect().width),top:Math.round(q('.topnav .nav-item svg').getBoundingClientRect().width),brand:cs('.vb-brand').fontSize,prog:cs('.vb-prog').fontSize,pow:cs('.pvx-powered').fontSize,label:cs('.command-kpi__label').letterSpacing,small:small.slice(0,6),nsmall:small.length,tsa:cs('html').webkitTextSizeAdjust||cs('html').textSizeAdjust,font:cs('body').fontFamily,title:cs('.command-kpi__value').fontSize}})()"
    d1 = await pg.evaluate(T)
    await pg.evaluate("document.documentElement.style.fontSize='200%'"); await pg.wait_for_timeout(400)
    d2 = await pg.evaluate(T)
    ok('n186: icons are the same at the default size and grow with the text (16 → 24 pt at 200 %); the top bar’s don’t', d1['seg'] == 16 and d2['seg'] == 24 and d1['top'] == d2['top'], [d1['seg'], d2['seg'], d1['top'], d2['top']])
    ok('n186: the footer’s small print is 11 pt; "Powered by" stays 9 pt', d1['brand'] == '11px' and d1['prog'] == '11px' and d1['pow'] == '9px', d1)
    ok('n186: no small text (≤ 12 pt) is tightened any more; uppercase labels keep their tracking', d1['nsmall'] == 0 and float(d1['label'].replace('px', '')) > 0, d1)
    ok('n186: iPhone Safari won’t enlarge text on its own (text-size-adjust 100 %)', d1['tsa'] == '100%', d1['tsa'])
    ok('n186: Windows gets its own interface font (system-ui, Segoe UI in the stack)', 'Segoe UI' in d1['font'] and 'system-ui' in d1['font'], d1['font'])
    ok('n186/n190: card values on the type scale (31 → 30 pt in n190)', d1['title'] == '30px', d1['title'])
    ok('no new page errors (n186)', not newerr(errs), errs)
    await ctx.close()


@section(id='n187', title='n187: Flow icons (HIG Icons)',
         apps=['flow'], topics=['icons'])
async def s_n187(br):
    ctx, pg, errs = await flow_page((1440, 900))
    # n305 / n333: Rounds and Ultrasound are their own pages — their icons are checked there
    BOXJS = """(html)=>{const box=document.createElement('div');box.style.cssText='position:fixed;left:0;top:0;width:900px;height:900px;overflow:auto;z-index:99999;font:13px -apple-system';
      box.innerHTML=html;document.body.appendChild(box);
      const ic=[...box.querySelectorAll('svg.pvx-gi')].filter(s=>s.getClientRects().length).map(s=>{const r=s.getBoundingClientRect();return parseFloat(getComputedStyle(s).strokeWidth)*r.width/24});
      const fd=box.querySelector('[data-act=flag-del]');const out={ic,glyph:(box.innerText.match(/[✓✕○⚠]/g)||[]).length,flag:fd&&fd.getAttribute('aria-label'),warn:!!box.querySelector('.pvx-gi-warn')};box.remove();return out}"""
    await to_rounds(pg)
    gr = await pg.evaluate("""(()=>{try{rdSeedDemo()}catch(e){return null}const p=PATIENTS.find(x=>x._demo);if(!p)return null;(p.rounds.flags=p.rounds.flags||[]).push({id:'f1',label:'Fall risk'});return rdWorkHTML(p)+rdTomorrowHTML()})()""")
    gr = await pg.evaluate(BOXJS, gr) if gr else {'ic': [], 'glyph': 1}
    await to_ultrasound(pg)   # n333: Ultrasound is its own page
    gu = await pg.evaluate("usxQualityRows({id:'x',name:'Icon',last:'Test',species:'Canine',ultrasound:{clinicalQuestion:''},timeline:[]})")
    gu = await pg.evaluate(BOXJS, gu)
    await to_flow(pg)   # back to Flow for the checks below
    ic = gr['ic'] + gu['ic']
    gi = {'n': len(ic), 'min': min(ic) if ic else 0, 'max': max(ic) if ic else 0, 'glyph': gr['glyph'] + gu['glyph'], 'flag': gr.get('flag'), 'warn': gr.get('warn') or gu.get('warn')}
    ok('n187: Rounds and Ultrasound draw their checks, crosses and warnings as vector icons, not text characters', gi.get('n', 0) >= 20 and gi.get('glyph') == 0 and gi.get('warn'), gi)
    ok('n187: those icons render at the common weight (about 1.1–1.75 px)', gi.get('n') and gi['min'] >= 1.1 and gi['max'] <= 1.75, gi)
    ok('n187: the Rounds flag remove button is named', gi.get('flag') == 'Remove flag: Fall risk', gi)
    st = await pg.evaluate("""(()=>{const box=document.createElement('div');box.innerHTML='<div class="empty"><svg viewBox="0 0 24 24" style="width:40px;height:40px"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.67"/></svg></div><div class="aph-ic"><svg viewBox="0 0 24 24" style="width:24px;height:24px"><path d="M3 3h18" stroke="currentColor" stroke-width="1.9"/></svg></div>';document.body.appendChild(box);
      const a=getComputedStyle(box.querySelector('.empty circle')).strokeWidth,b=getComputedStyle(box.querySelector('.aph-ic path')).strokeWidth;const f=document.querySelector('#subnavFlow .fab-add svg line'),fr=document.querySelector('#subnavFlow .fab-add svg').getBoundingClientRect();box.remove();return [a,b,(parseFloat(getComputedStyle(f).strokeWidth)*fr.width/24).toFixed(2)]})()""")
    ok('n187: stroke outliers brought in (empty state 1.6 px, window headers 1.6, + 1.74)', st[0] == '1.6px' and st[1] in ('1.6px', '1.6') and abs(float(st[2]) - 1.74) < 0.03, st)
    ok('no new page errors (n187)', not newerr(errs), errs)
    await ctx.close()


@section(id='n188', title='n188: Flow motion (HIG Motion)',
         apps=['flow'], topics=['motion'])
async def s_n188(br):
    ctx, pg, errs = await flow_page((1440, 900))
    d = await pg.evaluate("(()=>{const v=getComputedStyle(document.querySelector('#view-dashboard'));const r=document.querySelector('.command-kpi__rail i')||document.querySelector('.util-fill');return {an:v.animationName,dur:v.animationDuration,fill:r?getComputedStyle(r).transitionDuration:null}})()")
    ok('n188: switching views is a quick fade (0.18 s, opacity only), not a 0.5 s slide', d['an'] == 'pvxViewFade' and d['dur'] == '0.18s', d)
    ok('n188: bar fills animate in 0.4 s', d['fill'] in (None, '0.4s'), d)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.emulate_media(reduced_motion='reduce'); await pg.reload(); await pg.wait_for_timeout(2500)
    r = await pg.evaluate("""(()=>{const k=[...document.querySelectorAll('.command-kpi')];const vis=k.length&&k.every(e=>+getComputedStyle(e).opacity>0.99);
      const loops=[...document.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);return s.animationName!=='none'&&s.animationIterationCount==='infinite'&&!e.classList.contains('signin-progress')}).length;
      const card=document.querySelector('.command-kpi');
      const box=document.createElement('div');box.innerHTML='<div class="cl-alert-track marquee"><span class="cl-alert-copy">A long hospital alert message that would normally scroll sideways across the lobby display</span><span class="cl-alert-copy" aria-hidden="true">dup</span></div>';box.style.width='300px';document.body.appendChild(box);
      const t=box.firstChild,ts=getComputedStyle(t),cs=getComputedStyle(t.firstChild);const out={vis,n:k.length,loops,alertAnim:ts.animationName,alertWrap:cs.whiteSpace,alertW:Math.round(t.getBoundingClientRect().width),dup:getComputedStyle(t.lastChild).display};box.remove();
      let sb=null;const st=document.querySelector('#stage');st.scrollBy({top:200,behavior:'smooth'});sb=st.scrollTop;st.scrollTop=0;out.jump=sb;out.flag=window.pvxReducedMotion&&pvxReducedMotion();return out})()""")
    ok('n188: Reduce Motion — the Command Center appears at once and fully (cards at full opacity, nothing slides)', r['vis'] and r['n'] >= 8, r)
    ok('n188: Reduce Motion — no looping animation keeps running (spinners excepted)', r['loops'] == 0, r)
    ok('n188: Reduce Motion — the Client Display alert stands still and wraps', r['alertAnim'] == 'none' and r['alertWrap'] == 'normal' and r['alertW'] <= 300 and r['dup'] == 'none', r)
    ok('n188: Reduce Motion — scripted smooth scrolling jumps instead', r['flag'] is True and (r['jump'] or 0) > 0, r)
    await pg.hover('.command-kpi'); await pg.wait_for_timeout(400)
    tf = await pg.evaluate("getComputedStyle(document.querySelector('.command-kpi')).transform")
    ok('n188: Reduce Motion — cards don’t lift on hover', tf in ('none', 'matrix(1, 0, 0, 1, 0, 0)'), tf)
    await pg.screenshot(path=os.path.join(SHOTS, '116-flow-reduced-motion.png'))
    ok('no new page errors (n188)', not newerr(errs), errs)
    await ctx.close()


@section(id='n189', title='n189: SF Symbols rules in Flow, as in Anesia',
         apps=['anesia', 'treatment', 'flow', 'or'], topics=['icons'])
async def s_n189(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.click('#fabAdd'); await pg.wait_for_timeout(500)
    w = await pg.evaluate("""(()=>{const eff=s=>{const r=s.getBoundingClientRect(),p=s.querySelector('path,line,rect,circle');return parseFloat(getComputedStyle(p).strokeWidth)*r.width/24};
      const seg=document.querySelector('#switcher .seg svg'),op=document.querySelector('#opsMenu .ops-item[data-op=new] svg');
      const segT=getComputedStyle(document.querySelector('#switcher .seg')),opT=getComputedStyle(document.querySelector('#opsMenu .ops-item[data-op=new] .ops-t'));
      const W={400:1.6,500:1.8,600:2,700:2.25,800:2.5};const want=(cs)=>W[Math.round(parseInt(cs.fontWeight)/100)*100]*parseFloat(cs.fontSize)*0.05;
      return {seg:eff(seg),segWant:want(segT),op:eff(op),opWant:want(opT),cls:seg.classList.contains('pvx-sym')}})()""")
    ok('n189: icon weight follows the label beside it with Anesia’s table (view switcher, Operations menu)', w['cls'] and abs(w['seg'] - w['segWant']) < 0.05 and abs(w['op'] - w['opWant']) < 0.05, w)
    hi = await pg.evaluate("""(()=>{const o=e=>+getComputedStyle(e).opacity;const n=document.querySelector('#opsMenu .ops-item[data-op=new] svg');const a=document.querySelector('#opsMenu .ops-item[data-op=alert] svg');
      return {newBase:o(n.querySelector('circle')),newPlus:o(n.querySelector('line')),alertTri:o(a.querySelector('path')),alertMark:o(a.querySelector('line')),warn:PVX_GI.warn.indexOf('class="s"')>0}})()""")
    ok('n189: hierarchical rendering — the + and ! lead, the person and triangle sit back (45 %)', hi['newBase'] == 0.45 and hi['newPlus'] == 1 and hi['alertTri'] == 0.45 and hi['alertMark'] == 1 and hi['warn'], hi)
    await pg.emulate_media(contrast='more'); await pg.wait_for_timeout(200)
    ok('n189: Increase Contrast shows every layer at full strength', await pg.evaluate("+getComputedStyle(document.querySelector('#opsMenu .ops-item[data-op=new] svg circle')).opacity") == 1)
    sh = await pg.evaluate("(()=>{const s=document.documentElement.outerHTML;return {old:(s.match(/points=\"20 6 9 17 4 12\"|M20 6L9 17l-5-5|M20 6 9 17l-5-5|M15 6l-6 6 6 6/g)||[]).length,check:PVX_GI.check.indexOf('M5 12.5l4.5 4.5L19 7\"')>0}})()")
    _fc = flow_code()   # n383: Flow's code is in assets/flow/, so the page's own HTML no longer holds it
    sh['oldInCode'] = sum(_fc.count(w) for w in ('points="20 6 9 17 4 12"', 'M20 6L9 17l-5-5', 'M20 6 9 17l-5-5', 'M15 6l-6 6 6 6'))
    ok('n189: checkmark and back chevron are Anesia’s exact shapes', sh['old'] == 0 and sh['oldInCode'] == 0 and sh['check'], sh)
    ok('n189: with a mouse the selected app stays outline (Mac toolbar)', await pg.evaluate("getComputedStyle(document.querySelector('.topnav .nav-item.active svg :is(path,rect)')).fill") == 'none')
    ok('no new page errors (n189 Mac)', not newerr(errs), errs)
    await ctx.close()
    for page in ('/', '/anesia/', '/treatment/', '/or/'):
        c = await br.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True, is_mobile=True, color_scheme='dark')
        await c.add_init_script(INIT.replace('@@USER@@', FU).replace('@@SEED@@', SEED)); await c.add_init_script(FAKE); await c.add_init_script(WRAP)
        p2 = await c.new_page(); await p2.route('https://www.gstatic.com/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=''))
        await p2.goto(f'http://127.0.0.1:{PORT}{page}'); await p2.wait_for_timeout(1800)
        f = await p2.evaluate("(()=>{const e=document.querySelector('.topnav .nav-item.active svg :is(path,rect,circle)');return e?[getComputedStyle(e).fill!=='none',getComputedStyle(e).fillOpacity]:null})()")
        ok(f'n189: on iPad the selected app uses the fill variant ({page})', f and f[0] and f[1] == '0.5', f)
        await c.close()


@section(id='n190', title='n190: one Pravix type scale',
         apps=['flow', 'topbar'], topics=['behaviour'])
async def s_n190(br):
    ctx, pg, errs = await flow_page((1440, 900))
    ts = await pg.evaluate("""(()=>{const TB=/topnav|nav-item|nav-center|nav-right|logout|pvx-word|pvx-powered|pvx-lockup|brandwrap|cobrand|theme-toggle|exit-arrow|door-glyph/;const set=new Set();
      const walk=rs=>{for(const r of rs){if(r.style&&!TB.test(r.selectorText||'')){const f=r.style.getPropertyValue('font-size');const m=/^([\\d.]+)rem$/.exec(f);if(m)set.add(Math.round(parseFloat(m[1])*16*100)/100)}if(r.cssRules)walk(r.cssRules)}};
      for(const s of document.styleSheets){try{walk(s.cssRules)}catch(e){}}
      const shown=new Set();document.querySelectorAll('body *').forEach(e=>{if(!e.getClientRects().length||e.closest('.topnav'))return;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;shown.add(parseFloat(getComputedStyle(e).fontSize))});
      return {css:[...set].sort((a,b)=>a-b),shown:[...shown].sort((a,b)=>a-b),tok:getComputedStyle(document.documentElement).getPropertyValue('--pvx-t-footnote').trim()}})()""")
    SC = [11, 12, 13, 14, 15, 16, 17, 20, 22, 24, 28, 30, 34]
    ok('n190: Flow’s text uses one scale — Anesia’s 13 sizes (11–34 pt; display sizes ≥ 40 and the shared top bar aside)', all(x in SC or x >= 40 for x in ts['css']) and len([x for x in ts['css'] if x < 40]) <= 13, ts)
    ok('n190: nothing on screen is below 11 pt outside the shared top bar', min(ts['shown']) >= 11, ts['shown'])
    ok('n190: the scale is published as Apple-named tokens', ts['tok'] == '0.8125rem', ts['tok'])
    ok('no new page errors (n190)', not newerr(errs), errs)
    await ctx.close()


@section(id='n191', title='n191: charts (HIG Charting data)',
         apps=['anesia', 'flow'], topics=['behaviour'])
async def s_n191(br):
    ctx, pg, errs = await flow_page((1440, 900))
    f1 = await pg.evaluate("(()=>{const s=[...document.querySelectorAll('#kpiRow .command-kpi__spark')];return {n:s.length,empty:s.filter(x=>x.classList.contains('is-empty')).length,line:s.some(x=>x.querySelector('path'))}})()")
    ok('n191: with no history yet, the cards draw no sparkline (no flat “no change” placeholder)', f1['n'] >= 8 and f1['empty'] == f1['n'] and not f1['line'], f1)
    m = await pg.evaluate("(()=>{const r=[...document.querySelectorAll('[role=meter]')].find(e=>/Rooms In Use/i.test(e.getAttribute('aria-label')||''));return r&&{now:r.getAttribute('aria-valuenow'),max:r.getAttribute('aria-valuemax'),vt:r.getAttribute('aria-valuetext')}})()")
    ok('n191: the capacity rail is a meter VoiceOver can read (“0 of 8 · 8 Rooms Available”)', m and m['max'] == '100' and m['vt'].startswith('0 of 8'), m)
    await ctx.close()
    hist = "(function(){if(sessionStorage.getItem('pvxH'))return;sessionStorage.setItem('pvxH','1');var n=Date.now();localStorage.setItem('pvx:kpi:v1',JSON.stringify({'top|Waiting':[{t:n-40*60000,v:1},{t:n-20*60000,v:3}],'top|On Floor':[{t:n-90*60000,v:9},{t:n-30*60000,v:2}]}));})();"
    ctx, pg, errs = await flow_page((1440, 900), extra=hist)
    sp = await pg.evaluate("""(()=>{const card=l=>[...document.querySelectorAll('#kpiRow .command-kpi')].find(c=>c.querySelector('.command-kpi__label').textContent.trim().toLowerCase()===l);
      const w=card('waiting').querySelector('.command-kpi__spark'),o=card('on floor').querySelector('.command-kpi__spark');
      const ys=[...w.querySelector('path').getAttribute('d').matchAll(/[ML]([\\d.]+) ([\\d.]+)/g)].map(m=>+m[2]);
      return {role:w.getAttribute('role'),label:w.getAttribute('aria-label'),title:(w.querySelector('title')||{}).textContent,yspan:Math.max(...ys)-Math.min(...ys),old:JSON.parse(localStorage.getItem('pvx:kpi:v1'))['top|On Floor'].filter(x=>x.t<Date.now()-60*60000).length,kept:JSON.parse(localStorage.getItem('pvx:kpi:v1'))['top|On Floor'].length}})()""")
    ok('n191: a sparkline is a named image that says what it shows (“Waiting since …: 1 to 0, down 1”)', sp['role'] == 'img' and sp['label'].startswith('Waiting since ') and 'down 1' in sp['label'] and sp['title'] == sp['label'], sp)
    ok('n191: it keeps the last hour on this device (a 90-minute-old sample drops off)', sp['old'] == 0 and sp['kept'] >= 1, sp)
    ok('n191: honest scale — a change of 3 doesn’t fill the card', sp['yspan'] < 21 * 0.8, sp)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    an = await pg.evaluate("""(()=>{const s=document.querySelector('.an-spark.v-spo2'),pl=s.querySelector('polyline').getAttribute('points').split(' ').map(q=>+q.split(',')[1]);
      return {span:Math.max(...pl)-Math.min(...pl),dot:!!s.querySelector('circle'),sw:getComputedStyle(s.querySelector('polyline')).strokeWidth}})()""")
    ok('n191: Anesia — SpO₂ wobbling 97–98 % draws nearly flat (minimum span 10 %)', an['span'] < 4, an)
    ok('n191: one sparkline style in both apps (1.75 pt line, dot on the latest reading)', an['dot'] and an['sw'] == '1.75px', an)
    await pg.click('.an-spark.v-spo2'); await pg.wait_for_timeout(900)
    tl = await pg.evaluate("[...document.querySelectorAll('#anSheet .an-trend text')].map(t=>t.textContent).slice(0,3)")
    ok('n191: Anesia — the trend’s axis labels never repeat and SpO₂ never goes past 100 %', len(set(tl)) == 3 and max(float(x) for x in tl) <= 100, tl)
    ok('no new page errors (n191)', not errs, errs)
    await ctx.close()


@section(id='n192', title='n192: drag and drop (HIG Drag and drop)',
         apps=['treatment', 'flow', 'or'], topics=['drag-drop'])
async def s_n192(br):
    DEV = """window.__dv=(el,type,dt,rel)=>{if(!dt.__w){dt.__w=1;Object.defineProperty(dt,'dropEffect',{value:'unset',writable:true});} if(type==='dragover') dt.dropEffect='unset'; const e=new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt,relatedTarget:rel||null});el.dispatchEvent(e);return e;};0"""
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate(SEEDP); await pg.evaluate(DEV); await pg.wait_for_timeout(300)
    g = await pg.evaluate("""(()=>{const mk=()=>{const dt=new DataTransfer();dt.items.add(new File(['x'],'x.png',{type:'image/png'}));return dt};
      const a=__dv(document.querySelector('#stage'),'dragover',mk()),b=__dv(document.querySelector('#stage'),'drop',mk());
      const ta=document.createElement('textarea');document.body.appendChild(ta);const c=__dv(ta,'dragover',mk());ta.remove();
      return {over:a.defaultPrevented,drop:b.defaultPrevented,text:c.defaultPrevented}})()""")
    ok('n192: a file dropped where nothing takes it does nothing — Flow stays open (text fields still take text)', g['over'] and g['drop'] and not g['text'], g)
    def _src(f):   # n299: Treatment's layers moved out of index.html into treatment/src/layers.js
        s = open(os.path.join(BUILD, f), encoding='utf-8').read(); ex = os.path.join(BUILD, os.path.dirname(f), 'src', 'layers.js')
        return s + (open(ex, encoding='utf-8').read() if os.path.exists(ex) else '')
    guards = [_src(f).count('pvx-n192-guard') for f in ('anesia/index.html', 'treatment/index.html', 'or/index.html')]
    ok('n192: the same drop guard in Anesia, Treatment Sheets and the OR', guards == [1, 1, 1], guards)
    await pg.click('#switcher .seg[data-view="flow"]'); await pg.wait_for_timeout(600)
    b = await pg.evaluate("""(()=>{const c=[...document.querySelectorAll('#board .card')].find(x=>{const p=PATIENTS.find(q=>q.id===x.dataset.pid);return p&&p.name==='Dnd0'});const dt=new DataTransfer();
      __dv(c,'dragstart',dt);const own=c.closest('.col-body'),other=document.querySelector('#board .col-body[data-status="Exam"]');
      __dv(own,'dragenter',dt);__dv(own,'dragover',dt);const ownLit=own.closest('.col').classList.contains('drop'),ownFx=dt.dropEffect;
      __dv(own,'dragleave',dt);__dv(other,'dragenter',dt);__dv(other,'dragover',dt);const lit=other.closest('.col').classList.contains('drop');
      const child=other.querySelector('.card');__dv(child,'dragenter',dt);__dv(other,'dragleave',dt,child);const steady=other.closest('.col').classList.contains('drop');
      __dv(child,'dragleave',dt);__dv(other,'dragleave',dt);const off=!other.closest('.col').classList.contains('drop');
      __dv(c,'dragend',dt);return {ownLit,ownFx,lit,steady,off}})()""")
    ok('n192: the board never lights the card’s own column (“not allowed” there)', not b['ownLit'] and b['ownFx'] == 'none', b)
    ok('n192: a column that takes the card lights, and stays lit while the pointer passes over the cards in it', b['lit'] and b['steady'] and b['off'], b)
    u = await pg.evaluate("""(async()=>{const p=PATIENTS.find(q=>q.name==='Dnd0'),tl=p.timeline.length,n0=document.querySelectorAll('#notes .note').length;
      const c=document.querySelector('#board .card[data-pid="'+p.id+'"]'),dt=new DataTransfer();__dv(c,'dragstart',dt);const col=document.querySelector('#board .col-body[data-status="Exam"]');
      __dv(col,'dragenter',dt);__dv(col,'dragover',dt);__dv(col,'drop',dt);__dv(c,'dragend',dt);
      const moved=p.status, note=[...document.querySelectorAll('#notes .note')].pop(), btn=note&&note.querySelector('.n-act');
      const txt=note&&note.querySelector('.n-title').textContent; if(btn) btn.click(); await new Promise(r=>setTimeout(r,250));
      const q=PATIENTS.find(x=>x.id===p.id); return {moved,txt,undo:btn&&btn.textContent,back:q.status,ex:q.examStartedAt===undefined||q.examStartedAt===null,tl:q.timeline.length===tl,
        msg:[...document.querySelectorAll('#notes .note .n-title')].map(x=>x.textContent).pop(),card:!!document.querySelector('#board .col-body[data-status="Waiting"] .card[data-pid="'+p.id+'"]')}})()""")
    ok('n192: a stage move’s message has Undo (“Moved to Exam” · Undo)', u['moved'] == 'Exam' and u['undo'] == 'Undo', u)
    ok('n192: Undo puts the patient back exactly — stage, exam start and timeline — and says so', u['back'] == 'Waiting' and u['ex'] and u['tl'] and u['card'] and u['msg'] == 'Move undone', u)
    r = await pg.evaluate("""(async()=>{const p=PATIENTS.find(q=>q.name==='Dnd1');moveStatus(p,'Exam');const b1=[...document.querySelectorAll('#notes .note')].pop().querySelector('.n-act');
      moveStatus(p,'Diagnostics'); await new Promise(r=>setTimeout(r,50)); b1.click(); await new Promise(r=>setTimeout(r,100));
      return {st:p.status,msg:[...document.querySelectorAll('#notes .note .n-title')].map(x=>x.textContent).pop()}})()""")
    ok('n192: Undo refuses if the patient has moved again since (“Can’t undo”)', r['st'] == 'Diagnostics' and r['msg'] == 'Can’t undo', r)
    cmp = await pg.evaluate("""(()=>{const p=PATIENTS.find(q=>q.name==='Dnd0');const n0=document.querySelectorAll('#notes .n-act').length;try{moveStatus(p,'Discharged')}catch(e){}
      return document.querySelectorAll('#notes .n-act').length-n0})()""")
    ok('n192: completions keep their own Undo (no second one from the move)', cmp == 0, cmp)
    await pg.click('#switcher .seg[data-view="rooms"]'); await pg.wait_for_timeout(600)
    rm = await pg.evaluate("""(async()=>{const p=PATIENTS.find(q=>q.name==='Dnd2')||PATIENTS.find(q=>q.room==='Room 1');const occ=p.room;
      const src=document.querySelector('#roomGrid .r-drag[data-pid="'+p.id+'"]');const other=PATIENTS.find(q=>q.name==='Dnd1');moveRoom(other,'Room 2'); renderAll(); await new Promise(r=>setTimeout(r,200));
      const s2=document.querySelector('#roomGrid .r-drag[data-pid="'+p.id+'"]'),dt=new DataTransfer();__dv(s2,'dragstart',dt);
      const busy=document.querySelector('#roomGrid .room[data-room-name="Room 2"]');__dv(busy,'dragenter',dt);__dv(busy,'dragover',dt);
      const fx=dt.dropEffect,ring=busy.classList.contains('room-nodrop'); await new Promise(r=>setTimeout(r,120)); const said=(document.getElementById('pvxDndLive')||{}).textContent;
      const free=document.querySelector('#roomGrid .room[data-room-name="Room 3"]');__dv(busy,'dragleave',dt);__dv(free,'dragenter',dt);__dv(free,'dragover',dt);const fx2=dt.dropEffect;__dv(free,'drop',dt);__dv(s2,'dragend',dt);
      const note=[...document.querySelectorAll('#notes .note')].reverse().find(n=>n.querySelector('.n-act')&&/Patient moved/.test(n.textContent)); const room=(PATIENTS.find(x=>x.id===p.id)||p).room;   /* n235: read the patient fresh; Flow can replace the object after a save */
      if(note) note.querySelector('.n-act').click(); await new Promise(r=>setTimeout(r,200));
      return {fx,ring,said,fx2,room,undo:!!note,back:(PATIENTS.find(x=>x.id===p.id)||p).room,occ}})()""")
    ok('n192: an occupied room refuses before release — red ring, “not allowed”, and VoiceOver hears “Room 2 is occupied”', rm['fx'] == 'none' and rm['ring'] and rm['said'] == 'Room 2 is occupied', rm)
    ok('n192: a room move has Undo, and Undo puts the patient back in the room they came from', rm['fx2'] == 'move' and rm['room'] == 'Room 3' and rm['undo'] and rm['back'] == rm['occ'], rm)
    await to_ultrasound(pg, 800)   # n333: the queue is on Ultrasound's own page
    await pg.evaluate("(()=>{const now=Date.now();[0,1,2].forEach(i=>PATIENTS.push(patient({name:'Dnd'+i,last:'Test',owner:'Synthetic',status:'Waiting',room:'Lobby',arrival:new Date(now-30*60000),prio:3,doctor:'unassigned',species:'Canine',timeline:[]})));renderAll();})()")
    q = await pg.evaluate("""(async()=>{const ps=PATIENTS.filter(x=>/^Dnd/.test(x.name));ps.forEach((p,i)=>{p.ultrasound={status:'requested',queuePosition:i+1}});const s0=pvxQueueSnap();
      ps.forEach((p,i)=>{p.ultrasound.queuePosition=ps.length-i}); pvxQueueUndo(s0); const n=[...document.querySelectorAll('#notes .note')].pop(); const t=n.querySelector('.n-title').textContent;
      n.querySelector('.n-act').click(); await new Promise(r=>setTimeout(r,100)); const back=ps.map(p=>p.ultrasound.queuePosition).join(','); ps.forEach(p=>delete p.ultrasound); return {t,back}})()""")
    ok('n192: an ultrasound queue reorder has Undo, and Undo restores the order', q['t'] == 'Queue updated' and q['back'] == '1,2,3', q)
    await ctx.close()
    ctx, pg, errs2 = await flow_page((1440, 900))
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(900)
    rk = await pg.evaluate("""(async()=>{const g=[...document.querySelectorAll('#rdList .rd-secgroup[data-sec]')].find(x=>x.querySelectorAll(':scope > .rd-row').length>=2);if(!g) return {err:'no group'};
      const pids=[...g.querySelectorAll(':scope > .rd-row')].map(r=>r.dataset.pid),before=pids.map(id=>rdFind(id).rounds.rank+'');
      const re=pids.slice().reverse(); rdRankSave(g.dataset.sec,re,pids[0],re.length-1); const t=document.getElementById('rdUndo'),open=t&&t.classList.contains('open'),msg=t&&t.querySelector('.ru-msg').textContent;
      t.querySelector('.ru-undo').click(); await new Promise(r=>setTimeout(r,200)); const after=pids.map(id=>rdFind(id).rounds.rank+'');
      t.classList.remove('open'); rdRankMove(pids[0],1); await new Promise(r=>setTimeout(r,100)); const kbd=t.classList.contains('open');
      return {open,msg,restored:before.join()===after.join(),kbd,sec:g.dataset.sec,first:pids[0]}})()""")
    ok('n192: a Rounds order drag has Undo (“… moved to #n”), and Undo restores the order', rk.get('open') and ' moved to #' in (rk.get('msg') or '') and rk.get('restored'), rk)
    ok('n192: arrow-key moves in Rounds don’t add an Undo message (the opposite arrow undoes)', rk.get('kbd') is False, rk)
    await pg.evaluate("rdSeedDemo(); renderRdCensus(true)"); await pg.wait_for_timeout(400)
    box = await pg.evaluate("""(()=>{const g=[...document.querySelectorAll('#rdList .rd-secgroup[data-sec]')].find(x=>x.querySelectorAll(':scope > .rd-row').length>=2);const r=g.querySelector(':scope > .rd-row .rd-name, :scope > .rd-row')
      .getBoundingClientRect();const rows=[...g.querySelectorAll(':scope > .rd-row')].map(x=>x.dataset.pid);return {x:r.left+Math.min(60,r.width/2),y:r.top+r.height/2,rows}})()""")
    await pg.mouse.move(box['x'], box['y']); await pg.mouse.down(); await pg.mouse.move(box['x'], box['y'] + 30, steps=4); await pg.mouse.move(box['x'], box['y'] + 70, steps=4); await pg.wait_for_timeout(100)
    lifted = await pg.evaluate("!!(window.rdRk&&rdRk.moved)")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.mouse.up(); await pg.wait_for_timeout(300)
    es = await pg.evaluate("""(o=>{const g=[...document.querySelectorAll('#rdList .rd-secgroup[data-sec]')].find(x=>x.querySelector(':scope > .rd-row[data-pid="'+o[0]+'"]'));
      return {rk:!!window.rdRk,rows:[...g.querySelectorAll(':scope > .rd-row')].map(x=>x.dataset.pid).join()===o.join(),said:(document.getElementById('pvxDndLive')||{}).textContent}})""", box['rows'])
    ok('n192: Escape cancels a Rounds drag — the row goes home, the order is unchanged', lifted and not es['rk'] and es['rows'] and es['said'] == 'Move cancelled', [lifted, es])
    ok('no new page errors (n192)', not newerr(errs) and not newerr(errs2), [errs, errs2])
    await ctx.close()
    ctx, pg, errs3 = await flow_page((1440, 900))
    await pg.evaluate(SEEDP); await pg.click('#switcher .seg[data-view="flow"]'); await pg.wait_for_timeout(600)
    pid = await pg.evaluate("PATIENTS.find(q=>q.name==='Dnd0').id")
    await pg.drag_and_drop(f'#board .card[data-pid="{pid}"]', '#board .col-body[data-status="Diagnostics"]'); await pg.wait_for_timeout(500)
    st = await pg.evaluate(f"PATIENTS.find(q=>q.id==='{pid}').status")
    await pg.drag_and_drop(f'#board .card[data-pid="{pid}"]', '#board .col-body[data-status="Diagnostics"]', target_position={'x': 20, 'y': 200}); await pg.wait_for_timeout(400)
    n2 = await pg.evaluate(f"PATIENTS.find(q=>q.id==='{pid}').timeline.filter(t=>/Diagnostics/.test(t.label)).length")
    ok('n192: a real drag onto another column still moves the patient; dropping on its own column does nothing', st == 'Diagnostics' and n2 == 1, [st, n2])
    ok('no new page errors (n192 real drag)', not newerr(errs3), errs3)
    await ctx.close()


@section(id='n193', title='n193: entering data (HIG Entering data)',
         apps=['anesia', 'flow', 'checkin'], topics=['data-entry'])
async def s_n193(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("openAddPatient()"); await pg.wait_for_timeout(500)
    a = await pg.evaluate("""(()=>{const c=document.getElementById('apCreate'),n=document.getElementById('apName');
      return {dis:c.getAttribute('aria-disabled'),tied:n.labels.length>0&&n.labels[0].textContent.indexOf('Patient name')>-1,wim:document.getElementById('apWeight').inputMode,aim:document.getElementById('apAge').inputMode,
        units:[...document.querySelectorAll('[data-unit-for] [data-u]')].map(b=>b.dataset.u+':'+b.getAttribute('aria-checked')).join(),n0:PATIENTS.length}})()""")
    ok('n193: Add New Patient — Create looks unavailable until the required data is in; labels are tied to their fields', a['dis'] == 'true' and a['tied'], a)
    ok('n193: weight is a number on the decimal keypad with a kg / lb choice, age a whole number with y / mo', a['wim'] == 'decimal' and a['aim'] == 'numeric' and a['units'] == 'y:true,mo:false,kg:true,lb:false', a)
    await pg.click('#apCreate', force=True); await pg.wait_for_timeout(200)
    b = await pg.evaluate("[document.getElementById('apNameErr').textContent,document.activeElement.id,PATIENTS.length,document.getElementById('apName').getAttribute('aria-invalid')]")
    ok('n193: pressing Create anyway says what’s missing under the field and goes there (no patient added)', b[0] == 'Enter a patient name.' and b[1] == 'apName' and b[2] == a['n0'] and b[3] == 'true', b)
    await pg.fill('#apName', 'Entry Test'); await pg.wait_for_timeout(100)
    c = await pg.evaluate("[document.getElementById('apCreate').getAttribute('aria-disabled'),document.getElementById('apNameErr').textContent]")
    await pg.click('#apCreate', force=True); await pg.wait_for_timeout(200)
    c2 = await pg.evaluate("document.getElementById('apSpeciesHint').textContent")
    ok('n193: the name message clears as you type; species is still required (Create says “Choose a species.”)', c[0] == 'true' and c[1] == '' and c2 == 'Choose a species.', [c, c2])
    await pg.fill('#apPhone', '20355'); await pg.fill('#apWeight', 'abc'); await pg.click('#apOwner'); await pg.wait_for_timeout(150)
    d = await pg.evaluate("[document.getElementById('apPhoneHint').textContent,document.getElementById('apWeightHint').textContent]")
    await pg.fill('#apWeight', '200'); await pg.click('#apOwner'); await pg.wait_for_timeout(150)
    d2 = await pg.evaluate("document.getElementById('apWeightHint').textContent")
    ok('n193: a short phone number and a weight that can’t be read (or is over 150 kg) are flagged as you leave the field', d[0] == 'Enter a 10-digit phone number.' and 'kg or lb' in d[1] and '150 kg' in d2, [d, d2])
    await pg.select_option('#apSpecies', 'Canine'); await pg.fill('#apPhone', '2035550134'); await pg.fill('#apWeight', '50'); await pg.click('[data-unit-for=apWeight] [data-u=lb]')
    await pg.fill('#apAge', '6'); await pg.click('[data-unit-for=apAge] [data-u=mo]'); await pg.wait_for_timeout(150)
    e1 = await pg.evaluate("document.getElementById('apCreate').getAttribute('aria-disabled')")
    await pg.click('#apCreate', force=True); await pg.wait_for_timeout(500)
    e2 = await pg.evaluate("(()=>{const p=PATIENTS.find(x=>x.name==='Entry');return p&&{kg:p.weightKg,age:p.age,w:p.weight}})()")
    ok('n193: with name and species Create is available; the unit choices go with the numbers (50 lb → 22.7 kg, 6 mo → 6 Months)', e1 == 'false' and e2 and abs(e2['kg'] - 22.68) < 0.05 and e2['age'] == '6 Months', [e1, e2])
    await pg.evaluate("openAlertModal()"); await pg.wait_for_timeout(500)
    al = await pg.evaluate("['alertHeadline','alertMessage','alertNote','alertReviewDay'].map(id=>{const e=document.getElementById(id);return e&&e.labels.length?e.labels[0].textContent.trim().slice(0,15):null})")
    ok('n193: Hospital Alert — every label is tied to its field (VoiceOver reads the name)', all(al), al)
    await pg.keyboard.press('Escape'); await pg.evaluate("closeAlertModal&&closeAlertModal()") if False else None
    await pg.evaluate("document.querySelectorAll('.open').forEach(x=>{ if(/scrim|modal|alert/i.test(x.className+x.id)) x.classList.remove('open'); })")
    t = await pg.evaluate("""(async()=>{CURRENT_USER='Test Clinician'; const p=PATIENTS.find(x=>x.name==='Entry'); openTriageEdit(p); await new Promise(r=>setTimeout(r,300));
      const by=document.getElementById('triEditBy').value, ins=[...document.querySelectorAll('#triEditBody [data-vk]')], tmp=ins.find(i=>i.dataset.vk==='temp');
      const tied=ins.every(i=>i.labels&&i.labels.length);
      tmp.value='38.5'; tmp.dispatchEvent(new Event('blur')); const msg=tmp.__h&&tmp.__h.textContent;
      document.getElementById('triEditSave').click(); await new Promise(r=>setTimeout(r,200)); const open=document.getElementById('triEditModal').classList.contains('open');
      tmp.value='101.5'; tmp.dispatchEvent(new Event('input')); document.getElementById('triEditSave').click(); await new Promise(r=>setTimeout(r,200));
      return {by,im:ins.map(i=>i.inputMode).join(),tied,msg,open,closed:!document.getElementById('triEditModal').classList.contains('open'),saved:p.triage&&p.triage.vitals.temp,tby:p.triage&&p.triage.by}})()""")
    ok('n193: Edit Triage — “Triaged by” is the signed-in user, not a fixed name', t['by'] == 'Test Clinician' and t['tby'] == 'Test Clinician', t)
    ok('n193: triage vitals use the decimal keypad, labels tied, Anesia’s input limits (38.5 → “from 77 to 113 °F”, Save waits)', set(t['im'].split(',')) == {'decimal'} and t['tied'] and t['msg'] == 'Enter temperature from 77 to 113 °F.' and t['open'] and t['closed'] and '101.5' in str(t['saved']), t)
    h = await pg.evaluate("""(async()=>{let got=null; pvxHoursSheet(24,v=>{got=v}); await new Promise(r=>setTimeout(r,120)); const i=document.getElementById('pvxHours'), v0=i.value, foc=document.activeElement===i;
      document.querySelector('.pvx-hours [data-h="1"]').click(); const v1=i.value; i.value='abc'; document.getElementById('confirmOk').click(); const err=document.getElementById('pvxHoursErr').textContent, still=document.getElementById('confirmBox').classList.contains('open');
      i.value='48'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); await new Promise(r=>setTimeout(r,50));
      return {v0,foc,v1,err,still,got,closed:!document.getElementById('confirmBox').classList.contains('open'),prompt:document.documentElement.outerHTML.indexOf("prompt('Set total")}})()""")
    ok('n193: Rounds — authorized hours is an in-app sheet (hours, −/+ in 12 h, Save), not the browser prompt', h['v0'] == '24' and h['foc'] and h['v1'] == '36' and h['prompt'] == -1, h)
    ok('n193: it accepts whole hours only and says so in place; Return saves', h['err'] == 'Enter whole hours from 0 to 999.' and h['still'] and h['got'] == 48 and h['closed'], h)
    tip = await pg.evaluate("""(()=>{const i=document.createElement('input');i.style.width='60px';i.value='LRS — 120 mL/kg/day with KCl 20 mEq/L';document.body.appendChild(i);i.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));const t=i.title;i.value='x';i.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));const t2=i.title;i.remove();return [t,t2]})()""")
    ok('n193: a clipped field shows its full text on hover; a field that fits doesn’t', tip[0].startswith('LRS') and tip[1] == '', tip)
    ok('no new page errors (n193 Flow)', not newerr(errs), errs)
    await ctx.close()
    # Client Check-In
    ctx, pg, errs = await flow_page((1024, 1366), touch=True)
    dialogs = []; pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.dismiss())))
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    ci = await pg.evaluate("""(async()=>{const nx=document.getElementById('next'),dis=nx.getAttribute('aria-disabled');
      const tied=['first','last','phone','email','toxMedication','toxAmount'].every(id=>document.getElementById(id).labels.length>0);
      const ac=[document.getElementById('phone').autocomplete,document.getElementById('email').autocomplete].join();
      nx.click(); await new Promise(r=>setTimeout(r,200)); const pm=document.getElementById('petNameError');
      const msg=pm.textContent, shown=pm.classList.contains('show');
      document.getElementById('petName').value='Layla'; document.getElementById('petName').dispatchEvent(new Event('input',{bubbles:true})); await new Promise(r=>setTimeout(r,120));
      const cleared=!pm.classList.contains('show');
      current=4; const r=validate(); await new Promise(r=>setTimeout(r,60)); const cm=document.getElementById('consentError');
      return {dis,tied,ac,msg,shown,cleared,valid:r,consent:cm.textContent,cshow:cm.classList.contains('show')}})()""")
    ok('n193: Check-In — Continue looks unavailable until the step’s required data is in', ci['dis'] == 'true', ci)
    ok('n193: Check-In — an empty pet name gets a message under the field, which clears as they type', ci['msg'] == 'Enter your pet’s name.' and ci['shown'] and ci['cleared'], ci)
    ok('n193: Check-In — the consent step says in place what’s missing (no browser alert box)', ci['valid'] is False and ci['consent'].startswith('Please make both consent') and ci['cshow'] and not dialogs, [ci, dialogs])
    ok('n193: Check-In — labels tied to fields; phone and email autofill off on the shared iPad', ci['tied'] and ci['ac'] == 'off,off', ci)
    es = await pg.evaluate("(()=>{try{ activeLang='Español'; }catch(e){} return pvxReq('first')})()")
    ok('n193: Check-In — the new messages follow the chosen language (Español: “Escriba su nombre.”)', es == 'Escriba su nombre.', es)
    ok('no new page errors (n193 Check-In)', not newerr(errs), errs)
    await ctx.close()
    # Anesia
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('[data-act=dose]').click()"); await pg.wait_for_timeout(500)
    d0 = await pg.evaluate("document.querySelector('#anSheet [data-ok]').getAttribute('aria-disabled')")
    await pg.click('#anSheet [data-pick]:has-text("Methadone")'); await pg.wait_for_timeout(150)
    d1 = await pg.evaluate("document.querySelector('#anSheet [data-ok]').getAttribute('aria-disabled')")
    await pg.fill('#dDo', '0.2'); await pg.wait_for_timeout(150)
    d2 = await pg.evaluate("document.querySelector('#anSheet [data-ok]').getAttribute('aria-disabled')")
    await pg.fill('#dDo', ''); await pg.wait_for_timeout(100); await pg.click('#anSheet [data-ok]', force=True); await pg.wait_for_timeout(300)
    d3 = await pg.evaluate("(document.querySelector('#anSheet [data-err]')||{}).textContent")
    ok('n193: Anesia — Give drug looks unavailable until a drug and a dose are in (drug only: still waiting)', [d0, d1, d2] == ['true', 'true', 'false'], [d0, d1, d2])
    ok('n193: Anesia — pressing it anyway still says what’s missing', bool(d3), d3)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    if await pg.locator('#anSheet [data-drop]').count(): await pg.click('#anSheet [data-drop]')
    await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=event]').click()"); await pg.wait_for_timeout(500)
    ev0 = await pg.evaluate("document.querySelector('#anSheet [data-ok]').getAttribute('aria-disabled')")
    await pg.click('#anSheet [data-chips=kind] .an-chip >> nth=0'); await pg.wait_for_timeout(150)
    ev1 = await pg.evaluate("[document.querySelector('#anSheet [data-ok]').getAttribute('aria-disabled'), document.querySelector('#anSheet [name=kind]').value]")
    ok('n193: Anesia — Add (event) waits for what happened', ev0 == 'true' and (ev1[0] == 'false' or ev1[1] == 'note'), [ev0, ev1])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    if await pg.locator('#anSheet [data-drop]').count(): await pg.click('#anSheet [data-drop]')
    await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-act=vitals]').click()"); await pg.wait_for_selector('#anVForm'); await pg.wait_for_timeout(300)
    v0 = await pg.evaluate("document.querySelector('#anVForm [type=submit]').getAttribute('aria-disabled')")
    await pg.fill('#nv_hr', '80'); await pg.wait_for_timeout(100)
    v1 = await pg.evaluate("document.querySelector('#anVForm [type=submit]').getAttribute('aria-disabled')")
    ok('n193: Anesia — Save vitals waits for at least one value', v0 == 'true' and v1 == 'false', [v0, v1])
    ok('no new page errors (n193 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n194', title='n194: full screen (HIG Going full screen)',
         apps=['anesia', 'flow', 'topbar'], topics=['behaviour'])
async def s_n194(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(700)
    await pg.click('#rdDisplayBtn'); await pg.wait_for_timeout(500)
    S1 = "[document.body.classList.contains('rd-display'), !!document.fullscreenElement, (document.getElementById('rdDisplayBtn')||{getAttribute(){return null}}).getAttribute('aria-pressed'), getComputedStyle(document.querySelector('.topnav')).display!=='none', location.pathname]"
    f1 = await pg.evaluate(S1)
    # n305: Rounds is its own page — leaving it is going to another page, so Display (full screen) ends there; coming back is plain Rounds
    async with pg.expect_navigation(): await pg.evaluate("switchApp('flow')")
    await pg.wait_for_selector('#subnavFlow .switcher.pvx-sw', state='attached'); await pg.wait_for_timeout(600); f2 = await pg.evaluate(S1)
    await to_rounds(pg, 600); f3 = await pg.evaluate(S1)
    ok('n194: Rounds Display — full screen, large type, the button says it’s on (aria-pressed)', f1[:3] == [True, True, 'true'], f1)
    ok('n194: leaving Rounds (its own page now) leaves full screen with the shared top bar; coming back is Rounds without Display (full screen needs a tap)',
       f2[0] is False and f2[1] is False and f2[3] is True and f2[4] == '/' and f3[0] is False and f3[2] == 'false' and f3[4] == '/rounds/', [f2, f3])
    await pg.click('#rdDisplayBtn'); await pg.wait_for_timeout(500)
    await pg.evaluate("document.exitFullscreen()"); await pg.wait_for_timeout(500); f4 = await pg.evaluate(S1)
    ok('n194: leaving full screen (Esc) ends Display too — the top bar is never hidden in a normal window', f4[0] is False and f4[2] == 'false' and f4[3] is True, f4)
    await pg.click('#rdDisplayBtn'); await pg.wait_for_timeout(400); await pg.click('#rdDisplayBtn'); await pg.wait_for_timeout(500); f6 = await pg.evaluate(S1)
    ok('n194: turning Display off with its button also leaves full screen', f6[:3] == [False, False, 'false'], f6)
    ok('no new page errors (n194 Rounds)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1920, 1080))
    await pg.goto(f'http://127.0.0.1:{PORT}/?tv=1'); await pg.wait_for_timeout(2500)
    t0 = await pg.evaluate("[document.body.classList.contains('tv-mode'), !!document.getElementById('fsHint'), !!document.fullscreenElement]")
    await pg.mouse.click(300, 300); await pg.wait_for_timeout(600)
    t1 = await pg.evaluate("[!!document.fullscreenElement, document.body.classList.contains('fs-mode')]")
    await pg.wait_for_timeout(3300)
    tb = await pg.evaluate("document.getElementById('fsExit').classList.contains('show')")
    await pg.evaluate("document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))"); await pg.wait_for_timeout(100)
    ta = await pg.evaluate("document.getElementById('fsExit').classList.contains('show')")
    ok('n194: Lobby TV — a tap shows “Exit Full Screen”, like moving the mouse', t0[0] and t1[0] and tb is False and ta is True, [t0, t1, tb, ta])
    await pg.evaluate("document.exitFullscreen()"); await pg.wait_for_timeout(700)
    t2 = await pg.evaluate("[!!document.fullscreenElement, !!document.getElementById('fsHint')]")
    await pg.mouse.click(400, 400); await pg.wait_for_timeout(600)
    t3 = await pg.evaluate("[!!document.fullscreenElement, !!document.getElementById('fsHint')]")
    ok('n194: Lobby TV — if full screen ends the tap-to-enter prompt comes back, and a tap goes back to full screen', t2 == [False, True] and t3 == [True, False], [t2, t3])
    ok('no new page errors (n194 lobby)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(600)
    X = "document.documentElement.classList.contains('an-expanded')"
    await pg.click('#anExpand'); await pg.wait_for_timeout(500)
    await pg.click('.an-back'); await pg.wait_for_selector('[data-open]'); await pg.wait_for_timeout(600)
    a1 = await pg.evaluate("[" + X + ", getComputedStyle(document.getElementById('pvxTopnav')).display!=='none']")
    await pg.click('[data-open="an_train1"]'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(700)
    a2 = await pg.evaluate(X)
    ok('n194: Anesia — Expanded is remembered: the Records list shows the top bar, the next record opens expanded', a1 == [False, True] and a2 is True, [a1, a2])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    await pg.click('.an-back'); await pg.wait_for_selector('[data-open]'); await pg.wait_for_timeout(500)
    await pg.click('[data-open="an_train1"]'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(700)
    a3 = await pg.evaluate(X)
    ok('n194: Anesia — turning Expanded off (Esc) is remembered too', a3 is False, a3)
    ok('no new page errors (n194 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n195', title='n195: launching (HIG Launching)',
         apps=['anesia', 'flow'], topics=['behaviour'])
async def s_n195(br):
    FRAMES = """window.__fr=[];(function(){var t0=performance.now();function snap(){try{var b=document.body,d=document.documentElement;__fr.push([Math.round(performance.now()),!!b,b?getComputedStyle(b).backgroundColor:'',d?d.className:'']);}catch(e){}
      if(performance.now()-t0<1800) requestAnimationFrame(snap);} requestAnimationFrame(snap);})();"""
    def lum(c):
        import re as _re
        v = [int(x) for x in _re.findall(r'\d+', c)[:3]]
        return sum(v) / 3 if len(v) == 3 else None
    for dark in (True, False):
        ctx, pg, errs = await flow_page((1440, 900), dark=dark, extra=FRAMES)
        fr = await pg.evaluate("window.__fr")
        ls = [lum(f[2]) for f in fr if f[1] and f[2] and lum(f[2]) is not None and not f[2].startswith('rgba(0, 0, 0, 0')]
        boot = await pg.evaluate("[document.documentElement.className, document.querySelector('meta[name=theme-color]').content]")
        if dark: ok('n195: dark launch — every frame is already dark (no light page fading in)', ls and max(ls) < 40, [len(ls), max(ls) if ls else None])
        else: ok('n195: light launch — every frame is light', ls and min(ls) > 200, [len(ls), min(ls) if ls else None])
        ok('n195: theme transitions come back once the first screen is up; the status bar follows the theme (%s)' % ('dark' if dark else 'light'),
           'pvx-boot' not in boot[0] and boot[1] == ('#0A1222' if dark else '#F2F4F8'), boot)
        await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate(SEEDP) if 'SEEDP' in dir() else None
    await pg.evaluate("(()=>{const now=Date.now();for(let i=0;i<40;i++)PATIENTS.push(patient({name:'Scroll'+i,last:'Test',owner:'Synthetic',status:'Waiting',room:'Lobby',arrival:new Date(now-30*60000),prio:3,doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();})()")
    await pg.click('#switcher .seg[data-view="list"]'); await pg.wait_for_timeout(900)   # n363 settles a view's place for up to 350 ms after it opens
    await pg.evaluate("(()=>{ const s=document.getElementById('stage'); s.style.scrollBehavior='auto'; s.scrollTop=600; s.style.scrollBehavior=''; })()"); await pg.wait_for_timeout(500)
    y0 = await pg.evaluate("document.getElementById('stage').scrollTop")
    await pg.reload(); await pg.wait_for_selector('#subnavFlow .switcher.pvx-sw', state='attached'); await pg.wait_for_timeout(500)
    await pg.evaluate("(()=>{const now=Date.now();for(let i=0;i<40;i++)PATIENTS.push(patient({name:'Scroll'+i,last:'Test',owner:'Synthetic',status:'Waiting',room:'Lobby',arrival:new Date(now-30*60000),prio:3,doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();})()")
    await pg.wait_for_timeout(1500)
    r1 = await pg.evaluate("[(document.querySelector('#switcher .seg.active')||{dataset:{}}).dataset.view, location.hash, document.getElementById('stage').scrollTop]")
    ok('n195: Flow reopens on the view you left (Patients), with no #app left in the address', r1[0] == 'list' and r1[1] == '', r1)
    ok('n195: …and at the scroll position you left', y0 > 300 and abs(r1[2] - y0) < 40, [y0, r1[2]])
    await to_ultrasound(pg, 600); await pg.evaluate("switchUsView('queue')"); await pg.wait_for_timeout(400)
    await pg.goto(f'http://127.0.0.1:{PORT}/'); await pg.wait_for_selector('#subnavUs', state='attached', timeout=15000); await pg.wait_for_timeout(1500)
    r2 = await pg.evaluate("[currentApp, typeof currentUsView!=='undefined'?currentUsView:null, location.pathname]")
    ok('n195: …and in the app you left (Ultrasound › Queue, its own page since n333), without the Flow board showing first', r2 == ['ultrasound', 'queue', '/ultrasound/'], r2)
    await to_rounds(pg, 600)
    await pg.goto(f'http://127.0.0.1:{PORT}/'); await pg.wait_for_timeout(2500)
    r3 = await pg.evaluate("[location.pathname, typeof currentApp!=='undefined'?currentApp:null]")
    ok('n195/n243/n305: after using Rounds, opening Flow’s address by itself reopens Rounds — now its own page, /rounds/', r3 == ['/rounds/', 'rounds'], r3)
    await pg.goto(f'http://127.0.0.1:{PORT}/#app=flow'); await pg.wait_for_selector('#subnavFlow .switcher.pvx-sw', state='attached'); await pg.wait_for_timeout(1500)
    ok('n195: a link that names an app still wins (#app=flow opens Flow, not the remembered Rounds)', await pg.evaluate("currentApp") == 'flow')
    await to_rounds(pg, 600)
    await pg.goto(f'http://127.0.0.1:{PORT}/?tv=1'); await pg.wait_for_timeout(2500)
    r4 = await pg.evaluate("[currentApp, document.body.classList.contains('tv-mode')]")
    ok('n195: the lobby TV (?tv=1) is never redirected by what a workstation remembered', r4 == ['flow', True], r4)
    ok('no new page errors (n195 Flow)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    a1 = await pg.evaluate("[location.hash, !!document.querySelector('.an-chart')]")
    ok('n195: Anesia — launching without a record reopens the case still under anesthesia', a1 == ['#r=an_train1', True], a1)
    await pg.click('.an-back'); await pg.wait_for_selector('[data-open]'); await pg.wait_for_timeout(400)
    await pg.goto(URL); await pg.wait_for_timeout(2000)
    a2 = await pg.evaluate("[location.hash, !!document.querySelector('[data-open]'), localStorage.getItem('anesia:last')]")
    ok('n195: Anesia — going back to Records on purpose is remembered (the next launch stays on the list)', a2 == ['', True, None], a2)
    await pg.goto(URL + '#r=an_train2'); await pg.wait_for_selector('.an-chart, .an-rhead'); await pg.wait_for_timeout(500)
    await pg.goto(URL); await pg.wait_for_timeout(2000)
    a3 = await pg.evaluate("[location.hash, !!document.querySelector('[data-open]')]")
    ok('n195: Anesia — a case that has ended doesn’t reopen; the list does', a3 == ['', True], a3)
    ok('no new page errors (n195 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n196', title='n196: offering help (HIG Offering help)',
         apps=['anesia', 'treatment', 'flow', 'or', 'sgvp'], topics=['behaviour'])
async def s_n196(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("(()=>{const now=Date.now();[['Waiting','Lobby'],['Exam','Room 1']].forEach((v,i)=>PATIENTS.push(patient({name:'Help'+i,last:'Test',owner:'Synthetic',status:v[0],room:v[1],arrival:new Date(now-30*60000),prio:3,doctor:'unassigned',species:'Canine',timeline:[]})));renderAll();})()")
    await pg.click('#switcher .seg[data-view="flow"]'); await pg.wait_for_timeout(400)
    h1 = await pg.evaluate("""(()=>{const t=s=>{const e=document.querySelector(s);return e&&e.getAttribute('title')};
      openDrawer(PATIENTS.find(x=>x.name==='Help0').id);
      return {luna:t('#searchLuna'),move:t('#board .pvx-move[data-kind=stage]'),talk:t('#fvTalk'),name:(document.querySelector('.editable-hint')||{}).title}})()""")
    ok('n196: tooltips say what the control does (search, Move to another stage, Edit name, talk, role view)', h1['luna'] == 'Search patients, rooms and commands' and h1['move'] == 'Move to another stage' and h1['name'] == 'Edit name' and h1['talk'] in ('Click, or hold Space, to talk', 'Voice needs internet. Typing commands in the search bar still works.'), h1)
    bad = await pg.evaluate("[...document.querySelectorAll('[title]')].map(e=>e.title).filter(t=>/L\\.U\\.N\\.A\\.|per-user enforcement|click to |Click to |Low end −|^Move…$|Double-click/.test(t))")
    ok('n196: no tooltip names the thing or uses developer wording any more', not bad, bad)
    th = await pg.evaluate("(document.querySelector('.theme-toggle')||{}).title")
    ths = [open(os.path.join(BUILD, f), encoding='utf-8').read().count('title="Switch light and dark" aria-label="Switch light and dark"') for f in ('index.html', 'anesia/index.html', 'treatment/index.html', 'or/index.html')]
    ok('n196: the theme button has one name in Flow, Anesia, Treatment Sheets and the OR (“Switch light and dark”)', th == 'Switch light and dark' and ths == [1, 1, 1, 1], [th, ths])
    await to_ultrasound(pg, 800)   # n333
    role = await pg.evaluate("(document.getElementById('usxRole')||{getAttribute:()=>null}).getAttribute('title')")
    ok('n196: …and Ultrasound’s role view says what it does (on its own page since n333)', role == 'Choose your view: Internal Medicine controls, or view only', role)
    hint_m = await pg.evaluate("switchUsView('completed'), document.querySelector('.usx-sec .hint').textContent")
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(700)
    await pg.evaluate("(()=>{const r=document.querySelector('#rdList .rd-row');r&&r.querySelector('.rd-rowmain,.rd-name')&&(r.querySelector('.rd-rowmain')||r).click()})()"); await pg.wait_for_timeout(600)
    m0 = await pg.evaluate("(()=>{const e=document.querySelector('.rd-fin-edit[data-fin-key]');return e&&[e.getAttribute('role'),e.tabIndex,e.title]})()")
    if not m0:
        await pg.evaluate("(()=>{const r=document.querySelector('#rdList .rd-row');r&&r.click()})()"); await pg.wait_for_timeout(600)
        m0 = await pg.evaluate("(()=>{const e=document.querySelector('.rd-fin-edit[data-fin-key]');return e&&[e.getAttribute('role'),e.tabIndex,e.title]})()")
    if m0:
        await pg.evaluate("(()=>{const e=document.querySelector('.rd-fin-edit[data-fin-key]');e.scrollIntoView({block:'center'});e.focus();})()")   # n214: no wait for the row's motion to settle (was a timing flake)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        m3 = await pg.evaluate("!!document.querySelector('.rd-fin-inline')")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        m2 = await pg.evaluate("!document.querySelector('.rd-fin-inline')")
        if not await pg.locator('.rd-fin-edit[data-fin-key]').count():
            await pg.evaluate("(()=>{const r=document.querySelector('#rdList .rd-row');r&&(r.querySelector('.rd-rowmain')||r).click()})()"); await pg.wait_for_timeout(600)
        await pg.locator('.rd-fin-edit[data-fin-key] >> nth=0').scroll_into_view_if_needed(); await pg.click('.rd-fin-edit[data-fin-key] >> nth=0'); await pg.wait_for_timeout(300)
        m1 = await pg.evaluate("!!document.querySelector('.rd-fin-inline')")
    else: m1 = m2 = m3 = None
    ok('n196: Rounds money fields edit with one click (a button, “Edit low end” and so on, n312); Esc backs out; Return edits from the keyboard', (m0 or [None])[:2] == ['button', 0] and str((m0 or ['', '', ''])[2]).startswith('Edit ') and m1 and m2 and m3, [m0, m1, m2, m3])
    ok('no new page errors (n196 Flow)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1024, 1366), touch=True)
    await to_ultrasound(pg, 800)   # n333
    hint_t = await pg.evaluate("switchUsView('completed'), document.querySelector('.usx-sec .hint').textContent")
    ok('n196: help text says Tap on a touch screen, Click with a mouse (“… a row to review the case”)', hint_m == 'Click a row to review the case' and hint_t == 'Tap a row to review the case', [hint_m, hint_t])
    await ctx.close()
    # Anesia
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    a1 = await pg.evaluate("[...document.querySelectorAll('.an-tips')].map(e=>e.textContent)")
    a1in = await pg.evaluate("!!document.querySelector('.an-chartp .an-tips.an-hint')")
    ok('n196: Anesia — one tip, one feature, at the foot of the chart (no all-in-one banner)', len(a1) == 1 and a1[0].startswith('Click any value on the chart') and 'Undo' not in a1[0] and '⌥' not in a1[0] and a1in, [a1, a1in])
    await pg.evaluate("document.querySelector('[data-entry]').click()"); await pg.wait_for_timeout(600); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    a2 = await pg.evaluate("[document.querySelectorAll('.an-tips').length, localStorage.getItem('anesia:v1:tip:value')]")
    ok('n196: Anesia — opening a value retires the chart-value tip for good', a2 == [0, '1'], a2)
    for act in ('vitals', 'event', 'output'):
        await pg.click(f'[data-act={act}]'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        if await pg.locator('#anSheet [data-drop]').count(): await pg.click('#anSheet [data-drop]'); await pg.wait_for_timeout(300)
    await pg.reload(); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    a3 = await pg.evaluate("[...document.querySelectorAll('.an-tips')].map(e=>e.textContent)")
    ok('n196: Anesia — the keyboard tip waits for another day (one tip a day)', a3 == [], a3)
    await pg.evaluate("localStorage.setItem('anesia:v1:tip:shown', JSON.stringify({id:'value',day:'Mon Jan 01 2001'}))"); await pg.reload(); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    a4 = await pg.evaluate("[...document.querySelectorAll('.an-tips')].map(e=>e.textContent)")
    ok('n196: Anesia — after three toolbar clicks with the mouse, the next day’s tip is the keyboard one (⌥V vitals …)', len(a4) == 1 and a4[0].startswith(('Press ⌥V for vitals', 'Press Alt+V for vitals')), a4)   # n438: this computer's keys
    await pg.keyboard.press('Alt+KeyE'); await pg.wait_for_timeout(500); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.reload(); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    a5 = await pg.evaluate("[document.querySelectorAll('.an-tips').length, localStorage.getItem('anesia:v1:tip:kb')]")
    ok('n196: Anesia — using a shortcut retires the keyboard tip', a5 == [0, '1'], a5)
    ok('no new page errors (n196 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n197', title='n197: notifications (HIG Managing notifications)',
         apps=['anesia', 'flow'], topics=['notifications'])
async def s_n197(br):
    ctx, pg, errs = await flow_page((1440, 900))
    MK = """([name,crit])=>{const now=Date.now();const p=patient({name:name,last:'Test',owner:'Synthetic',status:'Exam',room:'Room 2',arrival:new Date(now-60*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]});
      p.ultrasound={study:'Abdominal Ultrasound',status:'completed',requestStatus:'completed',completedAt:new Date(now-5*60000),performingDoctor:null,criticalFinding:crit,doctorDiscussionNeeded:false};PATIENTS.push(p);renderAll();return p.id}"""
    pid = await pg.evaluate(MK, ['Crit1', True]); await pg.wait_for_timeout(400)
    await pg.click('#switcher .seg[data-view="flow"]'); await pg.wait_for_timeout(500)
    c1 = await pg.evaluate("""(pid=>{const card=document.querySelector('#board .card[data-pid="'+pid+'"]');return {flag:!!(card&&card.querySelector('.us-flag.crit')),text:card&&(card.querySelector('.us-flag.crit')||{}).textContent}})""", pid)
    await pg.click('#switcher .seg[data-view="dashboard"]'); await pg.wait_for_timeout(600)
    c2 = await pg.evaluate("""(pid=>{const it=document.querySelector('#attnList .attn-item[data-key="uscrit:'+pid+'"]');return {item:!!it,first:it===document.querySelector('#attnList .attn-item'),text:it&&it.textContent.replace(/\\s+/g,' ').trim().slice(0,80),x:it&&(it.querySelector('.attn-clear')||{}).getAttribute&&it.querySelector('.attn-clear').getAttribute('aria-label'),badge:it&&(it.querySelector('.overdue-text')||{}).textContent}})""", pid)
    ok('n197: a critical ultrasound finding shows on the requesting doctor’s board (red flag on the card)', c1['flag'] and 'Critical ultrasound finding' in (c1['text'] or ''), c1)
    ok('n197: …and stays at the top of the Attention Center until someone marks it seen', c2['item'] and c2['first'] and c2['x'] == 'Mark seen' and c2['badge'] == 'CRITICAL', c2)
    await pg.click(f'#attnList .attn-item[data-key="uscrit:{pid}"] .attn-clear'); await pg.wait_for_timeout(500)
    c3 = await pg.evaluate("""(pid=>{const p=PATIENTS.find(x=>x.id===pid);const db=usToDb(p.ultrasound);return {seen:!!p.ultrasound.critSeenAt,by:p.ultrasound.critSeenBy,db:!!db.critSeenAt,tl:(p.timeline||[]).some(t=>t.label==='Critical ultrasound finding seen'),item:!!document.querySelector('#attnList .attn-item[data-key="uscrit:'+pid+'"]')}})""", pid)
    ok('n197: Mark seen records who and when (timeline, saved with the visit) and clears the item and flag', c3['seen'] and c3['by'] and c3['db'] and c3['tl'] and not c3['item'], c3)
    await pg.wait_for_timeout(6500)
    pid2 = await pg.evaluate(MK, ['Crit2', True]); await pg.wait_for_timeout(800)
    m1 = await pg.evaluate("""(()=>{const n=[...document.querySelectorAll('#notes .note')].find(x=>/Critical ultrasound finding/.test(x.textContent));return n&&{sticky:n.classList.contains('sticky'),role:n.getAttribute('role'),open:!!n.querySelector('.n-act'),said:(document.getElementById('pvxDndLive')||{}).textContent}})()""")
    await pg.wait_for_timeout(5000)
    m2 = await pg.evaluate("!![...document.querySelectorAll('#notes .note')].find(x=>/Critical ultrasound finding/.test(x.textContent)&&!x.classList.contains('hide'))")
    ok('n197: when one arrives, other staff screens get a message with Open that stays and is read aloud', m1 and m1['sticky'] and m1['role'] == 'alert' and m1['open'] and 'Critical ultrasound finding: Crit2' in (m1['said'] or '') and m2, [m1, m2])
    await to_ultrasound(pg, 8600)   # n333: Ultrasound's own page; past the 8 s start-up quiet
    n0 = await pg.evaluate("[...document.querySelectorAll('#notes .note')].filter(x=>/Critical ultrasound finding/.test(x.textContent)).length")
    await pg.evaluate(MK, ['Crit3', True]); await pg.wait_for_timeout(3800)
    n1 = await pg.evaluate("[...document.querySelectorAll('#notes .note')].filter(x=>/Critical ultrasound finding/.test(x.textContent)).length")
    ok('n197: …but not on Ultrasound’s own screens (the person who flagged it)', n1 == n0, [n0, n1])
    await to_flow(pg, 600)
    src = open(os.path.join(BUILD, 'ultrasound', 'app.js'), encoding='utf-8').read()   # n333: the IM screens' code is Ultrasound's own
    ok('n197: the IM screen gets one plain confirmation, not a second toast about its own action', "notify('Critical finding'" not in src and "critical finding flagged" in src)
    f = await pg.evaluate("""(async()=>{document.querySelectorAll('#notes .note').forEach(n=>n.remove());notify('Not saved','The form changed on another screen',{icon:'info'});notify('Patient moved','Help · Room 1',{icon:'move'});
      await new Promise(r=>setTimeout(r,5200)); const ns=[...document.querySelectorAll('#notes .note:not(.hide)')].map(n=>n.querySelector('.n-title').textContent);
      const fail=[...document.querySelectorAll('#notes .note')].find(n=>/Not saved/.test(n.textContent)); const role=fail&&fail.getAttribute('role'); fail&&fail.querySelector('.n-x').click(); await new Promise(r=>setTimeout(r,600));
      return {after5s:ns,role,closed:![...document.querySelectorAll('#notes .note')].some(n=>/Not saved/.test(n.textContent)),live:document.getElementById('notes').getAttribute('aria-live')}})()""")
    ok('n197: a failure (“Not saved”) stays until dismissed; a confirmation still fades after ~4 s', f['after5s'] == ['Not saved'] and f['role'] == 'alert' and f['closed'], f)
    ok('n197: Flow’s messages are announced (the message area is a live region)', f['live'] == 'polite', f)
    await pg.click('#subnavFlow .fab-add, .fab-add'); await pg.wait_for_timeout(400)
    ch = await pg.evaluate("[(document.getElementById('opsChime')||{}).getAttribute&&document.getElementById('opsChime').getAttribute('aria-checked'), (document.getElementById('opsChimeS')||{}).textContent]")
    await pg.click('#opsChime'); await pg.wait_for_timeout(200)
    ch2 = await pg.evaluate("[document.getElementById('opsChime').getAttribute('aria-checked'), document.getElementById('opsChimeS').textContent, localStorage.getItem('pvx:sound:reminder')]")
    ok('n197: Operations › Reminder chime turns the 2-minute reminder off on this screen (remembered); the first critical chime always plays', ch == ['true', 'On · this screen'] and ch2 == ['false', 'Off · this screen', 'off'] and "localStorage.getItem('pvx:sound:reminder')==='off') return;" in src, [ch, ch2])
    ok('no new page errors (n197 Flow)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    a1 = await pg.evaluate("(async()=>{anesiaSay('Cefazolin redose is due'); await new Promise(r=>setTimeout(r,150)); const e=document.getElementById('anSr'); return [e&&e.getAttribute('aria-live'), e&&e.textContent]})()")
    asrc = open(os.path.join(BUILD, 'anesia/app.js'), encoding='utf-8').read()
    ok('n197: Anesia — an antibiotic redose turning due is announced once (polite), like Vitals due', a1 == ['polite', 'Cefazolin redose is due'] and "srSay(a.name + ' redose '" in asrc, a1)
    ok('no new page errors (n197 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n198', title='n198: action sheets (HIG Action sheets)',
         apps=['anesia', 'flow'], topics=['sheets-alerts'])
async def s_n198(br):
    ctx, pg, errs = await flow_page((390, 844), touch=True)
    await pg.evaluate("(()=>{const b=document.createElement('button');b.id='n198o';b.textContent='open';b.style.cssText='position:fixed;left:20px;top:300px;z-index:1';document.body.appendChild(b);b.focus();showConfirm('Clear all attention items?','Clear All',()=>{window.__n198ok=1},{sub:'Patient records will not be changed.',danger:true});})();0")
    await pg.wait_for_timeout(500)
    q = await pg.evaluate("""(()=>{const b=document.getElementById('confirmBox').getBoundingClientRect(),c=document.getElementById('confirmCancel').getBoundingClientRect(),o=document.getElementById('confirmOk').getBoundingClientRect();
      return {sheet:document.getElementById('confirmBox').classList.contains('pvx-as'),bottomGap:Math.round(innerHeight-b.bottom),w:Math.round(b.width),okAbove:o.bottom<=c.top,gap:Math.round(c.top-o.bottom),okH:Math.round(o.height),cW:Math.round(c.width),focus:document.activeElement.id,red:(()=>{const m=getComputedStyle(document.getElementById('confirmOk')).backgroundColor.match(/\d+/g).map(Number);return m[0]>180&&m[1]<100&&m[2]<100})()}})()""")
    await shot(pg, 'n198-phone-confirm')
    ok('n198: on a phone a confirmation is an action sheet from the bottom — full width, 48 px buttons, the action first and Cancel last, set apart', q['sheet'] and q['bottomGap'] < 40 and q['w'] > 360 and q['okAbove'] and q['gap'] >= 12 and q['okH'] >= 44 and q['cW'] > 340, q)
    ok('n198: a destructive confirmation is red and has no default (n209: focus on the alert itself, so Return can’t clear everything)', q['focus'] == 'confirmBox' and q['red'], q)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    e1 = await pg.evaluate("[document.getElementById('confirmBox').classList.contains('open'), document.activeElement.id, !!window.__n198ok]")
    ok('n198: Esc cancels the confirmation and focus returns to the button that opened it', e1 == [False, 'n198o', False], e1)
    await to_rounds(pg); await pg.evaluate("(()=>{const b=document.createElement('button');b.id='n198o';b.textContent='open';b.style.cssText='position:fixed;left:20px;top:300px;z-index:1';document.body.appendChild(b);b.focus()})()")   # n305: Rounds' menus live on Rounds' page
    await pg.evaluate("(()=>{const a=document.getElementById('n198o');a.style.top='500px';rdMenu(a,Array.from({length:22},(_,i)=>({value:'d'+i,label:'Dr Person '+i,on:i===3})).concat([{value:'__clear',label:'Clear next doctor'}]),v=>{window.__n198pick=v});})();0")
    await pg.wait_for_timeout(400)
    r1 = await pg.evaluate("""(()=>{const m=document.querySelector('.rd-menu');const g=m.querySelector('.rd-asgroup'),c=m.querySelector('.rd-ascancel'),last=[...m.querySelectorAll('button[data-v]')].pop();const gr=g.getBoundingClientRect(),cr=c.getBoundingClientRect();
      return {as:m.classList.contains('rd-as'),fits:cr.bottom<=innerHeight&&gr.top>=0,scrolls:g.scrollHeight>g.clientHeight,cancelLast:cr.top>gr.bottom,lastDanger:last.classList.contains('danger')&&last.textContent==='Clear next doctor',sep:!!m.querySelector('.rd-msep'),role:m.querySelector('[role=menu]')&&m.querySelector('[role=menu]').getAttribute('role'),rowH:Math.round(m.querySelector('button[data-v]').getBoundingClientRect().height),focus:document.activeElement.textContent,checked:document.activeElement.getAttribute('aria-checked')}})()""")
    await shot(pg, 'n198-phone-menu')
    ok('n198: on a phone a Rounds menu is an action sheet with Cancel, and fits the screen', r1['as'] and r1['fits'] and r1['cancelLast'] and r1['role'] == 'menu', r1)
    ok('n198: Rounds menu — destructive row red, last, after a divider; 44 px+ rows; opens on the current choice', r1['lastDanger'] and r1['sep'] and r1['rowH'] >= 44 and r1['focus'] == 'Dr Person 3' and r1['checked'] == 'true', r1)
    await pg.click('.rd-ascancel'); await pg.wait_for_timeout(200)
    r2 = await pg.evaluate("[!!document.querySelector('.rd-menu'), document.activeElement.id, window.__n198pick||null]")
    ok('n198: Cancel closes the sheet without choosing and returns focus', r2 == [False, 'n198o', None], r2)
    ok('no new page errors (n198 Flow phone)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1180, 820))
    await pg.evaluate("(()=>{const b=document.createElement('button');b.id='n198o';b.textContent='open';b.style.cssText='position:fixed;left:20px;top:600px;z-index:1';document.body.appendChild(b);b.focus();showConfirm('Move patient to Comfort Room?','Move Patient',()=>{});})();0")
    await pg.wait_for_timeout(500)
    q2 = await pg.evaluate("[document.getElementById('confirmBox').classList.contains('pvx-as'), document.activeElement.id]")
    ok('n198: iPad and Mac keep the centred box; a normal confirmation focuses its action', q2 == [False, 'confirmOk'], q2)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await to_rounds(pg); await pg.evaluate("(()=>{const b=document.createElement('button');b.id='n198o';b.textContent='open';b.style.cssText='position:fixed;left:20px;top:600px;z-index:1';document.body.appendChild(b);b.focus()})()")   # n305: Rounds' menus live on Rounds' page
    await pg.evaluate("(()=>{const a=document.getElementById('n198o');rdMenu(a,Array.from({length:22},(_,i)=>({value:'d'+i,label:'Dr Person '+i})).concat([{value:'undo',label:'Undo last extension'}]),v=>{window.__n198pick=v});})();0")
    await pg.wait_for_timeout(300)
    r3 = await pg.evaluate("""(()=>{const m=document.querySelector('.rd-menu'),r=m.getBoundingClientRect(),a=document.getElementById('n198o').getBoundingClientRect();return {as:m.classList.contains('rd-as'),fits:r.top>=0&&r.bottom<=innerHeight,up:r.bottom<=a.top,role:m.getAttribute('role'),last:[...m.querySelectorAll('button')].pop().className}})()""")
    await shot(pg, 'n198-wide-menu')
    ok('n198: wider screens — the Rounds menu fits the screen (opens upward when there’s no room below), role=menu', (not r3['as']) and r3['fits'] and r3['up'] and r3['role'] == 'menu' and 'danger' in r3['last'], r3)
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('End')
    k1 = await pg.evaluate("document.activeElement.textContent")
    await pg.keyboard.press('Home'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    k2 = await pg.evaluate("[window.__n198pick, !!document.querySelector('.rd-menu')]")
    await pg.evaluate("rdMenu(document.getElementById('n198o'),[{value:'a',label:'A'},{value:'b',label:'B'}],()=>{});0"); await pg.wait_for_timeout(100)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
    k3 = await pg.evaluate("[!!document.querySelector('.rd-menu'), document.activeElement.id]")
    ok('n198: arrow keys, Home and End move through the menu, Return picks, Esc closes and returns focus', k1 == 'Undo last extension' and k2 == ['d1', False] and k3 == [False, 'n198o'], [k1, k2, k3])
    src = flow_code()   # n383: Flow's code is in assets/flow/
    ok('n198: wording — the discharge title is a question with a one-line message; the Rounds button names the action', "on the treatment sheet?','Open sheet'" in src and "as '+type.toLowerCase()+'?','Mark '+type.toLowerCase()," in src)   # n209: sentence case
    ok('no new page errors (n198 Flow wide)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br, vp=(390, 844))
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('[data-act=\"event\"]').click();0"); await pg.wait_for_timeout(500)
    await pg.evaluate("(()=>{const i=document.querySelector('#anSheet form input:not([type=hidden]),#anSheet form textarea');if(i){i.value='x';i.dispatchEvent(new Event('input',{bubbles:true}));}document.querySelector('#anSheet [data-x]').click();})();0")
    await pg.wait_for_timeout(300)
    d1 = await pg.evaluate("""(()=>{const d=document.querySelector('#anSheet [data-drop]'),k=document.querySelector('#anSheet [data-keep]');if(!d||document.querySelector('#anSheet [data-discard]').hidden) return null;const a=d.getBoundingClientRect(),b=k.getBoundingClientRect();return {dropFirst:a.bottom<=b.top,fullW:Math.round(a.width)===Math.round(b.width),h:Math.round(a.height)}})()""")
    await shot(pg, 'n198-anesia-discard')
    ok('n198: Anesia on a phone — Discard (red) comes first, Keep editing below it, full width', d1 and d1['dropFirst'] and d1['fullW'] and d1['h'] >= 44, d1)
    ok('no new page errors (n198 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n199', title='n199: buttons (HIG Buttons)',
         apps=['anesia', 'flow', 'topbar'], topics=['behaviour'])
async def s_n199(br):
    HIT = r"""(view)=>{const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1||r.bottom<0||r.top>innerHeight)return false;let p=e;while(p){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden')return false;p=p.parentElement}return !e.closest('.topnav,[inert],[aria-hidden=true]')};
      const bad=[];[...document.querySelectorAll('button,[role=button]')].filter(vis).forEach(e=>{const r=e.getBoundingClientRect();let w=r.width,h=r.height;const a=getComputedStyle(e,'::after');if(a.content&&a.content!=='none'&&a.position==='absolute'){w=Math.max(w,parseFloat(a.width)||0);h=Math.max(h,parseFloat(a.height)||0)}
        if(Math.min(w,h)<43.5) bad.push(view+': '+((e.innerText||e.getAttribute('aria-label')||e.className)+'').replace(/\s+/g,' ').trim().slice(0,30)+' '+Math.round(w)+'x'+Math.round(h))});return bad}"""
    ctx, pg, errs = await flow_page((1180, 820), touch=True)
    await pg.evaluate("""(()=>{const now=Date.now();[['Waiting','Lobby'],['Exam','Room 1']].forEach((v,i)=>{PATIENTS.push(patient({name:'Btn'+i,last:'Test',owner:'Synthetic',status:v[0],room:v[1],arrival:new Date(now-(30+i*20)*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]}))});renderAll();})();0""")
    await pg.wait_for_timeout(400)
    bad = []
    for sg in ('dashboard', 'list', 'flow', 'rooms'):
        await pg.evaluate(f"document.querySelector('#switcher .seg[data-view=\"{sg}\"]').click();0"); await pg.wait_for_timeout(500)
        bad += await pg.evaluate(HIT, sg)
    await pg.evaluate("openDrawer(PATIENTS[PATIENTS.length-1].id);0"); await pg.wait_for_timeout(700)
    bad += await pg.evaluate(HIT, 'drawer')
    await shot(pg, 'n199-ipad-drawer')
    await to_rounds(pg); await pg.wait_for_timeout(900)
    await pg.evaluate("[...document.querySelectorAll('button')].find(b=>/Load sample census/.test(b.textContent)).click();0"); await pg.wait_for_timeout(1200)
    await pg.evaluate("document.querySelector('.rd-row [data-act=toggle]').click();0"); await pg.wait_for_timeout(800)
    bad += await pg.evaluate(HIT, 'rounds')
    await shot(pg, 'n199-ipad-rounds')
    ok('n199: iPad — every Flow button outside the shared top bar is at least 44 × 44 (Command, Patients, Flow, Rooms, drawer, Rounds)', not bad, bad[:20])
    m = await pg.evaluate("""(()=>{const b=[...document.querySelectorAll('button.rd-fact[aria-haspopup=menu]')];const d=document.querySelector('.rd-fact.plain.day');return {n:b.length,chev:b.length&&getComputedStyle(b[0],'::after').borderRightStyle,day:d&&getComputedStyle(d).backgroundColor}})()""")
    ok('n199: Rounds buttons that open a menu show a chevron (aria-haspopup); Hospital Day is plain text', m['n'] >= 3 and m['chev'] == 'solid' and m['day'] in ('rgba(0, 0, 0, 0)', 'transparent'), m)
    o = await pg.evaluate("""(async()=>{const p=PATIENTS.find(x=>x.rounds&&!x.rounds.outcome);rdSetOutcome(p,'Discharged');await new Promise(r=>setTimeout(r,300));const box=document.getElementById('confirmBox'),c=document.getElementById('confirmCancel').getBoundingClientRect(),k=document.getElementById('confirmOk');const w=[Math.round(c.width),Math.round(k.getBoundingClientRect().width)];const fancy=box.classList.contains('confirm-fancy');const lbl=k.textContent;k.click();await new Promise(r=>setTimeout(r,60));return {fancy,w,lbl,done:!!(p.rounds.outcome&&p.rounds.outcome.type==='Discharged')}})()""")
    ok('n199: Rounds › Discharged acts at once (no staged “Confirming…”), with equal-width buttons', (not o['fancy']) and o['done'] and abs(o['w'][0] - o['w'][1]) <= 1 and o['lbl'] == 'Mark discharged', o)
    ok('no new page errors (n199 Flow iPad)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    mac = await pg.evaluate("[Math.round(document.querySelector('#switcher .seg').getBoundingClientRect().height), Math.round(document.querySelector('.attn-clearall').getBoundingClientRect().height)]")
    ok('n199: Mac sizes are unchanged (sub-nav tabs, Clear all)', mac[0] < 44 and mac[1] < 44, mac)
    cl = await pg.evaluate("(()=>{const b=document.querySelectorAll('#switcher .seg')[1].getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()")
    await pg.mouse.move(cl[0], cl[1]); await pg.mouse.down(); await pg.wait_for_timeout(400)
    pr = await pg.evaluate("(()=>{const c=getComputedStyle(document.querySelectorAll('#switcher .seg')[1]);return [c.filter,c.scale]})()")
    await pg.mouse.up(); await pg.wait_for_timeout(300)
    ok('n199: buttons have a press state (darker fill and a small scale while pressed)', 'brightness(0.88)' in pr[0] and pr[1] == '0.97', pr)
    src = flow_code()
    old = [w for w in ('>Add Flag<', '>Clear All<', '>Move Patient<', '>Request Records<', '>Full Screen<', '>Start Rounds<', "'Discharge Ready'", "'All Patients'", '>Not Reviewed', '>+24 Hours<', "'Set Unavailable'", '>Edit Order<', '>IM Controls<') if w in src]
    ok('n199: Flow’s buttons use sentence case (Add flag, Clear all, Move patient, Request records, Start rounds …)', not old, old)
    ok('no new page errors (n199 Flow Mac)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    await pg.click('.an-mon >> nth=1'); await pg.wait_for_selector('#anSheet [data-void]')
    await pg.click('#anSheet [data-void]'); await pg.wait_for_timeout(300)
    await pg.fill('[name=reason]', 'Artifact'); await pg.press('[name=reason]', 'Enter'); await pg.wait_for_timeout(400)
    s1 = await pg.evaluate("[!!document.querySelector('#anSheet [name=reason]'), document.querySelector('#anSheet [data-ok]')&&document.querySelector('#anSheet [data-ok]').className]")
    await pg.click('#anSheet [data-ok]'); await pg.wait_for_timeout(400)
    s2 = await pg.evaluate("!document.querySelector('#anSheet [name=reason]')")
    ok('n199: Anesia — Return in the Reason field doesn’t strike an entry through; pressing the red button does', s1[0] and 'destr' in (s1[1] or '') and s2, [s1, s2])
    ok('no new page errors (n199 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n201', title='n201: context menus (HIG Context menus)',
         apps=['anesia', 'flow'], topics=['menus'])
async def s_n201(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("""(()=>{const now=Date.now();[['Waiting','Lobby'],['Exam','Room 1'],['Exam','Room 2']].forEach((v,i)=>{PATIENTS.push(patient({name:'Ctx'+i,last:'Test',owner:'Synthetic',status:v[0],room:v[1],arrival:new Date(now-(30+i*20)*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]}))});renderAll();})();0""")
    await pg.click('#switcher .seg[data-view="flow"]'); await pg.wait_for_timeout(500)
    pid = await pg.evaluate("PATIENTS.find(p=>p.name==='Ctx1').id")
    card = pg.locator(f'#board .card[data-pid="{pid}"]')
    await card.click(button='right'); await pg.wait_for_timeout(300)
    m1 = await pg.evaluate("""(()=>{const l=document.querySelector('.pvx-cx-list');if(!l)return null;const b=[...l.querySelectorAll('button')];return {labels:b.map(x=>x.querySelector('.l').textContent),subs:b.filter(x=>x.getAttribute('aria-haspopup')).map(x=>x.querySelector('.l').textContent),role:l.getAttribute('role'),focus:document.activeElement.textContent,title:!!document.querySelector('.pvx-cx .pvx-mt'),kbd:/⌘|⌥|Ctrl\+/.test(l.textContent)}})()""")
    ok('n201: right-click on a patient card opens its context menu (Open, Open in new window (n370), Move to ›, Room ›, Assign doctor ›, Send a form…), focus on the first item', m1 and m1['labels'][:6] == ['Open', 'Open in new window', 'Move to', 'Room', 'Assign doctor', 'Send a form…'] and m1['subs'] == ['Move to', 'Room', 'Assign doctor'] and m1['role'] == 'menu' and m1['focus'] == 'Open', m1)
    ok('n201: no title and no keyboard shortcuts in the menu', m1 and not m1['title'] and not m1['kbd'], m1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    await card.click(button='right'); await pg.wait_for_timeout(250)
    await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].find(b=>b.textContent.indexOf('Room')===0).click();0"); await pg.wait_for_timeout(150)
    rm = await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].map(x=>x.querySelector('.l').textContent)")
    ok('n201: Room › lists free rooms only (occupied rooms and the current one are hidden, not dimmed)', 'Room 1' not in rm and 'Room 2' not in rm and 'Room 3' in rm and not any('occupied' in x for x in rm), rm)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    await card.click(button='right'); await pg.wait_for_timeout(250)
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(150)   # n370: Open in new window is second
    m2 = await pg.evaluate("""(()=>{const b=[...document.querySelectorAll('.pvx-cx-list button')].map(x=>x.querySelector('.l').textContent);return b})()""")
    ok('n201: one level of submenu, and it hides what isn’t available (the current stage is not offered)', m2[0] == 'Move to' and 'Exam' not in m2 and 'Waiting' in m2 and 'Diagnostics' in m2, m2)
    await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].find(b=>b.textContent==='Diagnostics').click();0"); await pg.wait_for_timeout(400)
    st = await pg.evaluate(f"[PATIENTS.find(p=>p.id==='{pid}').status, !!document.querySelector('.pvx-cx:not(.out)')]")
    ok('n201: choosing an item does it and closes the menu (Move to › Diagnostics)', st == ['Diagnostics', False], st)
    fx = await pg.evaluate(f"[!!document.querySelector('.pvx-cx:not(.out)'), document.activeElement===document.querySelector('#board .card[data-pid=\"{pid}\"]')||document.activeElement.closest&&!!document.activeElement.closest('#board .card[data-pid=\"{pid}\"]')]")
    ok('n201: Esc closes the menu', fx[0] is False, fx)
    await pg.click('#switcher .seg[data-view="list"]'); await pg.wait_for_timeout(500)
    await pg.locator(f'#tableBody tr[data-pid="{pid}"]').click(button='right'); await pg.wait_for_timeout(250)
    l2 = await pg.evaluate("!!document.querySelector('.pvx-cx-list')")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    inp = await pg.evaluate("(()=>{const i=document.querySelector('input:not([type=hidden])');const e=new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:5,clientY:5,button:2});i.dispatchEvent(e);return [e.defaultPrevented, !!document.querySelector('.pvx-cx:not(.out)')]})()")
    ok('n201: the same menu on Patients rows; text fields keep the system edit menu', l2 and inp == [False, False], [l2, inp])
    await to_rounds(pg); await pg.wait_for_timeout(900)
    await pg.evaluate("[...document.querySelectorAll('button')].find(b=>/Load sample census/.test(b.textContent)).click();0"); await pg.wait_for_timeout(1200)
    await pg.locator('.rd-row[data-pid] > .rd-rowmain').first.click(button='right'); await pg.wait_for_timeout(250)
    r1 = await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].map(x=>x.querySelector('.l').textContent)")
    ok('n201: Rounds rows: Open, Status ›, Take case › (since n326 Open in new window follows Open, with a mouse)', [x for x in r1 if x != 'Open in new window'][:3] == ['Open', 'Status', 'Take case'], r1)
    await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')][0].click();0"); await pg.wait_for_timeout(500)
    op = await pg.evaluate("!!document.querySelector('.rd-row.open')")
    ok('n201: Rounds › Open expands the row', op, op)
    await shot(pg, 'n201-rounds')
    ok('no new page errors (n201 Flow)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((390, 844), touch=True)
    await pg.evaluate("""(()=>{const now=Date.now();PATIENTS.push(patient({name:'Ctx9',last:'Test',owner:'Synthetic',status:'Exam',room:'Room 1',arrival:new Date(now-30*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();})();0""")
    await pg.click('#switcher .seg[data-view="flow"]'); await pg.wait_for_timeout(500)
    bb = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('#board .card[data-pid]')].find(c=>/Ctx9/.test(c.textContent));c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect();return [r.x+r.width/2,r.y+12]})()")
    await pg.wait_for_timeout(200)
    cdp = await ctx.new_cdp_session(pg)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': bb[0], 'y': bb[1]}]}); await pg.wait_for_timeout(700)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(300)
    ph = await pg.evaluate("""(()=>{const x=document.querySelector('.pvx-cx:not(.out)');if(!x)return null;const c=x.querySelector('.pvx-cx-cancel').getBoundingClientRect(),l=x.querySelector('.pvx-cx-list').getBoundingClientRect();return {sheet:x.classList.contains('sheet'),cancelLast:c.top>l.bottom,bottom:Math.round(innerHeight-c.bottom),drawer:!!document.querySelector('#drawer.open,.drawer.open')}})()""")
    await shot(pg, 'n201-phone-hold')
    ok('n201: on a phone, touch and hold shows the menu as a sheet from the bottom with Cancel (and doesn’t open the drawer)', ph and ph['sheet'] and ph['cancelLast'] and ph['bottom'] < 40 and not ph['drawer'], ph)
    await pg.click('.pvx-cx-cancel'); await pg.wait_for_timeout(250)
    ok('n201: Cancel closes it', await pg.evaluate("!document.querySelector('.pvx-cx:not(.out)')"))
    ok('no new page errors (n201 phone)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1180, 820), touch=True)
    await to_rounds(pg); await pg.wait_for_timeout(900)
    await pg.evaluate("[...document.querySelectorAll('button')].find(b=>/Load sample census/.test(b.textContent)).click();0"); await pg.wait_for_timeout(1200)
    o0 = await pg.evaluate("[...document.querySelectorAll('.rd-row[data-pid]')].map(r=>r.dataset.pid).join(',')")
    await pg.evaluate("document.querySelectorAll('.rd-row[data-pid] > .rd-rowmain')[1].scrollIntoView({block:'center'})"); await pg.wait_for_timeout(400)   # n312: the touch tip can push the row below the fold
    bb = await pg.evaluate("(()=>{const r=document.querySelectorAll('.rd-row[data-pid] > .rd-rowmain')[1].getBoundingClientRect();return [r.x+r.width*0.35,r.y+r.height/2]})()")
    cdp = await ctx.new_cdp_session(pg)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': bb[0], 'y': bb[1]}]}); await pg.wait_for_timeout(750)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(300)
    h1 = await pg.evaluate("[!!document.querySelector('.pvx-cx:not(.out) .pvx-cx-list'), !!window.rdRk, !document.body.classList.contains('rd-dragging'), [...document.querySelectorAll('.rd-row[data-pid]')].map(r=>r.dataset.pid).join(',')]")
    await shot(pg, 'n201-ipad-rounds-hold')
    ok('n201: iPad — holding a Rounds row without moving shows its menu instead of reordering (the lift is cancelled)', h1[0] and not h1[1] and h1[2] and h1[3] == o0, h1)
    ok('no new page errors (n201 iPad Rounds)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(500)
    await pg.locator('.an-chart .an-mk[data-entry^="dose:"]').first.click(button='right'); await pg.wait_for_timeout(250)
    a1 = await pg.evaluate("""(()=>{const b=[...document.querySelectorAll('.pvx-cx-list button')];return {labels:b.map(x=>x.querySelector('.l').textContent),last:b.length&&b[b.length-1].className,sep:!!document.querySelector('.pvx-cx-list [role=separator]'),pv:!!document.querySelector('.pvx-cx-pv')}})()""")
    ok('n201: Anesia — right-click on a value opens Show details · Strike through… (red, last, after a divider; no preview with a mouse click)', a1['labels'] == ['Show details', 'Strike through…'] and 'danger' in a1['last'] and a1['sep'] and not a1['pv'], a1)
    await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].pop().click();0"); await pg.wait_for_timeout(400)
    ok('n201: …and Strike through… opens the strike-through sheet', (await pg.inner_text('#anShT')) == 'Strike through')
    await pg.click('#anSheet [data-x]'); await pg.wait_for_timeout(300)
    await pg.locator('.an-chart .an-mon').first.click(button='right'); await pg.wait_for_timeout(250)
    await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')][0].click();0"); await pg.wait_for_timeout(400)
    ok('n201: Show details opens the value’s sheet', await pg.locator('#anSheet').count() == 1 and (await pg.inner_text('#anShT')) == 'Vitals')
    await pg.click('#anSheet [data-x]'); await pg.wait_for_timeout(300)
    if await pg.locator('.an-chart .an-mk.void').count():
        await pg.locator('.an-chart .an-mk.void').first.click(button='right'); await pg.wait_for_timeout(250)
        v1 = await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].map(x=>x.querySelector('.l').textContent)")
        ok('n201: an entry already struck through offers Show details only (Strike through is hidden, not dimmed)', v1 == ['Show details'], v1)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    ok('no new page errors (n201 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n202', title='n202: keyboard Undo and Redo (HIG Edit menus / Undo and redo)',
         apps=['flow'], topics=['accessibility', 'menus'])
async def s_n202(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("""(()=>{const now=Date.now();PATIENTS.push(patient({name:'Und1',last:'Test',owner:'Synthetic',status:'Waiting',room:'Lobby',arrival:new Date(now-30*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();})();0""")
    await pg.wait_for_timeout(300)
    ST = "PATIENTS.find(p=>p.name==='Und1').status"
    await pg.evaluate("window.moveStatus(PATIENTS.find(p=>p.name==='Und1'),'Exam');0"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.activeElement&&document.activeElement.blur();0")
    await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(300)
    u1 = await pg.evaluate("["+ST+", [...document.querySelectorAll('#notes .note:not(.hide) .n-title')].map(n=>n.textContent).pop()]")
    ok('n202: ⌘Z undoes the last move (with the same “Move undone” message as the Undo button)', u1 == ['Waiting', 'Move undone'], u1)
    await pg.keyboard.press('Meta+Shift+z'); await pg.wait_for_timeout(300)
    u2 = await pg.evaluate(ST)
    ok('n202: ⇧⌘Z redoes it', u2 == 'Exam', u2)
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(250)
    u3 = await pg.evaluate(ST)
    await pg.keyboard.press('Control+y'); await pg.wait_for_timeout(250)
    u4 = await pg.evaluate(ST)
    ok('n202: Ctrl+Z and Ctrl+Y work too (Windows)', u3 == 'Waiting' and u4 == 'Exam', [u3, u4])
    await pg.focus('input[type=search], #search, input[placeholder*="Search"]')
    await pg.keyboard.type('abc'); await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(250)
    t1 = await pg.evaluate("["+ST+", document.activeElement.tagName]")
    ok('n202: while typing in a field, ⌘Z is the field’s own Undo (the move stays)', t1 == ['Exam', 'INPUT'], t1)
    await pg.evaluate("document.activeElement.value='';document.activeElement.blur();showConfirm('Move patient to Comfort Room?','Move patient',()=>{});0"); await pg.wait_for_timeout(400)
    await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(250)
    t2 = await pg.evaluate(ST)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('n202: nothing happens while a dialog is open', t2 == 'Exam', t2)
    await pg.wait_for_timeout(700); await pg.evaluate("document.activeElement&&document.activeElement.blur();0")   # Esc returns focus to the search field (n133 keeps it there for 650 ms)
    b1 = await pg.evaluate("""(async()=>{const n=[...document.querySelectorAll('#notes .note')].reverse().find(x=>x.querySelector('.n-act'));if(!n) return null;n.querySelector('.n-act').click();await new Promise(r=>setTimeout(r,250));return """+ST+"""})()""")
    await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(250)
    b2 = await pg.evaluate("["+ST+", [...document.querySelectorAll('#notes .note:not(.hide) .n-title')].map(n=>n.textContent).pop()]")
    await pg.keyboard.press('Meta+Shift+z'); await pg.wait_for_timeout(250)
    b3 = await pg.evaluate("["+ST+", pvxUndo.size(), document.activeElement.tagName+'#'+document.activeElement.id]")
    b3 = b3[0] if b3[0] == 'Exam' else b3
    ok('n202: the Undo button and ⌘Z share one history (after the button, ⌘Z has nothing left; ⇧⌘Z redoes)', b1 == 'Waiting' and b2 == ['Waiting', 'Nothing to undo'] and b3 == 'Exam', [b1, b2, b3])
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(900)
    rk = await pg.evaluate("""(()=>{const g=[...document.querySelectorAll('#rdList .rd-secgroup[data-sec]')].find(x=>x.querySelectorAll(':scope > .rd-row').length>=2);
      const pids=[...g.querySelectorAll(':scope > .rd-row')].map(r=>r.dataset.pid);window.__rk={pids,before:pids.map(id=>rdFind(id).rounds.rank+'')};
      const re=pids.slice().reverse(); rdRankSave(g.dataset.sec,re,pids[0],re.length-1); window.__rk.after=pids.map(id=>rdFind(id).rounds.rank+''); return window.__rk})()""")
    await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(300)
    r1 = await pg.evaluate("window.__rk.pids.map(id=>rdFind(id).rounds.rank+'')")
    await pg.keyboard.press('Meta+Shift+z'); await pg.wait_for_timeout(300)
    r2 = await pg.evaluate("window.__rk.pids.map(id=>rdFind(id).rounds.rank+'')")
    ok('n202: ⌘Z / ⇧⌘Z undo and redo a Rounds order change', r1 == rk['before'] and r2 == rk['after'] and rk['before'] != rk['after'], [rk, r1, r2])
    ok('no new page errors (n202)', not newerr(errs), errs)
    await ctx.close()


@section(id='n203', title='n203: menus (HIG Menus)',
         apps=['flow'], topics=['menus'])
async def s_n203(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.click('#fabAdd'); await pg.wait_for_timeout(350)
    o1 = await pg.evaluate("""(()=>{const m=document.getElementById('opsMenu');return {focus:document.activeElement.dataset.op||document.activeElement.id,labels:[...m.querySelectorAll('.ops-t')].map(x=>x.textContent),sep:!!m.querySelector('.ops-sep[role=separator]+#opsChime'),ck:getComputedStyle(m.querySelector('#opsChime .ops-ck')).visibility,popup:document.getElementById('fabAdd').getAttribute('aria-haspopup')}})()""")
    ok('n203: Operations menu — opening it puts focus on the first item; + says it opens a menu', o1['focus'] == 'new' and o1['popup'] == 'menu', o1)
    ok('n203: Operations menu — sentence case, an ellipsis on items that open a form, a separator before Reminder chime', o1['labels'] in (['New patient…', 'Shift setup…', 'Hospital alert…', 'Reminder chime'], ['New patient…', 'Shift setup…', 'Hospital alert…', 'Print…', 'Reminder chime'], ['New patient…', 'Shift setup…', 'Hospital alert…', 'Print…', 'Reminder chime', 'Talk to Flow']) and o1['sep'], o1)
    ok('n203: Reminder chime shows a checkmark when it’s on', o1['ck'] == 'visible', o1)
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); a2 = await pg.evaluate("document.activeElement.dataset.op")
    await pg.keyboard.press('End'); a3 = await pg.evaluate("document.activeElement.dataset.op")
    await pg.keyboard.press('Home'); a4 = await pg.evaluate("document.activeElement.dataset.op")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    a5 = await pg.evaluate("[document.getElementById('opsMenu').classList.contains('open'), document.activeElement.id]")
    ok('n203: arrows, Home and End move through it; Esc closes it and focus goes back to +', a2 == 'alert' and a3 in ('chime', 'voice') and a4 == 'new' and a5 == [False, 'fabAdd'], [a2, a3, a4, a5])
    await pg.click('#fabAdd'); await pg.wait_for_timeout(350); await pg.keyboard.press('End')
    if await pg.evaluate("document.activeElement.dataset.op") == 'voice': await pg.keyboard.press('ArrowUp')   # n349: Talk to Flow is last
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    c1 = await pg.evaluate("[document.getElementById('opsChime').getAttribute('aria-checked'), getComputedStyle(document.querySelector('#opsChime .ops-ck')).visibility]")
    await pg.evaluate("document.getElementById('opsChime').click();0"); await pg.wait_for_timeout(150)
    ok('n203: turning Reminder chime off removes the checkmark', c1 == ['false', 'hidden'], c1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    await pg.click('#fabAdd'); await pg.wait_for_timeout(350); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(200)
    t1 = await pg.evaluate("[document.getElementById('opsMenu').classList.contains('open'), document.activeElement.id]")
    ok('n203: Tab closes it too', t1 == [False, 'fabAdd'], t1)
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(900)
    await pg.evaluate("document.querySelector('.rd-row [data-act=toggle]').click();0"); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('[data-act=\"svc-menu\"]').click();0"); await pg.wait_for_timeout(300)
    r1 = await pg.evaluate("""(()=>{const m=document.querySelector('.rd-menu');const on=m.querySelector('button.on'),off=m.querySelector('button:not(.on)');return {radio:m.classList.contains('rd-radio'),on:on&&getComputedStyle(on.querySelector('.rd-ck')).visibility,off:off&&getComputedStyle(off.querySelector('.rd-ck')).visibility,align:on&&off&&Math.abs(on.querySelector('.rd-ck').getBoundingClientRect().left-off.querySelector('.rd-ck').getBoundingClientRect().left)<1,checked:on&&on.getAttribute('aria-checked')}})()""")
    await shot(pg, 'n203-rounds-menu')
    ok('n203: Rounds menus show the current choice with a checkmark (the column is kept on every row)', r1['radio'] and r1['on'] == 'visible' and r1['off'] == 'hidden' and r1['align'] and r1['checked'] == 'true', r1)
    await pg.keyboard.press('Escape')
    src = flow_code() + open(os.path.join(BUILD, 'rounds', 'app.js'), encoding='utf-8').read()   # n305, n383
    ok('n203: labels — “Set total hours…” (n206 renamed “Change authorized hours…”), no “Hand off now →” arrow (n205 moved Hand off out of the list)', "label:'Set total hours…'" in src and 'Hand off now →' not in src)
    ok('no new page errors (n203)', not newerr(errs), errs)
    await ctx.close()


@section(id='n205', title='n205: pop-up buttons (HIG Pop-up buttons)',
         apps=['flow'], topics=['menus'])
async def s_n205(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(900)
    await pg.evaluate("document.querySelector('.rd-row [data-act=toggle]').click();0"); await pg.wait_for_timeout(600)
    f1 = await pg.evaluate("""[...document.querySelectorAll('.rd-work button.rd-fact')].map(b=>[b.getAttribute('aria-label'),b.textContent.trim()])""")
    ok('n205: Rounds facts name their field for VoiceOver (CPR / DNR, Service, Location, Admission type)', [x[0].split(':')[0] for x in f1] == ['CPR / DNR', 'Service', 'Location', 'Admission type'], f1)
    ok('n205: the admission type reads on its own (“Clinical admission”)', f1[3][1].endswith(' admission'), f1)
    pid = await pg.evaluate("document.querySelector('.rd-row.open').dataset.pid")
    await pg.evaluate(f"(()=>{{const b=document.querySelector('.rd-work [data-act=\"next-menu\"][data-pid=\"{pid}\"]');b.click();}})();0"); await pg.wait_for_timeout(300)
    n1 = await pg.evaluate("[...document.querySelectorAll('.rd-menu button')].map(b=>[b.textContent.trim(),b.getAttribute('aria-checked')])")
    ok('n205: Set next doctor is a pure choice — None first (checked), then doctors; no actions in the list', n1[0] == ['None', 'true'] and not any('Hand off' in x[0] or 'Clear' in x[0] for x in n1), n1[:3])
    await pg.evaluate("[...document.querySelectorAll('.rd-menu button')][2].click();0"); await pg.wait_for_timeout(500)
    nx = await pg.evaluate(f"rdNextDocId(rdFind('{pid}'))")
    hb = await pg.evaluate(f"!!document.querySelector('.rd-work [data-act=\"handoff-now\"][data-pid=\"{pid}\"]')")
    await pg.evaluate(f"(()=>{{const b=document.querySelector('[data-act=\"next-menu\"][data-pid=\"{pid}\"]');b&&b.click();}})();0"); await pg.wait_for_timeout(300)
    n2 = await pg.evaluate("[...document.querySelectorAll('.rd-menu button')].map(b=>[b.textContent.trim(),b.getAttribute('aria-checked')])")
    await pg.evaluate("[...document.querySelectorAll('.rd-menu button')][0].click();0"); await pg.wait_for_timeout(400)
    nx2 = await pg.evaluate(f"rdNextDocId(rdFind('{pid}'))")
    ok('n205: choosing a doctor sets next (Hand off now is its own control beside it); choosing None clears it', bool(nx) and hb and n2[0] == ['None', 'false'] and not nx2, [nx, hb, n2[:2], nx2])
    await pg.keyboard.press('Escape')
    await to_flow(pg)   # n305: Flow's own page
    await pg.evaluate("""(()=>{const now=Date.now();PATIENTS.push(patient({name:'Pop1',last:'Test',owner:'Synthetic',status:'Exam',room:'Room 1',arrival:new Date(now-30*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();openDrawer(PATIENTS[PATIENTS.length-1].id);})();0"""); await pg.wait_for_timeout(700)
    d1 = await pg.evaluate("""[...document.querySelectorAll('#drawer .dd-trigger')].map(b=>[b.getAttribute('aria-label'),b.getAttribute('aria-haspopup'),b.getAttribute('aria-expanded')])""")
    ok('n205: drawer pop-ups announce field and value and that they open a list (Doctor: none · Liaison: none · Priority: P2 · Urgent)', d1[0] == ['Doctor: none', 'listbox', 'false'] and d1[1][0] == 'Liaison: none' and d1[2][0].startswith('Priority: P2'), d1)
    await pg.evaluate("document.querySelector('#drawer .dd-trigger').click();0"); await pg.wait_for_timeout(300)
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(100)
    d2 = await pg.evaluate("""(()=>{const i=document.activeElement,lid=i.getAttribute('aria-controls'),l=document.getElementById(lid),ad=i.getAttribute('aria-activedescendant'),o=ad&&document.getElementById(ad);return {role:i.getAttribute('role'),list:l&&l.getAttribute('role'),hl:o&&o.classList.contains('hl'),exp:document.querySelector('#drawer .dd-trigger').getAttribute('aria-expanded')}})()""")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    d3 = await pg.evaluate("""[document.querySelector('#drawer .dd-trigger').getAttribute('aria-label'), document.querySelector('#drawer .dd-trigger').getAttribute('aria-expanded')]""")
    await pg.evaluate("document.querySelector('#drawer .dd-trigger').click();0"); await pg.wait_for_timeout(300)
    d4 = await pg.evaluate("""[...document.querySelectorAll('.dd-panel.open .dd-opt')].filter(o=>o.getAttribute('aria-selected')==='true').length""")
    await pg.keyboard.press('Escape')
    ok('n205: the search field is a combobox for the list and announces the highlighted option; choosing updates the name; the choice is aria-selected', d2['role'] == 'combobox' and d2['list'] == 'listbox' and d2['hl'] and d2['exp'] == 'true' and d3[0].startswith('Doctor: ') and d3[0] != 'Doctor: none' and d3[1] == 'false' and d4 == 1, [d2, d3, d4])
    ok('no new page errors (n205)', not newerr(errs), errs)
    await ctx.close()


@section(id='n206', title='n206: pull-down buttons (HIG Pull-down buttons)',
         apps=['flow'], topics=['menus'])
async def s_n206(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(900)
    await pg.evaluate("document.querySelector('.rd-row [data-act=toggle]').click();0"); await pg.wait_for_timeout(600)
    pid = await pg.evaluate("document.querySelector('.rd-row.open').dataset.pid")
    await pg.evaluate(f"(()=>{{const p=rdFind('{pid}');const a=rdAuth(p);a.hours=[{{h:24,at:rdIso(new Date(Date.now()-3600000)),by:'Dr. Koch'}},{{h:12,at:rdIso(new Date()),by:'Dr. Koch'}}];p.rounds.flags=[];renderRdCensus(true);}})()"); await pg.wait_for_timeout(400)
    r1 = await pg.evaluate("""(()=>{const g=document.querySelector('.rd-row.open .rd-extend-group');return {btns:[...g.querySelectorAll('button')].map(b=>b.textContent.trim()),more:!!document.querySelector('.rd-row.open [data-act=auth-more]'),hp:g.querySelector('[data-act=auth-custom]').getAttribute('aria-haspopup'),chev:getComputedStyle(g.querySelector('[data-act=auth-custom]'),'::after').content}})()""")
    ok('n206: the authorization row is +24 hours · +48 hours · Other (a menu button with a chevron); the two-item ••• menu is gone', r1['btns'] == ['+24 hours', '+48 hours', 'Other'] and not r1['more'] and r1['hp'] == 'menu' and r1['chev'] not in ('none', 'normal'), r1)
    await pg.evaluate("document.querySelector('.rd-row.open [data-act=auth-custom]').click();0"); await pg.wait_for_timeout(300)
    o1 = await pg.evaluate("""(()=>{const m=document.querySelector('.rd-menu');return {items:[...m.querySelectorAll('button[data-v]')].map(b=>b.textContent.trim()),sep:m.querySelectorAll('[role=separator]').length,exp:document.querySelector('.rd-row.open [data-act=auth-custom]').getAttribute('aria-expanded')}})()""")
    await shot(pg, 'n206-other-menu')
    ok('n206: Other lists +6 / +12 / +18 / +36 / +72 hours, a separator, then Set total hours…; the trigger says it is expanded', o1['items'] == ['+6 hours', '+12 hours', '+18 hours', '+36 hours', '+72 hours', 'Set total hours…'] and o1['sep'] == 1 and o1['exp'] == 'true', o1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    e1 = await pg.evaluate("document.querySelector('.rd-row.open [data-act=auth-custom]').getAttribute('aria-expanded')")
    ok('n206: closing the menu sets aria-expanded back to false', e1 == 'false', e1)
    u1 = await pg.evaluate("""(()=>{const l=document.querySelector('.rd-row.open .rd-lastauth');const u=l&&l.querySelector('[data-act=auth-undo]');return {txt:l&&l.textContent.replace(/\\s+/g,' ').trim(),label:u&&u.getAttribute('aria-label')}})()""")
    ok('n206: Undo sits on the “Last extended +12h” line and names what it removes', u1['txt'] and u1['txt'].startswith('Last extended +12h') and u1['txt'].endswith('Undo') and u1['label'] == 'Undo the +12 hours extension', u1)
    await pg.evaluate("document.querySelector('.rd-row.open [data-act=auth-undo]').click();0"); await pg.wait_for_timeout(350)
    c1 = await pg.evaluate("""(()=>({open:document.getElementById('confirmBox').classList.contains('open'),t:document.getElementById('confirmTitle').textContent,s:document.getElementById('confirmSub').textContent,ok:document.getElementById('confirmOk').textContent,red:document.getElementById('confirmOk').classList.contains('danger'),n:rdAuth(rdFind('PID')).hours.length}))()""".replace('PID', pid))
    await shot(pg, 'n206-undo-confirm')
    ok('n206: Undo confirms first (“Remove the +12 hours extension?”; since n325 Remove isn’t red, as the person chose it) and changes nothing yet', c1['open'] and c1['t'] == 'Remove the +12 hours extension?' and c1['ok'] == 'Remove' and not c1['red'] and c1['n'] == 2 and '36h to 24h' in c1['s'], c1)
    await pg.click('#confirmOk'); await pg.wait_for_timeout(400)
    c2 = await pg.evaluate(f"rdAuth(rdFind('{pid}')).hours.map(x=>x.h)")
    ok('n206: confirming removes only the last extension', c2 == [24], c2)
    await pg.evaluate(f"(()=>{{rdAuth(rdFind('{pid}')).hours=[];renderRdCensus(true);}})()"); await pg.wait_for_timeout(300)
    c3 = await pg.evaluate("!!document.querySelector('.rd-row.open [data-act=auth-undo]')")
    ok('n206: no Undo when there is no extension', not c3, c3)
    f1 = await pg.evaluate("""(()=>{const b=document.querySelector('.rd-row.open [data-act=flag-menu]');return b&&[b.getAttribute('aria-label'),b.getAttribute('aria-haspopup')]})()""")
    ok('n206: + Add flag is named “Add safety flag” and announces its menu', f1 == ['Add safety flag', 'menu'], f1)
    await pg.evaluate(f"(()=>{{const p=rdFind('{pid}');p.rounds.flags=RD_FLAG_PRESETS.map(x=>({{id:rdId(),label:x,kind:'safety'}}));renderRdCensus(true);}})()"); await pg.wait_for_timeout(300)
    f2 = await pg.evaluate("!!document.querySelector('.rd-row.open [data-act=flag-menu]')")
    ok('n206: + Add flag hides once every flag is on the patient (never an empty menu)', not f2, f2)
    h1 = await pg.evaluate("""[...document.querySelectorAll('[data-act=outcome-menu], [data-act=cur-menu], [data-act=next-menu]')].every(b=>b.getAttribute('aria-haspopup')==='menu')""")
    ok('n206: End admission…, Take case and the doctor menus all have aria-haspopup="menu"', h1, h1)
    await pg.evaluate("document.querySelector('.rd-row.open [data-act=outcome-menu]').click();0"); await pg.wait_for_timeout(300)
    h2 = await pg.evaluate("document.querySelector('.rd-row.open [data-act=outcome-menu]').getAttribute('aria-expanded')")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    ok('n206: End admission… reports expanded while its menu is open', h2 == 'true', h2)
    src = await pg.content() + flow_code() + open(os.path.join(BUILD, 'rounds', 'app.js'), encoding='utf-8').read()   # n305: Rounds' code is its own file; n383: so is Flow's
    ok('n206: the dead Rounds menus are gone (auth-extend, payer-menu, auth-more)', "case'auth-extend'" not in src and "case'payer-menu'" not in src and "case'auth-more'" not in src)
    await to_flow(pg)   # n305: Flow's own page
    await pg.evaluate("""(()=>{const now=Date.now();PATIENTS.push(patient({name:'Mvx',last:'Test',owner:'Synthetic',status:'Exam',room:'Room 1',arrival:new Date(now-20*60000),prio:3,doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();})()"""); await pg.wait_for_timeout(500)
    m1 = await pg.evaluate("""(()=>{const b=document.querySelector('.pvx-move[data-pid]');if(!b) return null;const a=[b.getAttribute('aria-haspopup'),b.getAttribute('aria-expanded')];b.click();const o=b.getAttribute('aria-expanded');return a.concat([o,!!document.querySelector('.pvx-menu')])})()""")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    m2 = await pg.evaluate("[...document.querySelectorAll('.pvx-move')].every(b=>b.getAttribute('aria-expanded')==='false')")
    ok('n206: Move buttons announce a menu and report expanded while it is open', m1 == ['menu', 'false', 'true', True] and m2, [m1, m2])
    ok('no new page errors (n206)', not newerr(errs), errs)
    await ctx.close()


@section(id='n207', title='n207: keyboard and the Mac menu bar (HIG The menu bar)',
         apps=['anesia', 'flow'], topics=['accessibility', 'menus'])
async def s_n207(br):
    ctx, pg, errs = await flow_page((1440, 900))
    k1 = await pg.evaluate("""(()=>{const b=document.querySelector('#subnavFlow .seg[data-view=list]');const k=document.getElementById('globalSearchKey');return {t:b.title,a:b.getAttribute('aria-keyshortcuts'),key:k&&getComputedStyle(k).display,keyTxt:k&&k.textContent,sa:document.getElementById('globalSearch').getAttribute('aria-keyshortcuts')}})()""")
    ok('n207: view buttons name their key (“Show Patients (⌥2)”, aria-keyshortcuts Alt+2); search shows ⌘K and announces Meta+K Control+K', k1['t'] in ('Show Patients (⌥2)', 'Show Patients (Alt+2)') and k1['a'] == 'Alt+2' and k1['key'] != 'none' and k1['keyTxt'] in ('⌘K', 'Ctrl K') and k1['sa'] == 'Meta+K Control+K', k1)
    await pg.wait_for_timeout(1600)
    k0 = await pg.evaluate("[...document.querySelectorAll('#subnavFlow .seg[data-view]')].map(b=>[b.title,b.getAttribute('aria-keyshortcuts')])")
    import re as _re
    ok('n207: every view button, Consent forms included, names its key in screen order (no badge text in the name)', len(k0) >= 5 and all(_re.match(r'^Show [A-Za-z ]+ \((⌥|Alt\+)' + str(i + 1) + r'\)$', t or '') and a == 'Alt+' + str(i + 1) for i, (t, a) in enumerate(k0)), k0)
    await pg.focus('#globalSearch'); await pg.wait_for_timeout(100)
    k2 = await pg.evaluate("getComputedStyle(document.getElementById('globalSearchKey')).display")
    await pg.keyboard.type('?'); await pg.wait_for_timeout(200)
    k3 = await pg.evaluate("!!document.querySelector('.pvx-ks')")
    ok('n207: the keycap hides while searching, and ? types into the field instead of opening the sheet', k2 == 'none' and not k3, [k2, k3])
    await pg.fill('#globalSearch', ''); await pg.evaluate("document.activeElement.blur();document.body.focus();0"); await pg.wait_for_timeout(800)
    await pg.keyboard.press('Alt+Digit2'); await pg.wait_for_timeout(400)
    v1 = await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=list]').classList.contains('active')")
    await pg.keyboard.press('Alt+Digit4'); await pg.wait_for_timeout(400)
    v2 = await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=rooms]').classList.contains('active')")
    await pg.keyboard.press('Alt+Digit1'); await pg.wait_for_timeout(400)
    v3 = await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=dashboard]').classList.contains('active')")
    ok('n207: ⌥2 Patients, ⌥4 Rooms, ⌥1 Command switch Flow views (in their order on screen)', v1 and v2 and v3, [v1, v2, v3])
    await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(300)
    s1 = await pg.evaluate("""(()=>{const x=document.querySelector('.pvx-ks');if(!x) return null;return {title:x.querySelector('h2').textContent,groups:[...x.querySelectorAll('h3')].map(h=>h.textContent),views:[...x.querySelectorAll('dl')][0].querySelectorAll('dt').length,focus:document.activeElement.className,modal:x.querySelector('[role=dialog]').getAttribute('aria-modal'),first:[...x.querySelectorAll('dd')][0].textContent}})()""")
    await shot(pg, 'n207-flow-shortcuts')
    ok('n207: ? opens Keyboard shortcuts (Views, Patients, Menus and sheets, Help) with Close focused (n211: ✕, not Done)', s1 and s1['title'] == 'Keyboard shortcuts' and s1['groups'] == ['Views', 'Patients', 'Menus and sheets', 'Help'] and s1['views'] >= 5 and s1['focus'] == 'pvx-ks-x' and s1['modal'] == 'true' and s1['first'] in ('⌥1', 'Alt1'), s1)
    await pg.keyboard.press('Alt+Digit2'); await pg.wait_for_timeout(300)
    v4 = await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=list]').classList.contains('active')")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
    s2 = await pg.evaluate("!!document.querySelector('.pvx-ks')")
    ok('n207: shortcuts wait while the sheet is open; Esc closes it', not v4 and not s2, [v4, s2])
    await pg.evaluate("location.hash='op=new';0"); await pg.wait_for_timeout(700)
    o1 = await pg.evaluate("[document.getElementById('apModal').classList.contains('open'), location.hash]")
    ok('n207: /#op=new opens New patient (the File / Dock menu command) and clears the link', o1[0] and o1[1] == '', o1)
    mf = await pg.evaluate("fetch('/manifest.webmanifest').then(r=>r.json())")
    ok('n207: Flow manifest — name “Flow · Pravix” (≤ 16), id, shortcuts New patient / Find a patient / Patients / Client Display (n358; Rounds and Ultrasound have their own)', mf['name'] == 'Flow · Pravix' and len(mf['name']) <= 16 and mf['id'] == '/' and [x['url'] for x in mf['shortcuts']] == ['/#op=new', '/#find', '/#view=list', '/#view=client'] and 'Shoreline' in mf['description'], mf.get('name'))
    ok('no new page errors (n207 Flow)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1180, 820), touch=True)
    t1 = await pg.evaluate("getComputedStyle(document.getElementById('globalSearchKey')).display")
    ok('n207: no keycap on touch screens', t1 == 'none', t1)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(600)
    a1 = await pg.evaluate("""[...document.querySelectorAll('#anApp [aria-keyshortcuts^="Alt+"]')].map(b=>b.getAttribute('aria-keyshortcuts'))""")
    ok('n207: Anesia tools announce their shortcuts (Alt+F, Alt+V, Alt+D, Alt+I, Alt+G, Alt+E, Alt+O, Alt+A)', sorted(x for x in a1 if x not in ('Alt+T', 'Alt+R')) == sorted(['Alt+F', 'Alt+V', 'Alt+D', 'Alt+I', 'Alt+G', 'Alt+E', 'Alt+O', 'Alt+A']) and a1.count('Alt+T') <= 1 and a1.count('Alt+R') <= 1, a1)   # n445: Totals' ⌥T; n449: Emergency's ⌥R
    await pg.evaluate("document.activeElement&&document.activeElement.blur();0")
    await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(300)
    a2 = await pg.evaluate("""(()=>{const x=document.querySelector('.pvx-ks');return x&&{groups:[...x.querySelectorAll('h3')].map(h=>h.textContent),n:x.querySelectorAll('dt').length}})()""")
    await shot(pg, 'n207-anesia-shortcuts')
    await pg.keyboard.press('Alt+KeyV'); await pg.wait_for_timeout(300)
    a3 = await pg.evaluate("!!document.getElementById('anVForm')")
    ok('n207: ? in Anesia lists Charting, View, Edit and Help; ⌥V waits while the sheet is open', a2 and a2['groups'][-4:] == ['Charting (in a record)', 'View', 'Edit', 'Help'] and a2['groups'][:-4] in ([], ['Records (on the list)']) and a2['n'] - 2 * len(a2['groups'][:-4]) in (13, 14, 15) and not a3, [a2, a3])   # n440: a Records group first; n445: ⌥T in View; n449: ⌥R in Charting
    await pg.click('.pvx-ks-x'); await pg.wait_for_timeout(250)
    a4 = await pg.evaluate("!!document.querySelector('.pvx-ks')")
    ok('n207: ✕ Close closes the sheet (n211)', not a4, a4)
    mf2 = await pg.evaluate("fetch('/anesia/manifest.webmanifest').then(r=>r.json())")
    ok('n207: Anesia manifest — name ≤ 16, id /anesia/, shortcuts New training record / All records (#records since n459)', len(mf2['name']) <= 16 and mf2['id'] == '/anesia/' and [x['url'] for x in mf2['shortcuts']] == ['/anesia/#new', '/anesia/#records'], mf2.get('shortcuts'))
    ok('no new page errors (n207 Anesia)', not errs, errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#new'); await pg.wait_for_selector('#anSheet', timeout=5000); await pg.wait_for_timeout(300)
    w1 = await pg.evaluate("[!!document.getElementById('anSheet'), location.hash, !!document.querySelector('.an-chart')]")
    ok('n207: /anesia/#new opens New training record on the records list and clears the link', w1[0] and w1[1] == '' and not w1[2], w1)
    await ctx.close()
    ctx, pg, errs = await new_page(br, vp=(390, 844), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('.an-tools [data-act=gas]').disabled=true;0")
    await pg.click('#anMore'); await pg.wait_for_timeout(350)
    d1 = await pg.evaluate("""[...document.querySelectorAll('.pvx-cx-list button[data-i]')].map(b=>[b.querySelector('.l').textContent,b.getAttribute('aria-disabled')])""")
    await shot(pg, 'n207-more-dimmed')
    await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].find(b=>b.textContent==='Gas…').click();0"); await pg.wait_for_timeout(300)
    d2 = await pg.evaluate("[!!document.querySelector('.pvx-cx:not(.out)'), !!document.getElementById('anSheet')]")
    ok('n207: More keeps the same items — an unavailable tool shows dimmed (aria-disabled) and does nothing', ['Gas…', 'true'] in d1 and len(d1) == 6 and d2 == [True, False], [d1, d2])
    ok('no new page errors (n207 iPhone)', not errs, errs)
    await ctx.close()


@section(id='n208', title='n208: toolbars (HIG Toolbars)',
         apps=['anesia', 'flow'], topics=['toolbars'])
async def s_n208(br):
    async def scroll_down(pg, vp):
        await pg.mouse.move(vp[0] // 2, vp[1] // 2)
        for i in range(8): await pg.mouse.wheel(0, 150); await pg.wait_for_timeout(80)
        await pg.wait_for_timeout(600)
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(700)
    t1 = await pg.evaluate("""(()=>{const b=document.querySelector('.an-tools'),kids=[...b.children].filter(e=>getComputedStyle(e).display!=='none');const e=document.getElementById('anEmer');return {last:kids[kids.length-1].id,label:getComputedStyle(e.querySelector('.t')).display,sym:e.querySelector('svg').innerHTML,seg:getComputedStyle(document.querySelector('.an-tools .an-zoomseg')).display,pop:getComputedStyle(document.getElementById('anZoomPop')).display}})()""")
    ok('n208: Emergency is last, set apart, labelled, with a medical-case symbol (not the plus); 5 / 10 / 15 shows in full on a Mac', t1['last'] == 'anEmer' and t1['label'] != 'none' and 'M9 7.25V5.75' in t1['sym'] and 'M12 8v8M8 12h8' not in t1['sym'] and t1['seg'] != 'none' and t1['pop'] == 'none', t1)
    await scroll_down(pg, (1440, 900))
    t2 = await pg.evaluate("""(()=>{const t=document.querySelector('.an-tbt');return {titled:document.documentElement.classList.contains('an-titled'),op:getComputedStyle(t).opacity,txt:t.textContent,seg:getComputedStyle(document.querySelector('.an-tools .an-zoomseg')).display,pop:getComputedStyle(document.getElementById('anZoomPop')).display,emer:getComputedStyle(document.querySelector('#anEmer .t')).display}})()""")
    await shot(pg, 'n208-pinned-title')
    import re as _re
    ok('n208: pinned, the toolbar names the patient with the time (“Training dog 4 · 1:20”), zoom becomes a pop-up, Emergency keeps its label', t2['titled'] and t2['op'] == '1' and _re.match(r'^Training dog 4 · \d+:\d\d$', t2['txt']) and t2['seg'] == 'none' and t2['pop'] != 'none' and t2['emer'] != 'none', t2)
    await pg.click('#anZoomPop'); await pg.wait_for_timeout(350)
    z1 = await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button[role=menuitemradio]')].map(b=>[b.querySelector('.l').textContent,b.getAttribute('aria-checked')])")
    await pg.evaluate("[...document.querySelectorAll('.pvx-cx-list button')].find(b=>b.textContent.trim()==='10 min').click();0"); await pg.wait_for_timeout(400)
    z2 = await pg.evaluate("[document.querySelector('.an-tools [data-zoom=\"10\"]').getAttribute('aria-checked'), document.getElementById('anZoomPop').textContent.trim(), document.getElementById('anZoomPop').getAttribute('aria-label')]")
    ok('n208: the zoom pop-up lists 5 / 10 / 15 min with the current one checked; choosing 10 min changes the chart', [x[0] for x in z1] == ['5 min', '10 min', '15 min'] and [x[1] for x in z1].count('true') == 1 and z2 == ['true', '10 min', 'Minutes per column: 10'], [z1, z2])
    await pg.click('.an-tbt'); await pg.wait_for_timeout(1200)
    y1 = await pg.evaluate("scrollY")
    ok('n208: tapping the pinned title goes back to the top of the record', y1 < 5, y1)
    await pg.click('#anEmer'); await pg.wait_for_timeout(500)
    x1 = await pg.evaluate("(()=>{const x=document.querySelector('#anSheet [data-x]');return x&&[x.getAttribute('aria-label'),x.textContent.trim(),!!x.querySelector('svg')]})()")
    ok('n208: a view-only sheet (Emergency drugs) closes with the standard Close symbol named “Close”, not the word', x1 == ['Close', '', True], x1)
    await pg.click('#anSheet [data-x]'); await pg.wait_for_timeout(400)
    ok('no new page errors (n208 Mac)', not errs, errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br, vp=(1024, 768), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(700)
    i1 = await pg.evaluate("""[getComputedStyle(document.querySelector('#anEmer .t')).display, getComputedStyle(document.getElementById('anZoomPop')).display, getComputedStyle(document.querySelector('.an-tools .an-zoomseg')).display, Math.round(document.querySelector('.an-tools').getBoundingClientRect().height)]""")
    ok('n208: iPad 1024 — Emergency keeps its label; 5 / 10 / 15 collapses to the pop-up first; one row', i1[0] != 'none' and i1[1] != 'none' and i1[2] == 'none' and i1[3] < 60, i1)
    await ctx.close()
    ctx, pg, errs = await new_page(br, vp=(820, 1180), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(700)
    await scroll_down(pg, (820, 1180))
    i2 = await pg.evaluate("(()=>{const t=document.querySelector('.an-tbt');return [getComputedStyle(t).opacity, t.scrollWidth<=t.clientWidth+1, t.querySelector('b').textContent, getComputedStyle(document.querySelector('#anEmer .t')).display]})()")
    await shot(pg, 'n208-ipad-portrait-pinned')
    ok('n208: iPad portrait — pinned, the full name fits (zoom and Totals step aside) and Emergency keeps its label', i2[0] == '1' and i2[1] and i2[2] == 'Training dog 4' and i2[3] != 'none', i2)
    await ctx.close()
    ctx, pg, errs = await new_page(br, vp=(390, 844), touch=True)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(700)
    p0 = await pg.evaluate("[document.documentElement.classList.contains('an-ptitled'), getComputedStyle(document.querySelector('.an-ptitle')).opacity]")
    await scroll_down(pg, (390, 844))
    p1 = await pg.evaluate("(()=>{const t=document.querySelector('.an-ptitle'),r=t.getBoundingClientRect();return [document.documentElement.classList.contains('an-ptitled'), getComputedStyle(t).opacity, t.textContent, Math.round(r.top)]})()")
    await shot(pg, 'n208-phone-title')
    ok('n208: iPhone — once the header scrolls away a title bar at the top names the patient with the time', p0 == [False, '0'] and p1[0] and p1[1] == '1' and p1[2].startswith('Training dog 4 · ') and 0 <= p1[3] < 40, [p0, p1])
    ok('no new page errors (n208 iPhone)', not errs, errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    src = await pg.content() + flow_code()   # n383: Flow's code is in assets/flow/
    f1 = await pg.evaluate("document.querySelectorAll('.subnav-title').length")
    ok('n208: no app-name titles in the sub-navs (Patient Flow, Pravix Rounds, Pravix Ultrasound)', f1 == 0 and '>Pravix Rounds<' not in src and '>Patient Flow<' not in src, f1)
    ok('n208: the signed-form viewer closes with the ✕ symbol named “Close”; Care team has one Close', 'class="es-cancel es-x" data-fvd="close" aria-label="Close"' in src and 'onclick="closeCareTeam()">Close</button>' not in src)
    ok('no new page errors (n208 Flow)', not newerr(errs), errs)
    await ctx.close()


@section(id='n209', title='n209: alerts (HIG Alerts)',
         apps=['anesia', 'flow'], topics=['sheets-alerts'])
async def s_n209(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("""(()=>{const now=Date.now();PATIENTS.push(patient({name:'Bella',last:'Dup',owner:'Synthetic',status:'Exam',room:'Room 1',arrival:new Date(now-30*60000),prio:3,doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();})()""")
    DUP = "window.__added=0; fxDupAsk({name:'Bella',last:'Dup',owner:'Synthetic'}, ()=>{window.__added=1});0"
    await pg.evaluate(DUP); await pg.wait_for_timeout(400)
    d1 = await pg.evaluate("""(()=>{const b=document.getElementById('confirmBox');const vis=[...b.querySelectorAll('.confirm-actions button')].filter(x=>!x.hidden).map(x=>x.textContent.trim());return {role:b.getAttribute('role'),lab:b.getAttribute('aria-labelledby'),desc:b.getAttribute('aria-describedby'),title:document.getElementById('confirmTitle').textContent,btns:vis,focus:document.activeElement.id}})()""")
    await shot(pg, 'n209-duplicate-check')
    ok('n209: the duplicate check offers Cancel · Add new visit · Open existing (default), as an alert named and described for VoiceOver', d1['role'] == 'alertdialog' and d1['lab'] == 'confirmTitle' and d1['desc'] == 'confirmSub' and d1['title'].endswith('checked in.') and d1['btns'] == ['Cancel', 'Add new visit', 'Open existing'] and d1['focus'] == 'confirmOk', d1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    d2 = await pg.evaluate("[window.__added, document.getElementById('confirmBox').classList.contains('open')]")
    ok('n209: Esc cancels the duplicate check and adds nothing (before, Esc added the second visit)', d2 == [0, False], d2)
    await pg.evaluate(DUP); await pg.wait_for_timeout(400)
    await pg.keyboard.press('Meta+Period'); await pg.wait_for_timeout(400)
    d3 = await pg.evaluate("[window.__added, document.getElementById('confirmBox').classList.contains('open')]")
    ok('n209: ⌘. (Command-Period) cancels too', d3 == [0, False], d3)
    await pg.evaluate(DUP); await pg.wait_for_timeout(400)
    await pg.click('#confirmAlt'); await pg.wait_for_timeout(400)
    d4 = await pg.evaluate("[window.__added, document.getElementById('confirmBox').classList.contains('open')]")
    ok('n209: Add new visit adds the visit only when chosen', d4 == [1, False], d4)
    await pg.evaluate("window.__c=0; showConfirm('Clear all attention items?','Clear all',()=>{window.__c=1},{danger:true,sub:'Patient records will not be changed.'});0"); await pg.wait_for_timeout(400)
    f1 = await pg.evaluate("[document.activeElement.id, document.getElementById('confirmAlt').hidden]")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    f2 = await pg.evaluate("[window.__c, document.getElementById('confirmBox').classList.contains('open')]")
    await pg.keyboard.press('Tab'); f3 = await pg.evaluate("document.activeElement.id")
    await pg.keyboard.press('Tab'); f4 = await pg.evaluate("document.activeElement.id")
    ok('n209: a destructive alert has no default — Return does nothing; Tab reaches Cancel, then the action', f1 == ['confirmBox', True] and f2 == [0, True] and f3 == 'confirmCancel' and f4 == 'confirmOk', [f1, f2, f3, f4])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.evaluate("showConfirm('Move patient to Comfort Room?','Move patient',()=>{},{});0"); await pg.wait_for_timeout(400)
    f5 = await pg.evaluate("[document.activeElement.id, document.getElementById('confirmBox').getAttribute('aria-describedby')]")
    ok('n209: a non-destructive alert keeps the action as the default and has no description when there is no message', f5 == ['confirmOk', None], f5)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    src = await pg.content() + flow_code()   # n383: Flow's code is in assets/flow/
    ok('n209: confirmation buttons in sentence case (Discharge patient, Admit patient, Mark euthanized, Mark discharged)', "Discharged:'Discharge patient',Admitted:'Admit patient',Euthanized:'Mark euthanized'" in src and "'Mark '+type.toLowerCase()" in src and 'Discharge Patient' not in src)
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(900)
    await pg.evaluate("document.querySelector('.rd-row [data-act=cur-menu]').click();0"); await pg.wait_for_timeout(300)
    m0 = await pg.evaluate("!!document.querySelector('.rd-menu')")
    await pg.keyboard.press('Meta+Period'); await pg.wait_for_timeout(300)
    m1 = await pg.evaluate("!!document.querySelector('.rd-menu')")
    ok('n209: ⌘. closes a Rounds menu', m0 and not m1, [m0, m1])
    ok('no new page errors (n209 Flow)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL + '#r=an_train1'); await pg.wait_for_selector('.an-chart'); await pg.wait_for_timeout(600)
    await pg.click('[data-act=event]'); await pg.wait_for_selector('#anSheet'); await pg.wait_for_timeout(400)
    await pg.keyboard.press('Meta+Period'); await pg.wait_for_timeout(500)
    a1 = await pg.evaluate("!!document.getElementById('anSheet')")
    ok('n209: ⌘. closes an Anesia sheet', not a1, a1)
    await pg.click('[data-act=output]'); await pg.wait_for_selector('#anSheet'); await pg.wait_for_timeout(400)
    await pg.fill('#oN', 'typed note'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    a2 = await pg.evaluate("(()=>{const d=document.querySelector('[data-discard]');return d&&[d.hidden,d.getAttribute('role'),d.getAttribute('aria-describedby'),document.getElementById('anDiscS')&&document.getElementById('anDiscS').textContent]})()")
    ok('n209: “Discard your changes?” is announced as an alert, named and described', a2 and a2[0] is False and a2[1] == 'alertdialog' and a2[2] == 'anDiscS' and a2[3].startswith('What you typed'), a2)
    await pg.click('[data-keep]'); await pg.wait_for_timeout(300); await pg.click('#anSheet [data-x]'); await pg.wait_for_timeout(300)
    if await pg.evaluate("!!document.querySelector('[data-discard]:not([hidden])')"): await pg.click('[data-drop]'); await pg.wait_for_timeout(400)
    await pg.evaluate("document.activeElement&&document.activeElement.blur();0")
    await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(300)
    k0 = await pg.evaluate("!!document.querySelector('.pvx-ks')")
    await pg.keyboard.press('Meta+Period'); await pg.wait_for_timeout(300)
    k1 = await pg.evaluate("!!document.querySelector('.pvx-ks')")
    ok('n209: ⌘. closes the Keyboard shortcuts sheet', k0 and not k1, [k0, k1])
    ok('no new page errors (n209 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n210', title='n210: panels and page controls (HIG Panels, Page controls)',
         apps=['flow'], topics=['behaviour'])
async def s_n210(br):
    SEED3 = """(()=>{const now=Date.now();['A','B','C'].forEach((n,i)=>PATIENTS.push(patient({name:'Insp'+n,last:'Test',owner:'Synthetic',status:'Waiting',room:'Lobby',arrival:new Date(now-(10+i)*60000),prio:2,doctor:'unassigned',species:'Canine',timeline:[]})));renderAll();})()"""
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate(SEED3); await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=flow]').click();0"); await pg.wait_for_timeout(800)
    ids = await pg.evaluate("[...document.querySelectorAll('#board .card[data-pid]')].filter(c=>/Insp/.test(c.textContent)).map(c=>c.dataset.pid)")
    await pg.evaluate(f"openDrawer('{ids[0]}');0"); await pg.wait_for_timeout(500)
    c = await pg.evaluate(f"(()=>{{const c=document.querySelector('#board .card[data-pid=\"{ids[1]}\"]');const r=c.getBoundingClientRect();return [r.left+r.width/2,r.top+20]}})()")
    await pg.mouse.click(c[0], c[1]); await pg.wait_for_timeout(500)
    i1 = await pg.evaluate("[document.getElementById('drawer').classList.contains('open'), activePatient]")
    ok('n210: with the drawer open on a Mac, clicking another patient switches the drawer in one click', i1 == [True, ids[1]], [i1, ids[1]])
    await pg.mouse.click(700, 880); await pg.wait_for_timeout(400)
    i2 = await pg.evaluate("document.getElementById('drawer').classList.contains('open')")
    ok('n210: clicking empty space still closes the drawer', not i2, i2)
    await ctx.close()
    ctx, pg, errs = await flow_page((820, 1180), touch=True)
    await pg.evaluate(SEED3); await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=flow]').click();0"); await pg.wait_for_timeout(800)
    ids = await pg.evaluate("[...document.querySelectorAll('#board .card[data-pid]')].filter(c=>/Insp/.test(c.textContent)).map(c=>c.dataset.pid)")
    await pg.evaluate(f"openDrawer('{ids[0]}');0"); await pg.wait_for_timeout(500)
    await pg.evaluate("document.getElementById('scrim').onclick({clientX:20,clientY:400});0"); await pg.wait_for_timeout(300)
    i3 = await pg.evaluate("document.getElementById('drawer').classList.contains('open')")
    ok('n210: narrower screens keep the modal drawer (a tap outside closes it)', not i3, i3)
    await ctx.close()
    MANY = lambda n: """(()=>{const now=Date.now();for(let i=0;i<%d;i++)PATIENTS.push(patient({name:'Pg'+i,last:'Test',owner:'Synthetic',status:['Waiting','Exam','Diagnostics'][i%%3],room:i%%3?'Room '+(1+i%%7):'Lobby',arrival:new Date(now-(10+i)*60000),prio:1+(i%%3),doctor:'unassigned',species:'Canine',timeline:[]}));renderAll();})()""" % n
    PG = """(()=>{const p=document.getElementById('clPager');const d=[...p.querySelectorAll('.cl-dot')];const a=p.querySelector('.cl-dot[aria-current=page]');return {role:p.getAttribute('role'),lab:p.getAttribute('aria-label'),dots:d.length,cur:a&&a.getAttribute('aria-label'),w:d[1]?Math.round(d[1].getBoundingClientRect().width):null,count:(p.querySelector('.cl-pcount')||{}).textContent||null,pages:clPages}})()"""
    ctx, pg, errs = await flow_page((1180, 820), touch=True)
    await pg.evaluate(MANY(40)); await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=client]').click();0"); await pg.wait_for_timeout(1200)
    q1 = await pg.evaluate(PG)
    await shot(pg, 'n210-client-dots-touch')
    ok('n210: Client Display dots stay small on touch (12 pt) and the pager is a group “Pages” with the current page marked', q1['role'] == 'group' and q1['lab'] == 'Pages' and 2 <= q1['dots'] <= 10 and q1['w'] == 12 and q1['cur'] == 'Page 1 of %d' % q1['pages'], q1)
    hit = await pg.evaluate("(()=>{const d=document.querySelectorAll('.cl-dot')[1];const r=d.getBoundingClientRect();const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2+18);return e===d})()")
    ok('n210: …with a 44 pt hit area around each dot', hit, hit)
    await pg.click('.cl-pnav[data-dir="1"]'); await pg.wait_for_timeout(600)
    q2 = await pg.evaluate("[(document.querySelector('.cl-dot[aria-current=page]')||{}).getAttribute&&document.querySelector('.cl-dot[aria-current=page]').getAttribute('aria-label'), (document.getElementById('clPageLive')||{}).textContent]")
    ok('n210: Next moves to page 2 and announces “Page 2 of N” once', q2[0] and q2[0].startswith('Page 2 of') and q2[1] and q2[1].startswith('Page 2 of'), q2)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate(MANY(90)); await pg.evaluate("document.querySelector('#subnavFlow .seg[data-view=client]').click();0"); await pg.wait_for_timeout(1200)
    q3 = await pg.evaluate(PG)
    await shot(pg, 'n210-client-many-pages')
    ok('n210: more than 10 pages shows “Page 1 of N” instead of dots', q3['pages'] > 10 and q3['dots'] == 0 and q3['count'] == 'Page 1 of %d' % q3['pages'], q3)
    ok('no new page errors (n210)', not newerr(errs), errs)
    await ctx.close()


@section(id='n211', title='n211: sheets and windows (HIG Sheets, Windows)',
         apps=['anesia', 'flow'], topics=['sheets-alerts'])
async def s_n211(br):
    async def swipe211(pg, cdp, sel, d):
        b = await pg.evaluate(f"(()=>{{const r=document.querySelector('{sel}').getBoundingClientRect(); return [r.left+r.width/2, r.top+3];}})()")
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': b[0], 'y': b[1]}]})
        for k in range(1, 9):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': b[0], 'y': b[1] + d * k / 8}]}); await pg.wait_for_timeout(16)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    G211 = """(()=>{const m=document.getElementById('apModal'), h=m.querySelector('.addpt-head'), L=document.getElementById('apCancel'), R=document.getElementById('apCreate'), t=m.querySelector('.aph-t'), x=document.getElementById('apClose'), f=m.querySelector('.addpt-foot');
      const b=e=>e.getBoundingClientRect(), mr=b(m);
      return {bottom:Math.round(window.innerHeight-mr.bottom), w:Math.round(mr.width), title:t.textContent, inHead:h.contains(L)&&h.contains(R), lx:Math.round(b(L).left), rx:Math.round(window.innerWidth-b(R).right), tx:Math.round(b(t).left), same:Math.abs(b(L).top-b(R).top)<2,
        x:x.getAttribute('aria-hidden')==='true'&&b(x).width<=1, foot:getComputedStyle(f).display, grab:m.querySelector('.pvx-grab')?Math.round(m.querySelector('.pvx-grab').getBoundingClientRect().width):0, lh:Math.round(b(L).height), rlab:R.textContent};})()"""
    ctx, pg, errs = await flow_page((390, 844), touch=True)
    cdp = await ctx.new_cdp_session(pg)
    await pg.evaluate("openAddPatient();0"); await pg.wait_for_timeout(700)
    g1 = await pg.evaluate(G211)
    await shot(pg, 'n211-flow-add-patient-phone')
    ok('n211: iPhone — Add new patient is a bottom sheet with a grabber: Cancel top left, title, Create patient top right; no footer, no second ✕', g1['bottom'] == 0 and g1['w'] == 390 and g1['grab'] == 36 and g1['inHead'] and g1['same'] and g1['lx'] < 20 and g1['rx'] < 20 and g1['lx'] < g1['tx'] and g1['x'] and g1['foot'] == 'none' and g1['lh'] >= 44 and g1['title'] == 'Add new patient' and g1['rlab'] == 'Create patient', g1)
    await pg.fill('#apName', 'Cookie'); await pg.wait_for_timeout(150)
    await swipe211(pg, cdp, '#apModal .pvx-grab', 200); await pg.wait_for_timeout(500)
    d1 = await pg.evaluate("({open:document.getElementById('apModal').classList.contains('open'), conf:document.getElementById('confirmBox').classList.contains('open'), t:document.getElementById('confirmTitle').textContent, k:document.getElementById('confirmCancel').textContent, ok:document.getElementById('confirmOk').textContent, red:document.getElementById('confirmOk').classList.contains('danger')})")
    await shot(pg, 'n211-flow-discard-phone')
    ok('n211: swiping down after typing asks “Discard your changes?” (Keep editing · Discard) and keeps the sheet', d1['open'] and d1['conf'] and d1['t'] == 'Discard your changes?' and d1['k'] == 'Keep editing' and d1['ok'] == 'Discard' and d1['red'], d1)
    await pg.click('#confirmCancel'); await pg.wait_for_timeout(300)
    d2 = await pg.evaluate("[document.getElementById('apModal').classList.contains('open'), document.getElementById('apName').value]")
    await swipe211(pg, cdp, '#apModal .pvx-grab', 200); await pg.wait_for_timeout(500)
    await pg.click('#confirmOk'); await pg.wait_for_timeout(500)
    d3 = await pg.evaluate("document.getElementById('apModal').classList.contains('open')")
    ok('n211: Keep editing keeps what was typed; Discard closes the sheet', d2 == [True, 'Cookie'] and not d3, [d2, d3])
    await pg.evaluate("openAddPatient();0"); await pg.wait_for_timeout(700)
    await swipe211(pg, cdp, '#apModal .addpt-head .aph-title', 200); await pg.wait_for_timeout(800)
    d4 = await pg.evaluate("[document.getElementById('apModal').classList.contains('open'), document.getElementById('confirmBox').classList.contains('open')]")
    await pg.evaluate("openAddPatient();0"); await pg.wait_for_timeout(700)
    await swipe211(pg, cdp, '#apModal .pvx-grab', 30); await pg.wait_for_timeout(600)
    d5 = await pg.evaluate("document.getElementById('apModal').classList.contains('open')")
    ok('n211: an untouched sheet closes with a swipe down, without asking; a short drag springs back', d4 == [False, False] and d5, [d4, d5])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    d6 = await pg.evaluate("document.getElementById('apModal').classList.contains('open')")
    ok('n211: Esc still closes the iPhone sheet', not d6, d6)
    await pg.evaluate("openShiftSetup();0"); await pg.wait_for_timeout(700)
    s1 = await pg.evaluate("""(()=>{const m=document.getElementById('shiftModal'),h=m.querySelector('.addpt-head');return {t:m.querySelector('.aph-t').textContent, l:h.contains(document.getElementById('shiftCancel')), r:h.contains(document.getElementById('shiftSave'))&&document.getElementById('shiftSave').textContent, bottom:Math.round(innerHeight-m.getBoundingClientRect().bottom)}})()""")
    await shot(pg, 'n211-flow-shift-phone')
    await pg.click('#shiftCancel'); await pg.wait_for_timeout(400)
    s2 = await pg.evaluate("document.getElementById('shiftModal').classList.contains('open')")
    ok('n211: Today’s shift assignments — same iPhone sheet (Cancel · title · Save assignments), and Cancel still closes it', s1 == {'t': "Today's shift assignments", 'l': True, 'r': 'Save assignments', 'bottom': 0} and not s2, [s1, s2])
    await pg.evaluate("openAlertModal();0"); await pg.wait_for_timeout(700)
    a1 = await pg.evaluate("""(()=>{const m=document.getElementById('alertModal'),h=m.querySelector('.addpt-head');return {t:m.querySelector('.aph-t').textContent, lab:m.getAttribute('aria-label'), l:h.contains(document.getElementById('alertCancelBtn')), r:(h.querySelector('#alertActivateBtn')||{}).textContent, n:document.querySelectorAll('#alertCancelBtn').length}})()""")
    await pg.evaluate("document.querySelector('.alert-type[data-atype=normal]').click();0"); await pg.wait_for_timeout(300)
    a2 = await pg.evaluate("""(()=>{const h=document.querySelector('#alertModal .addpt-head');return {r:(h.querySelector('#alertActivateBtn')||{}).textContent, n:document.querySelectorAll('#alertActivateBtn').length, dirty:pvxSheetDirty('alertModal')}})()""")
    await shot(pg, 'n211-flow-alert-phone')
    ok('n211: Hospital alert — iPhone sheet bar (Cancel · Hospital alert · Activate alert); picking a type rebuilds it without duplicate buttons and counts as a change', a1 == {'t': 'Hospital alert', 'lab': 'Hospital alert', 'l': True, 'r': 'Activate alert', 'n': 1} and a2 == {'r': 'Restore normal', 'n': 1, 'dirty': True}, [a1, a2])
    await pg.click('#alertCancelBtn'); await pg.wait_for_timeout(400)
    await pg.evaluate("currentAlert={type:'limited',headline:'Limited intake',message:'High volume',created_at:new Date().toISOString()}; openAlertModal();0"); await pg.wait_for_timeout(700)
    a3 = await pg.evaluate("""(()=>{const m=document.getElementById('alertModal'),x=document.getElementById('alertClose').getBoundingClientRect(),t=m.querySelector('.aph-t').getBoundingClientRect();return {bar:m.classList.contains('pvx-ps-bar'), lead:x.left<t.left&&x.width>=36, foot:[...m.querySelectorAll('.addpt-foot button')].map(b=>b.textContent)}})()""")
    await shot(pg, 'n211-flow-alert-view-phone')
    ok('n211: an active alert (view only) keeps ✕ Close on the leading edge, with Edit alert and End alert below', not a3['bar'] and a3['lead'] and a3['foot'] == ['Edit alert', 'End alert'], a3)
    await pg.evaluate("closeAlertModal(); currentAlert=null;0"); await pg.wait_for_timeout(400)
    # one sheet at a time
    await pg.evaluate(SEEDP); await pg.wait_for_timeout(300)
    pid = await pg.evaluate("PATIENTS[PATIENTS.length-1].id")
    await pg.evaluate(f"openDrawer('{pid}');0"); await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelector('#drawer .drawer-body').scrollTop=240;0")
    await pg.evaluate(f"openCareTeam('{pid}');0"); await pg.wait_for_timeout(600)
    o1 = await pg.evaluate("[document.getElementById('drawer').classList.contains('open'), document.getElementById('ctModal').classList.contains('open')]")
    await shot(pg, 'n211-flow-careteam-phone')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
    o2 = await pg.evaluate("[document.getElementById('drawer').classList.contains('open'), activePatient, document.getElementById('ctModal').classList.contains('open'), document.querySelector('#drawer .drawer-body').scrollTop]")
    ok('n211: iPhone — Care team from the drawer replaces it (one sheet at a time), and closing it brings the drawer back on the same patient, where it was', o1 == [False, True] and o2[0] and o2[1] == pid and not o2[2] and o2[3] == 240, [o1, o2, pid])
    await pg.evaluate(f"fvDocs.openSend(PATIENTS.find(x=>x.id==='{pid}'));0"); await pg.wait_for_timeout(600)
    o3 = await pg.evaluate("[document.getElementById('drawer').classList.contains('open'), !!document.getElementById('fvdSheet')]")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
    o4 = await pg.evaluate("[document.getElementById('drawer').classList.contains('open'), activePatient, !!document.getElementById('fvdSheet')]")
    ok('n211: …and so does Send a form', o3 == [False, True] and o4 == [True, pid, False], [o3, o4])
    ok('no new page errors (n211 iPhone)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("openAddPatient();0"); await pg.wait_for_timeout(600)
    w1 = await pg.evaluate("({foot:[...document.querySelector('#apModal .addpt-foot').children].map(b=>b.id), x:document.getElementById('apClose').getBoundingClientRect().width, ps:document.getElementById('apModal').classList.contains('pvx-ps'), t:document.querySelector('#apModal .aph-t').textContent})")
    await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(500)
    w2 = await pg.evaluate("document.querySelector('#apModal .addpt-head').contains(document.getElementById('apCreate'))")
    await pg.set_viewport_size({'width': 1440, 'height': 900}); await pg.wait_for_timeout(500)
    w3 = await pg.evaluate("[...document.querySelector('#apModal .addpt-foot').children].map(b=>b.id)")
    ok('n211: Mac and iPad keep the centred form sheet (footer buttons; no ✕ beside Cancel since n370); a window narrowed to iPhone width switches layout and back', w1 == {'foot': ['apCancel', 'apCreate'], 'x': 0, 'ps': False, 't': 'Add new patient'} and w2 and w3 == ['apCancel', 'apCreate'], [w1, w2, w3])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.evaluate(SEEDP); await pg.wait_for_timeout(300)
    pid = await pg.evaluate("PATIENTS[PATIENTS.length-1].id")
    await pg.evaluate(f"openDrawer('{pid}');0"); await pg.wait_for_timeout(500)
    await pg.evaluate(f"openCareTeam('{pid}');0"); await pg.wait_for_timeout(500)
    w4 = await pg.evaluate("document.getElementById('drawer').classList.contains('open')")
    await pg.evaluate("closeCareTeam();0"); await pg.wait_for_timeout(300)
    ok('n211: on a Mac, Care team still opens over the drawer (the drawer stays put)', w4, w4)
    ok('no new page errors (n211 Mac)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((694, 1024), touch=True)
    await pg.evaluate("openAddPatient();0"); await pg.wait_for_timeout(700)
    z1 = await pg.evaluate("(()=>{const m=document.getElementById('apModal'),r=m.getBoundingClientRect();return {ps:m.classList.contains('pvx-ps-bar'), w:Math.round(r.width), bottom:Math.round(innerHeight-r.bottom)}})()")
    await pg.evaluate("closeAddPatient();0"); await pg.wait_for_timeout(400)
    await pg.evaluate(SEEDP); await pg.wait_for_timeout(300)
    pid = await pg.evaluate("PATIENTS[PATIENTS.length-1].id")
    await pg.evaluate(f"openDrawer('{pid}');0"); await pg.wait_for_timeout(500)
    await pg.evaluate(f"openCareTeam('{pid}');0"); await pg.wait_for_timeout(500)
    z2 = await pg.evaluate("document.getElementById('drawer').classList.contains('open')")
    await pg.evaluate("closeCareTeam();0"); await pg.wait_for_timeout(500)
    z3 = await pg.evaluate("document.getElementById('drawer').classList.contains('open')")
    ok('n211: iPad split view (694 pt, compact width) gets the same bottom sheet and one sheet at a time', z1 == {'ps': True, 'w': 694, 'bottom': 0} and not z2 and z3, [z1, z2, z3])
    await ctx.close()
    # Anesia: record cards are links
    ctx, pg, errs = await new_page(br)
    async def route211(r):
        u = r.request.url
        if u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route211)
    await pg.goto(URL); await pg.wait_for_selector('.an-card'); await pg.wait_for_timeout(600)
    l1 = await pg.evaluate("(()=>{const a=[...document.querySelectorAll('.an-card')];return {tags:[...new Set(a.map(x=>x.tagName))], hrefs:a.every(x=>x.getAttribute('href')==='#r='+x.dataset.open), td:getComputedStyle(a[0]).textDecorationLine, id:a[0].dataset.open}})()")
    ok('n211: Anesia record cards are links (href #r=…), drawn exactly as before', l1['tags'] == ['A'] and l1['hrefs'] and l1['td'] == 'none', l1)
    async with ctx.expect_page() as np:
        await pg.click('.an-card', modifiers=['Control'])
    n2 = await np.value; await n2.wait_for_load_state(); await n2.wait_for_timeout(2500)
    l2 = await n2.evaluate("({h:location.hash, rec:!!document.querySelector('.an-id')})")
    await shot(n2, 'n211-anesia-new-window')
    l3 = await pg.evaluate("location.hash")
    await n2.close()
    ok('n211: Ctrl/⌘-click opens the record in its own window; this window stays on Records', l2['h'] == '#r=' + l1['id'] and l2['rec'] and l3 == '', [l2, l3])
    await pg.click('.an-card'); await pg.wait_for_timeout(900)
    l4 = await pg.evaluate("({h:location.hash, rec:!!document.querySelector('.an-id')})")
    ok('n211: a plain click still opens the record in place', l4['h'] == '#r=' + l1['id'] and l4['rec'], l4)
    await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(300)
    k1 = await pg.evaluate("({x:!!document.querySelector('.pvx-ks .pvx-ks-x'), done:!!document.querySelector('.pvx-ks-done'), lab:document.activeElement.getAttribute('aria-label')})")
    await pg.keyboard.press('Shift+Slash'); await pg.wait_for_timeout(300)
    k2 = await pg.evaluate("!!document.querySelector('.pvx-ks')")
    ok('n211: Anesia’s Keyboard shortcuts closes with ✕ Close (no Done); ? still closes it', k1 == {'x': True, 'done': False, 'lab': 'Close'} and not k2, [k1, k2])
    ok('no new page errors (n211 Anesia)', not errs, errs)
    await ctx.close()


@section(id='n212', title='n212: search fields and tab bars (HIG Search fields, Tab bars)',
         apps=['anesia', 'flow', 'topbar'], topics=['toolbars', 'search'])
async def s_n212(br):
    SEED212 = """(()=>{const now=Date.now();[['Isabel','Waiting','Lobby'],['Bella','Waiting','Lobby'],['Maxwell','Exam','Room 1']].forEach((v,i)=>{PATIENTS.push(patient({name:v[0],last:'Srch',owner:'Synthetic',status:v[1],room:v[2],arrival:new Date(now-30*60000),prio:3,doctor:'unassigned',species:'Canine',timeline:[]}));}); renderAll();})()"""
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate(SEED212); await pg.wait_for_timeout(300)
    f1 = await pg.evaluate("""(()=>{const i=document.getElementById('globalSearch');return {ph:i.placeholder, lab:i.getAttribute('aria-label'), type:i.type, ekh:i.getAttribute('enterkeyhint'), role:i.getAttribute('role'), ac:i.getAttribute('aria-controls'), lb:document.getElementById('searchResults').getAttribute('role'), apps:document.querySelector('nav.topnav').getAttribute('aria-label'), views:document.getElementById('switcher').getAttribute('aria-label'), rd:(document.getElementById('switcherRd')||{getAttribute(){return 'Rounds views'}}).getAttribute('aria-label'), us:(document.getElementById('switcherUs')||{getAttribute(){return 'Ultrasound views'}}).getAttribute('aria-label')}})()""")   # n305 / n333: Rounds' and Ultrasound's views are named on their own pages (t305, t333)
    ok('n212: Flow’s search names its scope (“Search patients, doctors, rooms”) and is a search combobox; landmarks are named Apps / Flow views / Rounds views / Ultrasound views', f1 == {'ph': 'Search patients, doctors, rooms', 'lab': 'Search patients, doctors and rooms', 'type': 'search', 'ekh': 'search', 'role': 'combobox', 'ac': 'searchResults', 'lb': 'listbox', 'apps': 'Apps', 'views': 'Flow views', 'rd': 'Rounds views', 'us': 'Ultrasound views'}, f1)
    pid = await pg.evaluate("PATIENTS.find(x=>x.name==='Maxwell').id")
    await pg.evaluate(f"openDrawer('{pid}');0"); await pg.wait_for_timeout(300); await pg.evaluate("closeDrawer();0"); await pg.wait_for_timeout(300)
    await pg.click('#globalSearch'); await pg.wait_for_timeout(400)
    r0 = await pg.evaluate("({open:document.getElementById('searchResults').classList.contains('open'), ex:document.getElementById('globalSearch').getAttribute('aria-expanded'), lab:[...document.querySelectorAll('#searchResults .sr-label')].map(x=>x.textContent), t:[...document.querySelectorAll('#searchResults .sr-item .sr-t')].map(x=>x.textContent), hint:(document.querySelector('#searchResults .sr-hint')||{}).textContent, stored:JSON.stringify(localStorage).indexOf('Maxwell')>-1||JSON.stringify(sessionStorage).indexOf('Maxwell')>-1})")
    await shot(pg, 'n212-flow-search-recent')
    ok('n212: focusing the empty search shows Recent (patients opened in this tab) and a command hint; nothing is stored on the device', r0['open'] and r0['ex'] == 'true' and r0['lab'] == ['Recent'] and r0['t'] == ['Maxwell Srch'] and 'move Maxwell to Exam' in (r0['hint'] or '') and not r0['stored'], r0)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    r1 = await pg.evaluate("[document.getElementById('drawer').classList.contains('open'), activePatient]")
    ok('n212: Return on Recent opens that patient', r1 == [True, pid], r1)
    await pg.evaluate("closeDrawer();0"); await pg.wait_for_timeout(300)
    await pg.click('#globalSearch'); await pg.keyboard.type('bel'); await pg.wait_for_timeout(900)
    b1 = await pg.evaluate("""(()=>({t:[...document.querySelectorAll('#searchResults .sr-item .sr-t')].map(x=>x.textContent), roles:[...document.querySelectorAll('#searchResults .sr-item')].map(x=>x.getAttribute('role')), grp:(document.querySelector('#searchResults .sr-group')||{getAttribute:()=>null}).getAttribute('role'), live:document.getElementById('srLive').textContent, clear:getComputedStyle(document.querySelector('#subnavFlow .pvx-sclear')).display}))()""")
    ok('n212: best match first (Bella before Isabel), results are options in a group, “2 results” is announced, and Clear shows', b1['t'] == ['Bella Srch', 'Isabel Srch'] and b1['roles'] == ['option', 'option'] and b1['grp'] == 'group' and b1['live'] == '2 results' and b1['clear'] == 'grid', b1)
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(100)
    b2 = await pg.evaluate("[document.getElementById('globalSearch').getAttribute('aria-activedescendant'), (document.querySelector('#searchResults [aria-selected=true]')||{}).id]")
    ok('n212: arrow keys move aria-activedescendant through the options', b2 == ['srOpt1', 'srOpt1'], b2)
    await shot(pg, 'n212-flow-search-results')
    await pg.click('#subnavFlow .pvx-sclear'); await pg.wait_for_timeout(300)
    c1 = await pg.evaluate("({v:document.getElementById('globalSearch').value, f:document.activeElement.id, lab:[...document.querySelectorAll('#searchResults .sr-label')].map(x=>x.textContent), clear:getComputedStyle(document.querySelector('#subnavFlow .pvx-sclear')).display, name:document.querySelector('#subnavFlow .pvx-sclear').getAttribute('aria-label')})")
    ok('n212: Clear empties the field, keeps focus and goes back to Recent; it hides again', c1 == {'v': '', 'f': 'globalSearch', 'lab': ['Recent'], 'clear': 'none', 'name': 'Clear search'}, c1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    a1 = await pg.evaluate("(()=>{const t=[...document.querySelectorAll('#attnList *,.attn *')].map(x=>x.textContent).join(' ');return {u:/undefined/.test(document.body.innerText)}})()")
    ok('n212: no “undefined” anywhere on Command (a patient with no reason shows just the wait)', not a1['u'], a1)
    # Rounds' search is scoped to Rounds
    await to_rounds(pg); await pg.wait_for_timeout(900)
    await pg.evaluate("(document.querySelector('[data-act=seed-demo]')||{click(){}}).click();0"); await pg.wait_for_timeout(900)
    nm = await pg.evaluate("(()=>{const r=[...document.querySelectorAll('.rd-row[data-pid]')].filter(x=>x.offsetParent)[1];return r?(r.querySelector('.rd-name,.rd-pname,b')||r).textContent.trim().split(/\\s+/)[0]:null})()")
    await pg.click('#rdSearch'); await pg.keyboard.type(nm or 'zz'); await pg.wait_for_timeout(600)
    q1 = await pg.evaluate("({ph:document.getElementById('rdSearch').placeholder, pop:!!(document.getElementById('searchResults')&&document.getElementById('searchResults').classList.contains('open')), rows:[...document.querySelectorAll('.rd-row[data-pid]')].filter(x=>x.offsetParent).length, tip:document.getElementById('rdSearchLuna').title})")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
    q2 = await pg.evaluate("typeof rdExpanded!=='undefined'&&!!rdExpanded")
    await shot(pg, 'n212-rounds-search')
    ok('n212: Rounds’ search says “Search patients on rounds”, filters the census only (no Flow-wide pop-up), and Return opens the first match', nm and q1['ph'] == 'Search patients on rounds' and not q1['pop'] and q1['rows'] >= 1 and q1['tip'] == 'Search patients on rounds' and q2, [nm, q1, q2])
    ok('no new page errors (n212 Mac)', not newerr(errs), errs)
    await ctx.close()
    # compact width: the bottom tab bar
    ctx, pg, errs = await flow_page((390, 844), touch=True)
    await pg.evaluate(SEED212); await pg.wait_for_timeout(400)
    t1 = await pg.evaluate("""(()=>{const s=document.getElementById('switcher'),r=s.getBoundingClientRect();return {on:document.documentElement.classList.contains('pvx-tabbar'), bottom:Math.round(innerHeight-r.bottom), w:Math.round(r.width), tabs:[...s.querySelectorAll('.seg')].filter(b=>b.offsetParent).map(b=>b.dataset.view), fit:[...s.querySelectorAll('.seg')].filter(b=>b.offsetParent).every(b=>b.scrollWidth<=b.clientWidth+1), stacked:(()=>{const b=s.querySelector('.seg[data-view=list]'),i=b.querySelector('svg').getBoundingClientRect(),t=b.getBoundingClientRect();return i.bottom<=t.top+t.height*0.7})(), minh:Math.round(s.querySelector('.seg').getBoundingClientRect().height), ph:document.getElementById('globalSearch').placeholder, pad:parseInt(getComputedStyle(document.body).paddingBottom)}})()""")
    await shot(pg, 'n212-flow-tabbar-phone')
    ok('n212: iPhone — Flow’s sections are a bottom tab bar (Command, Patients, Flow, Rooms, Consent forms), icons above labels, 44 pt+ tabs, the page keeps room for it', t1['on'] and t1['bottom'] == 0 and t1['w'] == 390 and t1['tabs'] == ['dashboard', 'list', 'flow', 'rooms', 'consent'] and t1['stacked'] and t1['fit'] and t1['minh'] >= 44 and t1['pad'] >= 58 and t1['ph'] in ('Search patients', 'Search'), t1)   # n361: the longest whole placeholder that fits
    await pg.click('#switcher .seg[data-view=rooms]'); await pg.wait_for_timeout(500)
    t2 = await pg.evaluate("[document.querySelector('#switcher .seg[data-view=rooms]').classList.contains('active'), !document.getElementById('view-rooms')||!document.getElementById('view-rooms').classList.contains('hidden')]")
    await pg.click('#switcher .seg[data-view=dashboard]'); await pg.wait_for_timeout(400)
    await pg.click('#fabAdd'); await pg.wait_for_timeout(400)
    t3 = await pg.evaluate("getComputedStyle(document.querySelector('.pvx-op-client')).display!=='none'")
    await pg.click('.pvx-op-client'); await pg.wait_for_timeout(600)
    t4 = await pg.evaluate("document.querySelector('#switcher .seg[data-view=client]').classList.contains('active')")
    ok('n212: tapping a tab switches the section; Client Display (the lobby TV) is in the + menu instead', t2 == [True, True] and t3 and t4, [t2, t3, t4])
    await pg.click('#switcher .seg[data-view=dashboard]'); await pg.wait_for_timeout(400)
    pid = await pg.evaluate("PATIENTS[PATIENTS.length-1].id")
    await pg.evaluate(f"openDrawer('{pid}');0"); await pg.wait_for_timeout(500)
    t5 = await pg.evaluate("(()=>{const s=document.getElementById('switcher').getBoundingClientRect();const e=document.elementFromPoint(s.left+40,s.top+20);return !document.getElementById('switcher').contains(e)})()")
    await pg.evaluate("closeDrawer();0"); await pg.wait_for_timeout(300)
    await to_rounds(pg); await pg.wait_for_timeout(700)
    t6 = await pg.evaluate("[document.documentElement.classList.contains('pvx-tabbar'), (document.getElementById('switcher')||{getBoundingClientRect(){return {height:0}}}).getBoundingClientRect().height]")   # n305: Rounds' page has no Flow sub-nav at all
    ok('n212: the drawer (modal) covers the tab bar, and other apps (Rounds) don’t show Flow’s tab bar', t5 and t6 == [False, 0], [t5, t6])
    ok('no new page errors (n212 iPhone)', not newerr(errs), errs)
    await ctx.close()
    ctx, pg, errs = await flow_page((1440, 900))
    t7 = await pg.evaluate("[document.documentElement.classList.contains('pvx-tabbar'), getComputedStyle(document.getElementById('switcher')).position, !document.querySelector('.pvx-op-client')]")
    ok('n212: Mac and iPad keep the sub-nav at the top, with Client Display in it (and not in the + menu)', t7 == [False, 'relative', True], t7)
    await ctx.close()
    ctx, pg, errs = await new_page(br)
    await pg.goto(URL); await pg.wait_for_selector('.an-card'); await pg.wait_for_timeout(300)
    t8 = await pg.evaluate("document.getElementById('pvxTopnav').getAttribute('aria-label')")
    ok('n212: the shared top bar is named “Apps” in Anesia too', t8 == 'Apps', t8)
    await ctx.close()


@section(id='n213', title='n213: token fields (HIG Token fields) - Reason for visit',
         apps=['flow', 'sgvp'], topics=['behaviour'])
async def s_n213(br):
    PT = "t=>splitComplaints(t).map(s=>{const q=parseProblem(s);return formatProblem(q)+(q.id?'':' [typed]')})"
    ctx, pg, errs = await flow_page((1440, 900))
    cases = {'not eating for 2 days, lethargic': ['Anorexia · 2 days', 'Lethargy'], 'limping and coughing': ['Limping / Lameness', 'Persistent Cough'],
             'collapsed': ['Collapse / Fainting'], 'seizure x2 and collapsed': ['Seizures · 2 episodes', 'Collapse / Fainting'], 'had 3 seizures': ['Seizures · 3 episodes']}
    g1 = {t: await pg.evaluate(PT, t) for t in cases}
    ok('n213: tokens keep every problem typed (lethargic, limping) and known forms map right (collapsed → Collapse / Fainting, not Internal Bleeding)', g1 == cases, g1)
    vague = {'weak in back legs': None, 'bloody': ['bloody [typed]'], 'coughing up blood': None, 'trying to vomit': None, 'not vomiting': ['not vomiting [typed]']}
    g2 = {t: await pg.evaluate(PT, t) for t in vague}
    g2b = await pg.evaluate("['weak in back legs','coughing up blood','trying to vomit'].map(t=>{const q=parseProblem(t);return [formatProblem(q), !!q.id]})")
    ok('n213: a fragment never becomes a specific condition (bloody stays bloody), a negation is never matched, and a mostly-unmatched phrase keeps the typed words (still filed under its problem)', g2['bloody'] == ['bloody [typed]'] and g2['not vomiting'] == ['not vomiting [typed]'] and g2b == [['weak in back legs', True], ['coughing up blood', True], ['trying to vomit', True]], [g2, g2b])
    g3 = {t: await pg.evaluate(PT, t) for t in ['vomiting, 3 times, since this morning', 'vomiting and diarrhea', 'diarrhea for 3 days and not eating', 'vomiting, bloody', '3 days, vomiting']}
    ok('n213: modifiers after a comma stay with their problem; ordinary splits are unchanged', g3 == {'vomiting, 3 times, since this morning': ['Vomiting · 3 times · since this morning'], 'vomiting and diarrhea': ['Vomiting', 'Diarrhea'], 'diarrhea for 3 days and not eating': ['Diarrhea · 3 days', 'Anorexia'], 'vomiting, bloody': ['Vomiting Blood'], '3 days, vomiting': ['Vomiting · 3 days']}, g3)
    await pg.evaluate("openAddPatient();0"); await pg.wait_for_timeout(700)
    await pg.focus('#apReason'); await pg.keyboard.type('v'); await pg.wait_for_timeout(80)
    s0 = await pg.evaluate("document.getElementById('rvList').classList.contains('open')")
    await pg.wait_for_timeout(600)
    s1 = await pg.evaluate("document.getElementById('rvList').classList.contains('open')")
    await pg.keyboard.type('o'); await pg.wait_for_timeout(60)
    s2 = await pg.evaluate("document.getElementById('rvList').classList.contains('open')")
    ok('n213: suggestions wait for a second letter or a short pause on one', not s0 and s1 and s2, [s0, s1, s2])
    await pg.fill('#apReason', ''); await pg.wait_for_timeout(100)
    for t in ['vomiting 3 times', 'collapsed', 'limping']:
        await pg.focus('#apReason'); await pg.keyboard.type(t); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    k1 = await pg.evaluate("""(()=>({chips:[...document.querySelectorAll('#apProblemsChips .rvp-chip-t')].map(x=>x.textContent), x:document.querySelector('#apProblemsChips .rvp-chip-x').getAttribute('aria-label'), role:document.getElementById('apProblemsChips').getAttribute('role'), lab:document.getElementById('apProblemsChips').getAttribute('aria-label'), live:(document.getElementById('apTokLive')||{}).textContent}))()""")
    ok('n213: tokens are a list “Problems”; each ✕ names its token; adding is announced', k1['chips'] == ['Vomiting · 3 times', 'Collapse / Fainting', 'Limping / Lameness'] and k1['x'] == 'Remove Vomiting · 3 times' and k1['role'] == 'list' and k1['lab'] == 'Problems' and k1['live'] == 'Added Limping / Lameness', k1)
    await pg.focus('#apReason'); await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(150)
    k2 = await pg.evaluate("[[...document.querySelectorAll('#apProblemsChips .rvp-chip')].findIndex(c=>c.classList.contains('armed')), document.getElementById('apTokLive').textContent]")
    await shot(pg, 'n213-flow-token-selected')
    await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(150)
    k3 = await pg.evaluate("[[...document.querySelectorAll('#apProblemsChips .rvp-chip-t')].map(x=>x.textContent), document.getElementById('apTokLive').textContent]")
    ok('n213: ← from the empty field selects tokens (← moves), Backspace removes the selected one, each announced', k2[0] == 1 and k2[1] in ('Collapse / Fainting selected, 2 of 3. Backspace removes it, Return edits it, Option and an arrow move it.', 'Collapse / Fainting selected, 2 of 3. Backspace removes it, Return edits it, Alt and an arrow move it.') and k3 == [['Vomiting · 3 times', 'Limping / Lameness'], 'Removed Collapse / Fainting'], [k2, k3])
    await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    k4 = await pg.evaluate("[document.getElementById('apReason').value, [...document.querySelectorAll('#apProblemsChips .rvp-chip-t')].map(x=>x.textContent), document.activeElement.id]")
    ok('n213: Return on a selected token puts its original words back in the field to edit', k4 == ['vomiting 3 times', ['Limping / Lameness'], 'apReason'], k4)
    await pg.keyboard.press('End'); await pg.keyboard.type(' since this morning'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    await pg.focus('#apReason'); await pg.keyboard.type('collapsed'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    await pg.locator('#apProblemsChips .rvp-chip-t').first.click(force=True); await pg.wait_for_timeout(200)
    k5 = await pg.evaluate("[document.getElementById('apReason').value, document.querySelectorAll('#apProblemsChips .rvp-chip').length]")
    ok('n213: clicking a token opens it for editing', k5 == ['limping', 2], k5)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    await pg.locator('#apProblemsChips .rvp-chip', has_text='Collapse').click(button='right', force=True); await pg.wait_for_timeout(350)
    m1 = await pg.evaluate("""(()=>{const m=[...document.querySelectorAll('[role=menu]')].filter(x=>x.offsetParent)[0];return m&&{items:[...m.querySelectorAll('[role^=menuitem]')].map(b=>b.textContent.trim()+(b.getAttribute('aria-disabled')==='true'?' (off)':'')), sep:!!m.querySelector('[role=separator]')}})()""")
    await shot(pg, 'n213-flow-token-menu')
    tt = await pg.evaluate("(()=>{ const c=[...document.querySelectorAll('#apProblemsChips .rvp-chip')].find(x=>/Collapse/.test(x.textContent)); return c&&c.querySelector('.rvp-chip-t').title; })()")
    ok('n213: a token’s context menu offers Edit (and, n364, Move), Remove last after a separator; what was typed shows on the token (n364: in its tooltip, not a do-nothing menu row)', m1 and m1['items'][0] == 'Edit' and m1['items'][-1] == 'Remove' and 'Move earlier' in m1['items'] and m1['sep'] and tt and 'typed “collapsed”' in tt, [m1, tt])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    ok('no new page errors (n213)', not newerr(errs), errs)
    await ctx.close()


@section(id='n214', title='n214: combo boxes (HIG Combo boxes)',
         apps=['flow', 'checkin'], topics=['behaviour'])
async def s_n214(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("openAddPatient();0"); await pg.wait_for_timeout(700)
    x1 = await pg.evaluate("""(()=>{const s=document.getElementById('apSex');return {tag:s.tagName, opts:[...s.options].map(o=>o.textContent), v:s.value, labs:[...document.querySelectorAll('#apModal .ap-field > label')].map(l=>l.childNodes[0].textContent.trim()), sp:document.querySelector('#apSpecies option[value=""]').textContent}})()""")
    ok('n214: Sex is a pop-up (like Species) with the same five values; Add new patient labels are sentence case', x1['tag'] == 'SELECT' and x1['opts'] == ['Select sex', 'Male (Neutered)', 'Female (Spayed)', 'Male (Intact)', 'Female (Intact)', 'Unknown'] and x1['v'] == '' and {'Patient name', 'Owner name', 'Phone number', 'Referring hospital', 'Transfer notes', 'Assign doctor', 'Assign location'} <= set(x1['labs']) and x1['sp'] == 'Select species', x1)
    await pg.select_option('#apSex', 'Female (Spayed)')
    x2 = await pg.evaluate("(()=>{const s=document.getElementById('apSex');const a=s.value;s.value='Male (neutered, cryptorchid)';const b=[s.value,[...s.options].length];s.value='';return [a,b,s.value,[...s.options].length]})()")
    ok('n214: a value from elsewhere that isn’t one of the five is kept, not cleared', x2 == ['Female (Spayed)', ['Male (neutered, cryptorchid)', 7], '', 6], x2)
    await pg.select_option('#apSpecies', 'Feline'); await pg.wait_for_timeout(150)
    BQ = "q=>{const i=document.getElementById('apBreed');i.value=q;i.dispatchEvent(new Event('input',{bubbles:true}));return [...document.querySelectorAll('#apBreedPanel .bc-opt .bc-name')].slice(0,3).map(x=>x.textContent)}"
    await pg.focus('#apBreed')
    c1 = {q: await pg.evaluate(BQ, q) for q in ['sh', 'dom']}
    await pg.select_option('#apSpecies', 'Canine'); await pg.wait_for_timeout(150); await pg.focus('#apBreed')
    c2 = {q: await pg.evaluate(BQ, q) for q in ['golden', 'pit']}
    ok('n214: Breed puts the likeliest first (cat “sh” → Domestic Shorthair, “dom” → Domestic Shorthair; dog “golden” → Golden Retriever)', c1['sh'][0] == 'Domestic Shorthair' and c1['dom'][0] == 'Domestic Shorthair' and c2['golden'][0] == 'Golden Retriever' and c2['pit'][0] == 'American Pit Bull Terrier', [c1, c2])
    await pg.evaluate(BQ, 'lab'); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(150)
    a1 = await pg.evaluate("""(()=>{const i=document.getElementById('apBreed'),p=document.getElementById('apBreedPanel'),h=p.querySelector('.bc-opt.hl');return {role:i.getAttribute('role'),ctl:i.getAttribute('aria-controls'),ex:i.getAttribute('aria-expanded'),ad:i.getAttribute('aria-activedescendant'),hl:h&&h.id,lb:p.getAttribute('role'),opt:h&&h.getAttribute('role'),sel:h&&h.getAttribute('aria-selected')}})()""")
    ok('n214: Breed is a combobox to VoiceOver — listbox of options, the highlighted one announced', a1['role'] == 'combobox' and a1['ctl'] == 'apBreedPanel' and a1['ex'] == 'true' and a1['ad'] and a1['ad'] == a1['hl'] and a1['lb'] == 'listbox' and a1['opt'] == 'option' and a1['sel'] == 'true', a1)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    e1 = await pg.evaluate("[document.getElementById('apBreedPanel').classList.contains('open'), document.getElementById('apModal').classList.contains('open'), document.getElementById('apBreed').value]")
    ok('n214: Esc closes the open Breed list, not Add new patient (before, it closed the sheet)', e1 == [False, True, 'lab'], e1)
    await pg.focus('#apReason'); await pg.keyboard.type('vomiting'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(100); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    e2 = await pg.evaluate("[document.querySelectorAll('#apProblemsChips .rvp-chip.armed').length, document.getElementById('apModal').classList.contains('open')]")
    ok('n214: Esc on a selected Reason token deselects it and keeps the sheet open', e2 == [0, True], e2)
    await pg.evaluate("document.querySelector('#apArrival [data-arrival=transfer]').click();0"); await pg.wait_for_timeout(300)
    await pg.fill('#apRefHosp', 'vet'); await pg.wait_for_timeout(300); await pg.press('#apRefHosp', 'ArrowDown'); await pg.wait_for_timeout(150)
    a2 = await pg.evaluate("""(()=>{const i=document.getElementById('apRefHosp'),p=document.getElementById('apRefHospPanel'),o=p.querySelector('.bc-opt'),h=p.querySelector('.bc-opt.hl');return {ctl:i.getAttribute('aria-controls'),lb:p.getAttribute('role'),opt:o&&o.getAttribute('role'),ad:!!h&&i.getAttribute('aria-activedescendant')===h.id}})()""")
    ok('n214: Referring hospital’s list is a listbox of options too', a2 == {'ctl': 'apRefHospPanel', 'lb': 'listbox', 'opt': 'option', 'ad': True}, a2)
    ok('no new page errors (n214 Flow)', not newerr(errs), errs)
    await ctx.close()
    # Client Check-In (the owner's iPad)
    ctx = await br.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True, is_mobile=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda x: errs.append(str(x)))
    async def r214(r):
        u = r.request.url
        if u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', r214)
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_timeout(2500)
    await pg.click('#sex'); await pg.wait_for_timeout(250)
    k1 = await pg.evaluate("({ro:document.getElementById('sex').readOnly, ph:document.getElementById('sex').placeholder, n:document.querySelectorAll('#sexPanel .bc-opt').length, role:document.getElementById('sex').getAttribute('role'), pop:document.getElementById('sex').getAttribute('aria-haspopup'), ex:document.getElementById('sex').getAttribute('aria-expanded')})")
    await shot(pg, 'n214-checkin-sex-popup')
    await pg.locator('#sexPanel .bc-opt', has_text='Male (Neutered)').dispatch_event('mousedown'); await pg.wait_for_timeout(200)
    k2 = await pg.evaluate("[document.getElementById('sex').value, sexCanonicalValue]")
    await pg.click('#sex'); await pg.wait_for_timeout(200)
    k3 = await pg.evaluate("[document.querySelectorAll('#sexPanel .bc-opt').length, (document.querySelector('#sexPanel .bc-opt.hl')||{}).textContent]")
    ok('n214: Check-In Sex is a pop-up — not typed into, the whole list opens every time with the current choice marked', k1['ro'] and k1['ph'] == 'Select sex' and k1['n'] == 5 and k1['role'] == 'combobox' and k1['pop'] == 'listbox' and k1['ex'] == 'true' and k2 == ['Male (Neutered)', 'mn'] and k3 == [5, 'Male (Neutered)'], [k1, k2, k3])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
    await pg.focus('#sex'); await pg.keyboard.press('Escape'); await pg.keyboard.press('f'); await pg.wait_for_timeout(100); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    k4 = await pg.evaluate("[document.getElementById('sex').value, sexCanonicalValue]")
    ok('n214: on a keyboard, a letter jumps to the next choice starting with it and Return chooses it', k4[0].startswith('Female') and k4[1] in ('fs', 'fi'), k4)
    sp = await pg.evaluate("(()=>{const s=document.getElementById('species');return {role:s.getAttribute('role'),lb:document.getElementById('speciesPanel').getAttribute('role'),br:document.getElementById('breed').getAttribute('role')}})()")
    await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#speciesPanel [data-species-index]')];speciesOpenPanel();const f=[...document.querySelectorAll('#speciesPanel [data-species-index]')].find(x=>/feline|cat/i.test(x.textContent));f&&f.click();})()"); await pg.wait_for_timeout(200)
    cb = await pg.evaluate("(()=>{const i=document.getElementById('breed');i.value='sh';i.dispatchEvent(new Event('input',{bubbles:true}));return [...document.querySelectorAll('#breedPanel .bc-opt .bc-name')].slice(0,2).map(x=>x.textContent)})()")
    ok('n214: Check-In Species and Breed are comboboxes too, and “sh” for a cat starts with Domestic Shorthair', sp == {'role': 'combobox', 'lb': 'listbox', 'br': 'combobox'} and cb and cb[0] == 'Domestic Shorthair', [sp, cb])
    ok('no new page errors (n214 Check-In)', not errs, errs)
    await ctx.close()


@section(id='n215', title='n215: pickers and segmented controls (Flow, Anesia, Client Check-In)',
         apps=['anesia', 'flow', 'checkin'], topics=['data-entry'])
async def s_n215(br):
    ctx, pg, errs = await flow_page((1440, 900))
    await pg.evaluate("openAlertModal();0"); await pg.wait_for_timeout(500)
    await pg.evaluate("(document.querySelector('#alertModal .alert-type:not([data-atype=normal])')||{click(){}}).click()"); await pg.wait_for_timeout(500)
    rv = await pg.evaluate("""(()=>{const d=document.getElementById('alertReviewDay'),t=document.getElementById('alertReviewTime'),h=document.getElementById('alertReview');
      if(!d) return {err:'no day'}; const opts=[...d.options].map(o=>o.textContent), tl=[...t.options].map(o=>o.textContent);
      const lab=document.querySelector('label[for=alertReviewDay]'); return {opts,n:tl.length,first:tl[0],t1:tl[1],type:h.type,val:h.value,tdis:t.disabled,lab:lab&&lab.textContent,tname:t.getAttribute('aria-label')}})()""")
    ok('n215: the alert review time is Day + Time — No review time, Today, Tomorrow and five more days; the old field is gone', rv.get('opts', [''])[:3] == ['No review time', 'Today', 'Tomorrow'] and len(rv['opts']) == 8 and rv['type'] == 'hidden', rv)
    ok('n215: review times come every 15 minutes (96 a day), the time waits for a day, and both are named', rv.get('n') == 96 and rv['first'] == '12:00 AM' and rv['t1'] == '12:15 AM' and rv['tdis'] and rv['val'] == '' and rv['lab'].startswith('Expected review time') and rv['tname'] == 'Review time', rv)
    rv2 = await pg.evaluate("""(()=>{const d=document.getElementById('alertReviewDay'),t=document.getElementById('alertReviewTime');d.selectedIndex=2;d.dispatchEvent(new Event('change'));
      const a=_alertVal('alertReview'); t.value='540'; t.dispatchEvent(new Event('change')); const b=_alertVal('alertReview'); d.selectedIndex=0; d.dispatchEvent(new Event('change'));
      const x=new Date(); x.setDate(x.getDate()+1); const iso=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
      return {a,b,c:_alertVal('alertReview'),iso,dis:t.disabled}})()""")
    ok('n215: Tomorrow saves tomorrow at 8:00 AM, 9:00 AM saves 09:00, and No review time saves nothing — the same format as before', rv2['a'] == rv2['iso'] + 'T08:00' and rv2['b'] == rv2['iso'] + 'T09:00' and rv2['c'] == '' and rv2['dis'], rv2)
    rv3 = await pg.evaluate("""(async()=>{alertModalMode='edit'; currentAlert={type:'limited',headline:'Limited intake',message:'x',review_at:'2026-10-10T13:07',created_at:new Date().toISOString()}; alertDraftType='limited'; renderAlertModal();
      await new Promise(r=>setTimeout(r,200)); const d=document.getElementById('alertReviewDay'),t=document.getElementById('alertReviewTime');
      return {day:d.options[d.selectedIndex].textContent,time:t.options[t.selectedIndex].textContent,val:_alertVal('alertReview')}})()""")
    ok('n215: a saved review time that is not on the lists (an older day, 1:07 PM) is kept as it was, never changed', rv3['val'] == '2026-10-10T13:07' and rv3['time'] == '1:07 PM' and 'Oct 10' in rv3['day'], rv3)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    # Rounds shift
    await to_rounds(pg); await pg.evaluate("rdSeedDemo()"); await pg.wait_for_timeout(900)
    sh = await pg.evaluate("""(async()=>{const g=document.getElementById('rdShiftSeg'),bs=[...g.querySelectorAll('button')];const on=bs.find(b=>b.classList.contains('on'));
      const w=bs.map(b=>Math.round(b.getBoundingClientRect().width)); on.focus(); on.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
      await new Promise(r=>setTimeout(r,250)); const bs2=[...document.querySelectorAll('#rdShiftSeg button')]; const now=bs2.find(b=>b.classList.contains('on'));
      return {role:g.getAttribute('role'),name:g.getAttribute('aria-label'),w,checked:bs2.map(b=>b.getAttribute('aria-checked')).join(','),press:bs2.filter(b=>b.hasAttribute('aria-pressed')).length,
        moved:now!==on&&now.dataset.shift!==on.dataset.shift,focus:document.activeElement===now,stops:bs2.filter(b=>b.tabIndex===0).length,shift:rdShift}})()""")
    ok('n215: Rounds’ shift is a radiogroup named “Rounds shift”, the shift checked, no pressed buttons, one Tab stop', sh['role'] == 'radiogroup' and sh['name'] == 'Rounds shift' and sh['checked'].count('true') == 1 and sh['press'] == 0 and sh['stops'] == 1, sh)
    ok('n215: → moves Rounds to the next shift with focus on it, and the three shift segments are the same width', sh['moved'] and sh['focus'] and max(sh['w']) - min(sh['w']) <= 1, sh)
    await ctx.close()
    # Book surgery and the flag's scope
    ctx, pg, errs = await flow_page((1440, 900), extra='window.FV_OR_DEMO=true;')
    await pg.evaluate(SEEDP); await pg.wait_for_timeout(400)
    await pg.evaluate("openDrawer(PATIENTS[PATIENTS.length-1].id);0"); await pg.wait_for_timeout(700)
    await pg.evaluate("(document.querySelector('[data-fvor=book]')||{click(){}}).click()"); await pg.wait_for_timeout(600)
    bk = await pg.evaluate("""(async()=>{const gs=[...document.querySelectorAll('#fvOrModal .fv-or-seg')]; if(!gs.length) return {err:'no book'};
      const info=gs.map(g=>({role:g.getAttribute('role'),name:g.getAttribute('aria-label'),checked:[...g.querySelectorAll('.ap-seg-btn')].filter(b=>b.getAttribute('aria-checked')==='true').length}));
      const room=document.querySelector('#fvOrModal [data-seg=room]'),on=room.querySelector('.active'); on.focus(); on.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
      await new Promise(r=>setTimeout(r,200)); const now=document.querySelector('#fvOrModal [data-seg=room] .active');
      return {info,moved:now!==on,checked:now.getAttribute('aria-checked'),focus:document.activeElement===now}})()""")
    ok('n215: Book surgery’s segment rows are radiogroups named for their field (Side, Surgeon, Room …)', 'info' in bk and all(i['role'] == 'radiogroup' and i['name'] for i in bk['info']) and any(i['name'] == 'Room' for i in bk['info']), bk)
    ok('n215: → moves Book surgery’s room and the new room is checked and focused', bk.get('moved') and bk.get('checked') == 'true' and bk.get('focus'), bk)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    fs = await pg.evaluate("""(async()=>{ const a=document.querySelector('[data-fg=add],[data-fg=new]'); if(a) a.click(); await new Promise(r=>setTimeout(r,400));
      const o=document.querySelector('[data-fg=opt]'); if(o) o.click(); await new Promise(r=>setTimeout(r,400)); const g=document.querySelector('.fg-seg'); if(!g) return {err:'no seg'};
      for(let i=0;i<20&&g.getAttribute('role')!=='radiogroup';i++) await new Promise(r=>setTimeout(r,100));   /* the state follows on the next frame */
      return {role:g.getAttribute('role'),name:g.getAttribute('aria-label'),labels:[...g.querySelectorAll('button')].map(b=>b.textContent+':'+b.getAttribute('aria-checked'))}})()""")
    ok('n215: the flag’s “Keep the flag” is a radiogroup — Always · This visit (sentence case), one checked', fs.get('role') == 'radiogroup' and fs.get('name') == 'Keep the flag' and any(l.startswith('This visit') for l in fs.get('labels', [])) and sum(l.endswith(':true') for l in fs.get('labels', [])) == 1, fs)
    ar = await pg.evaluate("[...document.querySelectorAll('#apArrival .ap-seg-btn')].map(b=>b.textContent.trim())")
    ok('n215: arrival types are sentence case — Walk-in, ER transfer', 'Walk-in' in ar and 'ER transfer' in ar, ar)
    ok('n215: no page errors in Flow', not newerr(errs), errs[:3])
    await ctx.close()
    # Anesia's Records filter
    ctx, pg, errs = await new_page(br)
    await pg.goto(f'http://127.0.0.1:{PORT}/anesia/'); await pg.wait_for_timeout(2200)
    aw = await pg.evaluate("[...document.querySelectorAll('.an-seg[aria-label=\"Show records\"] button')].map(b=>Math.round(b.getBoundingClientRect().width))")
    ok('n215: Anesia’s Records segments (In progress, To sign, Signed) are the same width', len(aw) == 3 and max(aw) - min(aw) <= 1, aw)
    await ctx.close()
    # Client Check-In's calendar
    ctx, pg, errs = await new_page(br, vp=(1180, 820), touch=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.getElementById('birthdayTrigger').click()"); await pg.wait_for_timeout(500)
    cal = await pg.evaluate("""(()=>{const g=document.getElementById('calGrid'),t=new Date(),iso=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
      const d=g.querySelector('[data-date="'+iso+'"]'); const want=new Intl.DateTimeFormat('en',{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(t);
      return {role:g.getAttribute('role'),rows:g.querySelectorAll('[role=row]').length,cell:d.getAttribute('role'),name:d.getAttribute('aria-label'),want,cur:d.getAttribute('aria-current'),focus:document.activeElement===d,
        dm:document.querySelector('.dob-mode').getAttribute('role'),dmc:[...document.querySelectorAll('.dob-mode-btn')].map(b=>b.textContent+':'+b.getAttribute('aria-checked'))}})()""")
    ok('n215: Check-In’s calendar is a grid of rows; each day is named in full (“Sunday, October 18, 2026”) and today is marked as today', cal['role'] == 'grid' and cal['rows'] == 6 and cal['cell'] == 'gridcell' and cal['name'] == cal['want'] and cal['cur'] == 'date', cal)
    ok('n215: opening the calendar puts the keyboard on today (nothing chosen yet)', cal['focus'], cal)
    wk = await pg.evaluate("(()=>{const s=[...document.querySelectorAll('.vca-cal-week span')];return {i:s.findIndex(x=>x.classList.contains('pvx-today')),d:new Date().getDay(),c:getComputedStyle(s[1]).color===getComputedStyle(s[new Date().getDay()===1?0:1]).color}})()")
    ok('n215: the weekday marked above the calendar is today’s (it was always Monday)', wk['i'] == wk['d'], wk)
    ok('n215: Date of birth · Approximate age is a radiogroup in sentence case, Date of birth checked', cal['dm'] == 'radiogroup' and cal['dmc'] == ['Date of birth:true', 'Approximate age:false'], cal)
    T0 = await pg.evaluate("(()=>{const t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')})()")
    await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(150)
    k1 = await pg.evaluate("(()=>{const a=document.activeElement;return {d:a.dataset.date,name:a.getAttribute('aria-label')}})()")
    await pg.keyboard.press('PageUp'); await pg.wait_for_timeout(250)
    k2 = await pg.evaluate("(()=>{const a=document.activeElement;return {d:a.dataset.date,title:document.getElementById('calTitle').textContent}})()")
    await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('PageDown'); await pg.keyboard.press('PageDown'); await pg.wait_for_timeout(250)
    k3 = await pg.evaluate("(()=>{const a=document.activeElement,t=new Date();return {d:a.dataset.date,today:t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')}})()")
    import datetime as _dt
    t0 = _dt.date.fromisoformat(T0); e1 = t0 - _dt.timedelta(days=8)
    ok('n215: ← moves a day and ↑ a week in the calendar', k1['d'] == e1.isoformat(), (k1, e1))
    pm = (e1.replace(day=1) - _dt.timedelta(days=1))
    ok('n215: Page Up moves a month back and the title follows', k2['d'][:7] == pm.isoformat()[:7] and pm.strftime('%B') in k2['title'], k2)
    ok('n215: the keyboard never reaches a future day (Page Down stops at today)', k3['d'] <= k3['today'], k3)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    ch = await pg.evaluate("document.getElementById('birthday').value")
    ok('n215: Return chooses the focused day', ch == k3['d'], (ch, k3))
    await pg.evaluate("document.getElementById('birthdayTrigger').click()"); await pg.wait_for_timeout(400)
    sel = await pg.evaluate("(()=>{const a=document.activeElement;return {d:a.dataset.date,s:a.getAttribute('aria-selected')}})()")
    ok('n215: reopening lands on the chosen day, announced as selected', sel['d'] == ch and sel['s'] == 'true', sel)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    es = await pg.evaluate("({open:document.getElementById('birthdayCalendar').classList.contains('open'),f:document.activeElement.id})")
    ok('n215: Esc closes the calendar and returns to the birthday field', not es['open'] and es['f'] == 'birthdayTrigger', es)
    sp = await pg.evaluate("""(async()=>{ const b=[...document.querySelectorAll('[data-lang]')].find(x=>x.dataset.lang==='Español'); if(b) b.click(); await new Promise(r=>setTimeout(r,300));
      document.getElementById('birthdayTrigger').click(); await new Promise(r=>setTimeout(r,300)); const a=document.querySelector('#calGrid [tabindex="0"]');
      return {lang:document.documentElement.lang,name:a&&a.getAttribute('aria-label'),title:document.getElementById('calTitle').textContent,wk:document.querySelector('.vca-cal-week').textContent,back:document.getElementById('back').textContent,want:i18n['Español'].back,sp:document.getElementById('species').placeholder,spw:i18n['Español'].species0}})()""")
    ok('n215: in Spanish the calendar speaks Spanish — day names, month title and weekday letters', sp['lang'] == 'es' and ('domingo' in sp['name'] or 'lunes' in sp['name'] or 'martes' in sp['name'] or 'miércoles' in sp['name'] or 'jueves' in sp['name'] or 'viernes' in sp['name'] or 'sábado' in sp['name']) and ' de ' in sp['title'], sp)
    ok('n215: changing Check-In’s language translates every step again (Back, Species) — it stopped half way before', sp['back'] == sp['want'] and sp['sp'] == sp['spw'], sp)
    al = await pg.evaluate("""(async()=>{ const out=[]; for(const b of [...document.querySelectorAll('[data-lang]')]){ b.click(); await new Promise(r=>setTimeout(r,150)); out.push(document.documentElement.lang+':'+document.getElementById('back').textContent); } return out; })()""")
    ok('n215: every Check-In language switches without an error and translates Back', len(al) >= 9 and len(set(x.split(':')[1] for x in al)) >= 8 and not errs, (al, errs[:2]))
    lb = await pg.evaluate("""(async()=>{ const out=[]; for(const b of [...document.querySelectorAll('[data-lang]')]){ b.click(); await new Promise(r=>setTimeout(r,120));
      const t=i18n[b.dataset.lang]; out.push([document.querySelector('label[for=sex]').textContent===t.sex, document.getElementById('dobLabel').textContent===t.birthday, b.dataset.lang]); } return out; })()""")
    ok('n215: in every language the Sex and Birthday labels sit over the right fields (they were swapped)', all(x[0] and x[1] for x in lb), lb)
    ok('n215: no page errors in Check-In', not errs, errs[:3])
    await ctx.close()


@section(id='n243', title='n243: the top bar’s Flow opens Flow, not the app you were last in',
         apps=['treatment', 'flow', 'topbar'], topics=['behaviour'])
async def s_n243(br):
    FU243 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
    async def page243(where, path):
        c = await br.new_context(viewport={'width': 1440, 'height': 900}, timezone_id='America/Los_Angeles', locale='en-US', color_scheme='dark')
        await c.add_init_script(INIT.replace('@@USER@@', FU243).replace('@@SEED@@', SEED)); await c.add_init_script(FAKE); await c.add_init_script(WRAP)
        if where: await c.add_init_script("try{ if(!sessionStorage.getItem('w243')){ sessionStorage.setItem('w243','1'); localStorage.setItem('pvx:flow:where', JSON.stringify(Object.assign(" + where + ",{at:Date.now()}))); } }catch(e){}")
        p = await c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x)))
        async def route(r):
            u = r.request.url
            if u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
            elif u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
            else: await r.fulfill(status=204, body='')
        await p.route('**/*', route)
        await p.goto(f'http://127.0.0.1:{PORT}/' + path); await p.wait_for_timeout(3500)
        return c, p, e
    APP243 = "(()=>[typeof currentApp!=='undefined'?currentApp:null,document.body.classList.contains('app-rounds'),location.hash,typeof currentView!=='undefined'?currentView:null])()"
    links = {}
    for root, _, files in os.walk(BUILD):
        for f in files:
            if not f.endswith('.html'): continue
            fp = os.path.join(root, f); t = open(fp, encoding='utf-8').read()
            if 'id="navFlow"' in t or 'id=\\"navFlow\\"' in t:
                rel = os.path.relpath(fp, BUILD)
                links[rel] = ('href="https://shoreline.pravix.app/" id="navFlow"' in t or 'href=\\"https://shoreline.pravix.app/\\" id=\\"navFlow\\"' in t, '#app=flow' in t)
    bad = {k: v for k, v in links.items() if k != 'index.html' and (v[0] or not v[1])}
    ok('n243: every other app’s top-bar Flow item links to Flow itself (#app=flow), like Rounds and Ultrasound do', len(links) >= 20 and not bad, [len(links), bad])
    # from Treatment Sheets, last on Rounds → Flow opens Flow
    ctx, pg, errs = await page243("{app:'rounds',view:'census'}", 'treatment/')
    h0 = await pg.evaluate("(()=>{const a=document.getElementById('navFlow');const h=a.getAttribute('href');a.setAttribute('href',h.replace('https://shoreline.pravix.app/',location.origin+'/'));return h})()")   # the test server stands in for shoreline.pravix.app
    await pg.evaluate("window.pvxNav&&pvxNav.expand&&pvxNav.expand()"); await pg.wait_for_timeout(700)   # n274: the apps are in the top bar's panel
    await pg.click('#navFlow'); await pg.wait_for_timeout(4500)
    a1 = await pg.evaluate(APP243); u1 = pg.url
    await pg.screenshot(path=f'{SHOTS}/n243-flow-from-treatment.png')
    ok('n243: from Treatment Sheets, Flow opens the Flow board even when you were last on Rounds (it opened Rounds)', h0.endswith('/#app=flow') and a1[0] == 'flow' and not a1[1] and '/treatment/' not in u1, [h0, a1, u1])
    ok('n243: … and the link’s #app=flow is dropped, so a later reload restores where you were as before', a1[2] == '', a1)
    await ctx.close()
    # opening the address by itself still restores Rounds
    ctx, pg, errs = await page243("{app:'rounds',view:'census'}", '')
    a2 = await pg.evaluate(APP243)
    ok('n243: opening Flow’s address by itself (bookmark, Home Screen, the board after an update) still reopens Rounds if that’s where you were', a2[0] == 'rounds' and a2[1], a2)
    await ctx.close()
    # last in Flow's List view: Flow's own view comes back
    ctx, pg, errs = await page243("{app:'flow',view:'list'}", '#app=flow')
    await pg.wait_for_timeout(800); a3 = await pg.evaluate(APP243)
    ok('n243: if Flow was where you were, the Flow item reopens Flow’s own last view (List)', a3[0] == 'flow' and a3[3] == 'list', a3)
    ok('n243: no page errors', not [x for x in errs if 'cb is not a function' not in x and 'collectionGroup' not in x], errs[:3])
    await ctx.close()
