"""Client Check-In — the n463 build's own checks (Nov 30 2026): HIG Design principles, Accessibility, App icons.
Rebuilt Nov 30 after the cloud workspace reset. Zoom was off, muted text under 4.5 : 1, the reason field unlabelled,
the signatures tap-only and kept under a changed choice, the urgent notice not a dialog, steps and submission silent,
small touch targets, a page error on step 1, and no Home Screen icon."""
import json, urllib.request
from core import *
from helpers import *

CR = r"""(sel)=>{const lum=c=>{const v=[c[0],c[1],c[2]].map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return [p[0],p[1],p[2],p.length>3?p[3]:1]};
 const firstStop=s=>{const m=s.match(/rgba?\([^)]+\)/);return m?parse(m[0]):null};
 const over=(a,b)=>[a[0]*a[3]+b[0]*(1-a[3]),a[1]*a[3]+b[1]*(1-a[3]),a[2]*a[3]+b[2]*(1-a[3]),1];
 const bgOf=e=>{const chain=[];let p=e;while(p&&p.nodeType===1){const cs=getComputedStyle(p);let c=parse(cs.backgroundColor);if((!c||c[3]===0)&&cs.backgroundImage!=='none'){c=firstStop(cs.backgroundImage)}if(c&&c[3]>0)chain.push(c);p=p.parentElement}
   let b=[255,255,255,1];const bc=parse(getComputedStyle(document.body).backgroundColor);if(bc&&bc[3]>0)b=bc;for(let i=chain.length-1;i>=0;i--)b=over(chain[i],b);return b};
 const out=[];document.querySelectorAll(sel).forEach(e=>{if(!e.getClientRects().length||!e.textContent.trim())return;const cs=getComputedStyle(e);let f=parse(cs.color);const b=bgOf(e);f=over(f,b);
   const L1=lum(f),L2=lum(b);out.push([e.textContent.trim().slice(0,24),Math.round(((Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05))*100)/100])});return out}"""


async def ci(br, vp=(820, 1180), touch=True):
    ctx, pg, errs = await new_page(br, vp=vp, touch=touch)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    return ctx, pg, errs


@section(id='c463', title='n463 · Check-In · Design principles, Accessibility, App icons: zoom allowed, muted text 4.5 : 1, labelled reason, signatures as buttons that follow their choice, the urgent notice as a dialog, steps heard, 44-pt targets, a Home Screen icon',
         apps=['checkin'], topics=['accessibility', 'icons'], engines=('chromium', 'webkit'))
