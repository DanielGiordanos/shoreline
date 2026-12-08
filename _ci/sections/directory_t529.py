"""n529 · Directory against the HIG: Gauges, Progress indicators, Rating indicators."""
from core import *
from helpers import *

U529 = '{"uid":"u1","email":"daniel.giordano@pravix.app","displayName":"Daniel Giordano"}'

# a photo file made in the page; FileReader is slowed when asked, to stand in for a phone photo
PHOTO = """async ([id, slow])=>{
  const c=document.createElement('canvas'); c.width=900; c.height=700; const g=c.getContext('2d'); g.fillStyle='#3a7'; g.fillRect(0,0,900,700);
  const blob=await new Promise(r=>c.toBlob(r,'image/png')); const f=new File([blob],'p.png',{type:'image/png'});
  if(slow){ const orig=FileReader.prototype.readAsDataURL; FileReader.prototype.readAsDataURL=function(b){ const me=this; setTimeout(()=>orig.call(me,b),slow); FileReader.prototype.readAsDataURL=orig; }; }
  pvxN505Photo(f,id); return true }"""
WELL = """id=>{const w=document.querySelector('.emp-card[data-id="'+id+'"] .emp-photo-overlay'); if(!w) return null; const s=w.querySelector('.n529-spin');
  return [w.getAttribute('aria-busy'), !!s && !!s.getClientRects().length, s?getComputedStyle(s).animationName:'', s?getComputedStyle(s).animationDuration:'']}"""


async def dir529(br, vp, touch=False, dark=True, motion=None):
    ctx, pg, errs = await new_page(br, user=U529, vp=vp, dark=dark, touch=touch)
    if motion: await pg.emulate_media(reduced_motion=motion)
    await ctx.add_init_script(PINJS)
    await pg.goto(f'http://127.0.0.1:{PORT}/directory/')
    await until(pg, "document.querySelectorAll('.emp-card').length>20 && window.pvxN529", 8000); await pg.wait_for_timeout(900)
    return ctx, pg, errs


@section(id='t529', title='n529 · Directory: a photo being prepared shows a spinner in its well (not for a quick one); a slow report or review queue says it is still waiting and what to do; no gauges or ratings',
         apps=['directory'], topics=['progress-indicators', 'gauges', 'rating-indicators'], engines=('chromium', 'webkit'))
