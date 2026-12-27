"""n622 · Grid against the HIG: Token fields, Action sheets, Alerts (round 23 of Grid's own pass)."""
from core import *
from helpers import *
from grid_t600 import U600, SEED600

CONF = r"""window.__conf = 0; window.confirm = function (m) { window.__conf++; return false; }; 0"""
A = """(()=>{const d=document.getElementById('pvx-ask'); if(!d) return null; const a=document.activeElement;
  return {role:d.getAttribute('role'), modal:d.getAttribute('aria-modal'), named:!!document.getElementById(d.getAttribute('aria-labelledby')), t:d.querySelector('h2').textContent,
    m:[...d.querySelectorAll('p')].map(p=>p.textContent), b:[...d.querySelectorAll('button')].map(b=>b.textContent+(b.classList.contains('danger')?' (destructive)':'')),
    act: a===d ? 'alert' : a.textContent, inert: document.getElementById('rp').inert}})()"""
REPORT = '#report/2026-10-12'


@section(id='t622', title='n622 · Grid: Token fields, Action sheets, Alerts (Grid\'s own alert in place of the browser\'s confirm(): titled, named buttons, Cancel, Esc and ⌘.)',
         apps=['grid'], topics=['alerts', 'modality', 'hig'], engines=('chromium', 'webkit'))
