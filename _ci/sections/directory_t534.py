"""n534 · Directory against the HIG: Images, Inclusion."""
from core import *
from helpers import *

U534 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'

# a photo of 1-px black and white stripes, made in the page: shrunk well it turns an even grey, shrunk badly it bands
STRIPES = """async ([id, w, h])=>{
  const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d');
  g.fillStyle='#fff'; g.fillRect(0,0,w,h); g.fillStyle='#000'; for(let x=0;x<w;x+=2) g.fillRect(x,0,1,h);
  const blob=await new Promise(r=>c.toBlob(r,'image/png')); pvxN505Photo(new File([blob],'p.png',{type:'image/png'}),id); return true }"""
KEPT = """async (id)=>{ const d=JSON.parse(localStorage.getItem('dir_photos')||'{}')[id]; if(!d) return null;
  const im=new Image(); await new Promise(r=>{im.onload=r; im.src=d});
  const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const g=c.getContext('2d'); g.drawImage(im,0,0);
  const px=g.getImageData(0,0,c.width,c.height).data; let n=0,s=0,s2=0;
  for(let i=0;i<px.length;i+=4){ const v=px[i]; s+=v; s2+=v*v; n++; }
  const m=s/n; return [im.naturalWidth, im.naturalHeight, Math.round(Math.sqrt(Math.max(0,s2/n-m*m))*10)/10] }"""
AV = "(id)=>{ const a=document.querySelector('.emp-card[data-id=\"'+id+'\"] .emp-avatar'); return a?a.innerText.trim():null }"


async def dir534(br, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=U534, vp=vp)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


async def photo(pg, pid, w, h):
    await pg.evaluate("window.__n534t=document.body.innerText.split('Photo updated').length")
    await pg.evaluate(STRIPES, [pid, w, h])
    await until(pg, "document.body.innerText.split('Photo updated').length>window.__n534t", 8000); await pg.wait_for_timeout(400)
    return await pg.evaluate(KEPT, pid)


@section(id='t534', title='n534 · Directory: a photo is kept as the square its circle shows, sharp at 3× and shrunk without banding; a HEIC photo the browser can’t open says so; initials follow a changed name and are whole characters; accented names are filed under their letter and other scripts under #',
         apps=['directory'], topics=['images', 'inclusion'], engines=('chromium', 'webkit'))