async def s_t529(br):
    ctx, pg, errs = await dir529(br, (1440, 900))
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(500)
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture && document.querySelector('.emp-card[data-id=\"'+e.id+'\"] .emp-photo-overlay')).id")
    await pg.evaluate(PHOTO, [pid, 1500]); await pg.wait_for_timeout(600)
    w1 = await pg.evaluate(WELL, pid)
    ok('a photo still being prepared: its well is busy and shows a spinner that turns (it showed nothing for as long as it took)', w1 and w1[0] == 'true' and w1[1] and w1[2] == 'dx-spin', w1)
    vis = await pg.evaluate(f"(()=>{{const w=document.querySelector('.emp-card[data-id=\"{pid}\"] .emp-photo-overlay'); return [...w.children].filter(c=>!c.classList.contains('n529-spin')).map(c=>getComputedStyle(c).visibility)}})()")
    ok('… with only the spinner in the well (the label steps aside)', vis and all(v == 'hidden' for v in vis), vis)
    bg = await pg.evaluate(f"getComputedStyle(document.querySelector('.emp-card[data-id=\"{pid}\"] .emp-photo-overlay')).backgroundColor")
    ok('… on a solid well, so initials underneath don’t show through the spinner', bg.startswith('rgb(') , bg)
    await until(pg, "document.body.innerText.includes('Photo updated')", 6000); await pg.wait_for_timeout(300)
    w2 = await pg.evaluate(WELL, pid)
    ok('when it’s done the spinner goes and “Photo updated” says so', w2 and w2[0] is None and not w2[1], w2)
    pid2 = await pg.evaluate(f"EMPLOYEES.find(e=>!e._fixture && e.id!=={pid} && document.querySelector('.emp-card[data-id=\"'+e.id+'\"] .emp-photo-overlay')).id")
    seen = await pg.evaluate("""async ([PH,id])=>{ const f=eval(PH); let s=false; const o=new MutationObserver(()=>{ if(document.querySelector('.n529-spin')) s=true; }); o.observe(document.body,{subtree:true,childList:true,attributes:true});
        await f([id,0]); await new Promise(r=>setTimeout(r,900)); o.disconnect(); return s }""", [PHOTO, pid2])
    ok('a photo ready at once never flashes a spinner', seen is False, seen)
    ok('no page errors (photos)', not errs, errs)
    await ctx.close()

    # Reduce Motion: the spinner keeps turning, slower
    ctx, pg, errs = await dir529(br, (1440, 900), motion='reduce')
    await pg.evaluate("enterDirEdit(); render()"); await pg.wait_for_timeout(500)
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture && document.querySelector('.emp-card[data-id=\"'+e.id+'\"] .emp-photo-overlay')).id")
    await pg.evaluate(PHOTO, [pid, 1500]); await pg.wait_for_timeout(600)
    w3 = await pg.evaluate(WELL, pid)
    ok('with Reduce Motion the spinner still turns, slower (a still indicator looks stalled)', w3 and w3[1] and w3[2] == 'dx-spin' and w3[3] == '2s', w3)
    await ctx.close()

    # a report service that doesn't answer
    ctx, pg, errs = await dir529(br, (1440, 900))
    await pg.route('**/n529-hang*', lambda route: None)   # never answers
    await pg.evaluate("DIR_CONFIG.reports.endpoint='/n529-hang'; DIR_CONFIG.reports.ownerEmail=''")
    pid = await pg.evaluate("EMPLOYEES.find(e=>!e._fixture).id")
    await pg.evaluate(f"openReport({pid})"); await pg.wait_for_timeout(800)
    await pg.click('#rp-submit'); await pg.wait_for_timeout(500)
    s1 = await pg.evaluate("[document.getElementById('rp-status').innerText.trim(), document.getElementById('rp-status').getAttribute('role')]")
    ok('sending a report says so in a status, with a spinner', s1[0] == 'Sending report…' and s1[1] == 'status', s1)
    await pg.wait_for_timeout(8200)
    s2 = await pg.evaluate("[document.getElementById('rp-status').innerText.trim(), !!document.querySelector('#rp-status .dx-spinner'), [...document.querySelectorAll('#reportScrim button')].some(b=>b.textContent.trim()==='Cancel'&&b.getClientRects().length)]")
    ok('after 8 s with no answer it says it’s still sending and what to do, and Cancel is there (it spun for ever)', s2[0].startswith('Still sending.') and 'Cancel' in s2[0] and s2[1] and s2[2], s2)
    ok('no page errors (report)', not errs, errs)
    await ctx.close()

    ctx, pg, errs = await dir529(br, (1440, 900))
    await pg.route('**/n529-hang*', lambda route: None)
    await pg.evaluate("DIR_CONFIG.reports.endpoint='/n529-hang'; DIR_CONFIG.reports.ownerEmail=''; enterDirEdit(); render(); openReviewView()"); await pg.wait_for_timeout(500)
    r1 = await pg.evaluate("[document.getElementById('reviewBody').innerText.trim(), document.getElementById('reviewBody').getAttribute('role')]")
    ok('the review queue says what it’s getting (“Getting problem reports…”, not “Loading”), in a status', r1 == ['Getting problem reports…', 'status'], r1)
    await pg.wait_for_timeout(8200)
    r2 = await pg.evaluate("[document.getElementById('reviewBody').innerText.trim(), !!document.querySelector('#reviewBody button')]")
    ok('after 8 s it says it’s still waiting, with Try again', r2[0].startswith('Still waiting for the report service.') and r2[1], r2)
    ok('no gauges and no rating indicators in Directory', await pg.evaluate("!document.querySelector('[role=meter],[role=progressbar],meter,progress,[aria-valuenow]')"), None)
    ok('no page errors (review)', not errs, errs)
    await ctx.close()
