"""n511 · Directory against the HIG: Searching, Settings, Undo and redo."""
from core import *
from helpers import *

U511 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
WIN511 = "Object.defineProperty(Navigator.prototype,'platform',{get:()=>'Win32',configurable:true});Object.defineProperty(Navigator.prototype,'userAgent',{get:()=>'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',configurable:true})"
MAC511 = "Object.defineProperty(Navigator.prototype,'platform',{get:()=>'MacIntel',configurable:true})"
CNT = "(()=>{const ids=new Set();document.querySelectorAll('#favGrid .emp-card:not(.search-hidden),#empGrid .emp-card:not(.search-hidden)').forEach(c=>ids.add(c.dataset.id));return ids.size})()"
FIRST = "(()=>{const c=[...document.querySelectorAll('#empGrid .emp-card')].filter(c=>!c.classList.contains('search-hidden'))[0];return c&&c.querySelector('.emp-name').textContent.trim()})()"
TOAST = "document.getElementById('toast').textContent"
HIST = "pvxN511History()"


async def dir511(br, init=(), vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=U511, vp=vp, dark=True)
    await ctx.add_init_script(PINJS)
    for i in init:
        await ctx.add_init_script(i)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20 && typeof pvxN511History==='function'", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


async def search(pg, q):
    await pg.fill('#searchInput', q); await pg.wait_for_timeout(300)


@section(id='t511', title='n511 · Directory: search says what it searches, finds a number however it’s typed, puts name matches first and suggests a misspelled name; ⌘Z and ⇧⌘Z undo and redo Directory’s changes',
         apps=['directory'], topics=['searching', 'settings', 'undo'], engines=('chromium', 'webkit'))