async def s_t534(br):
    ctx, pg, errs = await dir534(br)
    pid = await pg.evaluate("EMPLOYEES.find(e=>e.name==='Heather Galano').id")
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(400)

    # Images
    k = await photo(pg, pid, 900, 2400)
    ok('a tall photo is kept as a square, 256–512 px a side (it kept 192 px across, under the 228 a 76-pt circle needs at 3×)', k and k[0] == k[1] and 256 <= k[0] <= 512, k)
    k = await photo(pg, pid, 3000, 900)
    ok('a wide photo too (it kept 154 px high)', k and k[0] == k[1] and 256 <= k[0] <= 512, k)
    k = await photo(pg, pid, 2400, 1600)
    ok('fine detail is averaged, not banded: 1-px stripes become an even grey (spread under 3; Safari kept 73)', k and k[2] < 3, k)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("(id)=>{ const i=document.querySelector('.emp-card[data-id=\"'+id+'\"] .emp-avatar img'); return i?[i.naturalWidth, i.getBoundingClientRect().width]:null }", pid)
    ok('the card’s circle has at least 3 pixels for each point it’s drawn at', r and r[0] >= 3 * r[1], r)
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(300)
    await pg.evaluate("(id)=>pvxN505Photo(new File([new Uint8Array([0,0,0,24,102,116,121,112,104,101,105,99])],'IMG_0001.HEIC',{type:'image/heic'}),id)", pid)
    await until(pg, "document.body.innerText.includes('HEIC') || document.body.innerText.includes('couldn’t be read')", 6000)
    msg = await pg.evaluate("document.body.innerText")
    ok('a HEIC photo the browser can’t open says so and what to do', 'This browser can’t open HEIC photos. Choose a JPEG or PNG, or add the photo in Safari.' in msg, None)

    # Inclusion: initials follow the name
    kid = await pg.evaluate("EMPLOYEES.find(e=>e.name==='Kelley Harpin').id")
    f = pg.locator(f'.emp-card[data-id="{kid}"] input[data-field=name]')
    await f.fill('Kelley Okafor'); await f.press('Enter'); await pg.wait_for_timeout(300)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(500)
    ok('a person whose name changed shows the new initials on their card (Kelley Okafor showed KH)', await pg.evaluate(AV, kid) == 'KO', await pg.evaluate(AV, kid))
    await pg.evaluate(f"openDrawer({kid})"); await pg.wait_for_timeout(900)
    d = await pg.evaluate("document.querySelector('#drawer .drawer-avatar').innerText.trim()")
    ok('… in their profile', d == 'KO', d)
    await pg.evaluate("closeDrawer()"); await pg.evaluate("setView('org')"); await pg.wait_for_timeout(900)
    o = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('#orgView .oc-card')].find(c=>/Okafor/.test(c.textContent)); return c?(c.querySelector('.oc-initials')||{}).textContent:null})()")
    ok('… and on the Organization chart', o == 'KO', o)
    await pg.evaluate("setView('dir')"); await pg.wait_for_timeout(500)
    vk = await pg.evaluate("(()=>{const e=EMPLOYEES.find(e=>e.name==='Amanda Van Kuren'); return e?document.querySelector('.emp-card[data-id=\"'+e.id+'\"] .emp-avatar').innerText.trim():null})()")
    ok('initials someone chose are kept while the name still fits them (Amanda Van Kuren stays AK)', vk == 'AK', vk)

    # new people, names from other languages
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(300)
    for fn, ln in [('Ángela', 'Núñez'), ('Óscar', 'de la Peña'), ('李', '明'), ('Émile', 'Lévesque')]:
        await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(250)
        await pg.fill('#f-firstName', fn); await pg.fill('#f-lastName', ln)
        await pg.evaluate("submitAddContact()"); await pg.wait_for_timeout(500)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(600)
    ini = await pg.evaluate("EMPLOYEES.slice(-4).map(e=>document.querySelector('.emp-card[data-id=\"'+e.id+'\"] .emp-avatar').innerText.trim())")
    ok('a new person’s initials are whole characters: É made of E and an accent stays É', ini[3] == 'ÉL', ini)
    ok('… and the others read as typed (ÁN, ÓD, 李明)', ini[:3] == ['ÁN', 'ÓD', '李明'], ini)
    st = await pg.evaluate("(()=>{const o=document.querySelector('.az-let[data-letter=\"O\"]'), h=document.querySelector('.az-let[data-letter=\"#\"]'); return [o?o.disabled:null, h?h.disabled:null, h?h.getAttribute('aria-label'):null, h?h.title:null]})()")
    ok('Óscar is filed under O: the A–Z index’s O is on (it stayed dimmed)', st[0] is False, st)
    ok('a name in another script is filed under #, named “Jump to other names”', st[1] is False and st[2] == 'Jump to other names' and st[3] == 'Names that don’t start with A to Z', st)
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.evaluate("document.querySelector('.az-let[data-letter=\"O\"]').click()"); await pg.wait_for_timeout(150)
    j = await pg.evaluate("(()=>{const c=document.querySelector('#empGrid .emp-card.az-flash'); return c?c.querySelector('.emp-name').innerText.trim():null})()")
    ok('… and O takes you to Óscar', j == 'Óscar de la Peña', j)
    await pg.evaluate("window.dispatchEvent(new Event('beforeprint'))"); await pg.wait_for_timeout(500)
    g = await pg.evaluate("[...document.querySelectorAll('.n510-letter th')].map(t=>t.textContent)")
    await pg.evaluate("window.dispatchEvent(new Event('afterprint'))")
    ok('the printout files Á with A and É with E, each letter once (it printed “A Á A”), other scripts under # at the end', len(g) == len(set(g)) and 'Á' not in g and 'O' in g and g[-1] == '#', g)
    ok('no page errors', not errs, errs)
    await ctx.close()
