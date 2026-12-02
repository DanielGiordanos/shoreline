"""n506 · Directory against the HIG: Feedback, File management, Going full screen."""
from core import *
from helpers import *

U506 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
TOAST506 = "(()=>{const t=document.getElementById('toast');return {text:(t.querySelector('.toast-msg')||t).textContent.trim(),role:t.getAttribute('role'),show:t.classList.contains('show'),undo:[...t.querySelectorAll('button')].some(b=>b.textContent.trim()==='Undo')}})()"
FULL506 = "window.__set506=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='dir_employees')throw new DOMException('full','QuotaExceededError');return window.__set506.apply(this,arguments)};0"


async def dir506(br, vp=(1440, 900), dark=True, touch=False):
    ctx, pg, errs = await new_page(br, user=U506, vp=vp, dark=dark, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(700)
    return ctx, pg, errs


@section(id='t506', title='n506 · Directory: “saved” says where, a save that fails says so, Remove doesn’t ask before an action that has Undo',
         apps=['directory'], topics=['feedback', 'file-management', 'full-screen'], engines=('chromium', 'webkit'))
async def s_t506(br):
    ctx, pg, errs = await dir506(br)
    dialogs = []
    pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.accept())))
    # ── Feedback and File management: where the changes are ──
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(600)
    b = await pg.evaluate("({banner:document.querySelector('#editBanner .n504-banner').textContent.trim(),shown:document.getElementById('editBanner').getBoundingClientRect().height>0,publish:(()=>{const p=document.querySelector('.pv-connect');return p?getComputedStyle(p).display:'gone'})()})")
    ok('editing: the banner says changes are saved as they’re made (it said “Save when you’re done”)', b['shown'] and 'saved as you make them' in b['banner'] and 'Save when' not in b['banner'], b)
    ok('editing: the banner says the changes stay on this computer, which is true while the publish bar is hidden', 'on this computer only' in b['banner'] and b['publish'] in ('none', 'gone'), b)
    ids = await pg.evaluate("[...document.querySelectorAll('#empGrid .emp-card')].slice(0,3).map(c=>+c.dataset.id)")
    sel = f'#empGrid .emp-card[data-id="{ids[0]}"] .edit-field.emp-title'
    await pg.fill(sel, 'Liaison T506'); await pg.press(sel, 'Tab'); await pg.wait_for_timeout(200)
    kept = await pg.evaluate(f"JSON.parse(localStorage.getItem('dir_employees')||'[]').some(e=>e.id==={ids[0]}&&e.title==='Liaison T506')")
    ok('a change is kept the moment the field is left, with nothing to press', kept, kept)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(500)
    t = await pg.evaluate(TOAST506)
    ok('Done editing says the directory is saved on this computer only (it said “Directory saved”)', t['text'].startswith('Directory saved on this computer only') and 'Other people' in t['text'] and t['role'] == 'status', t)

    # ── Feedback: a save the browser refuses ──
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(500)
    await pg.evaluate(FULL506)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(400)
    f = await pg.evaluate("(t)=>({t:eval(t),mode:dirEditMode,btn:document.getElementById('dirEditBtn').innerText.trim(),x:!!document.querySelector('#toast .toast-x')})", TOAST506)
    ok('storage full: Done editing says “Not saved” and why, as an alert that stays, and editing stays on (it stopped half way with no message)', f['t']['role'] == 'alert' and f['t']['text'].startswith('Not saved') and 'storage is full' in f['t']['text'] and f['x'] and f['mode'] and f['btn'] == 'Done editing', f)
    await pg.evaluate("(document.querySelector('#toast .toast-x')||{click(){}}).click();openAddModal()"); await pg.wait_for_timeout(400)
    await pg.fill('#f-firstName', 'Nobody'); await pg.fill('#f-lastName', 'T506'); await pg.evaluate("submitAddContact()"); await pg.wait_for_timeout(400)
    a = await pg.evaluate("(t)=>({t:eval(t),open:document.getElementById('addModalOverlay').classList.contains('show'),added:EMPLOYEES.some(e=>/T506$/.test(e.name)),name:document.getElementById('f-firstName').value})", TOAST506)
    ok('storage full: Add contact says “Not saved”, keeps the form and what was typed, and adds nobody (it did nothing)', a['t']['role'] == 'alert' and a['t']['text'].startswith('Not saved') and a['open'] and not a['added'] and a['name'] == 'Nobody', a)
    await pg.evaluate("Storage.prototype.setItem=window.__set506;(document.querySelector('#toast .toast-x')||{click(){}}).click();submitAddContact()"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("(t)=>({t:eval(t),open:document.getElementById('addModalOverlay').classList.contains('show'),added:EMPLOYEES.some(e=>e.name==='Nobody T506')})", TOAST506)
    ok('once there is room, the same form adds the person', r['added'] and not r['open'] and 'added to the directory' in r['t']['text'], r)

    # ── Feedback: no warning before an action with Undo ──
    nm = await pg.evaluate(f"byId({ids[1]}).name")
    await pg.evaluate(f"document.querySelector('#empGrid .emp-card[data-id=\"{ids[1]}\"] .card-delete-btn').click()"); await pg.wait_for_timeout(500)
    d = await pg.evaluate("(a)=>({t:eval(a[0]),gone:!EMPLOYEES.some(e=>e.id===a[1])})", [TOAST506, ids[1]])
    ok('Remove doesn’t ask first: the person goes and “… removed” offers Undo (a browser box asked, then Undo was offered too)', dialogs == [] and d['gone'] and d['t']['text'] == nm + ' removed' and d['t']['undo'], [dialogs, d])
    await pg.evaluate("[...document.querySelectorAll('#toast button')].find(b=>b.textContent.trim()==='Undo').click()"); await pg.wait_for_timeout(500)
    u = await pg.evaluate(f"({{back:EMPLOYEES.some(e=>e.id==={ids[1]}),card:!!document.querySelector('#empGrid .emp-card[data-id=\"{ids[1]}\"]')}})")
    ok('Undo puts the person back', u['back'] and u['card'], u)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(300)
    ok('no page errors', not errs, errs[:2]); await ctx.close()

    # ── Going full screen: a window that fills a large display ──
    ctx, pg, errs = await dir506(br, vp=(2560, 1440))
    w = await pg.evaluate("(()=>{const c=document.querySelector('.page-content').getBoundingClientRect();return {left:Math.round(c.left),right:Math.round(innerWidth-c.right),w:Math.round(c.width),side:document.documentElement.scrollWidth-innerWidth,own:/requestFullscreen/.test(document.documentElement.innerHTML)}})()")
    ok('a full-screen window: the content stays a centred column, nothing scrolls sideways, and the page has no full-screen mode of its own', abs(w['left'] - w['right']) <= 2 and w['w'] <= 1500 and w['side'] <= 0 and not w['own'], w)
    ok('no page errors (wide)', not errs, errs[:2]); await ctx.close()
