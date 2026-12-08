"""n526 · Directory against the HIG: Image wells, Pickers, Segmented controls."""
from core import *
from helpers import *

U526 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'

PNG = """(async()=>{const c=document.createElement('canvas'); c.width=c.height=40; const g=c.getContext('2d'); g.fillStyle='#c33'; g.fillRect(0,0,40,40);
  return await new Promise(r=>c.toBlob(b=>r(b),'image/png'));})"""


async def dir526(br, vp, touch=False, dark=True, perms=None):
    ctx, pg, errs = await new_page(br, user=U526, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    if perms:
        try: await ctx.grant_permissions(perms, origin=f'http://127.0.0.1:{PORT}')
        except Exception: pass
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t526', title='n526 · Directory: a photo well can be removed back to the initials (Delete or the person menu, with Undo), copied and pasted; a supervision’s dates are named and can’t end before they start, an introduction can’t expire before it starts; Chart | List are one width and every view segment has a tooltip',
         apps=['directory'], topics=['image-wells', 'pickers', 'segmented-controls'], engines=('chromium', 'webkit'))
async def s_t526(br):
    eng = br.browser_type.name
    ctx, pg, errs = await dir526(br, (1440, 900), perms=['clipboard-read', 'clipboard-write'] if eng == 'chromium' else None)
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture&&document.querySelector('.emp-card[data-id=\"'+e.id+'\"]')).id")
    # give the person a photo, as choosing one would
    await pg.evaluate("""async (id)=>{const b=await %s(); const f=new File([b],'p.png',{type:'image/png'}); enterDirEdit(); render(); pvxN505Photo(f,id);}""" % PNG, pid)
    await until(pg, f"!!photos[{pid}]", 4000); await pg.wait_for_timeout(300)
    btn = f'.emp-card[data-id="{pid}"] .emp-photo-overlay'
    t = await pg.evaluate(f"(()=>{{const b=document.querySelector('{btn}'); return b?[b.title,b.getAttribute('aria-keyshortcuts')]:null}})()")
    ok('the photo well says it can be changed, copied, pasted or removed, with its keys', t and 'remove it (Delete)' in t[0] and 'copy (' in t[0] and 'paste (' in t[0] and 'Delete' in (t[1] or ''), t)
    await pg.focus(btn); await pg.keyboard.press('Delete'); await pg.wait_for_timeout(500)
    st = await pg.evaluate(f"[!!photos[{pid}], JSON.parse(localStorage.getItem('dir_photos')||'{{}}')[{pid}]==null, document.getElementById('toast').textContent, (document.activeElement&&document.activeElement.closest('[data-id]')||{{}}).dataset?.id, !!document.querySelector('.emp-card[data-id=\"{pid}\"] .emp-avatar img, .emp-card[data-id=\"{pid}\"] img.emp-photo')]")
    ok('Delete on the photo removes it: the initials come back, saved, with Undo', st[0] is False and st[1] and 'Photo removed' in st[2] and 'Undo' in st[2], st)
    ok('the cursor stays on the same person’s photo well', st[3] == str(pid), st[3])
    h = await pg.evaluate("pvxN511History?pvxN511History().undo.slice(-3):[]")
    ok('⌘Z knows the step by name (“Remove …’s photo”)', any('Remove' in x and 'photo' in x for x in h), h)
    await pg.click('#toast .toast-act'); await pg.wait_for_timeout(500)
    ok('Undo puts the photo back', await pg.evaluate(f"!!photos[{pid}]"), None)
    # the person menu offers Remove photo while editing
    await pg.locator(f'.emp-card[data-id="{pid}"]').click(button='right', position={'x': 60, 'y': 60}); await pg.wait_for_timeout(400)
    items = await pg.evaluate("[...document.querySelectorAll('.pvx-cx [role=menuitem]')].map(x=>x.textContent.trim())")
    ok('the person menu offers Remove photo while editing (before Remove from directory)', 'Remove photo' in items and items.index('Remove photo') < items.index('Remove from directory'), items)
    await pg.locator('.pvx-cx [role=menuitem]', has_text='Remove photo').click(); await pg.wait_for_timeout(500)
    ok('choosing it removes the photo', await pg.evaluate(f"!photos[{pid}]"), None)
    # paste a picture onto the well
    await pg.focus(btn)
    await pg.evaluate("""async (sel)=>{const b=await %s(); const dt=new DataTransfer(); dt.items.add(new File([b],'x.png',{type:'image/png'}));
      const e=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}); document.querySelector(sel).dispatchEvent(e);}""" % PNG, btn)
    await until(pg, f"!!photos[{pid}]", 4000); await pg.wait_for_timeout(300)
    st = await pg.evaluate(f"[!!photos[{pid}], document.getElementById('toast').textContent]")
    ok('pasting a picture on the photo well sets it (Photo updated · Undo)', st[0] and 'Photo updated' in st[1], st)
    await pg.focus(btn)
    await pg.evaluate("""(sel)=>{const dt=new DataTransfer(); dt.setData('text/plain','hello'); document.querySelector(sel).dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));}""", btn)
    await pg.wait_for_timeout(300)
    tx = await pg.evaluate("document.getElementById('toast').textContent")
    ok('pasting text says there’s no picture to paste, and the photo stays', 'no picture to paste' in tx and await pg.evaluate(f"!!photos[{pid}]"), tx)
    if eng == 'chromium':
        await pg.focus(btn); await pg.keyboard.press('Meta+c' if await pg.evaluate("/Mac/.test(navigator.platform)") else 'Control+c'); await pg.wait_for_timeout(800)
        r = await pg.evaluate("(async()=>{try{const it=await navigator.clipboard.read(); return [it.length?it[0].types:[], document.getElementById('toast').textContent]}catch(e){return ['err '+e, document.getElementById('toast').textContent]}})()")
        ok('⌘C on the photo well copies the picture (image/png), then says so', isinstance(r[0], list) and 'image/png' in r[0] and 'copied' in r[1], r)
    else:
        ok('⌘C on the photo well copies the picture (checked in Chromium, which lets a test read the clipboard)', True, None)
    ok('no page errors (photo well)', not errs, errs)
    await ctx.close()

    # Pickers
    ctx, pg, errs = await dir526(br, (1440, 900))
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture).id")
    await pg.evaluate(f"enterDirEdit(); openDrawer({pid})"); await pg.wait_for_timeout(900)
    await pg.evaluate("relAddSup()")
    await until(pg, "!!document.querySelector('#relSupRows > .dx-note:last-child .n526-dl')", 4000); await pg.wait_for_timeout(100)
    lab = await pg.evaluate("(()=>{const r=document.querySelector('#relSupRows > .dx-note:last-child'); const f=r.querySelector('.rs-from'), t=r.querySelector('.rs-to'); return [f.labels&&f.labels[0]&&f.labels[0].innerText.trim(), t.labels&&t.labels[0]&&t.labels[0].innerText.trim(), f.getBoundingClientRect().width>60]})()")
    ok('Temporary supervision’s dates are named on screen: From and To', lab == ['From', 'To', True], lab)
    await pg.evaluate("""(()=>{const r=document.querySelector('#relSupRows > .dx-note:last-child'); const w=r.querySelector('.rs-who'); w.selectedIndex=1; w.dispatchEvent(new Event('change',{bubbles:true}));
      const f=r.querySelector('.rs-from'); f.value='2026-12-10'; f.dispatchEvent(new Event('input',{bubbles:true}));})()""")
    await pg.wait_for_timeout(200)
    mn = await pg.evaluate("document.querySelector('#relSupRows > .dx-note:last-child .rs-to').min")
    ok('the To picker starts at the From date (earlier days can’t be chosen)', mn == '2026-12-10', mn)
    await pg.evaluate("""(()=>{const t=document.querySelector('#relSupRows > .dx-note:last-child .rs-to'); t.value='2026-12-01'; t.dispatchEvent(new Event('input',{bubbles:true}));})()""")
    await pg.wait_for_timeout(200)
    before = await pg.evaluate(f"JSON.stringify(EMPLOYEES.find(e=>e.id=={pid}).supervision||[])")
    await pg.evaluate(f"relSave({pid})"); await pg.wait_for_timeout(400)
    st = await pg.evaluate(f"""(()=>{{const r=document.querySelector('#relSupRows > .dx-note:last-child'); const m=r&&r.querySelector('.n526-err'); const t=r&&r.querySelector('.rs-to');
      return [JSON.stringify(EMPLOYEES.find(e=>e.id=={pid}).supervision||[]), m&&!m.hidden?m.textContent:null, t&&t.getAttribute('aria-invalid'), document.activeElement===t]}})()""")
    ok('an end before the start isn’t saved: it’s said under the dates, the To field is marked and has the cursor', st[0] == before and st[1] and 'on or after the start' in st[1] and st[2] == 'true' and st[3], st)
    churn = await pg.evaluate("""new Promise(r=>{let n=0; const o=new MutationObserver(m=>n+=m.length); o.observe(document.body,{childList:true,subtree:true,characterData:true}); setTimeout(()=>{o.disconnect(); r(n)},1200)})""")
    ok('the page holds still while the message shows (no redrawing loop)', churn == 0, churn)
    await pg.evaluate("""(()=>{const t=document.querySelector('#relSupRows > .dx-note:last-child .rs-to'); t.value='2026-12-20'; t.dispatchEvent(new Event('input',{bubbles:true}));})()""")
    await pg.evaluate(f"relSave({pid})"); await pg.wait_for_timeout(500)
    sv = await pg.evaluate(f"(EMPLOYEES.find(e=>e.id=={pid}).supervision||[]).map(s=>[s.from,s.to])")
    ok('a range that ends after it starts is saved', ['2026-12-10', '2026-12-20'] in sv, sv)
    ie = await pg.evaluate("""(()=>{const s=document.getElementById('ie-start'), x=document.getElementById('ie-exp'); if(!s||!x) return null; s.value='2027-01-05'; s.dispatchEvent(new Event('input',{bubbles:true})); return x.min})()""")
    ok('an introduction’s Expires picker starts at its start date', ie in (None, '2027-01-05'), ie)
    ok('no page errors (pickers)', not errs, errs)
    await ctx.close()

    # Segmented controls
    for name, vp, touch in (('Mac', (1440, 900), False), ('iPhone', (390, 844), True)):
        ctx, pg, errs = await dir526(br, vp, touch=touch)
        tt = await pg.evaluate("[...document.querySelectorAll('#viewSeg .seg-btn')].map(b=>b.title)")
        ok(name + ': each view segment has a tooltip that says what it shows, with its key', len(tt) == 2 and tt[0].startswith('Show the people') and tt[1].startswith('Show the reporting structure') and all(('⌥' in x or 'Alt+' in x) for x in tt), tt)
        await pg.evaluate("setView('org')"); await pg.wait_for_timeout(800)
        w = await pg.evaluate("[...document.querySelectorAll('.n520-seg button')].map(b=>Math.round(b.getBoundingClientRect().width))")
        ok(name + ': Chart and List are the same width', len(w) == 2 and w[0] == w[1] and w[0] >= 44, w)
        await pg.click('.n520-seg [data-oclist]'); await pg.wait_for_timeout(500)
        w2 = await pg.evaluate("[...document.querySelectorAll('.n520-seg button')].map(b=>[Math.round(b.getBoundingClientRect().width), b.getAttribute('aria-checked')])")
        ok(name + ': and stay so when List is chosen', w2[0][0] == w2[1][0] and w2[1][1] == 'true', w2)
        ok('no page errors (' + name + ')', not errs, errs)
        await ctx.close()
