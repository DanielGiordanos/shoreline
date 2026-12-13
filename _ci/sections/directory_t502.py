"""n502 · Directory against the HIG: Icons, Layout, Materials."""
from core import *
from helpers import *

U502 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'


async def dir502(br, vp=(1440, 900), dark=True, touch=False, pre=None):
    ctx, pg, errs = await new_page(br, user=U502, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    if pre: await ctx.add_init_script(pre)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(400)
    return ctx, pg, errs


async def text502(pg, pct):          # the text size people chose: the page's own large-text mode follows the root size
    await pg.evaluate(f"document.documentElement.style.fontSize='{pct}%';window.dispatchEvent(new Event('resize'))"); await pg.wait_for_timeout(600)

# every visible symbol outside the shared top bar: drawn line in pt, size against its text
SYM502 = r"""(()=>{const o=[];for(const s of document.querySelectorAll('svg')){const r=s.getBoundingClientRect();if(!r.width||getComputedStyle(s).visibility==='hidden'||s.closest('nav.topnav,#pvxTopnav,#pvxSubnav,.toast'))continue;
  const p=s.querySelector('path,circle,line,polyline,rect,polygon');if(!p)continue;const ps=getComputedStyle(p);const sw=parseFloat(ps.strokeWidth)||0;if(ps.stroke==='none'||!sw)continue;
  const vb=(s.getAttribute('viewBox')||'0 0 24 24').split(/[ ,]+/);const host=s.closest('button,a,summary,.emp-contact-item')||s.parentElement;const fs=parseFloat(getComputedStyle(host).fontSize);
  o.push({h:(host.className||host.tagName).toString().trim().split(' ')[0],w:r.width,line:sw*r.width/(+vb[2]||24),fs,tile:!!s.closest('.star-btn,.drawer-close,.drawer-field-icon,.oc-initials')})}return o})()"""
SIDE502 = "document.documentElement.scrollWidth-document.documentElement.clientWidth"
# text cut with an ellipsis or clipped, by selector
CUT502 = r"""(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width>0&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.trim().slice(0,30))"""
# single words broken across lines, by selector
MID502 = r"""(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width>0).filter(e=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n,bad=false;
  while(n=w.nextNode()){const t=n.textContent.trim();if(!t)continue;const rg=document.createRange();rg.selectNodeContents(n);const tops=[];for(const r of rg.getClientRects()){if(r.width>1&&!tops.some(x=>Math.abs(x-r.top)<6))tops.push(r.top)}
    if(tops.length>t.split(/[\s.@-]+/).length)bad=true}return bad}).map(e=>e.textContent.trim().slice(0,30))"""
MAT502 = r"""(sel)=>[...document.querySelectorAll(sel)].map(e=>{const c=getComputedStyle(e);return {bg:c.backgroundColor.replace(/\s/g,''),bf:(c.backdropFilter&&c.backdropFilter!=='none'?c.backdropFilter:(c.webkitBackdropFilter||'none'))}})"""
CR502 = r"""(el)=>{const P=s=>{const m=s.match(/[\d.]+/g)||[0,0,0,0];return[+m[0],+m[1],+m[2],m.length>3?+m[3]:1]};const over=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);
 const st=[];for(let e=el;e;e=e.parentElement){const c=P(getComputedStyle(e).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}let bg=[255,255,255,1];for(let i=st.length-1;i>=0;i--)bg=over(st[i],bg);
 const fg=over(P(getComputedStyle(el).color),bg);const L=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const a=L(fg),b=L(bg);return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100}"""
FLOAT502 = '.dept-menu-popover,.lang-menu-popover,#toast'


@section(id='t502', title='n502 · Directory: symbols the size of their text, nothing cut or scrolling sideways, one glass and one dim',
         apps=['directory'], topics=['icons', 'layout', 'materials'], engines=('chromium', 'webkit'))
async def s_t502(br):
    # ── Icons (Mac, dark) ──
    ctx, pg, errs = await dir502(br)
    sy = await pg.evaluate(SYM502)
    thin = sorted({f"{s['h']} {s['line']:.2f}" for s in sy if s['line'] < 0.995})
    small = sorted({f"{s['h']} {s['w']:.0f}/{s['fs']:.0f}" for s in sy if not s['tile'] and not (0.8 <= s['w'] / s['fs'] <= 1.31)})
    ok('list: every symbol is drawn with a line of 1 pt or more (card symbols were 0.85–0.99 pt)', len(sy) > 300 and not thin, thin[:6])
    ok('list: every symbol is 0.8–1.3 × the text beside it', not small, small[:6])
    cp = await pg.evaluate("(()=>{const b=document.querySelector('.emp-card .qa-btn[aria-label^=\"Copy\"] svg');return b?b.innerHTML:''})()")
    ok('a card’s Copy is the suite’s two pages, not two squares', 'M15.5 3v4.5H20' in cp and 'x="9"' not in cp, cp[:80])
    ed = await pg.evaluate("""(()=>{const b=document.getElementById('dirEditBtn');if(!b||!b.getBoundingClientRect().width)return null;const r=b.getBoundingClientRect(),s=b.querySelector('svg').getBoundingClientRect();return (s.top+s.height/2)-(r.top+r.height/2)})()""")
    ok('Edit in the top bar: its symbol sits on the button’s centre line (it sat 11 pt high)', ed is not None and abs(ed) <= 1.5, ed)
    await pg.evaluate("openDrawer(EMPLOYEES[2].id)"); await until(pg, "document.getElementById('drawer').classList.contains('open')", 3000); await pg.wait_for_timeout(700)
    sy = await pg.evaluate(SYM502)
    act = sorted({round(s['w']) for s in sy if s['h'] == 'drawer-action-btn'}); thin = sorted({f"{s['h']} {s['line']:.2f}" for s in sy if s['line'] < 0.995})
    ok('profile: the action row’s symbols are one size, and no line is under 1 pt (one was 12 pt beside 16 pt)', len(act) == 1 and not thin, [act, thin[:4]])
    dr = await pg.evaluate("""(()=>{const d=document.getElementById('drawer'),r=d.getBoundingClientRect(),c=getComputedStyle(d);return {l:r.left,t:r.top,r:innerWidth-r.right,b:innerHeight-r.bottom,rad:parseFloat(c.borderTopLeftRadius),
      bf:c.backdropFilter||'none',a:(c.backgroundColor.match(/[\\d.]+/g)||[]).length}})()""")
    ok('profile on a Mac: a floating panel 12 pt from the window’s edges with 20 pt corners, solid (it was flush to the edge)', abs(dr['t'] - 12) < 1 and abs(dr['r'] - 12) < 1 and abs(dr['b'] - 12) < 1 and dr['rad'] == 20 and dr['bf'] == 'none' and dr['a'] == 3, dr)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(700)
    hid = await until(pg, "(()=>{const d=document.getElementById('drawer'),r=d.getBoundingClientRect();return r.left>=innerWidth||getComputedStyle(d).visibility==='hidden'})()", 2500)
    hx = await pg.evaluate("(()=>{const d=document.getElementById('drawer'),r=d.getBoundingClientRect();return [Math.round(r.left),innerWidth,getComputedStyle(d).visibility,d.className]})()")
    ok('profile closed: nothing of it shows at the window’s edge', hid, hx)
    await pg.evaluate("document.querySelector('.seg-btn[data-view=org]').click()"); await pg.wait_for_timeout(1500)
    og = await pg.evaluate("(()=>{const t=[...document.querySelectorAll('.oc-initials')];return {n:t.length,typed:t.filter(e=>/[\\u2190-\\u21FF]/.test(e.textContent)).length,sym:t.filter(e=>e.querySelector('svg[aria-hidden=true]')).length}})()")
    ok('Organization: a team’s tile carries a symbol, not the typed “↳”', og['n'] > 3 and og['typed'] == 0 and og['sym'] >= 1, og)
    ok('no page errors (Mac)', not errs, errs[:2]); await ctx.close()

    # ── Layout ──
    ctx, pg, errs = await dir502(br, vp=(320, 568), touch=True)
    # Dec 12 2026: signed in, the shared roster now replaces the page's copy as it opens (it carries the phone numbers), and the
    # top bar fits itself to the width once that work is done, so wait for the page to settle before measuring
    await until(pg, SIDE502 + '<=0', 2500)
    side = await pg.evaluate(SIDE502); cut = await pg.evaluate(CUT502, '.emp-visual-kicker,.emp-contact-item')
    ok('320 pt (an iPhone with Display Zoom): nothing scrolls sideways (the page was 13 pt too wide)', side <= 0, side)
    ok('320 pt: no department or address is cut on a card', not cut, cut[:4]); await ctx.close()
    ctx, pg, errs = await dir502(br, vp=(1024, 700))
    cut = await pg.evaluate(CUT502, '.emp-visual-kicker,.emp-contact-item'); mid = await pg.evaluate(MID502, '.emp-visual-kicker')
    ok('1024 pt: no department or address is cut on a card (“Emergency Medicine” ended in …)', not cut and not mid, [cut[:4], mid[:4]]); await ctx.close()
    for nm, vp, touch in (('Mac', (1440, 900), False), ('iPhone', (390, 844), True)):
        ctx, pg, errs = await dir502(br, vp=vp, touch=touch)
        c1 = await pg.evaluate("new Set([...document.querySelectorAll('.emp-card')].slice(0,8).map(e=>Math.round(e.getBoundingClientRect().left))).size")
        await text502(pg, 200)
        g = await pg.evaluate("""(a)=>{const cut=eval(a[0]),mid=eval(a[1]);const k=document.querySelector('.emp-visual-kicker').getBoundingClientRect(),s=document.querySelector('.emp-card .star-btn').getBoundingClientRect();
          const ic=document.querySelector('.emp-contact-item svg').getBoundingClientRect().width,fs=parseFloat(getComputedStyle(document.querySelector('.emp-contact-item')).fontSize);
          return {side:document.documentElement.scrollWidth-document.documentElement.clientWidth,cols:new Set([...document.querySelectorAll('.emp-card')].slice(0,8).map(e=>Math.round(e.getBoundingClientRect().left))).size,
            cut:cut('.emp-visual-kicker,.emp-contact-item,.seg-btn'),mid:mid('.emp-visual-kicker,.seg-btn,.emp-name'),hit:!(k.right<=s.left||k.bottom<=s.top||k.top>=s.bottom),ratio:ic/fs}}""", [CUT502, MID502])
        ok(f'{nm}, text at 200 %: nothing scrolls sideways, and nothing on a card or the view switch is cut or broken mid-word', g['side'] <= 0 and not g['cut'] and not g['mid'], g)
        ok(f'{nm}, text at 200 %: the department stays clear of the star, and symbols grow with the text (they stayed 11 pt)', not g['hit'] and g['ratio'] >= 0.8, g)
        if nm == 'Mac': ok('Mac, text at 200 %: fewer, wider cards', g['cols'] < c1, [c1, g['cols']])
        else:
            await pg.evaluate("openDrawer(EMPLOYEES[2].id)"); await pg.wait_for_timeout(900)
            d = await pg.evaluate("""(()=>{const n=document.querySelector('.drawer-name').getBoundingClientRect(),x=document.querySelector('.drawer-close').getBoundingClientRect();const ph=document.querySelector('.drawer .d-cell a[href^=tel]');
              const rg=document.createRange();rg.selectNodeContents(ph);return {clear:n.right<=x.left+1||n.top>=x.bottom,phoneLines:new Set([...rg.getClientRects()].map(r=>Math.round(r.top))).size}})()""")
            ok('iPhone, text at 200 %: in a profile the name clears Close and the phone number stays on one line', d['clear'] and d['phoneLines'] == 1, d)
        await ctx.close()
    ctx, pg, errs = await dir502(br, vp=(390, 844), touch=True)
    await pg.evaluate("openDrawer(EMPLOYEES[2].id)"); await pg.wait_for_timeout(900)
    dr = await pg.evaluate("(()=>{const r=document.getElementById('drawer').getBoundingClientRect();return [Math.round(r.left),Math.round(r.width),Math.round(r.top)]})()")
    ok('profile on iPhone: the whole screen (it left a 23 pt strip of the list)', dr == [0, 390, 0], dr); await ctx.close()

    # ── Materials ──
    for dark in (True, False):
        look = 'dark' if dark else 'light'; want = 'rgba(23,35,56,0.86)' if dark else 'rgba(255,255,255,0.86)'
        ctx, pg, errs = await dir502(br, dark=dark)
        await pg.evaluate("(()=>{document.querySelector('details.dept-menu').open=true;showToast('Copied')})()"); await pg.wait_for_timeout(700)
        m = await pg.evaluate(MAT502, FLOAT502)
        ok(f'{look}: the menus and a message wear the suite’s glass (86 %, blur 12, saturate 160 %); they were slabs', len(m) == 3 and all(x['bg'] == want and 'blur(12px)' in x['bf'] and 'saturate(1.6)' in x['bf'].replace('160%', '1.6') for x in m), m)
        cr = await pg.evaluate("(f)=>{const cr=eval(f);return [cr(document.querySelector('#toast .toast-msg')||document.getElementById('toast')),...[...document.querySelectorAll('details.dept-menu button.chip')].map(e=>cr(e))]}", CR502)
        ok(f'{look}: text on the glass reads at 4.5:1 or more', min(cr) >= 4.5, min(cr))
        await pg.evaluate("document.querySelector('details.dept-menu').open=false")
        await pg.evaluate("openDrawer(EMPLOYEES[2].id)"); await pg.wait_for_timeout(800)
        c = await pg.evaluate(MAT502, '.emp-card,.drawer,.add-modal,.search-bar,.seg')
        ok(f'{look}: nothing in the content layer blurs', all(x['bf'] == 'none' for x in c), [x for x in c if x['bf'] != 'none'][:2])
        sc = await pg.evaluate(MAT502, '.drawer-overlay,.add-modal-overlay,.kbd-scrim,.sched-scrim,.dx-scrim')
        ok(f'{look}: every scrim is the one dim, rgba(8,14,26,.42), and none blurs (there were four strengths)', len(sc) >= 5 and all(x['bg'] == 'rgba(8,14,26,0.42)' and x['bf'] == 'none' for x in sc), sorted({x['bg'] for x in sc}))
        await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)
        await pg.evaluate("showToast('Could not save. Try again.')"); await pg.wait_for_timeout(600)
        bad = await pg.evaluate("(()=>{const t=document.getElementById('toast');const b=getComputedStyle(t,'::before');return {bad:t.classList.contains('t-bad'),mark:parseFloat(b.width)||0,x:!!t.querySelector('.toast-x'),bg:getComputedStyle(t).backgroundColor.replace(/\\s/g,'')}})()")
        ok(f'{look}: a failure keeps the glass and is marked by a warning symbol and Close, not a red slab', bad['bad'] and bad['mark'] >= 14 and bad['x'] and bad['bg'] == want, bad)
        ok(f'no page errors ({look})', not errs, errs[:2]); await ctx.close()
    # solid when asked: Increase Contrast, the device's slow-blur setting, and (Chromium) Reduce Transparency
    solid = lambda m, dark=True: len(m) == 3 and all(x['bf'] == 'none' and x['bg'] == ('rgb(23,36,64)' if dark else 'rgb(255,255,255)') for x in m)
    ctx, pg, errs = await dir502(br, pre="try{localStorage.setItem('anesia:v1:blur','0')}catch(e){}")
    await pg.evaluate("(()=>{document.querySelector('details.dept-menu').open=true;showToast('Copied')})()"); await pg.wait_for_timeout(500)
    m = await pg.evaluate(MAT502, FLOAT502); cls = await pg.evaluate("document.documentElement.classList.contains('pvx-noblur')")
    ok('a device the suite found too slow for blur gets solid menus and messages here too (the shared setting)', cls and solid(m), [cls, m]); await ctx.close()
    ctx, pg, errs = await dir502(br, dark=False); await pg.emulate_media(contrast='more'); await pg.wait_for_timeout(200)
    await pg.evaluate("(()=>{document.querySelector('details.dept-menu').open=true;showToast('Copied')})()"); await pg.wait_for_timeout(500)
    m = await pg.evaluate(MAT502, FLOAT502)
    ok('Increase Contrast: menus and messages are solid', solid(m, False), m); await ctx.close()
    if ENGINE == 'chromium':
        ctx, pg, errs = await dir502(br)
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-transparency', 'value': 'reduce'}]}); await pg.wait_for_timeout(200)
        await pg.evaluate("(()=>{document.querySelector('details.dept-menu').open=true;showToast('Copied')})()"); await pg.wait_for_timeout(500)
        m = await pg.evaluate(MAT502, FLOAT502)
        ok('Reduce Transparency: menus and messages are solid', solid(m), m); await ctx.close()