async def s_c463(br):
    errs = []
    ctx, pg, e = await ci(br)
    vp = await pg.evaluate("document.querySelector('meta[name=viewport]').content")
    sizes = await pg.evaluate("['petName','species','breed'].map(i=>parseFloat(getComputedStyle(document.getElementById(i)).fontSize))")
    ok('Accessibility · zoom is allowed (no maximum-scale or user-scalable=no); on touch the fields are 17 pt so Safari doesn’t zoom on each',
       'maximum-scale' not in vp and 'user-scalable' not in vp and min(sizes) >= 17, [vp, sizes])
    # contrast of the muted strings
    worst = []
    await pg.click('#dobAgeBtn'); await pg.evaluate("document.getElementById('dobExactBtn').click()")
    for n, sel in ((1, '#dobAgeBtn,.helper'), (3, '.toxin-field label,.helper'), (4, '.cs,.auth-live .k'), (5, '.review-row span')):
        await pg.evaluate(f"current={n};update()"); await pg.wait_for_timeout(250)
        if n == 3: await pg.evaluate("document.getElementById('toxinCard')&&document.getElementById('toxinCard').classList.add('show')")
        worst += [x for x in await pg.evaluate(CR, sel) if x[1] < 4.5]
    ok('Accessibility · muted text is 4.5 : 1 or more: “Approximate age”, helper lines, poison-control labels, consent descriptions, live status labels, review labels', not worst, worst[:6])
    await pg.evaluate("current=3;update()")
    lab = await pg.evaluate("[...document.querySelectorAll('label[for=reason]')].map(l=>l.textContent)")
    ok('Accessibility · the reason field has one label, “What is happening with your pet today?”', lab == ['What is happening with your pet today?'], lab)
    await pg.evaluate("current=1;update()")
    t = await pg.evaluate("[document.getElementById('dobAgeBtn').getBoundingClientRect().height]")
    await pg.evaluate("current=3;update()"); await pg.wait_for_timeout(200)
    t += await pg.evaluate("[...document.querySelectorAll('.normal-btn,.toxin-field input')].filter(e=>e.getClientRects().length).map(e=>Math.round(e.getBoundingClientRect().height))")
    ok('Accessibility · on touch, the date-mode buttons, the “most different” choices and the poison-control fields are 44 pt', t and min(t) >= 44, t)
    # signatures
    await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex'); await pg.fill('#last', 'Synthetic')
    await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(200)
    await pg.check('input[name=cpr][value=CPR]')
    s1 = await pg.evaluate("[sig1.getAttribute('role'),sig1.tabIndex,document.getElementById(sig1.getAttribute('aria-describedby')).textContent]")
    await pg.focus('#sig1'); await pg.keyboard.press('Enter')
    await pg.check('input[name=stab][value=AUTHORIZED]'); await pg.focus('#sig2'); await pg.keyboard.press(' ')
    signed = await pg.evaluate("[sig1.classList.contains('signed'),sig2.classList.contains('signed'),sig1.textContent]")
    ok('Accessibility · the signatures are buttons described by “Client signature or authorized representative”, signed with Return and Space',
       s1[0] == 'button' and s1[1] == 0 and s1[2] == 'Client signature or authorized representative' and signed[:2] == [True, True] and signed[2] == 'Alex Synthetic', [s1, signed])
    await pg.wait_for_timeout(300)
    await pg.evaluate("document.getElementById('consentEdit')&&document.getElementById('consentEdit').click()"); await pg.wait_for_timeout(300)
    await pg.check('input[name=cpr][value=DNR]'); await pg.wait_for_timeout(200)
    after = await pg.evaluate("[sig1.classList.contains('signed'),sig2.classList.contains('signed'),validate()]")
    await pg.click('#sig1'); await pg.wait_for_timeout(200)
    again = await pg.evaluate("validate()")
    ok('Design principles · Responsibility: changing a consent choice after signing asks for that signature again; the other stays, and the consent isn’t complete until it’s signed',
       after == [False, True, False] and again is True, [after, again])
    errs += e; await ctx.close()
    # the urgent notice
    ctx, pg, e = await ci(br)
    await pg.evaluate("current=3;update()"); await pg.click('#reason'); await pg.keyboard.type('He is not breathing well and collapsed', delay=5); await pg.wait_for_timeout(900)
    u = await pg.evaluate("(()=>{const b=document.querySelector('#urgentInterrupt .urgent-modal');return [document.getElementById('urgentInterrupt').classList.contains('show'),b.getAttribute('role'),document.getElementById(b.getAttribute('aria-labelledby')).textContent,document.activeElement===b,document.querySelector('.shell').hasAttribute('inert'),document.getElementById('reason').value.length]})()")
    await pg.keyboard.type('xyz'); await pg.keyboard.press('Tab')
    u2 = await pg.evaluate("[document.getElementById('reason').value.length,document.activeElement.id]")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    u3 = await pg.evaluate("[document.getElementById('urgentInterrupt').classList.contains('show'),document.activeElement.id,document.querySelector('.shell').hasAttribute('inert')]")
    ok('Accessibility · “Please notify reception now” is an alert dialog with focus on it and the page inert; typing stops, Tab reaches “I notified reception”, then focus returns to the reason field',
       u[0] and u[1] == 'alertdialog' and u[2] == 'Please notify reception now' and u[3] and u[4] and u2[0] == u[5] and u2[1] == 'urgentAck' and u3 == [False, 'reason', False], [u, u2, u3])
    errs += e; await ctx.close()
    # steps heard; submit focused
    ctx, pg, e = await ci(br)
    p1 = await pg.evaluate("[document.querySelector('.progress').getAttribute('role'),document.querySelector('.progress').getAttribute('aria-valuetext'),document.getElementById('ciStepSay').textContent]")
    await pg.fill('#petName', 'Layla'); await pg.evaluate("current=2;update()"); await pg.wait_for_timeout(150)
    p2 = await pg.evaluate("document.getElementById('ciStepSay').textContent")
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click('.lang-option[data-lang="Español"]'); await pg.wait_for_timeout(300)
    p3 = await pg.evaluate("document.getElementById('ciStepSay').textContent")
    ok('Accessibility · the bar is a progress bar (“Step 1 of 5 · Your pet”); moving to a step says “Step 2 of 5. Tell us about you” once; a language change says nothing new',
       p1 == ['progressbar', 'Step 1 of 5 · Your pet', ''] and p2 == 'Step 2 of 5. Tell us about you' and p3 == p2, [p1, p2, p3])
    errs += e; await ctx.close()
    ctx, pg, e = await ci(br)
    await pg.evaluate("current=2;update()"); await pg.fill('#first', 'Alex'); await pg.fill('#last', 'Synthetic')
    await pg.evaluate("current=4;update()"); await pg.check('input[name=cpr][value=CPR]'); await pg.click('#sig1'); await pg.check('input[name=stab][value=AUTHORIZED]'); await pg.click('#sig2')
    await pg.evaluate("current=5;update()"); await pg.evaluate("document.getElementById('next').click()"); await pg.wait_for_timeout(800)
    f = await pg.evaluate("document.activeElement.textContent")
    ok('Accessibility · after submitting, focus is on “Check-in submitted”', f == 'Check-in submitted', f)
    errs += e; await ctx.close()
    # step 1 without a species: no error
    ctx, pg, e = await ci(br)
    await pg.fill('#petName', 'Layla'); await pg.evaluate("document.getElementById('next').click()"); await pg.wait_for_timeout(400)
    errs += e; await ctx.close()
    # icons
    def get(u):
        with urllib.request.urlopen(f'http://127.0.0.1:{PORT}{u}') as r: return r.read()
    man = json.loads(get('/checkin/manifest.webmanifest'))
    import struct
    sizes = [struct.unpack('>II', get(f'/checkin/{n}')[16:24]) for n in ('icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png')]
    # the maskable glyph's farthest bright pixel from the centre, measured in the browser (no image library needed)
    ctx, pg, e = await ci(br)
    far = await pg.evaluate("""async()=>{const i=new Image();i.src='/checkin/icon-maskable-512.png';await i.decode();const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.drawImage(i,0,0);
      const d=x.getImageData(0,0,512,512).data;let f=0;for(let y=0;y<512;y+=4)for(let X=0;X<512;X+=4){const k=(y*512+X)*4;if(d[k+1]>120&&d[k+2]>120)f=Math.max(f,Math.hypot(X-256,y-256)/512)}return f}""")
    errs += e; await ctx.close()
    ok('App icons · 180, 192 and 512 px icons and a maskable 512 with the glyph within 40 % of the centre; the manifest names “Check-In”, opens /checkin/, standalone',
       [w for w, h in sizes] == [180, 192, 512, 512] and far < .4 and man['name'] == 'Check-In' and man['start_url'] == '/checkin/' and man['display'] == 'standalone', [sizes, far, man.get('name')])
    # the legacy copy
    leg = get('/flow-client-checkin.html').decode('utf-8')
    ok('The legacy copy (flow-client-checkin.html) has the same fixes', 'PVX-N463' in leg and 'user-scalable' not in leg and 'label for="reason"' in leg, 'PVX-N463' in leg)
    ok('No page errors (n463), including Continue on step 1 without a species', not errs, errs)
