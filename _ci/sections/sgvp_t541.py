"""SGVP — the n541 build's own checks (Dec 10 2026): HIG Branding, Color, Dark Mode.
When the appearance switched while a page was open, colours were measured half-way through their transition: Assets kept dark
glass behind dark labels (1.3:1) and the Overview's initials fell to 3.8:1. With Increase Contrast, small text stayed at 4.5-6.9:1
(Overview 181 texts under 7:1). The page didn't tell the browser its appearance (color-scheme "normal"); theme-color was the page
background, not the top bar; primary buttons were white on the bright cyan (2.2:1); static figures took the link cyan."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
INTERN = '{"uid":"u9","email":"resident.a@vca.com","displayName":"Resident A"}'
PAGES = ['sgvp/', 'sgvp/interns/kristi-wenger/curriculum/', 'sgvp/interns/kristi-wenger/', 'sgvp/mentors/', 'sgvp/shadow-schedule/', 'sgvp/assets/']

# thr: 4.5 or 7 (Increase Contrast; large text 4.5). Text faded with opacity is measured as drawn; text over an image, disabled
# controls, separators without letters or digits, and hidden text are skipped.
LOW = r"""([thr,skip])=>{
 const rgba=c=>{const m=String(c).match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);return [p[0],p[1],p[2],p.length>3?p[3]:1]};
 const lum=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 const paints=s=>{if(+s.opacity<=.3)return false;const bi=s.backgroundImage;if(bi&&bi!=='none'){if(/url\(/.test(bi))return true;if((bi.match(/rgba?\([^)]+\)/g)||[]).some(c=>(rgba(c)||[0,0,0,0])[3]>.35))return true}return (rgba(s.backgroundColor)||[0,0,0,0])[3]>.3};
 const layered=(x,ch,r)=>{for(const w of ['::before','::after']){const p=getComputedStyle(x,w);if(p.content&&p.content!=='none'&&(p.position==='absolute'||p.position==='fixed')&&paints(p)){const R=x.getBoundingClientRect();if(parseFloat(p.width)>=R.width*.9&&parseFloat(p.height)>=R.height*.9)return true}}
   if(ch)for(let c=x.firstElementChild;c&&c!==ch;c=c.nextElementSibling){const s=getComputedStyle(c);if((s.position==='absolute'||s.position==='fixed')&&s.visibility!=='hidden'&&+s.opacity>.05&&paints(s)){const q=c.getBoundingClientRect();if(q.left<=r.left+1&&q.right>=r.right-1&&q.top<=r.top+1&&q.bottom>=r.bottom-1)return true}}return false};
 const bgOf=el=>{const L=[];let x=el,ch=null;const r=el.getBoundingClientRect();while(x&&x.nodeType===1){const cs=getComputedStyle(x);if(cs.backgroundImage&&cs.backgroundImage!=='none')return null;if(layered(x,ch,r))return null;const c=rgba(cs.backgroundColor);if(c&&c[3]>0){L.push(c);if(c[3]>=.99)break}ch=x;x=x.parentElement}
   let out=L.length&&L[L.length-1][3]>=.99?L.pop().slice(0,3):(document.body.classList.contains('dark')?[10,18,34]:[255,255,255]);for(let i=L.length-1;i>=0;i--){const l=L[i];out=[0,1,2].map(k=>l[k]*l[3]+out[k]*(1-l[3]))}return out};
 const vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return 0;if(r.right<=0||r.left>=document.documentElement.scrollWidth)return 0;if(e.closest(':disabled,[aria-disabled=true]'))return 0;let x=e,o=1;while(x){const c=getComputedStyle(x);o*=+c.opacity;if(c.visibility==='hidden'||c.display==='none')return 0;x=x.parentElement}return o<.3?0:o};
 const page=rgba(getComputedStyle(document.body).backgroundColor)||[255,255,255,1];
 const out=[];const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;const seen=new Set();
 while(t=tw.nextNode()){const s=t.textContent.trim();if(!s)continue;const e=t.parentElement;if(!e||seen.has(e)||e.closest('script,style,[aria-hidden=true]'+(skip?','+skip:'')))continue;seen.add(e);const o=vis(e);if(!o||!/[\p{L}\p{N}]/u.test(s))continue;
  const cs=getComputedStyle(e);let fg=rgba(cs.color);let bg=bgOf(e);if(!fg||fg[3]<.5||!bg)continue;
  if(o<.99){const mix=c=>[0,1,2].map(k=>c[k]*o+page[k]*(1-o));fg=mix(fg);bg=mix(bg)}   /* faded with opacity: what's drawn */const fs=parseFloat(cs.fontSize);const big=fs>=24||(fs>=18.66&&+cs.fontWeight>=700);
  const r=ratio(fg,bg);if(r<(big?(thr>=7?4.5:3):thr))out.push([s.slice(0,24),Math.round(r*100)/100])}
 return out}"""
EDIT_SKIP = '[contenteditable],[data-editable],.auto-editable,input,textarea,select,.avatar-overlay'


async def page(br, path, scheme='dark', user=INTERN, contrast='no-preference'):
    """no appearance chosen: the page follows the device (the emulated system appearance)"""
    ctx, pg, errs = await new_page(br, user=user, dark=True)
    await pg.emulate_media(color_scheme=scheme, contrast=contrast)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(3000)
    return ctx, pg, errs


@section(id='s541', title='n541 · SGVP · Branding, Color, Dark Mode: the appearance switching while open lands cleanly; Increase Contrast reaches 7:1; color-scheme and theme-color follow the page; primary buttons dark ink on cyan / white on deep teal',
         apps=['sgvp'], topics=['color', 'dark-mode', 'branding', 'accessibility'], engines=('chromium', 'webkit'))
async def s_s541(br):
    errs = []
    # 1. the appearance switches while the page is open (Auto, or the top bar's switch)
    for path, start, was in (('sgvp/', 'light', 'initials 3.8:1'), ('sgvp/', 'dark', 'the sub-bar title 3.7:1'),
                             ('sgvp/interns/kristi-wenger/curriculum/', 'light', 'initials 2.5:1'), ('sgvp/assets/', 'dark', 'labels on dark glass 1.3:1')):
        end = 'dark' if start == 'light' else 'light'
        ctx, pg, e = await page(br, path, start)
        await pg.emulate_media(color_scheme=end); await pg.wait_for_timeout(1500)
        low = await pg.evaluate(LOW, [4.5, '.soon-card,.soon-admin-card'])
        extra = ''
        if path == 'sgvp/assets/':
            g = await pg.evaluate("[...document.querySelectorAll('.app-card')].filter(c=>c.getBoundingClientRect().width).map(c=>getComputedStyle(c).backgroundColor).slice(0,6)")
            dark_cards = [x for x in g if sum(map(float, x[x.index('(') + 1:x.index(')')].split(',')[:3])) / 3 < 200]
            if dark_cards: low = low + [('dark card in light', dark_cards[:2])]
            extra = ', and the cards turn light'
        ok(f'Dark Mode · {path} switching {start} → {end} while open: every text reads at 4.5:1 or more{extra} (was {was})', not low, low[:6])
        errs += e; await ctx.close()
    # 2. Increase Contrast: small text 7:1, large 4.5:1, in both appearances
    for path, user in [(p, INTERN) for p in PAGES] + [('sgvp/interns/kristi-wenger/', ADMIN), ('v/', INTERN)]:
        for scheme in ('dark', 'light'):
            ctx, pg, e = await page(br, path, scheme, user, 'more')
            low = await pg.evaluate(LOW, [7, EDIT_SKIP if user == ADMIN else ''])
            who = ' (coordinator, editing)' if user == ADMIN else ''
            ok(f'Color · Increase Contrast, {scheme}: {path}{who} — small text at 7:1 or more (was as low as 4.7:1)', not low, low[:6])
            errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/assets/', 'light', INTERN, 'more')
    cs = await pg.evaluate("[...document.querySelectorAll('.soon-card .soon-name,.soon-card h3,.soon-card .soon-title')].map(t=>getComputedStyle(t).color)")
    ok('Color · Increase Contrast, light: Assets’ “Coming soon” cards keep white titles on their dark gradient (the guard can’t read a layer painted under text, so it leaves it)', len(cs) >= 3 and all(c == 'rgb(255, 255, 255)' for c in cs), cs)
    errs += e; await ctx.close()
    # 3. Increase Contrast turning on while the page is open, and off again
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', 'dark')
    await pg.emulate_media(contrast='more'); await pg.wait_for_timeout(1200)
    low = await pg.evaluate(LOW, [7, ''])
    n_on = await pg.evaluate("document.querySelectorAll('[data-ink540]').length")
    await pg.emulate_media(contrast='no-preference'); await pg.wait_for_timeout(1200)
    low_off = await pg.evaluate(LOW, [4.5, ''])
    n_off = await pg.evaluate("document.querySelectorAll('[data-ink540]').length")
    ok('Color · Increase Contrast turning on while a profile is open reaches 7:1 at once; off again, the colours return (still 4.5:1)',
       not low and not low_off and n_on > n_off, (low[:4], low_off[:4], n_on, n_off))
    errs += e; await ctx.close()
    # 3b. text faded with opacity, at rest
    for path, user in (('sgvp/', ADMIN), ('sgvp/interns/kristi-wenger/curriculum/', INTERN), ('sgvp/interns/kristi-wenger/', ADMIN)):
        for scheme in ('dark', 'light'):
            ctx, pg, e = await page(br, path, scheme, user)
            low = await pg.evaluate(LOW, [4.5, EDIT_SKIP if user == ADMIN and path == 'sgvp/interns/kristi-wenger/' else ''])
            ok(f'Color · {path} in {scheme}: text faded with opacity reads at 4.5:1 as drawn (LIU dates were 3.2:1, past holidays 2.9:1, time-off footers 3.0:1, the empty feed 3.3:1)', not low, low[:6])
            errs += e; await ctx.close()
    # 4. color-scheme and theme-color follow the page, before and after a switch
    ctx, pg, e = await page(br, 'sgvp/', 'dark')
    st = "[getComputedStyle(document.documentElement).colorScheme, getComputedStyle(document.querySelector('input')).colorScheme, document.querySelector('meta[name=theme-color]').content, (()=>{const c=getComputedStyle(document.getElementById('pvxTopnav')).backgroundColor.match(/[\\d.]+/g).map(Number);return '#'+c.slice(0,3).map(x=>Math.round(x*(c.length>3?c[3]:1)+(c.length>3?(1-c[3])*242:0)).toString(16).padStart(2,'0')).join('').toUpperCase()})()]"
    a = await pg.evaluate(st)
    await pg.emulate_media(color_scheme='light'); await pg.wait_for_timeout(800)
    b = await pg.evaluate(st)
    ok('Dark Mode · the page tells the browser its appearance (color-scheme dark, then light, fields too), so checkboxes, menus and scroll bars match (it was “normal”)',
       a[:2] == ['dark', 'dark'] and b[:2] == ['light', 'light'], (a, b))
    ok('Dark Mode · theme-color is the top bar’s colour: #0D1730 in dark, #FFFFFF in light (was the page background #0A1222 / #F2F4F8)',
       a[2] == '#0D1730' and b[2] == '#FFFFFF' and a[3] == '#0D1730', (a, b))
    errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'v/', 'light')
    v = await pg.evaluate("getComputedStyle(document.documentElement).colorScheme")
    ok('Dark Mode · /v tells the browser it has both appearances', v in ('light dark', 'light'), v)
    errs += e; await ctx.close()
    # 5. primary buttons (Brand §3) and the cyan kept for what you press
    for scheme in ('dark', 'light'):
        ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', scheme, ADMIN)
        r = await pg.evaluate("""[...document.querySelectorAll('.fa-btn.is-primary')].map(b=>{const s=getComputedStyle(b);return s.color+' on '+s.backgroundColor})""")
        want = 'rgb(3, 36, 44) on rgb(56, 189, 210)' if scheme == 'dark' else 'rgb(255, 255, 255) on rgb(19, 126, 153)'
        ok(f'Color · {scheme}: the profile’s primary buttons (Publish, Done, Add request, Add the first update) are {"dark ink on the cyan" if scheme == "dark" else "white on deep teal"} (were white on the bright cyan, 2.2:1)',
           len(r) >= 4 and all(x == want for x in r), r)
        fig = await pg.evaluate("[...document.querySelectorAll('.hero-prog-bar-label span')].map(s=>getComputedStyle(s).color).concat([getComputedStyle(document.querySelector('.hero-name,h1')||document.body).color])")
        if scheme == 'dark': ok('Color · static figures take the primary ink, the cyan stays for links and status (“206 days” was link cyan)', len(fig) > 1 and len(set(fig[:-1])) == 1 and 'rgb(56, 189, 210)' not in fig, fig)
        errs += e; await ctx.close()
        ctx, pg, e = await page(br, 'sgvp/', scheme)
        a = await pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('.pvx-ask-go'));return s.color+' on '+s.backgroundColor})()")
        ok(f'Color · {scheme}: Ask is {"dark ink on the cyan" if scheme == "dark" else "white on deep teal"} (was white on a cyan gradient, 2.2:1 at its light end)',
           a == ('rgb(3, 36, 44) on rgb(56, 189, 210)' if scheme == 'dark' else 'rgb(255, 255, 255) on rgb(19, 126, 153)'), a)
        errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/shadow-schedule/', 'dark')
    d = await pg.evaluate("[getComputedStyle(document.querySelector('.bl-dates')).color, getComputedStyle(document.querySelector('.bl-name')).color]")
    ok('Color · the Shadow schedule’s dates take the primary ink (were the link cyan, like “Read bio”)', d[0] == d[1], d)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:4])
