"""SGVP — the n553 build's own checks (Dec 22 2026): HIG Undo and redo, Workouts, Charts. Assessment and Assets left out.
The plan's Undo said only "Move undone" and didn't show the change; a profile's removed time-off request or deleted update
couldn't be undone; Mentors' reorder could be undone once, from the bar only; the Shadow schedule's Remove couldn't be undone.
All synthetic: a pretend request and a pretend update, made and removed inside the test."""
from core import *
from helpers import *

ADMIN = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'
BAR = "(()=>{const b=document.getElementById('pvxUndoBar'); return b?[b.classList.contains('on'), b.innerText.replace(/\\s+/g,' ').trim()]:null})()"
KEY = "(o)=>document.dispatchEvent(new KeyboardEvent('keydown',Object.assign({key:'z',bubbles:true,cancelable:true},o)))"


async def page(br, path):
    ctx, pg, errs = await new_page(br, user=ADMIN)
    await pg.goto(f'http://127.0.0.1:{PORT}/{path}'); await pg.wait_for_timeout(2800)
    return ctx, pg, errs


async def key(pg, **o):
    await pg.evaluate(KEY, o); await pg.wait_for_timeout(350)


@section(id='s553', title='n553 · SGVP · Undo and redo: every change says what it undid, shows it, and can be undone many times, with ⌘Z',
         apps=['sgvp'], topics=['undo'], engines=('chromium', 'webkit'))
