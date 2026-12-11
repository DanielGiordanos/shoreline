"""SGVP — the n540 build's own checks (Dec 9 2026): HIG Design principles, Accessibility, App icons.
No SGVP page had a tab or Home Screen icon; profile text was 2.2:1 (dark) and 2.9:1 (light); service-coloured initials fell to
1.9:1; Assets' "Coming soon" was white on white; a profile had no headings and its top bar copy used 7 and 10 pt text."""
import json
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
PAGES = ['sgvp/', 'sgvp/interns/kristi-wenger/curriculum/', 'sgvp/interns/kristi-wenger/', 'sgvp/mentors/', 'sgvp/shadow-schedule/', 'sgvp/assets/']

LOW = r"""(skip)=>{
 const rgba=c=>{const m=String(c).match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);return [p[0],p[1],p[2],p.length>3?p[3]:1]};
 const lum=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 const bgOf=el=>{const L=[];let x=el;while(x&&x.nodeType===1){const cs=getComputedStyle(x);if(cs.backgroundImage&&cs.backgroundImage!=='none')return null;const c=rgba(cs.backgroundColor);if(c&&c[3]>0){L.push(c);if(c[3]>=.99)break}x=x.parentElement}
   let out=L.length&&L[L.length-1][3]>=.99?L.pop().slice(0,3):(document.body.classList.contains('dark')?[10,18,34]:[255,255,255]);for(let i=L.length-1;i>=0;i--){const l=L[i];out=[0,1,2].map(k=>l[k]*l[3]+out[k]*(1-l[3]))}return out};
 const vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;if(r.right<=0||r.left>=document.documentElement.scrollWidth)return false;let x=e,o=1;while(x){const c=getComputedStyle(x);o*=+c.opacity;if(c.visibility==='hidden'||c.display==='none')return false;x=x.parentElement}return o>=.99};
 const out=[];const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;const seen=new Set();
 while(t=tw.nextNode()){const s=t.textContent.trim();if(!s)continue;const e=t.parentElement;if(!e||seen.has(e)||e.closest('script,style,[aria-hidden=true]'+(skip?','+skip:'')))continue;seen.add(e);if(!vis(e))continue;
  const cs=getComputedStyle(e);const fg=rgba(cs.color);const bg=bgOf(e);if(!fg||fg[3]<.5||!bg)continue;const fs=parseFloat(cs.fontSize);const big=fs>=24||(fs>=18.66&&+cs.fontWeight>=700);
  const r=ratio(fg,bg);if(r<(big?3:4.5))out.push([s.slice(0,24),Math.round(r*100)/100])}
 return out}"""


async def page(br, path, dark=True, user=INTERN, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=dark)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(3000)
    return ctx, pg, errs


@section(id='s540', title='n540 · SGVP · Design principles, Accessibility, App icons: tab and Home Screen icons on every SGVP page and /v; text at 4.5:1 (profiles, initials, badges, Coming soon); profile headings; the profile top bar at the suite\'s sizes',
         apps=['sgvp'], topics=['accessibility', 'color', 'app-icons'], engines=('chromium', 'webkit'))