async def s_t511(br):
    ctx, pg, errs = await dir511(br, init=(WIN511,))
    # ── Searching: scope ──
    ph = lambda: pg.evaluate("[document.getElementById('searchInput').placeholder,document.getElementById('searchInput').getAttribute('aria-label')]")
    p0 = await ph()
    await pg.click('[onclick^="setFilter(\'Doctors\'"]'); await pg.wait_for_timeout(300); p1 = await ph()
    await pg.click('[onclick^="setFilter(\'Favorites\'"]'); await pg.wait_for_timeout(300); p2 = await ph()
    await pg.evaluate("setFilter('Oncology',document.querySelector('[onclick^=\"setFilter(\\'Oncology\\'\"]'))"); await pg.wait_for_timeout(300); p3 = await ph()
    await pg.click('[onclick^="setFilter(\'all\'"]'); await pg.wait_for_timeout(300); p4 = await ph()
    ok('the search field says what it searches, and VoiceOver hears the same: Search people / doctors / favorites / Oncology (it always said “Search people”)',
       [p0[0], p1[0], p2[0], p3[0], p4[0]] == ['Search people', 'Search doctors', 'Search favorites', 'Search Oncology', 'Search people'] and p1[1] == 'Search doctors', [p0, p1, p2, p3, p4])
    await pg.evaluate("setView('org')"); await pg.wait_for_timeout(500)
    ok('in Organization it still says “Search the organization”', (await ph())[0] == 'Search the organization', await ph())
    await pg.evaluate("setView('directory')"); await pg.wait_for_timeout(500)

    # ── Searching: numbers, accents, ranking, suggestions ──
    got = []
    for q in ('555-1003', '2035551003', '5551003', '555 1003'):   # Alexa Marucci's synthetic number (the fake roster: (203) 555-1 + id)
        await search(pg, q); got.append((await pg.evaluate(CNT), await pg.evaluate(FIRST)))
    ok('a phone number finds its person however it’s typed: “5551003”, “2035551003”, “555 1003” (only “555-1003” did)', all(g == (1, 'Alexa Marucci') for g in got), got)
    await search(pg, '306')
    ok('an extension still finds its people', await pg.evaluate(CNT) >= 1, await pg.evaluate(CNT))
    await pg.evaluate("EMPLOYEES.find(e=>e.id===10).name='Zoë Ángel';render()"); await pg.wait_for_timeout(300)
    await search(pg, 'zoe angel')
    ok('accents don’t have to be typed: “zoe angel” finds Zoë Ángel', await pg.evaluate(CNT) == 1 and await pg.evaluate(FIRST) == 'Zoë Ángel', await pg.evaluate(FIRST))
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/'); await until(pg, "document.querySelectorAll('.emp-card').length>20", 8000); await pg.wait_for_timeout(700)
    await search(pg, 'galano')
    n = await pg.evaluate(CNT); f = await pg.evaluate(FIRST)
    ok('the person whose name matches comes first: “galano” lists Heather Galano first of the 32 (they were A to Z, her among them)', n > 5 and f == 'Heather Galano', (n, f))
    dom_first = await pg.evaluate("(()=>{const c=document.querySelector('#empGrid .emp-card:not(.search-hidden)');return c.querySelector('.emp-name').textContent.trim()})()")
    ok('the keyboard order follows: the first card the arrows reach is the first one shown', dom_first == 'Heather Galano', dom_first)
    await search(pg, '')
    ok('clearing the search puts the list back A to Z', await pg.evaluate(FIRST) == 'Alexa Marucci', await pg.evaluate(FIRST))
    await search(pg, 'galanno')
    dym = await pg.evaluate("(document.querySelector('#emptyState .n511-dym')||{}).textContent")
    ok('a misspelled name offers the closest: “galanno” says “Did you mean Heather Galano?” (it said only “No one matches”)', dym == 'Did you mean Heather Galano?', dym)
    await pg.click('.n511-dym-b'); await pg.wait_for_timeout(400)
    ok('choosing the suggestion searches for that name, Heather Galano first, the cursor back in the field', await pg.input_value('#searchInput') == 'Heather Galano' and await pg.evaluate(FIRST) == 'Heather Galano' and await pg.evaluate("document.activeElement.id") == 'searchInput', await pg.input_value('#searchInput'))
    await search(pg, 'heathr')
    ok('“heathr” offers Heather Galano too', 'Heather Galano' in (await pg.evaluate("(document.querySelector('.n511-dym')||{}).textContent") or ''), '')
    await search(pg, 'zzqx')
    ok('nonsense offers nothing: no suggestion for “zzqx”', await pg.evaluate("!document.querySelector('.n511-dym')"), '')
    await search(pg, '')

    # ── Undo and redo: favorites ──
    await pg.locator('.emp-card[data-id="5"] .star-btn >> visible=true').first.click(); await pg.wait_for_timeout(350)
    await pg.locator('.emp-card[data-id="7"] .star-btn >> visible=true').first.click(); await pg.wait_for_timeout(350)
    h = await pg.evaluate(HIST)
    ok('each change is one step, named for what it did: “Add Alexis Distasio to favorites”, “Add Ally Tewksbury to favorites”', h['undo'] == ['Add Alexis Distasio to favorites', 'Add Ally Tewksbury to favorites'], h)
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(400)
    t1 = await pg.evaluate(TOAST); s1 = await pg.evaluate("[isFav(5),isFav(7)]")
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(400)
    s2 = await pg.evaluate("[isFav(5),isFav(7)]")
    ok('Ctrl+Z undoes them one at a time, most recent first, and says what it undid: “Undid “Add Ally Tewksbury to favorites”” (⌘Z did nothing)', s1 == [True, False] and s2 == [False, False] and t1.startswith('Undid “Add Ally Tewksbury to favorites”'), (s1, s2, t1))
    await pg.keyboard.press('Control+y'); await pg.wait_for_timeout(400)
    s3 = await pg.evaluate("[isFav(5),isFav(7)]")
    await pg.keyboard.press('Control+Shift+z'); await pg.wait_for_timeout(400)
    s4 = await pg.evaluate("[isFav(5),isFav(7)]")
    ok('Ctrl+Y and Ctrl+Shift+Z redo them in order', s3 == [True, False] and s4 == [True, True] and (await pg.evaluate(TOAST)).startswith('Redid “Add Ally Tewksbury to favorites”'), (s3, s4))
    await pg.click('#toast button:has-text("Undo")'); await pg.wait_for_timeout(400)
    ok('the message’s Undo button undoes the same step', await pg.evaluate("[isFav(5),isFav(7)]") == [True, False], await pg.evaluate("[isFav(5),isFav(7)]"))
    saved = await pg.evaluate("Object.keys(localStorage).filter(k=>/^dir_favorites/.test(k)).map(k=>localStorage.getItem(k)).join('|')")
    ok('undone favorites are saved as undone', '5' in saved and ',7' not in saved and '[7' not in saved, saved)

    # ── an update that nobody made here isn't a step ──
    await pg.wait_for_timeout(2700)
    before = await pg.evaluate(HIST)
    await pg.evaluate("favorites.push(9);saveFavs(favorites)"); await pg.wait_for_timeout(300)
    ok('a change nobody made here (an update from elsewhere) doesn’t become something ⌘Z undoes', await pg.evaluate(HIST) == before, await pg.evaluate(HIST))

    # ── Undo and redo: editing ──
    await pg.evaluate("enterDirEdit()"); await pg.wait_for_timeout(500)
    n0 = await pg.evaluate("EMPLOYEES.length")
    await pg.locator('.emp-card[data-id="3"] .card-delete-btn >> visible=true').first.click(); await pg.wait_for_timeout(500)
    await pg.locator('body').click(position={'x': 700, 'y': 8}); await pg.wait_for_timeout(200)
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(500)
    r = await pg.evaluate("[EMPLOYEES.length, JSON.parse(localStorage.getItem('dir_employees')).some(e=>e.id===3), [...document.querySelectorAll('.emp-card[data-id=\"3\"]')].some(c=>c.classList.contains('n511-flash'))]")
    ok('Ctrl+Z puts back a removed person, saved, and lights up their card so the change is seen', r[0] == n0 and r[1] and r[2], r)
    inp = '.emp-card[data-id="4"] input[data-field="phone"] >> visible=true'
    old = await pg.locator(inp).first.input_value()
    hb = await pg.evaluate(HIST); nb = await pg.evaluate("EMPLOYEES.length")
    await pg.locator(inp).first.focus(); await pg.keyboard.type('9'); await pg.wait_for_timeout(100)
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
    ok('while a field has typing to undo, Ctrl+Z is the field’s own: Directory’s history and people are untouched', await pg.evaluate(HIST) == hb and await pg.evaluate("EMPLOYEES.length") == nb, (await pg.evaluate(HIST), hb))
    await pg.locator(inp).first.fill('(203) 555-0142'); await pg.locator(inp).first.press('Tab'); await pg.wait_for_timeout(500)
    await pg.locator('body').click(position={'x': 700, 'y': 8}); await pg.wait_for_timeout(200)
    lab = (await pg.evaluate(HIST))['undo'][-1]
    ok('a changed phone number is one step: “Change Alexandra Rimkus’s phone number”', lab == 'Change Alexandra Rimkus’s phone number', lab)
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(500)
    ok('Ctrl+Z puts the old number back on the card and in storage', await pg.evaluate("EMPLOYEES.find(e=>e.id===4).phone") == old and await pg.evaluate("JSON.parse(localStorage.getItem('dir_employees')).find(e=>e.id===4).phone") == old, await pg.evaluate("EMPLOYEES.find(e=>e.id===4).phone"))
    await pg.locator('.emp-card[data-id="6"] .card-delete-btn >> visible=true').first.click(); await pg.wait_for_timeout(500)
    await pg.click('#toast button:has-text("Undo")'); await pg.wait_for_timeout(500)
    h = await pg.evaluate(HIST)
    ok('undoing from the removal message counts as the same undo (it isn’t recorded as a new “Add”)', 'Remove Allie Rodriguez' in h['redo'] and not any(x.startswith('Add Allie') for x in h['undo']), h)
    await pg.locator(inp).first.focus(); await pg.wait_for_timeout(100)
    await pg.keyboard.press('Control+y'); await pg.wait_for_timeout(500)
    ok('in a field with nothing typed since it was focused, Ctrl+Y is Directory’s (redo puts Allie Rodriguez’s removal back)', await pg.evaluate("!EMPLOYEES.find(e=>e.id===6)"), await pg.evaluate(HIST))
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(500)

    # ── a sheet first ──
    await pg.evaluate("openAddModal()"); await pg.wait_for_timeout(400)
    h0 = await pg.evaluate(HIST)
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
    ok('with a sheet open, Ctrl+Z doesn’t reach the directory behind it', await pg.evaluate(HIST) == h0, '')
    await pg.evaluate("closeAddModal(true)"); await pg.wait_for_timeout(300)
    await pg.evaluate("exitDirEdit()"); await pg.wait_for_timeout(400)
    while (await pg.evaluate(HIST))['undo']:
        await pg.evaluate("pvxN511Undo()")
    await pg.locator('body').click(position={'x': 700, 'y': 8})
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300)
    ok('with nothing left, it says “Nothing to undo”', (await pg.evaluate(TOAST)).startswith('Nothing to undo'), await pg.evaluate(TOAST))

    # ── shortcuts card ──
    await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
    rows = await pg.evaluate("[...document.querySelectorAll('#shortcutsOverlay .kbd-row')].map(r=>r.textContent).filter(t=>/Undo|Redo/.test(t))")
    ok('the shortcuts card lists undo and redo in this computer’s keys: “Ctrl Z · Undo the last change”, “Ctrl Y · Redo”', rows == ['CtrlZUndo the last change', 'CtrlYRedo'], rows)
    await pg.evaluate("toggleShortcuts(false)")
    ok('no errors', not errs, errs)
    await ctx.close()

    # ── on a Mac: ⌘Z and ⇧⌘Z ──
    ctx, pg, errs = await dir511(br, init=(MAC511,))
    await pg.locator('.emp-card[data-id="5"] .star-btn >> visible=true').first.click(); await pg.wait_for_timeout(350)
    await pg.keyboard.press('Meta+z'); await pg.wait_for_timeout(400)
    a = await pg.evaluate("isFav(5)")
    await pg.keyboard.press('Meta+Shift+z'); await pg.wait_for_timeout(400)
    b = await pg.evaluate("isFav(5)")
    await pg.evaluate("toggleShortcuts(true)"); await pg.wait_for_timeout(300)
    rows = await pg.evaluate("[...document.querySelectorAll('#shortcutsOverlay .kbd-row')].map(r=>r.textContent).filter(t=>/Undo|Redo/.test(t))")
    ok('on a Mac ⌘Z undoes and ⇧⌘Z redoes, and the card shows ⌘Z and ⇧⌘Z', a is False and b is True and rows == ['⌘ZUndo the last change', '⇧⌘ZRedo'], (a, b, rows))
    ok('no errors (Mac)', not errs, errs)
    await ctx.close()
