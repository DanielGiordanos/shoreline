"""n500 · Directory against Apple's HIG: Design principles, Accessibility, App icons."""
from core import *
import re as _re

DU500 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
CR500 = r"""(sel)=>{const P=s=>{const m=s.match(/[\d.]+/g).map(Number);if(m.length<4)m[3]=1;return m};
  const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
  return [...document.querySelectorAll(sel)].map(e=>{let st=[];for(let n=e;n;n=n.parentElement){const b=P(getComputedStyle(n).backgroundColor);if(b[3]>0){st.push(b);if(b[3]>=.95)break}}
    let c=[255,255,255];for(let i=st.length-1;i>=0;i--){const b=st[i];c=c.map((v,k)=>b[k]*b[3]+v*(1-b[3]))}const f=P(getComputedStyle(e).color);const fg=f.slice(0,3).map((v,k)=>v*f[3]+c[k]*(1-f[3]));
    const a=lum(fg),b=lum(c);return [e.textContent.trim().slice(0,30),+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)]})}"""


async def dir500(br, vp=(1440, 900), touch=False, dark=True):
    ctx, pg, errs = await new_page(br, user=DU500, vp=vp, touch=touch, dark=dark)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.readyState==='complete'&&document.querySelectorAll('.emp-card[data-id]').length>10", 10000)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs


@section(id='t500', title='n500 · Directory: Design principles, Accessibility, App icons', apps=['directory'],
         topics=['accessibility', 'color', 'icons', 'feedback'], engines=('chromium', 'webkit'))
