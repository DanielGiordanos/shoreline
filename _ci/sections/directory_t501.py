"""n501 · Directory against the HIG: Branding, Color, Dark Mode."""
from core import *
from helpers import *

U501 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
# contrast of an element's text on what is painted behind it (as in t500)
CR501 = r"""(el)=>{const P=s=>{let m;if((m=/color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)/.exec(s)))return[+m[1]*255,+m[2]*255,+m[3]*255,m[4]==null?1:+m[4]];
  m=s.match(/[\d.]+/g)||[0,0,0,0];return[+m[0],+m[1],+m[2],m.length>3?+m[3]:1]};
 const over=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);
 const st=[];for(let e=el;e;e=e.parentElement){const c=P(getComputedStyle(e).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}
 let bg=[255,255,255,1];for(let i=st.length-1;i>=0;i--)bg=over(st[i],bg);
 const fg=over(P(getComputedStyle(el).color),bg);
 const L=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const a=L(fg),b=L(bg);return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100}"""


async def dir501(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U501, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)      # Friday 11 AM in Los Angeles: some people are on, most are not
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(400)
    return ctx, pg, errs

PH501 = r"""(sel)=>{const e=document.querySelector(sel);const P=s=>{const m=s.match(/[\d.]+/g)||[0,0,0,0];return[+m[0],+m[1],+m[2],m.length>3?+m[3]:1]};
 const over=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);const st=[];for(let x=e;x;x=x.parentElement){const c=P(getComputedStyle(x).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}
 let bg=[255,255,255,1];for(let i=st.length-1;i>=0;i--)bg=over(st[i],bg);const fg=over(P(getComputedStyle(e,'::placeholder').color),bg);
 const L=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};const a=L(fg),b=L(bg);return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100}"""


@section(id='t501', title='n501 · Directory: the browser’s parts follow the look, readable menus and main buttons, Increase Contrast',
         apps=['directory'], topics=['color', 'darkmode', 'accessibility'], engines=('chromium', 'webkit'))
