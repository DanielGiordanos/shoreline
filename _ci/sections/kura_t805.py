"""n805 · Kura against the HIG: Collaboration and sharing, Drag and drop, Entering data (round 6 of Kura's own pass).

Same setup as t800 to t804: Kura's own engine on the fake Firebase (fixtures/kura_fake.js) with the pretend hospital
(fixtures/kura_seed.json) and synthetic files made in the page. Never the real workspace; nothing is imported or read."""
import json, os, asyncio, re
from core import *
from kura_clock import kura_clock

K_FAKE = open(os.path.join(HERE, 'kura_fake.js')).read()
K_SEED = open(os.path.join(HERE, 'kura_seed.json')).read()
K_USER = '{"uid":"u-daniel","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
DEV = {'mac': ((1440, 900), False), 'mac-s': ((1024, 768), False), 'iphone': ((390, 844), True)}
READY = "!!document.querySelector('.kura-rail .kura-nav, .kura-tabbar')&&!document.querySelector('.is-previewing')&&!!document.querySelector('.kura-main h1, .kura-main h2')"
async def k805(br, device='mac', hash='#overview', textpx=None, theme='light'):
    vp, touch = DEV[device]
    mobile = touch and ENGINE == 'chromium' and device == 'iphone'
    ctx = await br.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=touch, is_mobile=mobile, device_scale_factor=2 if touch else 1,
                               service_workers='block', timezone_id='America/New_York', locale='en-US')
    await ctx.add_cookies([{'name': 'pvx_theme', 'value': theme, 'url': f'http://127.0.0.1:{PORT}/'}])
    await ctx.add_init_script('window.__fsUser=%s;window.__fsSeed=%s;' % (K_USER, K_SEED) + K_FAKE)
    async def route(r):
        u = r.request.url
        if u.startswith(f'http://127.0.0.1:{PORT}/'): await r.continue_()
        elif u.startswith('https://www.gstatic.com/'): await r.fulfill(status=200, content_type='application/javascript', body='')
        else: await r.fulfill(status=204, body='')
    await ctx.route('**/*', route); await kura_clock(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if textpx:
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Page.setFontSizes', {'fontSizes': {'standard': textpx, 'fixed': int(textpx * .8)}})
    await pg.goto(f'http://127.0.0.1:{PORT}/kura/{hash}')
    await until(pg, READY, 120000); await pg.wait_for_timeout(1500)
    return ctx, pg, errs

CR = r"""()=>{ const lum=c=>{const m=c.match(/[\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
  const d=document.querySelector('dialog[open]'); d.classList.add('kura-drop-ok'); const a=getComputedStyle(d,'::after'); const x=lum(a.color), y=lum(a.backgroundColor);
  return +((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2); }"""

async def go(pg, h):
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")


DRAG = r"""([sel, name, type, body, kind]) => { const t = document.querySelector(sel) || document.body; const dt = new DataTransfer();
  if (kind === 'text') dt.setData('text/plain', body); else dt.items.add(new File([body], name, {type}));
  const o = new DragEvent('dragover', {bubbles:true, cancelable:true, dataTransfer:dt}); t.dispatchEvent(o);
  const lit = !!document.querySelector('dialog.kura-drop-ok');
  const d = new DragEvent('drop', {bubbles:true, cancelable:true, dataTransfer:dt}); t.dispatchEvent(d);
  const f = document.querySelector('dialog[open] input[type=file]');
  return {over:o.defaultPrevented, lit, drop:d.defaultPrevented, files: f ? [...f.files].map(x=>x.name) : null,
          msgs:[...document.querySelectorAll('dialog[open] .pv-error')].map(e=>e.textContent)}; }"""
STATE = r"""()=>{ const d=document.querySelector('dialog[open]'); if(!d) return null; return {
  invalid:[...d.querySelectorAll('[aria-invalid=true]')].map(f=>(f.labels&&f.labels[0]?f.labels[0].textContent.replace('*','').trim():f.name)),
  msgs:[...d.querySelectorAll('.pv-error')].filter(e=>e.textContent.trim()&&e.getBoundingClientRect().width).map(e=>e.textContent.trim()),
  described:[...d.querySelectorAll('[aria-invalid=true]')].every(f=>(f.getAttribute('aria-describedby')||'').split(' ').some(id=>{const p=document.getElementById(id); return p&&p.classList.contains('pv-error')&&p.textContent;})),
  active:(document.activeElement&&document.activeElement.labels&&document.activeElement.labels[0]||{}).textContent }; }"""
PASTE = r"""(text)=>{ const f=document.activeElement; const dt=new DataTransfer(); dt.setData('text/plain',text);
  const e=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}); const kept=f.dispatchEvent(e);
  const u=[...document.querySelectorAll('dialog[open] select')].find(s=>/^Unit/.test((s.labels[0]||{}).textContent||''));
  return {value:f.value, unit:u?u.value:null, taken:!kept}; }"""

async def go(pg, h):
    await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(1300)

@section(id='t805', title="n805 · Kura: Collaboration and sharing, Drag and drop, Entering data (a dropped file never leaves Kura and goes into the sheet that takes it, checks in Kura's words under the field as it's left and on Save, keypads, pasted quantities)",
         apps=['kura'], topics=['drag-and-drop', 'entering-data', 'forms', 'hig'], engines=('chromium', 'webkit'))
async def s_t805(br):
    # ── Drag and drop on a Mac ──
    ctx, pg, errs = await k805(br, 'mac', '#inventory')
    page = await pg.evaluate(DRAG, ['.kura-main', 'notes.txt', 'text/plain', 'synthetic note', 'file'])
    await pg.wait_for_timeout(400); still = await pg.evaluate(READY)
    ok("t805 a file dropped where nothing takes it does nothing: the browser doesn't open it in place of Kura", page['over'] and page['drop'] and still, page)
    text = await pg.evaluate(DRAG, ['.kura-main', '', '', 'synthetic text', 'text'])
    ok("t805 dragged text keeps the browser's own behaviour (only files are stopped)", not text['over'] and not text['drop'], text)
    await pg.locator('.kura-main button').filter(has_text='Import CSV').first.click(); await pg.wait_for_timeout(800)
    photo = await pg.evaluate(DRAG, ['dialog[open] p', 'shelf.png', 'image/png', 'x', 'file'])
    ok("t805 a photo over Import CSV isn't outlined, and dropped there says the sheet takes a CSV file", not photo['lit'] and photo['files'] == [] and photo['msgs'] == ['Kura takes a CSV file here.'], photo)
    csv = await pg.evaluate(DRAG, ['dialog[open] p', 'synthetic-items.csv', 'text/csv', 'name,sku,base_unit\nSynthetic swab,SYN-001,each\nSynthetic tape,SYN-002,roll\n', 'file'])
    ok("t805 a CSV dragged over Import CSV outlines the sheet, and dropped goes into its file field (the photo's message goes)", csv['lit'] and csv['files'] == ['synthetic-items.csv'] and not csv['msgs'], csv)
    await pg.locator('dialog[open] button').filter(has_text='Validate').first.click(); await pg.wait_for_timeout(1500)
    rv = await pg.evaluate("()=>[...document.querySelectorAll('dialog[open] p, dialog[open] .form-error')].map(e=>e.textContent.trim()).filter(t=>/reviewed|Choose/.test(t))")
    ok("t805 the dropped CSV validates like a chosen one (2 items reviewed, nothing imported yet)", rv == ['2 items reviewed. 0 validation problems.'], rv)
    await go(pg, '#inventory')
    await pg.locator('.kura-main button').filter(has_text='Add item').first.click(); await pg.wait_for_timeout(800)
    await pg.evaluate(DRAG, ['dialog[open] h2', 'shelf.png', 'image/png', 'x', 'file']); await pg.wait_for_timeout(300)
    thumbs = await pg.evaluate("document.querySelectorAll('dialog[open] .label-thumb').length")
    ok("t805 a photo dropped on Add item joins the label reader's photos (read only when Read is pressed)", thumbs == 1, thumbs)

    # ── Entering data: a vendor ──
    await go(pg, '#vendors')
    await pg.locator('.kura-main button').filter(has_text='Add vendor').first.click(); await pg.wait_for_timeout(800)
    keys = await pg.evaluate("()=>[...document.querySelectorAll('dialog[open] input')].filter(f=>f.type==='number'||/^Phone/.test((f.labels[0]||{}).textContent||'')).map(f=>f.inputMode)")
    ok("t805 numbers ask for the decimal keypad and Phone for the phone keypad", keys == ['tel', 'decimal', 'decimal'], keys)
    name, email, phone, web = (pg.get_by_label('Vendor name'), pg.get_by_label('Email', exact=True), pg.get_by_label('Phone', exact=True), pg.get_by_label('Website'))
    await name.click(); await email.click(); s0 = await pg.evaluate(STATE)
    ok("t805 leaving a required field empty isn't flagged before Save", s0['invalid'] == [] and s0['msgs'] == [], s0)
    await email.fill('orders@'); await phone.click(); s1 = await pg.evaluate(STATE)
    ok("t805 an email address is checked as it's left, in Kura's words under the field, tied to it for VoiceOver", s1['invalid'] == ['Email'] and s1['msgs'] == ['Enter an email address, for example orders@vendor.com.'] and s1['described'], s1)
    await email.fill('orders@synthetic-vendor.test'); s2 = await pg.evaluate(STATE)
    ok("t805 the message goes as soon as the address is right", s2['invalid'] == [] and s2['msgs'] == [], s2)
    await web.fill('synthetic-vendor.test'); await name.click()
    wv = await web.input_value()
    ok("t805 a web address typed without https:// gets it", wv == 'https://synthetic-vendor.test', wv)
    await web.fill('examplemed'); await name.click()
    await pg.locator('dialog[open] button').filter(has_text='Save').last.click(); await pg.wait_for_timeout(800); s3 = await pg.evaluate(STATE)
    ok("t805 Save shows every problem under its field at once (no browser bubble) and goes to the first", s3 and s3['invalid'] == ['Vendor name', 'Website'] and s3['msgs'] == ['Enter the vendor name.', 'Enter a web address, for example https://vendor.com.'] and (s3['active'] or '').startswith('Vendor name'), s3)

    # ── Entering data: Use on an item ──
    await go(pg, '#inventory')
    await pg.locator('.kura-main tbody tr').filter(has_text='Sterile gauze').first.click(); await pg.wait_for_timeout(900)
    await pg.locator('dialog[open] button').filter(has_text='Use').first.click(); await pg.wait_for_timeout(900)
    q = pg.get_by_label('Quantity'); ref = pg.get_by_label('Reference / case / order')
    await q.fill('-3'); await ref.click(); s4 = await pg.evaluate(STATE)
    ok("t805 a quantity below 0 is flagged as it's left", s4['msgs'] == ['Enter a quantity above 0.'], s4)
    await q.fill('0'); await pg.locator('dialog[open] button').filter(has_text='Save movement').click(); await pg.wait_for_timeout(900); s5 = await pg.evaluate(STATE)
    ok("t805 a quantity of 0 is stopped at Save under the field, the same rule Kura's engine applies, with nothing recorded", s5 and s5['invalid'] == ['Quantity'] and s5['msgs'] == ['Enter a quantity above 0.'], s5)
    await q.fill(''); await q.focus(); p1 = await pg.evaluate(PASTE, '6 packs')
    ok("t805 a quantity pasted with its unit keeps the number and picks that unit", p1 == {'value': '6', 'unit': 'pack', 'taken': True}, p1)
    await q.fill(''); await q.focus(); p2 = await pg.evaluate(PASTE, '1,250')
    ok("t805 a pasted thousands separator is dropped", p2['value'] == '1250', p2)
    await q.fill(''); await q.focus(); p3 = await pg.evaluate(PASTE, '6 crates')
    ok("t805 a unit this item isn't counted in isn't guessed (the paste is left to the browser)", not p3['taken'], p3)
    ok("t805 no page errors", not errs, errs[:3])
    await ctx.close()

    # ── iPhone: keypads and a dropped file ──
    ctx, pg, errs = await k805(br, 'iphone', '#inventory')
    page = await pg.evaluate(DRAG, ['.kura-main', 'notes.txt', 'text/plain', 'synthetic note', 'file'])
    ok("t805 iPhone: a dropped file doesn't leave Kura", page['over'] and page['drop'], page)
    ok("t805 iPhone: no page errors", not errs, errs[:3])
    await ctx.close()

    # ── Dark: the drop label and the message under a field stay readable ──
    ctx, pg, errs = await k805(br, 'mac', '#inventory', theme='dark')
    await pg.locator('.kura-main button').filter(has_text='Import CSV').first.click(); await pg.wait_for_timeout(800)
    cr = await pg.evaluate(CR)
    ok("t805 dark: the drop label reads at 4.5:1 or more on its accent", cr >= 4.5, cr)
    ok("t805 dark: no page errors", not errs, errs[:3])
    await ctx.close()
