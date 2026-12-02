"""n500 · Directory against the HIG: Design principles, Accessibility, App icons."""
import struct
from core import *
from helpers import *

U500 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
# contrast of an element's text on what is painted behind it (solid fills and tints, composited up to the page)
CR500 = r"""(el)=>{const P=s=>{let m;if((m=/color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)/.exec(s)))return[+m[1]*255,+m[2]*255,+m[3]*255,m[4]==null?1:+m[4]];
  m=s.match(/[\d.]+/g)||[0,0,0,0];return[+m[0],+m[1],+m[2],m.length>3?+m[3]:1]};
 const over=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);
 const st=[];for(let e=el;e;e=e.parentElement){const c=P(getComputedStyle(e).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}
 let bg=[255,255,255,1];for(let i=st.length-1;i>=0;i--)bg=over(st[i],bg);
 const fg=over(P(getComputedStyle(el).color),bg);
 const L=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const a=L(fg),b=L(bg);return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100}"""


async def dir500(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U500, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)      # Friday 11 AM in Los Angeles: some people are on, most are not
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(400)
    return ctx, pg, errs


@section(id='t500', title='n500 · Directory: its own icon, 44 pt on touch, readable badges and messages, an honest dot, Undo after Remove',
         apps=['directory'], topics=['accessibility', 'icons', 'color', 'feedback'], engines=('chromium', 'webkit'))
