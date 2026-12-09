"""n509 · Directory against the HIG: Offering help, Onboarding, Playing audio."""
from core import *
from helpers import *

U509 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
OPEN509 = "[document.getElementById('drawer').classList.contains('open'),document.getElementById('drawerOverlay').classList.contains('open')]"
TIPS509 = "(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length).map(e=>e.getAttribute('title')).filter(Boolean)"


async def dir509(br, init=None, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=U509, vp=vp, dark=True)
    await ctx.add_init_script(PINJS)
    if init:
        await ctx.add_init_script(init)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t509', title='n509 · Directory: tooltips that say what a control does, help you can find, and a closed profile that stays closed',
         apps=['directory'], topics=['help', 'onboarding', 'audio'], engines=('chromium', 'webkit'))
async def s_t509(br):
    WIN = "Object.defineProperty(Navigator.prototype,'platform',{get:()=>'Win32',configurable:true});Object.defineProperty(Navigator.prototype,'userAgent',{get:()=>'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',configurable:true})"
    ctx, pg, errs = await dir509(br, init=WIN)
    html = await pg.content()
    ok('no sound: Directory plays none (no audio element, Audio or AudioContext)', not any(x in html for x in ('<audio', 'new Audio(', 'AudioContext')), '')
    ok('no onboarding flow, tour or permission request on first open: the list is the first screen', await pg.evaluate("!document.querySelector('[class*=onboard],[class*=tour],[id*=welcome]')") and 'requestPermission' not in html, '')
    # ── tooltips ──
    STAR = '.emp-card[data-id="3"] .star-btn >> visible=true'
    s0 = await pg.locator(STAR).first.get_attribute('title')
    await pg.locator(STAR).first.click(); await pg.wait_for_timeout(300)
    s1 = await pg.locator(STAR).first.get_attribute('title')
    await pg.locator(STAR).first.click(); await pg.wait_for_timeout(300)
    ok('a card’s star says what it will do: “Add to favorites”, then “Remove from favorites” (it said “Remove favorite”)', [s0, s1] == ['Add to favorites', 'Remove from favorites'], [s0, s1])
    await pg.evaluate("openDrawer(3)"); await pg.wait_for_timeout(500)
    d = await pg.evaluate("(()=>{const q=s=>document.querySelector('#drawer '+s);return {close:q('.drawer-close').title,fav:q('[onclick^=\"toggleFav\"]').title,share:q('[onclick^=\"openShare\"]').title,report:q('[onclick^=\"openReport\"]').title,chip:(q('.person-chip')||{}).title}})()")
    ok('the profile’s tooltips say what each does: Close (Esc), Add to favorites, a link or QR code, telling the owner (they said “Favorite”, “Share profile”, “Report a problem”, and Close had none)',
       d['close'] == 'Close (Esc)' and d['fav'] == 'Add to favorites' and d['share'] == 'Send a link or QR code that opens this profile' and d['report'] == 'Tell the directory owner what’s wrong', d)
    ok('a reporting chip says it opens the profile, then the role (it showed only the role)', (d['chip'] or '').startswith('Open profile · '), d['chip'])
    await pg.click('#drawer [onclick^="toggleFav"]'); await pg.wait_for_timeout(300)
    f2 = await pg.evaluate("[document.querySelector('#drawer [onclick^=\"toggleFav\"]').title,document.querySelector('#drawer [onclick^=\"toggleFav\"]').getAttribute('aria-label')]")
    ok('the profile’s star follows its state: its tooltip says “Remove from favorites” (n528: its name stays “Favorite <name>”, and VoiceOver hears it pressed)', f2[0] == 'Remove from favorites' and (f2[1] or '').startswith('Favorite '), f2)
    st = await pg.evaluate("(()=>{const b=document.querySelector('#drawer [onclick^=toggleFav]');const r=b.getBoundingClientRect();const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {fill:b.querySelector('svg').getAttribute('fill'),pressed:b.getAttribute('aria-pressed'),reach:b.contains(h)}})()")
    ok('the profile’s star fills when starred (it stayed empty until the profile was reopened)', st['fill'] == 'currentColor' and st['pressed'] == 'true', st)
    ok('the message (“… added to favorites”) sits above the profile’s buttons and doesn’t cover the star (it did, for 4 s, at every size)', st['reach'], st)
    await pg.click('#drawer [onclick^="toggleFav"]'); await pg.wait_for_timeout(200)
    alltips = await pg.evaluate(TIPS509, '#drawer [title], #empGrid [title]')
    # ── a closed profile stays closed ──
    await pg.evaluate("closeDrawer()"); await pg.wait_for_timeout(400)
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(500)
    org = await pg.evaluate("[...document.querySelectorAll('.oc-controls button')].map(b=>b.title)")
    ok('the chart’s controls say what they do: smaller, larger, fit, full size, list (zoom had no tooltip)', org[:4] == ['Make the chart smaller', 'Make the chart larger', 'Fit the whole chart in the window', 'Show the chart at full size'] and org[4].startswith('Show the'), org)
    alltips += await pg.evaluate(TIPS509, '#orgView [title]')
    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(500)
    ok('back from Organization, the profile that was closed stays closed (it reopened by itself)', await pg.evaluate(OPEN509) == [False, False], await pg.evaluate(OPEN509))
    STAR2 = '.emp-card[data-id="4"] .star-btn >> visible=true'
    await pg.locator(STAR2).first.click(); await pg.wait_for_timeout(400)
    ok('starring a card after closing a profile doesn’t reopen it either', await pg.evaluate(OPEN509) == [False, False], await pg.evaluate(OPEN509))
    await pg.locator(STAR2).first.click(); await pg.wait_for_timeout(300)
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(400)
    rm = await pg.evaluate("document.querySelector('.card-delete-btn').title")
    ok('Remove says what happens: “Take off the directory (you can undo it)” (it said “Remove”)', rm == 'Take off the directory (you can undo it)', rm)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(300)
    bad = [t for t in set(alltips + [rm]) if len(t) > 75 or t.endswith('.')]
    ok('every tooltip checked is 75 characters or fewer, with no ending period', not bad, bad)
    # ── help you can find ──
    await pg.fill('#searchInput', 'zzzz'); await pg.wait_for_timeout(400)
    ok('an ordinary search with no match doesn’t offer help', await pg.evaluate("!document.querySelector('.n509-help')"), '')
    for word in ('help', 'Keyboard shortcuts'):
        await pg.fill('#searchInput', word); await pg.wait_for_timeout(400)
        h = await pg.evaluate("(document.querySelector('.n509-help')||{}).innerText||''")
        ok(f'searching “{word}” offers Keyboard shortcuts and says ? opens them anytime (it said “No one matches”)', 'Keyboard shortcuts' in h and 'press ?' in h, h)
    await pg.click('.n509-help-b'); await pg.wait_for_timeout(400)
    k = await pg.evaluate("[document.getElementById('shortcutsOverlay').classList.contains('show'), [...document.querySelectorAll('#shortcutsOverlay .kbd-row')].map(r=>r.textContent).join(' | ')]")
    ok('it opens the shortcuts card', k[0], k)
    ok('off a Mac the card shows Ctrl and Enter, never ⌘; search is one row; Esc or Ctrl+. closes', 'Ctrl' in k[1] and '⌘' not in k[1] and 'Enter' in k[1] and k[1].count('Search people') == 1 and 'Return' not in k[1] and 'Close the profile or window' in k[1], k[1])
    await pg.keyboard.press('Escape')
    ok('no page errors', not errs, errs)
    await ctx.close()
    ctx, pg, errs = await dir509(br, init="Object.defineProperty(Navigator.prototype,'platform',{get:()=>'MacIntel',configurable:true})")
    await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('?'); await pg.wait_for_timeout(400)
    m = await pg.evaluate("[...document.querySelectorAll('#shortcutsOverlay .kbd-row')].map(r=>r.textContent).join(' | ')")
    ok('on a Mac the card shows ⌘ and Return', '⌘' in m and 'Return' in m and 'Ctrl' not in m, m)
    ok('no page errors (Mac)', not errs, errs)
    await ctx.close()