async def s_s553(br):
    errs = []
    MSG = "[...document.querySelectorAll('.pvx-msg')].map(x=>x.textContent).pop()||''"
    # 1. the plan: Undo names the move, offers Redo, and outlines the changed cells, scrolled into view
    for path in ('sgvp/', 'sgvp/interns/kristi-wenger/curriculum/'):
        ctx, pg, e = await page(br, path)
        await pg.evaluate("(document.getElementById('btnAllCurr')||{click(){}}).click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("pvxCurrMove('SH','neuro','07','em2','07')"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('pvxPlanScroll').scrollLeft=0; document.activeElement&&document.activeElement.blur&&document.activeElement.blur()")
        await key(pg, metaKey=True); await pg.wait_for_timeout(700)   # a smooth scroll finishes
        u = await pg.evaluate("[" + MSG + ", [...document.querySelectorAll('#currTbody td.pvx-changed')].map(t=>t.dataset.svc+'-'+t.dataset.block).sort(), (()=>{const td=document.querySelector('#currTbody td.pvx-changed'),s=document.getElementById('pvxPlanScroll'); if(!td) return false; const a=td.getBoundingClientRect(),b=s.getBoundingClientRect(); return a.left>=b.left-1&&a.right<=b.right+1})()]")
        ok(f'Undo · {path}: ⌘Z says what it undid and offers Redo (it said “Move undone”)', u[0] == 'Undone: Sarah Herron moved to Emergency Medicine II · Block 07Redo', u[0])
        ok(f'Undo · {path}: the cells that changed are outlined and scrolled into view (they were off screen)', u[1] == ['em2-07', 'neuro-07'] and u[2] is True, u)
        await key(pg, metaKey=True, shiftKey=True)
        r = await pg.evaluate(MSG)
        ok(f'Undo · {path}: ⇧⌘Z redoes it, by name', r == 'Redone: Sarah Herron moved to Emergency Medicine II · Block 07Undo', r)
        await pg.evaluate("pvxCurrUndo()"); await pg.wait_for_timeout(300)
        errs += e; await ctx.close()

    # 2. a profile: a removed time-off request and a deleted update can be undone (and redone), with the bar or ⌘Z
    ctx, pg, e = await page(br, 'sgvp/interns/kristi-wenger/')
    await pg.evaluate("toSaveAll([{id:'t553',type:'vacation',start:'2027-01-11',end:'2027-01-12',status:'approved',hours:16,note:'synthetic'}]); renderTimeOff(); toRenderList(); TO_EDIT_ID='t553'; toDelete(); toDelete();")
    await pg.wait_for_timeout(250)
    a = [await pg.evaluate("toLoad().length"), await pg.evaluate(BAR)]
    await key(pg, metaKey=True); b = [await pg.evaluate("toLoad().map(x=>x.id)"), await pg.evaluate(BAR)]
    await key(pg, ctrlKey=True, key='y'); c = [await pg.evaluate("toLoad().length"), await pg.evaluate(BAR)]
    ok('Undo · profile: removing a time-off request offers Undo; ⌘Z puts it back; Ctrl+Y removes it again',
       a == [0, [True, 'Request removed Undo']] and b == [['t553'], [True, 'Undone: Request removed Redo']] and c == [0, [True, 'Redone: Request removed Undo']], (a, b, c))
    d = await pg.evaluate("""(async()=>{ const W=ms=>new Promise(r=>setTimeout(r,ms));
      const w=await feedWrite({title:'Synthetic update n553',details:'x',event_date:'2027-01-05',category:'general',audience_type:'all',priority:'normal',status:'published'},'insert'); await feedFetch(); renderFeed();
      fxOpen(w.data.id); await W(200); await fxDelete(); await fxDelete(); await W(250); const gone=!FEED_CACHE.some(x=>x.title==='Synthetic update n553');
      const b1=document.getElementById('pvxUndoBar').innerText.replace(/\\s+/g,' ').trim(); document.querySelector('#pvxUndoBar button').click(); await W(600);
      const back=FEED_CACHE.some(x=>x.title==='Synthetic update n553'); const b2=document.getElementById('pvxUndoBar').innerText.replace(/\\s+/g,' ').trim();
      document.querySelector('#pvxUndoBar button').click(); await W(600); const again=!FEED_CACHE.some(x=>x.title==='Synthetic update n553'); return [gone,b1,back,b2,again]; })()""")
    ok('Undo · profile: deleting an update offers Undo, which brings it back; Redo deletes it again', d == [True, 'Update deleted Undo', True, 'Undone: Update deleted Redo', True], d)
    errs += e; await ctx.close()

    # 3. Mentors: two reorders, two ⌘Z steps back
    ctx, pg, e = await page(br, 'sgvp/mentors/')
    m = await pg.evaluate("""(async()=>{ const W=ms=>new Promise(r=>setTimeout(r,ms)); const ord=()=>[...document.getElementById('pairsGrid').children].map(e=>e.id).join(',');
      if(typeof enterEdit==='function') enterEdit(); await W(300); const o0=ord(); const btn=()=>[...document.querySelectorAll('.pvx-mv-r')].filter(b=>b.offsetParent&&!b.disabled);
      btn()[0].click(); await W(200); const o1=ord(); btn()[2].click(); await W(200); const o2=ord(); document.activeElement.blur();
      const k=()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',metaKey:true,bubbles:true})); k(); await W(200); const u1=ord(); k(); await W(200); const u2=ord();
      return [o0!==o1&&o1!==o2, u1===o1, u2===o0, document.getElementById('pvxUndoBar').innerText.replace(/\\s+/g,' ').trim()]; })()""")
    ok('Undo · Mentors: reordering can be undone step by step with ⌘Z (it was one step, from the bar only)', m == [True, True, True, 'Undone: Order changed Redo'], m)
    errs += e; await ctx.close()

    # 4. the Shadow schedule: Remove (while editing) can be undone
    ctx, pg, e = await page(br, 'sgvp/shadow-schedule/')
    s = await pg.evaluate("""(async()=>{ const W=ms=>new Promise(r=>setTimeout(r,ms)); enterEdit(); await W(200); const names=()=>[...document.querySelectorAll('#legendList .leg b')].map(b=>b.textContent.trim()).join(',');
      const n0=names(); document.querySelector('#legendList .leg button[onclick^=removeRow]').click(); await W(200); const n1=names(); const b1=document.getElementById('pvxUndoBar').innerText.replace(/\\s+/g,' ').trim();
      document.querySelector('#pvxUndoBar button').click(); await W(200); const n2=names(); exitEdit(); return [n0!==n1, n2===n0, b1]; })()""")
    ok('Undo · Shadow schedule: Remove while editing offers Undo, which puts the row back where it was', s == [True, True, 'Removed Benjamin Kerns Undo'], s)
    errs += e; await ctx.close()
    ok('no page errors', not errs, errs[:3])