async def s_t500(br):
    # 1 · light: the Departments and Languages menus are readable
    ctx, pg, errs = await dir500(br, dark=False)
    await pg.evaluate("document.querySelector('details.dept-menu summary').click()"); await pg.wait_for_timeout(350)
    # the chips change colour over 0.3 s (a transition on .chip): measure once it has finished, as the eye sees it
    await pg.evaluate("Promise.race([Promise.all([...document.querySelectorAll('details.dept-menu[open] .chip')].flatMap(e=>e.getAnimations()).map(a=>a.finished.catch(()=>0))),new Promise(r=>setTimeout(r,3000))])")
    cr = await pg.evaluate(CR500, 'details.dept-menu[open] .dept-menu-popover .chip')
    ok('n500: light, the Departments menu reads at 4.5 : 1 or more (its items were dark grey plates, 2.3 : 1)', len(cr) >= 9 and min(c[1] for c in cr) >= 4.5, cr)
    await pg.screenshot(path=os.path.join(SHOTS, 't500-departments-light.png'))
    await pg.evaluate("document.querySelector('details.dept-menu').removeAttribute('open')")
    # 2 · Skip to the directory is the first Tab stop and lands in the search
    await pg.keyboard.press('Tab')
    sk = await pg.evaluate("(()=>{const a=document.activeElement;const r=a.getBoundingClientRect();return {t:a.textContent,cls:a.className,top:Math.round(r.top),h:Math.round(r.height)}})()")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    sk['after'] = await pg.evaluate("document.activeElement.id")
    ok('n500: the first Tab stop is “Skip to the directory”, shown when focused, and it moves to Search people (13 top-bar stops came first)',
       sk['t'] == 'Skip to the directory' and sk['top'] >= 0 and sk['h'] >= 44 and sk['after'] == 'searchInput', sk)
    # 3 · the favorite star says whose it is and whether it's on
    st = await pg.evaluate("(()=>{const b=document.querySelector('.emp-card[data-id] .star-btn:not(.locked)');const card=b.closest('.emp-card');const name=card.querySelector('.emp-open,.emp-name').textContent.trim();const a=[b.getAttribute('aria-label'),b.getAttribute('aria-pressed')];b.click();return new Promise(r=>setTimeout(()=>{const b2=document.querySelector('.emp-card[data-id=\"'+card.dataset.id+'\"] .star-btn');r({name,a,b:[b2.getAttribute('aria-label'),b2.getAttribute('aria-pressed')]})},400))})()")
    ok('n500: the favorite star is named “Favorite: <name>” and says whether it is on (it had only a tooltip)',
       st['a'] == ['Favorite: ' + st['name'], 'false'] and st['b'] == ['Favorite: ' + st['name'], 'true'], st)
    # 4 · messages: a confirmation is a polite status, waits while pointed at, then goes
    await pg.evaluate("showToast('Profile link copied')"); await until(pg, "document.getElementById('toast').classList.contains('show')", 2000)
    m1 = await pg.evaluate("(()=>{const t=document.getElementById('toast');return {role:t.getAttribute('role'),live:t.getAttribute('aria-live'),txt:t.textContent.trim(),show:t.classList.contains('show')}})()")
    ok('n500: a confirmation is said politely (role=status); it had no role, so VoiceOver never heard it', m1['role'] == 'status' and m1['live'] == 'polite' and m1['txt'] == 'Profile link copied' and m1['show'], m1)
    cr = await pg.evaluate(CR500, '#toast .dir-toast-msg')
    ok('n500: message text reads at 4.5 : 1 or more (white on the brand green was 2.5 : 1)', cr and cr[0][1] >= 4.5, cr)
    bx = await pg.evaluate("(()=>{const r=document.getElementById('toast').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()"); await pg.mouse.move(bx[0], bx[1]); await pg.wait_for_timeout(5200)
    h = await pg.evaluate("document.getElementById('toast').classList.contains('show')")
    await pg.mouse.move(5, 450); await pg.wait_for_timeout(5200)
    g = await pg.evaluate("document.getElementById('toast').classList.contains('show')")
    ok('n500: a confirmation waits while pointed at, then goes once the rest of its time has passed', h and not g, (h, g))
    # 5 · a failure is an alert and stays until Dismiss
    await pg.evaluate("showToast('Not saved: The directory could not be reached.')"); await pg.wait_for_timeout(6800)
    f = await pg.evaluate("(()=>{const a=document.getElementById('dirAlert');return {role:a.getAttribute('role'),show:a.classList.contains('show'),txt:a.querySelector('.dir-toast-msg')?.textContent,btn:a.querySelector('button')?.textContent}})()")
    await pg.screenshot(path=os.path.join(SHOTS, 't500-failure-light.png'))
    await pg.click('#dirAlert .dir-toast-x'); await pg.wait_for_timeout(200)
    f['after'] = await pg.evaluate("document.getElementById('dirAlert').classList.contains('show')")
    ok('n500: “Not saved: …” is read at once (role=alert), is still there after 6.8 s, and Dismiss closes it (it went after 3 s)',
       f['role'] == 'alert' and f['show'] and f['txt'] == 'Not saved: The directory could not be reached.' and f['btn'] == 'Dismiss' and not f['after'], f)
    await pg.evaluate("showToast('⚠ Please enter a name')"); await until(pg, "!!document.querySelector('#toast .dir-toast-msg')", 2000)
    w = await pg.evaluate("(()=>{const t=document.getElementById('toast');return {txt:t.querySelector('.dir-toast-msg').textContent,btn:!!t.querySelector('.dir-toast-x'),ic:t.querySelector('.dir-toast-ic').className}})()")
    ok('n500: a warning shows its symbol instead of the “⚠” character, with Dismiss', w['txt'] == 'Please enter a name' and w['btn'] and 'warn' in w['ic'], w)
    ok('n500: Directory (light) has no page errors', not errs, errs[:3])
    await ctx.close()

    # 6 · iPhone: 44 pt targets
    ctx, pg, errs = await dir500(br, vp=(390, 844), touch=True)
    tg = await pg.evaluate("""(()=>{const sz=s=>[...document.querySelectorAll(s)].filter(e=>e.getBoundingClientRect().width).map(e=>Math.round(e.getBoundingClientRect().height));
      const hit=s=>{const b=document.querySelector(s);const r=b.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;return [[cx,cy-21],[cx,cy+21],[cx-21,cy],[cx+21,cy]].every(([x,y])=>{const e=document.elementFromPoint(x,y);return e&&(e===b||b.contains(e))})};
      return {chips:sz('#filterChips>.chip,#filterChips .dept-menu>summary'),seg:sz('#viewSeg .seg-btn'),qa:sz('.quick-actions .qa-btn').slice(0,6),
        qaw:[...document.querySelectorAll('.quick-actions .qa-btn:not([href])')].filter(e=>e.getBoundingClientRect().width).slice(0,4).map(e=>Math.round(e.getBoundingClientRect().width)),star:hit('.emp-card[data-id] .star-btn')}})()""")
    ok('n500: on iPhone the filters, Directory · Organization and the card buttons are 44 pt tall; the star answers 44 pt around it',
       min(tg['chips']) >= 44 and min(tg['seg']) >= 44 and min(tg['qa']) >= 44 and min(tg['qaw']) >= 44 and tg['star'], tg)
    await pg.screenshot(path=os.path.join(SHOTS, 't500-iphone.png'))
    # 7 · the profile: Reports to once; the Phone and Email cells are whole targets; the close button is 44 pt
    await pg.evaluate("document.querySelector('.emp-card[data-id]').click()"); await until(pg, "document.getElementById('drawer').classList.contains('open')")
    await pg.wait_for_timeout(500)
    pr = await pg.evaluate("""(()=>{const d=document.getElementById('drawer');const labs=[...d.querySelectorAll('.k,.drawer-field-label')].map(e=>e.textContent.trim().toLowerCase()).filter(t=>t.startsWith('reports to'));
      const cell=[...d.querySelectorAll('.d-cell')].find(c=>c.querySelector('a[href^="tel:"]'));const r=cell.getBoundingClientRect();const e=document.elementFromPoint(r.left+6,r.top+6);
      const x=d.querySelector('.drawer-close').getBoundingClientRect();return {labs,cell:!!(e&&e.closest('a[href^="tel:"]')),close:[Math.round(x.width),Math.round(x.height)]}})()""")
    ok('n500: a profile shows Reports to once (it was in Contact and in Reporting); the whole Phone cell calls; Close is 44 pt',
       len(pr['labs']) == 1 and pr['cell'] and min(pr['close']) >= 44, pr)
    await pg.screenshot(path=os.path.join(SHOTS, 't500-iphone-profile.png'))
    ok('n500: Directory on iPhone has no page errors', not errs, errs[:3])
    await ctx.close()

    # 8 · the Flow link goes to Flow, and the app icon
    src = open(os.path.join(BUILD, 'directory', 'index.html'), encoding='utf-8').read()
    ok('n500: “Open … in Flow” opens Flow at / with the person, period and role (it pointed at Flow.integrated.html, which the site doesn’t have)',
       'Flow.integrated.html' not in src and 'href="/?${params}"' in src and 'No encounters match this period and role.' in src)
    man = json.load(open(os.path.join(BUILD, 'directory', 'manifest.webmanifest'), encoding='utf-8'))
    ctx, pg, errs = await new_page(br, user=DU500)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/manifest.webmanifest')
    im = await pg.evaluate("""async(srcs)=>{const out={};for(const s of srcs){const i=new Image();i.src='/directory/'+s;await i.decode();out[s]=[i.naturalWidth,i.naturalHeight];
        if(s==='icon-maskable-512.png'){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,512,512).data;
          const bg=[d[0],d[1],d[2]];let far=0;for(let y=0;y<512;y+=4)for(let x=0;x<512;x+=4){const k=(y*512+x)*4;if(Math.abs(d[k]-bg[0])+Math.abs(d[k+1]-bg[1])+Math.abs(d[k+2]-bg[2])>60)far=Math.max(far,Math.hypot(x-256,y-256)/512)}
          out.bg=bg;out.far=+far.toFixed(3)}}return out}""", ['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'])
    await ctx.close()
    ic = {i.get('purpose', 'any') + ':' + i['src']: tuple(im[i['src']]) for i in man['icons']}
    bg, far = tuple(im['bg']), im['far']
    heads = all(s in src for s in ('rel="apple-touch-icon" href="icon-180.png"', 'rel="manifest" href="manifest.webmanifest"', 'name="apple-mobile-web-app-title" content="Directory"'))
    ok('n500: Directory has its own icon (180, 192, 512 and a maskable 512 with the symbol within 40 % of the centre) and a Home Screen manifest; it had none',
       heads and man['start_url'] == '/directory/' and ic.get('any:icon-192.png') == (192, 192) and ic.get('any:icon-512.png') == (512, 512) and ic.get('maskable:icon-maskable-512.png') == (512, 512)
       and tuple(im['icon-180.png']) == (180, 180) and bg == (10, 18, 34) and 0.2 < far <= 0.40, (heads, ic, bg, round(far, 3)))