async def s_t500(br):
    D = os.path.join(BUILD, 'directory')
    # ── App icons ──
    ctx, pg, errs = await dir500(br)
    ic = await pg.evaluate("""(async()=>{const q=s=>document.querySelector(s),h=e=>e&&e.getAttribute('href');const o={icon:h(q('link[rel=icon]')),touch:h(q('link[rel=apple-touch-icon]')),man:h(q('link[rel=manifest]')),
      title:(q('meta[name=apple-mobile-web-app-title]')||{}).content,theme:(q('meta[name=theme-color]')||{}).content};
      for(const k of ['icon','touch','man']){ if(o[k]){ const r=await fetch(o[k]); o[k+'Ok']=r.ok; if(k==='man') o.m=await r.json(); } } return o})()""")
    m = ic.get('m') or {}
    ok('Directory has its own tab icon, touch icon and manifest, and each one loads', bool(ic['icon'] and ic['touch'] and ic['man'] and ic.get('iconOk') and ic.get('touchOk') and ic.get('manOk')), ic)
    ok('the Home Screen app is named Directory, opens /directory/ and stays inside it',
       ic['title'] == 'Directory' and m.get('short_name') == 'Directory' and m.get('start_url') == '/directory/' and m.get('scope') == '/directory/' and m.get('display') == 'standalone', m)
    def png(f):
        p = os.path.join(D, f)
        if not os.path.exists(p): return None
        b = open(p, 'rb').read(26); return struct.unpack('>II', b[16:24]) + (b[25],)      # width, height, colour type
    sizes = {f: png(f) for f in ('icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png')}
    ok('the icons are square at 180, 192 and 512 px, with no transparency (the system does the masking)',
       sizes['icon-180.png'] == (180, 180, 2) and sizes['icon-192.png'] == (192, 192, 2) and sizes['icon-512.png'] == (512, 512, 2) and sizes['icon-maskable-512.png'] == (512, 512, 2), sizes)
    ok('the manifest lists 192, 512 and a maskable 512', sorted((i.get('sizes'), i.get('purpose', '')) for i in m.get('icons', [])) == [('192x192', ''), ('512x512', ''), ('512x512', 'maskable')], m.get('icons'))
    ok('in dark the status bar takes the top bar’s navy', (ic['theme'] or '').upper() == '#0D1730', ic['theme'])
    # ── headings and landmarks ──
    hd = await pg.evaluate("""(()=>{const lv=h=>+(h.getAttribute('aria-level')||h.tagName[1]);const vis=e=>e.getBoundingClientRect().height>0;
      const hs=[...document.querySelectorAll('.stage h1,.stage h2,.stage h3,.stage [role=heading],.page-content h1,.page-content h2,.page-content h3,.page-content [role=heading]')].filter(vis);
      const seq=[...new Set(hs)].map(lv);let jump=0;for(let i=1;i<seq.length;i++) if(seq[i]-seq[i-1]>1) jump++;
      const al=document.getElementById('allLabel');
      return {first:seq.slice(0,3),jump,all:al.getAttribute('role')+al.getAttribute('aria-level')}})()""")
    ok('headings step down one level at a time: Directory (1), All team members (2), each person (3)', hd['first'] == [1, 2, 3] and hd['jump'] == 0 and hd['all'] == 'heading2', hd)
    foot = await pg.evaluate("(f)=>{const cr=eval(f);return [...document.querySelectorAll('.version-bar span')].map(s=>cr(s))}", CR500)
    ok('the footer line reads at 4.5:1 or more (was 1.8 to 3.2)', len(foot) >= 2 and min(foot) >= 4.5, foot)
    # ── the avatar dot ──
    dot = await pg.evaluate("""(()=>{const cards=[...document.querySelectorAll('.emp-card')];const on=cards.filter(c=>c.querySelector('.emp-status.on'));const dots=cards.filter(c=>c.querySelector('.emp-status-dot'));
      return {cards:cards.length,on:on.length,dots:dots.length,same:dots.every(c=>on.includes(c))&&on.every(c=>dots.includes(c)),interns:cards.filter(c=>c.dataset.dept==='Interns'&&c.querySelector('.emp-status-dot')&&!c.querySelector('.emp-status.on')).length,
        hidden:dots.every(c=>c.querySelector('.emp-status-dot').getAttribute('aria-hidden')==='true')}})()""")
    ok('a dot sits on exactly the people whose card says “On Today”, and nobody else (it was on every card, green for every intern)',
       dot['on'] >= 1 and dot['dots'] == dot['on'] and dot['same'] and dot['interns'] == 0 and dot['dots'] < dot['cards'] and dot['hidden'], dot)
    # ── messages ──
    import time as _t
    async def toast_cr():      # the fill may still be easing in on a slow machine: read it until it settles (about a second at most)
        v = 0
        for _ in range(8):
            v = await pg.evaluate("(f)=>eval(f)(document.querySelector('#toast .toast-msg')||document.getElementById('toast'))", CR500)
            if v >= 4.5: break
            await pg.wait_for_timeout(150)
        return v
    await pg.evaluate("showToast('Phone number copied')"); t0 = _t.monotonic(); await pg.wait_for_timeout(350)
    t1 = await pg.evaluate("(()=>{const t=document.getElementById('toast');return {role:t.getAttribute('role'),show:t.classList.contains('show'),x:!!t.querySelector('.toast-x')}})()")
    t1['cr'] = await toast_cr()
    await pg.wait_for_timeout(max(0, int(3350 - (_t.monotonic() - t0) * 1000))); still = await pg.evaluate("document.getElementById('toast').classList.contains('show')")
    gone = await until(pg, "!document.getElementById('toast').classList.contains('show')", 2500)
    ok('a message is a status VoiceOver hears, stays about 4 s (it left at 3) and then goes', t1['role'] == 'status' and t1['show'] and not t1['x'] and still and gone, [t1, still, gone])
    ok('white on the message reads at 4.5:1 or more in dark (was 2.5)', t1['cr'] >= 4.5, t1)
    await pg.evaluate("showToast('Not saved: the name is empty')"); await pg.wait_for_timeout(4800)
    t2 = await pg.evaluate("(f)=>{const cr=eval(f),t=document.getElementById('toast');return {role:t.getAttribute('role'),show:t.classList.contains('show'),cr:cr(t.querySelector('.toast-msg')||t),x:(t.querySelector('.toast-x')||{getAttribute(){}}).getAttribute('aria-label')}}", CR500)
    ok('an error is an alert that stays until it is closed, with a Close button', t2['role'] == 'alert' and t2['show'] and t2['x'] == 'Close message' and t2['cr'] >= 4.5, t2)
    await pg.evaluate("(document.querySelector('#toast .toast-x')||{click(){}}).click()"); await pg.wait_for_timeout(500)
    t3 = await pg.evaluate("(()=>{const t=document.getElementById('toast');return {show:t.classList.contains('show'),vis:getComputedStyle(t).visibility}})()")
    ok('Close puts it away, and a hidden message is out of reach of Tab', not t3['show'] and t3['vis'] == 'hidden', t3)
    # ── Undo after removing a person ──
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    before = await pg.evaluate("(()=>{const e=EMPLOYEES[5];if(favorites.indexOf(e.id)<0){favorites.push(e.id);saveFavs(favorites)}return {id:e.id,name:e.name,n:EMPLOYEES.length}})()")
    await pg.evaluate("id=>deleteContact(id,{stopPropagation(){}})", before['id']); await pg.wait_for_timeout(500)
    mid = await pg.evaluate("id=>({n:EMPLOYEES.length,has:EMPLOYEES.some(e=>e.id===id),fav:favorites.indexOf(id)>=0,msg:document.getElementById('toast').innerText,undo:(document.querySelector('#toast .toast-act')||{}).textContent||''})", before['id'])
    await pg.evaluate("(document.querySelector('#toast .toast-act')||{click(){}}).click()"); await pg.wait_for_timeout(500)
    aft = await pg.evaluate("id=>({n:EMPLOYEES.length,at:EMPLOYEES.findIndex(e=>e.id===id),fav:favorites.indexOf(id)>=0,card:!!document.querySelector('.emp-card[data-id=\"'+id+'\"]'),msg:document.getElementById('toast').innerText,saved:JSON.parse(localStorage.getItem('dir_employees')||'[]').some(e=>e.id===id)})", before['id'])
    ok('removing a person says “… removed” with Undo', mid['n'] == before['n'] - 1 and not mid['has'] and not mid['fav'] and before['name'] + ' removed' in mid['msg'] and mid['undo'] == 'Undo', mid)
    ok('Undo puts the person back in the same place, with their favourite star, and saves it', aft['n'] == before['n'] and aft['at'] == 5 and aft['fav'] and aft['card'] and aft['saved'] and 'restored' in aft['msg'], aft)
    ok('no page errors (Mac, dark)', not errs, errs[:3])
    await ctx.close()
    # ── light: badges, the status bar, the profile ──
    ctx, pg, errs = await dir500(br, dark=False)
    lt = await pg.evaluate("(f)=>{const cr=eval(f);const b=[...document.querySelectorAll('.emp-card .dept-badge')].map(e=>cr(e));return {n:b.length,min:Math.min(...b),theme:document.querySelector('meta[name=theme-color]')&&document.querySelector('meta[name=theme-color]').content}}", CR500)
    ok('in light every card’s department badge reads at 4.5:1 or more (was 2.7)', lt['n'] > 20 and lt['min'] >= 4.5, lt)
    ok('in light the status bar is white, like the top bar', (lt['theme'] or '').upper() == '#FFFFFF', lt)
    await pg.evaluate("showToast('Languages saved')"); await pg.wait_for_timeout(350)
    tl = 0
    for _ in range(8):
        tl = await pg.evaluate("(f)=>eval(f)(document.querySelector('#toast .toast-msg')||document.getElementById('toast'))", CR500)
        if tl >= 4.5: break
        await pg.wait_for_timeout(150)
    ok('white on the message reads at 4.5:1 or more in light (was 3.4)', tl >= 4.5, tl)
    worst = await pg.evaluate("""async(f)=>{const cr=eval(f);const out=[];const seen={};for(const e of EMPLOYEES){ if(seen[e.dept]) continue; seen[e.dept]=1; openDrawer(e.id); await new Promise(r=>setTimeout(r,60));
      const b=document.querySelector('#drawer .dept-badge'); if(b) out.push([e.dept,cr(b)]); } const n=document.querySelector('#drawer .drawer-name');
      return {out,name:n&&(n.getAttribute('role')+n.getAttribute('aria-level'))}}""", CR500)
    low = [x for x in worst['out'] if x[1] < 4.5]
    ok('in a profile every department’s badge reads at 4.5:1 or more in its own hue (Administration was 3.4)', len(worst['out']) >= 8 and not low, worst['out'])
    ok('a profile’s name is a level-2 heading', worst['name'] == 'heading2', worst['name'])
    ok('no page errors (Mac, light)', not errs, errs[:3])
    await ctx.close()
    # ── iPhone: 44 pt ──
    ctx, pg, errs = await dir500(br, vp=(390, 844), touch=True)
    tz = await pg.evaluate("""(()=>{const m=s=>[...document.querySelectorAll(s)].filter(e=>e.getBoundingClientRect().height>0).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]});
      const lo=a=>a.length?[Math.min(...a.map(x=>x[0])),Math.min(...a.map(x=>x[1])),a.length]:null;
      return {coarse:matchMedia('(pointer:coarse)').matches,star:lo(m('.emp-card .star-btn')),qa:lo(m('.emp-card .qa-btn')),chip:lo(m('.apple-filters .chip')),seg:lo(m('.seg-btn')),ext:lo(m('.emp-ext')),over:document.documentElement.scrollWidth-innerWidth}})()""")
    def big(v, both=True): return v and v[1] >= 44 and (v[0] >= 44 or not both)
    ok('on iPhone the star, Email, Copy, the filters, Directory | Organization and the extension are 44 pt or more (they were 20 to 36)',
       big(tz['star']) and big(tz['qa']) and big(tz['chip']) and big(tz['seg']) and (tz['ext'] is None or big(tz['ext'])) and tz['over'] <= 0, tz)
    await pg.evaluate("openDrawer(EMPLOYEES[0].id)"); await pg.wait_for_timeout(700)
    dz = await pg.evaluate("(()=>{const r=document.querySelector('#drawer .drawer-close').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),r.right<=innerWidth&&r.top>=0]})()")
    ok('a profile’s close button is 44 pt and on screen (was 32)', dz[0] >= 44 and dz[1] >= 44 and dz[2], dz)
    ok('no page errors (iPhone)', not errs, errs[:3])
    await ctx.close()