async def s_s540(br):
    errs = []
    # 1. icons
    bad = {}
    for path in PAGES + ['v/']:
        ctx, pg, e = await page(br, path)
        r = await pg.evaluate("""async()=>{const q=s=>document.querySelector(s)&&document.querySelector(s).getAttribute('href');const ic=q('link[rel=icon]'),ap=q('link[rel=apple-touch-icon]'),mf=q('link[rel=manifest]');
          const ok=async u=>{if(!u)return null;const r=await fetch(u);return r.status+' '+(r.headers.get('content-type')||'')};return {ic,ap,mf,ics:await ok(ic),aps:await ok(ap),mfj:mf?await (await fetch(mf)).json():null}}""")
        want_mf = path != 'v/'
        good = (r['ics'] or '').startswith('200 image/png') and (r['aps'] or '').startswith('200 image/png') and (
            (want_mf and r['mfj'] and r['mfj'].get('short_name') == 'Curriculum' and r['mfj'].get('scope') == '/sgvp/' and len(r['mfj'].get('icons', [])) == 3) or (not want_mf and not r['mf']))
        if not good: bad[path] = r
        errs += e; await ctx.close()
    ok('App icons · every SGVP page has a tab icon, a Home Screen icon and the Curriculum manifest; /v has Forms’ tab and Home Screen icons (none had any)', not bad, bad)
    # 2. contrast: profile (intern and coordinator), dark and light
    for dark in (True, False):
        ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', dark)
        low = await pg.evaluate(LOW, '')
        ok(f'Accessibility · a profile in {"dark" if dark else "light"}: every piece of text reads at 4.5:1 or more (muted text was {"2.2" if dark else "2.9"}:1, the top bar’s Powered by 4.1:1)', not low, low[:8])
        hd = await pg.evaluate("[...document.querySelectorAll('[role=heading],h1,h2,h3')].filter(h=>h.getBoundingClientRect().height).map(h=>(h.getAttribute('aria-level')||h.tagName[1])+':'+h.textContent.trim().slice(0,22))")
        if dark: ok('VoiceOver · a profile has headings: the intern’s name (level 1), then Case log, Time off tracker, Quick help, Today, Core skills, Rotation timeline, Your mentor (it had none)',
                    hd[:1] == ['1:Kristi Wenger'] and len([h for h in hd if h.startswith('2:')]) >= 7, hd)
        tb = await pg.evaluate("[getComputedStyle(document.querySelector('#pvxTopnav .nav-item')).fontSize, getComputedStyle(document.querySelector('.pvx-powered')).fontSize]")
        if dark: ok('Accessibility · the profile’s top bar is at the suite’s sizes: labels 11 pt, Powered by 9 pt (were 10 and 7)', tb == ['11px', '9px'], tb)
        errs += e; await ctx.close()
        ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', dark, ADMIN)
        low = await pg.evaluate(LOW, '[contenteditable],[data-editable],.auto-editable,input,textarea,select,.avatar-overlay')
        ok(f'Accessibility · editing a profile (coordinator) in {"dark" if dark else "light"}: the banner and Save read at 4.5:1 or more (were 3.2:1 and 2.5:1)', not low, low[:8])
        errs += e; await ctx.close()
    # 3. initials in the grid: My curriculum (service colours), dark and light; the Overview in light
    for path, dark, what in (('sgvp/interns/kristi-wenger/curriculum/', True, 'My curriculum, dark (Emergency Medicine II was 2.5:1)'),
                             ('sgvp/interns/kristi-wenger/curriculum/', False, 'My curriculum, light (General Practice 2.7:1)'),
                             ('sgvp/', False, 'the Overview, light (other interns’ initials 4.1:1)')):
        ctx, pg, e = await page(br, path, dark, ADMIN)
        await pg.evaluate("document.querySelector('.cell-initials')&&document.querySelector('.cell-initials').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(500)
        low = await pg.evaluate(LOW, '#pvxTopnav')
        n = await pg.evaluate("document.querySelectorAll('.cell-initials').length")
        ok(f'Accessibility · the curriculum grid’s initials read at 4.5:1 or more: {what}', n > 5 and not low, (n, low[:8]))
        errs += e; await ctx.close()
    # 4. Mentors' badges in light; /v in light
    for path in ('sgvp/mentors/', 'v/'):
        ctx, pg, e = await page(br, path, False)
        low = await pg.evaluate(LOW, '#pvxTopnav')
        ok(f'Accessibility · {path} in light reads at 4.5:1 or more (Mentors’ Neurology badge was 3.2:1; /v’s secondary text 4.4:1)', not low, low[:8])
        errs += e; await ctx.close()
    # 5. Assets: Coming soon in light; section headings; named uploads
    ctx, pg, e = await page(br, 'sgvp/assets/', False, ADMIN)
    r = await pg.evaluate("""(()=>{const b=document.querySelector('.soon-badge'),cs=getComputedStyle(b),i=document.querySelector('.soon-icon');const m=cs.backgroundColor.match(/[\\d.]+/g).map(Number);
      return {bg:cs.backgroundColor,dark:(m[0]+m[1]+m[2])/3<60,alpha:m.length>3?m[3]:1,color:cs.color,icon:getComputedStyle(i).color,
        heads:[...document.querySelectorAll('.sec-label')].map(h=>h.getAttribute('role')+h.getAttribute('aria-level')),
        ups:[...document.querySelectorAll('input.upload-input')].map(i=>i.getAttribute('aria-label')||'')}})()""")
    ok('Assets in light · “Coming soon” is white on a dark translucent pill over its card, and the card’s symbol is white (the pill was near-white, 1.1:1)',
       r['dark'] and r['alpha'] < 1 and r['color'] == 'rgb(255, 255, 255)' and r['icon'] == 'rgb(255, 255, 255)', r)
    ok('VoiceOver · Assets’ sections are headings, and every logo upload is named (“Upload a logo for Outlook”; 18 had no name)',
       r['heads'] and all(h == 'heading2' for h in r['heads']) and len(r['ups']) >= 17 and all(u.startswith('Upload') for u in r['ups']) and 'Upload a logo for Outlook' in r['ups'], r)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:4])