async def s_t501(br):
    for dark in (True, False):
        look = 'dark' if dark else 'light'
        ctx, pg, errs = await dir501(br, dark=dark)
        sch = await pg.evaluate("getComputedStyle(document.documentElement).colorScheme")
        ok(f'{look}: the page declares its colour scheme, so the date picker, lists and scroll bars match (it was “normal”)', sch == look, sch)
        # the Departments menu, with Surgery chosen
        await pg.evaluate("(()=>{const d=document.querySelector('details.dept-menu');d.open=true;d.querySelector('button.chip[data-filter=Surgery]').click();d.open=true})()"); await pg.wait_for_timeout(600)
        mn = await pg.evaluate("""(f)=>{const cr=eval(f);const c=[...document.querySelectorAll('details.dept-menu button.chip')];const p=c.filter(e=>e.getAttribute('aria-pressed')==='true'||e.getAttribute('aria-checked')==='true');   /* n518: the items are menuitemradio */
          return {n:c.length,min:Math.min(...c.map(e=>cr(e))),pressed:p.map(e=>e.innerText.trim()),bold:p.every(e=>+getComputedStyle(e).fontWeight>=700),others:c.filter(e=>!p.includes(e)).every(e=>+getComputedStyle(e).fontWeight<700),
            mark:p.map(e=>parseFloat(getComputedStyle(e,'::after').width)||0),none:c.filter(e=>!p.includes(e)).map(e=>getComputedStyle(e,'::after').content).every(x=>x==='none')}}""", CR501)
        ok(f'{look}: every item in the Departments menu reads at 4.5:1 or more (in light they were dark blocks at 2.3:1)', mn['n'] >= 8 and mn['min'] >= 4.5, mn)
        ok(f'{look}: the chosen department has a checkmark and bold, and only it', mn['pressed'] == ['Surgery'] and mn['bold'] and mn['others'] and mn['mark'] and mn['mark'][0] >= 8 and mn['none'], mn)
        await pg.evaluate("(()=>{document.querySelector('details.dept-menu').open=false;document.querySelector('.apple-filters .chip').click()})()"); await pg.wait_for_timeout(300)
        # main buttons
        await pg.evaluate("openDrawer(EMPLOYEES[2].id)"); await pg.wait_for_timeout(800)
        b1 = await pg.evaluate("(f)=>{const cr=eval(f);const e=document.querySelector('#drawer .drawer-action-btn.primary');const s=getComputedStyle(e);return {img:s.backgroundImage,cr:cr(e),sh:s.boxShadow}}", CR501)
        lk = await pg.evaluate("(f)=>{const cr=eval(f);return [...document.querySelectorAll('#drawer a')].filter(e=>e.getBoundingClientRect().width>0&&!e.classList.contains('primary')&&e.innerText.trim()).map(e=>[e.innerText.trim().slice(0,28),cr(e)])}", CR501)
        ok(f'{look}: every link in a profile reads at 4.5:1 or more (in light, “Open … encounters in Flow” was 2.1:1)', len(lk) >= 2 and min(x[1] for x in lk) >= 4.5, lk)
        await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300); await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(600)
        b2 = await pg.evaluate("(f)=>{const cr=eval(f);const e=document.querySelector('.modal-btn.primary');const s=getComputedStyle(e);return {img:s.backgroundImage,cr:cr(e)}}", CR501)
        ok(f'{look}: a profile’s Email and the form’s Add Contact are flat fills white reads on at 4.5:1 or more (the gradient began at 2.2:1)',
           b1['img'] == 'none' and b2['img'] == 'none' and b1['cr'] >= 4.5 and b2['cr'] >= 4.5 and b1['sh'] == 'none', [b1, b2])
        ph = [await pg.evaluate(PH501, s) for s in ('#f-firstName', '#f-startDate', '#f-bio')]
        ok(f'{look}: the form’s placeholders read at 4.5:1 or more (the browser’s grey was 3.6:1 in dark, 4.3:1 in light)', min(ph[0], ph[2]) >= 4.5, ph)
        ok(f'no page errors ({look})', not errs, errs[:3])
        await ctx.close()
        # Increase Contrast
        ctx, pg, errs = await new_page(br, user=U501, dark=dark); await ctx.add_init_script(PINJS)
        try:
            await pg.emulate_media(contrast='more'); emu = True
        except Exception:
            emu = False
        await pg.goto(f'http://127.0.0.1:{PORT}/directory/'); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(1200)   # colours ease in after load; read them once they have settled
        on = emu and await pg.evaluate("matchMedia('(prefers-contrast:more)').matches")
        if on:
            ic = await pg.evaluate("""(f)=>{const cr=eval(f);const g=s=>cr(document.querySelector(s));const b=s=>{const c=getComputedStyle(document.querySelector(s));const m=c.borderTopColor.match(/[\\d.]+/g)||[];return [parseFloat(c.borderTopWidth),m.length>3?+m[3]:1]};
              return {title:g('.emp-title'),count:g('.results-count'),label:g('#allLabel'),badge:g('.emp-card .dept-badge'),mail:g('.emp-card a[href^=mailto]'),card:b('.emp-card'),chip:b('.apple-filters>.chip:not(.active)')}}""", CR501)
            ok(f'{look}, Increase Contrast: titles, counts, labels, badges and email links read at 7:1 or more', min(ic['title'], ic['count'], ic['label'], ic['badge'], ic['mail']) >= 7, ic)
            ok(f'{look}, Increase Contrast: cards and filters get a real border', ic['card'][0] >= 1 and ic['card'][1] >= .5 and ic['chip'][0] >= 1 and ic['chip'][1] >= .5, ic)
        else:
            ok(f'{look}, Increase Contrast: this browser can’t be asked for it here; the rule is in the page', 'prefers-contrast:more' in open(os.path.join(BUILD, 'directory', 'index.html'), encoding='utf-8').read())
        await ctx.close()