async def s_t622(br):
    mod = 'Meta' if 'webkit' in br.browser_type.name else 'Control'
    ctx, pg, errs = await new_page(br, user=U600, vp=(1440, 900), dark=False, seed=False)
    await ctx.add_init_script(SEED600); await ctx.add_init_script(CONF)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + REPORT); await until(pg, "!!document.querySelector('#rp [data-act=review]')", 15000); await pg.wait_for_timeout(500)

    await pg.click('[data-act=review]'); await pg.wait_for_timeout(300); a = await pg.evaluate(A)
    ok('n622 (HIG Alerts): Mark reviewed… asks in Grid\'s own alert, not the browser\'s box: "Mark this week reviewed?", what happens next, Cancel and Mark reviewed (focused), the report behind inert',
       bool(a) and a['role'] == 'alertdialog' and a['modal'] == 'true' and a['named'] and a['t'] == 'Mark this week reviewed?' and len(a['m']) == 1 and 'within about 15 minutes' in a['m'][0]
       and a['b'] == ['Cancel', 'Mark reviewed'] and a['act'] == 'Mark reviewed' and a['inert'] is True, a)
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    e1 = [await pg.evaluate(A), await pg.evaluate("document.getElementById('rp').hidden"), await pg.evaluate("document.activeElement.dataset.act"), await pg.evaluate("window.__fs['grid_reports/2026-10-12'].status")]
    await pg.click('[data-act=review]'); await pg.wait_for_timeout(200); await pg.keyboard.press(f'{mod}+Period'); await pg.wait_for_timeout(200)
    e2 = [await pg.evaluate(A), await pg.evaluate("window.__fs['grid_reports/2026-10-12'].status")]
    ok('n622: Esc and ⌘. cancel: nothing changes, the report stays open, and the focus goes back to Mark reviewed…',
       e1 == [None, False, 'review', 'ready'] and e2 == [None, 'ready'], (e1, e2))

    await pg.evaluate("window.__gridDirty = true")
    await pg.click('[data-act=open]'); await pg.wait_for_timeout(300); o = await pg.evaluate(A)
    await pg.click('#pvx-ask [data-a="0"]'); await pg.wait_for_timeout(200); oc = [await pg.evaluate(A), await pg.evaluate("document.getElementById('rp').hidden"), await pg.evaluate("!!window.__gridOpen")]
    ok('n622: Open in Grid over an edited workbook asks "Replace the workbook you’re editing?" with Cancel and Open; Cancel leaves everything as it was',
       bool(o) and o['t'] == 'Replace the workbook you’re editing?' and o['b'] == ['Cancel', 'Open'] and 'draft' in ' '.join(o['m']) and oc == [None, False, False], (o, oc))

    dropped = await pg.evaluate("""(()=>{ try { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'Budget.xlsx'));
        const t = document.querySelector('#rp'); for (const k of ['dragover', 'drop']) t.dispatchEvent(new DragEvent(k, {bubbles: true, cancelable: true, dataTransfer: dt})); return true; } catch (e) { return String(e); } })()""")
    await pg.wait_for_timeout(300); dr = await pg.evaluate(A)
    if dr: await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    ok('n622: a workbook dropped over an edited one asks in the same alert (“Budget.xlsx”), and Cancel opens nothing',
       dropped is not True or (bool(dr) and dr['t'] == 'Replace the workbook you’re editing?' and '“Budget.xlsx”' in dr['m'][0] and not await pg.evaluate("!!window.__gridOpen")), (dropped, dr))

    f = pg.locator('#rp-commit input').first; await f.click(); await f.type('x'); await pg.wait_for_timeout(100)
    await pg.click('[data-logout]'); await pg.wait_for_timeout(300); lo = await pg.evaluate(A)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150); stays = (await pg.evaluate(A) or {}).get('t')
    tabs = []
    for _ in range(3):
        await pg.keyboard.press('Tab'); tabs.append((await pg.evaluate(A))['act'])
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); signed = await pg.evaluate("!!firebase.auth().currentUser")
    ok('n622: Log out with unsaved work names what would be lost, shows Log out as destructive, and has no default button (Return does nothing; Tab goes Cancel, Log out, Cancel); Esc keeps you signed in',
       bool(lo) and lo['t'] == 'Log out with unsaved changes?' and lo['b'] == ['Cancel', 'Log out (destructive)'] and lo['act'] == 'alert' and len(lo['m']) == 2
       and stays == 'Log out with unsaved changes?' and tabs == ['Cancel', 'Log out', 'Cancel'] and signed, (lo, stays, tabs, signed))

    await pg.evaluate("window.__gridDirty = false")
    await pg.click('[data-act=review]'); await pg.wait_for_timeout(200); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
    st = await pg.evaluate("window.__fs['grid_reports/2026-10-12'].status")
    ok('n622: Return chooses the default action: the week is marked reviewed', st == 'reviewed', st)
    ok('n622: Grid never calls the browser\'s confirm()', await pg.evaluate("window.__conf") == 0, await pg.evaluate("window.__conf"))
    ok('n622: no page errors', not errs, errs)
    await ctx.close()

    # iPhone in dark: 44 pt buttons side by side, the destructive red for dark; 200 % text: the buttons stack and the alert fits
    ctx, pg, errs = await new_page(br, user=U600, vp=(390, 844), dark=True, seed=False, touch=True)
    await ctx.add_init_script(SEED600)
    await pg.goto(f'http://127.0.0.1:{PORT}/grid/' + REPORT); await until(pg, "!!document.querySelector('#rp-commit input')", 15000); await pg.wait_for_timeout(400)
    f = pg.locator('#rp-commit input').first; await f.click(); await f.type('x')
    await pg.click('[data-logout]'); await pg.wait_for_timeout(400)
    ph = await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#pvx-ask button')].map(x=>x.getBoundingClientRect()); return [b.map(r=>Math.round(r.height)), Math.round(b[0].top)===Math.round(b[1].top), getComputedStyle(document.querySelector('#pvx-ask .danger')).color]})()")
    ok('n622: on an iPhone in dark the buttons are 44 pt, side by side, and Log out uses the dark destructive red', min(ph[0]) >= 44 and ph[1] and ph[2] == 'rgb(255, 138, 128)', ph)
    await pg.keyboard.press('Escape'); await pg.set_viewport_size({'width': 1440, 'height': 900})
    await pg.evaluate("document.documentElement.classList.add('pvx-text-l'); document.documentElement.style.fontSize='200%'")
    await pg.click('[data-act=review]'); await pg.wait_for_timeout(400)
    lg = await pg.evaluate("(()=>{const d=document.getElementById('pvx-ask').getBoundingClientRect(), b=[...document.querySelectorAll('#pvx-ask button')].map(x=>x.getBoundingClientRect()); return [d.top>=0 && d.bottom<=innerHeight, b[1].top>b[0].bottom-1]})()")
    ok('n622: at 200 % text the alert fits the window and its buttons stack', lg == [True, True], lg)
    ok('n622: no page errors (iPhone, large text)', not errs, errs)
    await ctx.close()
