"""SGVP — the n562 build's own checks (Dec 22 2026): HIG Tab bars, Token fields, Action sheets, Alerts. An intern's sections
changed from page to page (no Curriculum on Mentors; Profile opened the Directory from the Shadow schedule), a section lost its
place when you left it, and deleting something that can be undone asked twice."""
from core import *
from helpers import *
ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
KRISTI = '{"uid":"u7","email":"kristi.wenger@vca.com","displayName":"Kristi Wenger"}'
TABS = "[...document.querySelectorAll('#pvxSubnav .seg')].filter(e=>e.offsetWidth).map(e=>e.textContent.trim()+' '+new URL(e.href).pathname.replace(/\\/?$/,'/'))"


async def page(br, path, user, vp=(1440, 900)):
    ctx, pg, errs = await new_page(br, user=user, vp=vp, dark=True)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


@section(id='s562', title='n562 · SGVP · Tab bars: the same sections everywhere, each keeps its place; Alerts: nothing asks before what Undo can bring back',
         apps=['sgvp'], topics=['tab bars', 'alerts'], engines=('chromium', 'webkit'))
async def s_s562(br):
    errs, bad = [], []
    me = '/sgvp/interns/kristi-wenger/'
    want = ['Overview /sgvp/', 'Profile ' + me, 'Curriculum ' + me + 'curriculum/', 'Mentors /sgvp/mentors/', 'Shadow schedule /sgvp/shadow-schedule/', 'Assessments /sgvp/assessment/']
    for path in ('sgvp/mentors/', 'sgvp/shadow-schedule/', me[1:], me[1:] + 'curriculum/'):
        ctx, pg, e = await page(br, path, KRISTI); t = await pg.evaluate(TABS)
        if t != want: bad.append((path, t))
        errs += e; await ctx.close()
    ctx, pg, e = await page(br, 'sgvp/mentors/', ADMIN); t = await pg.evaluate(TABS)
    if len(t) != 5 or 'Curriculum' in ' '.join(t): bad.append(('admin', t))
    ok('Tab bars · an intern has the same six sections on every page, with his or her own Profile and Curriculum; a director’s are unchanged', not bad, bad)
    await pg.evaluate("scrollTo({top:500,behavior:'instant'})"); await pg.wait_for_timeout(200); await pg.click('#pvxSubnav .seg:has-text("Shadow")'); await pg.wait_for_timeout(2500)
    y0 = await pg.evaluate("[location.pathname,scrollY]"); await pg.click('#pvxSubnav .seg:has-text("Mentors")'); await pg.wait_for_timeout(2500)
    y1 = await pg.evaluate("scrollY"); await pg.evaluate("window.__same=1;document.querySelector('#pvxSubnav .seg.active').click()"); await pg.wait_for_timeout(1500)
    y2 = await pg.evaluate("[scrollY,window.__same]")
    ok('Tab bars · Mentors keeps its place when you leave and come back; choosing it again goes to its top without reloading', y0 == ['/sgvp/shadow-schedule/', 0] and abs(y1 - 500) < 3 and y2 == [0, 1], [y0, y1, y2])
    errs += e; await ctx.close()
    bad = []
    for path, vp in (('sgvp/', (1440, 900)), ('sgvp/mentors/', (820, 1180)), ('sgvp/shadow-schedule/', (1440, 900)), ('sgvp/interns/kristi-wenger/', (1440, 900)), ('sgvp/interns/kristi-wenger/', (390, 844)), ('sgvp/interns/kristi-wenger/curriculum/', (390, 844))):
        ctx, pg, e = await page(br, path, ADMIN, vp); await pg.evaluate("scrollTo({top:700,behavior:'instant'})"); await pg.wait_for_timeout(400)
        t = await pg.evaluate("(()=>{const o=i=>document.querySelector(i).getBoundingClientRect(),s=o('#pvxSubnav'),b=document.querySelector('.edit-banner'),bb=b&&b.getBoundingClientRect(),h=document.elementFromPoint(innerWidth/2,s.bottom-3);return [scrollY>0?Math.round(s.top):'short',o('#pvxTopnav').bottom<=1,!!h&&!!h.closest('#pvxSubnav'),!bb||!bb.height||Math.abs(bb.top-s.bottom)<2,getComputedStyle(document.getElementById('pvxSubnav')).backgroundColor.startsWith('rgb('),document.documentElement.scrollWidth<=innerWidth]})()")
        if t[0] not in (0, 'short') or (t[0] == 0 and t[1:] != [True] * 5): bad.append((path, vp[0], t))
        errs += e; await ctx.close()
    ok('Tab bars · the sections stay at the top while the page scrolls, over it, with the Editing bar right under them', not bad, bad)
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/', ADMIN)
    r = await pg.evaluate("""(async()=>{const W=n=>new Promise(r=>setTimeout(r,n)),bar=()=>document.getElementById('pvxUndoBar').innerText.replace(/\\s+/g,' ').trim();
      toSaveAll([{id:'t562',type:'Vacation',start:'2027-01-11',end:'2027-01-12',status:'Approved',note:'synthetic'}]);renderTimeOff();toRenderList();TO_EDIT_ID='t562';toDelete();await W(200);const o=[toLoad().length,bar()];PvxUndo.undo();await W(200);o.push(toLoad().length);
      const n=FEED_CACHE.length;await feedWrite({title:'Synthetic n562',status:'draft',event_date:'2027-01-11',audience_type:'all'},'insert');await feedFetch();const it=FEED_CACHE.filter(x=>x.title==='Synthetic n562')[0];fxOpen(it.id);await fxDelete();await W(200);o.push(FEED_CACHE.some(x=>x.title==='Synthetic n562'),bar(),document.getElementById('fxScrim').classList.contains('show'));PvxUndo.undo();await W(500);o.push(FEED_CACHE.some(x=>x.title==='Synthetic n562'));return o})()""")
    ok('Alerts · removing a request or deleting an update takes one press, says so with Undo, and Undo brings it back', r[0] == 0 and 'Request removed' in r[1] and 'Undo' in r[1] and r[2] == 1 and r[3] is False and 'Update deleted' in r[4] and r[5] is False and r[6] is True, r)
    await pg.evaluate("PvxUndo&&document.querySelector('.pvx-eb-reset').click()"); await pg.wait_for_timeout(400)
    a = await pg.evaluate("(()=>{const b=document.querySelector('.pvx-al');return [b.getAttribute('role'),b.querySelector('.pvx-al-t').textContent,[...b.querySelectorAll('button')].map(x=>x.textContent),document.activeElement===b]})()")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok('Alerts · what can’t be undone still asks: Reset names it, Cancel is there, nothing is the default, Esc cancels', a == ['alertdialog', 'Reset this profile?', ['Cancel', 'Reset'], True] and not await pg.evaluate("!!document.querySelector('.pvx-al')"), a)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
