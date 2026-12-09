"""n530 · Directory against the HIG: App Shortcuts, Notifications, Status bars."""
import json
from core import *
from helpers import *

U530 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
UA = {'mac': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
      'win': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'}
# counts any request to show notifications or badges, whatever the page does
SPY = """(()=>{ window.__n530n=0; try{ if(window.Notification){ const r=Notification.requestPermission; Notification.requestPermission=function(){ window.__n530n++; return r?r.apply(this,arguments):Promise.resolve('default'); }; } }catch(e){}
  try{ navigator.setAppBadge=function(){ window.__n530n++; return Promise.resolve(); }; }catch(e){} })();"""


async def dir530(br, vp=(1440, 900), touch=False, dark=True, mode=None, ua=None, tp=None):
    ctx, pg, errs = await new_page(br, user=U530, vp=vp, dark=dark, touch=touch)
    pre = SPY
    if mode: pre += "window.__pvxDisplayMode=%s;" % json.dumps(mode)
    if ua: pre += "Object.defineProperty(navigator,'userAgent',{get:()=>%s});" % json.dumps(ua)
    if tp is not None: pre += "Object.defineProperty(navigator,'maxTouchPoints',{get:()=>%d});" % tp
    await ctx.add_init_script(pre); await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20 && window.pvxN530", 8000); await pg.wait_for_timeout(700)
    return ctx, pg, errs

CARD = """()=>{const o=document.getElementById('shortcutsOverlay'); const h=o.querySelector('.n530-ic-h'); const l=o.querySelector('.n530-ic');
  return [o.classList.contains('show'), h?h.textContent:null, (o.querySelector('.n530-how')||{}).textContent||null,
          l?[...l.querySelectorAll('li b')].map(b=>b.textContent):null, l?l.getAttribute('aria-labelledby'):null,
          h?h.getAttribute('role')+':'+h.getAttribute('aria-level'):null]}"""


async def open_three(pg):
    out = []
    for i in range(3):
        await pg.fill('#searchInput', 'galano'); await pg.wait_for_timeout(300)
        pid = await pg.evaluate("(()=>{const c=[...document.querySelectorAll('#empGrid .emp-card')].find(c=>c.getClientRects().length); return c?+c.dataset.id:null})()")
        await pg.evaluate(f"openDrawer({pid})"); await pg.wait_for_timeout(1500)
        out.append(await pg.evaluate("document.body.innerText.includes('Tip: ')"))
        await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(300)
    return out


@section(id='t530', title='n530 · Directory: the shortcuts on its icon are listed in Keyboard shortcuts and named in one tip, only where they exist; the installed app opens in the top bar’s colour; no notifications or badges',
         apps=['directory'], topics=['app-shortcuts', 'notifications', 'status-bars'], engines=('chromium', 'webkit'))
async def s_t530(br):
    man = json.load(open(os.path.join(os.environ['PVX_SITE'], 'directory', 'manifest.webmanifest'), encoding='utf-8'))
    names = [s['name'] for s in man['shortcuts']]

    # an installed Directory on a Mac
    ctx, pg, errs = await dir530(br, mode='standalone', ua=UA['mac'], tp=0)
    await pg.keyboard.press('?'); await pg.wait_for_timeout(500)
    c = await pg.evaluate(CARD)
    ok('installed on a Mac, Keyboard shortcuts (?) ends with “From Directory’s icon”, a heading like the card’s others', c[0] and c[1] == 'From Directory’s icon' and c[5] == 'heading:3', c)
    ok('… says how to reach them on this computer', c[2] == 'Right-click Directory in the Dock, or open the File menu.', c[2])
    ok('… lists the icon’s shortcuts in the manifest’s order, as a list named by its heading', c[3] == names and c[4] == 'n530IcH', [c[3], names])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
    ok('opening the card again lists them once', await pg.evaluate("document.querySelectorAll('#shortcutsOverlay .n530-ic').length") == 1, None)
    await pg.evaluate("toggleShortcuts(false)"); await pg.wait_for_timeout(200)
    t = await open_three(pg)
    ok('after the third person opened from a search, one tip names them; not before', t == [False, False, True], t)
    msg = await pg.evaluate("[...document.querySelectorAll('[role=status],[role=alert],.toast,#toast')].map(e=>e.innerText).join(' | ')")
    ok('… “Tip: Right-click Directory in the Dock for Find a person, Favorites, Doctors and Organization.”', 'Tip: Right-click Directory in the Dock for Find a person, Favorites, Doctors and Organization.' in msg, msg[:300])
    await pg.wait_for_timeout(6000)
    t2 = await open_three(pg)
    ok('… and never again on that computer', t2 == [False, False, False] and await pg.evaluate("localStorage.getItem('dir:tip-sc')") == 'shown', t2)
    ok('no page errors (installed Mac)', not errs, errs)
    await ctx.close()

    # Windows: its own words
    ctx, pg, errs = await dir530(br, mode='standalone', ua=UA['win'], tp=0)
    await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
    c = await pg.evaluate(CARD)
    ok('installed on Windows it says the taskbar', c[2] == 'Right-click Directory in the taskbar.', c[2])
    await ctx.close()

    # a browser tab: the icon is the browser's
    ctx, pg, errs = await dir530(br, mode='browser', ua=UA['mac'], tp=0)
    await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
    c = await pg.evaluate(CARD)
    ok('in a browser tab nothing about the icon is listed', c[0] and c[1] is None, c)
    await pg.evaluate("toggleShortcuts(false)")
    t = await open_three(pg)
    ok('… and no tip', t == [False, False, False], t)
    await ctx.close()

    # iPad from the Home Screen: no web-app shortcuts there
    ctx, pg, errs = await dir530(br, vp=(1024, 1366), touch=True, mode='standalone', ua=UA['mac'], tp=5)
    await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
    c = await pg.evaluate(CARD)
    ok('on an iPad, even from the Home Screen, nothing is listed', c[1] is None, c)
    ok('no page errors (iPad)', not errs, errs)
    await ctx.close()

    # Status bars: the installed app opens in the top bar's colour, and the bar follows dark and light
    ctx, pg, errs = await dir530(br)
    tc = await pg.evaluate("document.querySelector('meta[name=theme-color]').content")
    ok('the manifest’s theme colour is the top bar’s (#0D1730), so an installed Directory opens in one colour (it was #0A1222)', man.get('theme_color') == '#0D1730' and tc == '#0D1730', [man.get('theme_color'), tc])
    bar = await pg.evaluate("getComputedStyle(document.querySelector('.topnav')).backgroundColor")
    ok('… the colour the dark top bar is drawn in', bar in ('rgb(13, 23, 48)',), bar)
    await pg.evaluate("toggleDark()"); await pg.wait_for_timeout(300)
    ok('in light the status bar takes the light top bar’s white', await pg.evaluate("document.querySelector('meta[name=theme-color]').content") == '#FFFFFF', None)
    # Notifications: none asked for, no badges
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(400)
    ok('Directory never asks to send notifications and sets no app badge', await pg.evaluate("window.__n530n") == 0, None)
    ok('no page errors', not errs, errs)
    await ctx.close()
