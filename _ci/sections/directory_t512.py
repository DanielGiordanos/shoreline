"""n512 · Directory against the HIG: Charts, Image views, Text views."""
from core import *
from helpers import *

U512 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
PH512 = """(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#c89a72';g.fillRect(0,0,64,64);g.fillStyle='#3a2414';g.beginPath();g.arc(32,26,13,0,7);g.fill();return c.toDataURL('image/jpeg',.8)})()"""


async def dir512(br, vp=(1440, 900), touch=False):
    ctx, pg, errs = await new_page(br, user=U512, vp=vp, dark=True, touch=touch)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t512', title='n512 · Directory: a photo beside its name isn’t read twice; the photo control is a button that says Add photo or Change; biographies keep their lines; writing boxes grow with the text',
         apps=['directory'], topics=['images', 'text', 'charts'], engines=('chromium', 'webkit'))
async def s_t512(br):
    ctx, pg, errs = await dir512(br)
    ok('no charts in Directory (Organization is a diagram with its own outline): nothing to change', await pg.evaluate("!document.querySelector('canvas,[role=img][aria-roledescription*=chart]')"), '')
    await pg.evaluate(f"photos[3]={PH512};photos[1]={PH512};render()"); await pg.wait_for_timeout(400)
    a = await pg.evaluate("[...document.querySelectorAll('.emp-card[data-id=\"3\"] img')].map(i=>i.getAttribute('alt'))")
    ok('a photo on a card is decoration beside the name: alt="" (VoiceOver said “Alexa Marucci, image” and then the name again)', a and all(x == '' for x in a), a)
    await pg.evaluate("openDrawer(1)"); await pg.wait_for_timeout(600)
    a2 = await pg.evaluate("[...document.querySelectorAll('#drawerHero img')].map(i=>i.getAttribute('alt'))")
    ok('the profile’s photo too: the name beside it is read once', a2 and all(x == '' for x in a2), a2)
    sel = await pg.evaluate("[...document.querySelectorAll('#drawer .drawer-section')].map(e=>getComputedStyle(e).userSelect)")
    ok('a profile’s phone, email, extension and biography can be selected and copied', all(x != 'none' for x in sel), sel)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)

    # ── biography keeps its lines ──
    await pg.evaluate("EMPLOYEES.find(e=>e.id===4).bio='First paragraph about the work.\\nSecond line: education.\\n\\nThird paragraph.'")
    await pg.evaluate("openDrawer(4)"); await pg.wait_for_timeout(600)
    bio = await pg.evaluate("(()=>{const b=document.querySelector('#drawer .drawer-bio');return b&&[getComputedStyle(b).whiteSpace,b.innerText.split('\\n').filter(Boolean).length,b.getBoundingClientRect().height]})()")
    ok('a biography typed on several lines shows those lines (they ran together into one paragraph)', bio and bio[0] == 'pre-line' and bio[1] == 3, bio)
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)

    # ── the photo control while editing ──
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(500)
    c3 = await pg.evaluate("(()=>{const b=document.querySelector('.emp-card[data-id=\"3\"] .emp-photo-overlay');return b&&[b.tagName,b.getAttribute('type'),b.getAttribute('aria-label'),b.querySelector('.n512-lab').textContent,parseFloat(getComputedStyle(b.querySelector('.n512-lab')).fontSize)]})()")
    ok('while editing, the photo control is a real button named for what it does: “Change Alexa Marucci’s photo”, its word “Change” at 11 pt (it was a div saying “Upload” at 9 pt)',
       c3 and c3[0] == 'BUTTON' and c3[1] == 'button' and c3[2] == 'Change Alexa Marucci’s photo' and c3[3] == 'Change' and c3[4] >= 11, c3)
    c4 = await pg.evaluate("(()=>{const b=document.querySelector('.emp-card[data-id=\"4\"] .emp-photo-overlay');return b&&[b.getAttribute('aria-label'),b.querySelector('.n512-lab').textContent]})()")
    ok('without a photo it says “Add photo” (“Add a photo of Alexandra Rimkus”)', c4 == ['Add a photo of Alexandra Rimkus', 'Add photo'], c4)
    await pg.evaluate("window.__n512pick=0;document.getElementById('dirPhotoInput').click=function(){window.__n512pick++};0")
    btn = pg.locator('.emp-card[data-id="4"] .emp-photo-overlay >> visible=true').first
    await btn.focus(); await pg.wait_for_timeout(250)
    foc = await pg.evaluate("document.activeElement.getAttribute('aria-label')")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    await pg.keyboard.press('Space'); await pg.wait_for_timeout(200)
    ok('Return and Space on it open the photo picker, as a button does', foc == 'Add a photo of Alexandra Rimkus' and await pg.evaluate("window.__n512pick") == 2, (foc, await pg.evaluate("window.__n512pick")))
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(400)

    # ── writing boxes grow ──
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(400)
    h0 = await pg.evaluate("document.getElementById('f-bio').offsetHeight")
    await pg.fill('#f-bio', '\n'.join('Line %d of a longer biography' % i for i in range(1, 8)))
    g1 = await pg.evaluate("(()=>{const t=document.getElementById('f-bio');return [t.offsetHeight,t.scrollHeight-t.clientHeight]})()")
    ok('Biography grows with what’s typed instead of scrolling inside a three-line box', g1[0] > h0 + 40 and g1[1] <= 2, (h0, g1))
    await pg.fill('#f-bio', '\n'.join('Line %d' % i for i in range(1, 80)))
    g2 = await pg.evaluate("(()=>{const t=document.getElementById('f-bio');return [t.offsetHeight,innerHeight,getComputedStyle(t).overflowY]})()")
    ok('it stops at half the window, then scrolls', g2[0] <= g2[1] * 0.5 + 2 and g2[2] == 'auto', g2)
    await pg.fill('#f-bio', ''); await pg.wait_for_timeout(100)
    g3 = await pg.evaluate("document.getElementById('f-bio').offsetHeight")
    ok('emptied, it goes back to its three lines', abs(g3 - h0) <= 2, (g3, h0))
    await pg.evaluate("closeAddModal(true)"); await pg.wait_for_timeout(300)
    await pg.evaluate("openDrawer(3)"); await pg.wait_for_timeout(500)
    await pg.evaluate("openReport(3)"); await pg.wait_for_timeout(500)
    has = await pg.evaluate("!!document.getElementById('rp-why') && !!document.getElementById('rp-why').offsetParent")
    if has:
        r0 = await pg.evaluate("document.getElementById('rp-why').offsetHeight")
        await pg.fill('#rp-why', 'The number rings out.\nTried twice today.\nThe extension moved with the desk.\nPlease check with IT.\nThanks.')
        r1 = await pg.evaluate("(()=>{const t=document.getElementById('rp-why');return [t.offsetHeight,t.scrollHeight-t.clientHeight]})()")
        ok('a problem report’s explanation grows the same way', r1[0] > r0 + 20 and r1[1] <= 2, (r0, r1))
    else:
        ok('a problem report’s explanation grows the same way', False, 'no #rp-why')
    ok('no errors', not errs, errs)
    await ctx.close()
