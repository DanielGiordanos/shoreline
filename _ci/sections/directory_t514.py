"""n514 · Directory against the HIG: Column views, Disclosure controls, Labels."""
from core import *
from helpers import *

U514 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
OPEN514 = "document.getElementById('drawer').classList.contains('open')"
COL514 = """(sel)=>{const e=document.querySelector(sel);return e?getComputedStyle(e).color:null}"""
TOK514 = """(t)=>{const d=document.createElement('span');d.style.color='var('+t+')';document.body.appendChild(d);const c=getComputedStyle(d).color;d.remove();return c}"""


async def dir514(br, vp=(1440, 900), dark=True, contrast=None):
    ctx, pg, errs = await new_page(br, user=U514, vp=vp, dark=dark)
    await ctx.add_init_script(PINJS)
    if contrast: await pg.emulate_media(contrast=contrast)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t514', title='n514 · Directory: the weekly schedule opens from its title with a disclosure triangle; a card’s phone, email and address can be selected; colour follows importance',
         apps=['directory'], topics=['column-views', 'disclosure-controls', 'labels'], engines=('chromium', 'webkit'))
async def s_t514(br):
    ctx, pg, errs = await dir514(br)

    # ── Disclosure controls ──
    await pg.evaluate("sessionStorage.removeItem('dir_week_open');openDrawer(1)"); await pg.wait_for_timeout(600)
    d0 = await pg.evaluate("""(()=>{const b=document.querySelector('#drawer .drawer-week .dw-disc');if(!b)return null;const r=document.getElementById(b.getAttribute('aria-controls'));
      const sv=b.querySelector('svg').getBoundingClientRect(),t=b.querySelector('.drawer-section-title').getBoundingClientRect();
      return {name:b.textContent.trim(),exp:b.getAttribute('aria-expanded'),rows:!!r&&r.classList.contains('dw-rows')&&r.style.display!=='none',lead:sv.right<=t.left+1,
        rot:getComputedStyle(b.querySelector('svg')).transform,tip:b.title,pill:!!document.querySelector('#drawer .dw-toggle'),tag:b.tagName}})()""")
    ok('the weekly schedule’s title is its disclosure control: a button named “Weekly schedule”, expanded, controlling the schedule (it was a “Hide” pill at the far right with no state)',
       d0 and d0['tag'] == 'BUTTON' and d0['name'] == 'Weekly schedule' and d0['exp'] == 'true' and d0['rows'] and not d0['pill'], d0)
    ok('…with its triangle on the leading edge, pointing down while open, and a tooltip that says what it will do', d0 and d0['lead'] and d0['rot'] not in ('none', '') and d0['tip'] == 'Hide the weekly schedule', d0)
    await pg.click('#drawer .dw-disc'); await pg.wait_for_timeout(350)
    d1 = await pg.evaluate("""(()=>{const b=document.querySelector('#drawer .dw-disc');return {exp:b.getAttribute('aria-expanded'),shown:document.getElementById('dwRows').getClientRects().length>0,rot:getComputedStyle(b.querySelector('svg')).transform,tip:b.title,name:b.textContent.trim()}})()""")
    ok('choosing it hides the schedule: collapsed, the triangle points in, the label stays “Weekly schedule”, the tooltip says “Show the weekly schedule”',
       d1['exp'] == 'false' and not d1['shown'] and d1['rot'] in ('none', 'matrix(1, 0, 0, 1, 0, 0)') and d1['name'] == 'Weekly schedule' and d1['tip'] == 'Show the weekly schedule', d1)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400); await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(500)
    d2 = await pg.evaluate("document.querySelector('#drawer .dw-disc').getAttribute('aria-expanded')")
    await pg.focus('#drawer .dw-disc'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    d3 = await pg.evaluate("[document.querySelector('#drawer .dw-disc').getAttribute('aria-expanded'),document.getElementById('dwRows').getClientRects().length>0]")
    ok('it stays as you left it for the window, and Return opens it from the keyboard', d2 == 'false' and d3 == ['true', True], [d2, d3])
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)

    # ── Labels: selectable ──
    box = await pg.evaluate("""(()=>{const c=[...document.querySelectorAll('#empGrid .emp-card')].find(c=>c.getClientRects().length&&c.querySelector('.emp-contact-item'));c.scrollIntoView({block:'center'});
      const it=c.querySelector('.emp-contact-item');const rg=document.createRange();rg.selectNodeContents(it);const r=[...rg.getClientRects()].pop();
      return {id:c.dataset.id,x0:r.left+1,x1:r.right-1,y:r.top+r.height/2,drag:c.getAttribute('draggable'),txt:it.textContent.trim()}})()""")
    await pg.mouse.move(box['x0'], box['y']); await pg.mouse.down(); await pg.mouse.move((box['x0'] + box['x1']) / 2, box['y'], steps=6); await pg.mouse.move(box['x1'], box['y'], steps=6); await pg.mouse.up(); await pg.wait_for_timeout(400)
    s1 = await pg.evaluate("[String(window.getSelection()).trim(),%s]" % OPEN514)
    digits = ''.join(ch for ch in box['txt'] if ch.isdigit())
    ok('a card’s phone number can be selected by dragging across it, for copying (the card dragged instead), and selecting doesn’t open the profile',
       len(''.join(ch for ch in s1[0] if ch.isdigit())) >= 7 and ''.join(ch for ch in s1[0] if ch.isdigit()) in digits and s1[1] is False, [box['txt'], s1])
    dg = await pg.evaluate(f"document.querySelector('#empGrid .emp-card[data-id=\"{box['id']}\"]').getAttribute('draggable')")
    ok('the card still drags out as text from anywhere else (n505): it is draggable again once the press ends', box['drag'] == 'true' and dg == 'true', [box['drag'], dg])
    await pg.evaluate("window.getSelection().removeAllRanges()")
    await pg.click(f'#empGrid .emp-card[data-id="{box["id"]}"] .emp-contact-item'); await pg.wait_for_timeout(500)
    o1 = await pg.evaluate(OPEN514)
    ok('a plain click on the same words still opens the profile', o1 is True, o1)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)

    # ── Labels: colour follows importance ──
    sec = await pg.evaluate(TOK514, '--text-secondary'); mut = await pg.evaluate(TOK514, '--text-muted')
    c = await pg.evaluate("""(()=>{const g=s=>{const e=[...document.querySelectorAll(s)].find(e=>e.getClientRects().length);return e?getComputedStyle(e).color:null};
      return {phone:g('#empGrid .emp-contact-item'),email:g('#empGrid .emp-contact-item:last-child'),kicker:g('#empGrid .emp-visual-kicker'),section:g('#allLabel'),off:g('#empGrid .emp-status.off')}})()""")
    ok('on a card, phone, email and department are secondary text, and the email isn’t link-coloured when it isn’t a link (they were muted, the email cyan)',
       c['phone'] == sec and c['email'] == sec and c['kicker'] == sec and c['section'] == sec, [sec, c])
    ok('the muted colour stays for what isn’t there: “Off today”', c['off'] == mut, [mut, c['off']])
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(500)
    dc = await pg.evaluate("""(()=>{const g=s=>{const e=document.querySelector('#drawer '+s);return e?getComputedStyle(e).color:null};return {role:g('.drawer-title'),key:g('.d-cell .k'),title:g('.drawer-section-title')}})()""")
    ok('in a profile, the role line, field labels and section titles are secondary (they were muted)', dc['role'] == sec and dc['key'] == sec and dc['title'] == sec, [sec, dc])
    await ctx.close()

    # light: the disclosed link
    ctx, pg, errs = await dir514(br, dark=False)
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(600)
    om = await pg.evaluate(COL514, '#drawer .org-more')
    ok('in light, “+N more in Organization” is #0F6B82 (it was the dark theme’s cyan, 2.1:1 on white)', om == 'rgb(15, 107, 130)', om)
    await ctx.close()

    # Increase Contrast keeps n501's 7:1 colours
    ctx, pg, errs = await dir514(br, contrast='more')
    ic = await pg.evaluate("""(()=>{const e=document.querySelector('#empGrid .emp-contact-item');const p=c=>c.match(/[\\d.]+/g).slice(0,3).map(Number);const L=a=>{a=a.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
      let b=e,bg=null;while(b){const x=getComputedStyle(b).backgroundColor;if(x&&!/rgba\\(0, 0, 0, 0\\)|transparent/.test(x)&&!/rgba\\([^)]*, 0\\.[0-4]\\d*\\)/.test(x)){bg=x;break}b=b.parentElement}bg=bg||getComputedStyle(document.body).backgroundColor;
      const l1=L(p(getComputedStyle(e).color)),l2=L(p(bg));return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)})()""")
    ok('with Increase Contrast, a card’s phone number still reads at 7:1 or more', ic >= 7, round(ic, 2))
    await ctx.close()
