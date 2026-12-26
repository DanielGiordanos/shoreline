"""n729 · Forms against the HIG: Gauges, Progress indicators, Rating indicators (round 30 of Forms' own pass).
Forms on the fake Firebase with a two-page scan drawn for the test (fictional, no names), the t700 consent PDF and a slow or failing database."""
import tempfile
from core import *
from forms_t700 import forms700, add700, U700, _fx


def _scan729():
    from PIL import Image, ImageDraw, ImageFont
    p = os.path.join(tempfile.gettempdir(), 'pvx-t729-scan-%d.pdf' % os.getpid()); pages = []
    try: f = ImageFont.load_default(size=34)
    except TypeError: f = ImageFont.load_default()
    for n in range(2):
        im = Image.new('L', (1275, 1650), 255); d = ImageDraw.Draw(im)
        for i, t in enumerate(('Owner name', 'Phone', 'Pet name', 'Address', 'Reason for visit')):
            y = 220 + i * 150; d.text((130, y), t, fill=0, font=f); d.line((520, y + 40, 1130, y + 40), fill=0, width=3)
        pages.append(im)
    pages[0].save(p, 'PDF', resolution=150, save_all=True, append_images=pages[1:]); return p


# reads and writes wait while window.__hold matches their path, until __go(); __fail makes the held ones fail
HOLD = """(()=>{let q=[];window.__go=()=>{const x=q;q=[];window.__hold=null;x.forEach(f=>f())};window.__step=()=>{const f=q.shift();if(f)f()};
 const t=setInterval(()=>{if(!window.firebase||!firebase.firestore)return;let fs;try{fs=firebase.firestore()}catch(e){return}clearInterval(t);
  const D=Object.getPrototypeOf(fs.doc('form_templates/x')),C=Object.getPrototypeOf(fs.collection('form_templates').where('tenant_id','==','x'));
  const gate=(self,o,a)=>{const p=String(self.path||self._path||(self.ref&&self.ref.path)||self.col||'');const h=window.__hold;if(!h||!new RegExp(h).test(p||JSON.stringify(self)))return o.apply(self,a);
    return new Promise((r,j)=>q.push(()=>{if(window.__fail)j({code:'unavailable'});else o.apply(self,a).then(r,j)}))};
  for(const [P,k] of [[D,'get'],[D,'set'],[C,'get']]){const o=P[k];P[k]=function(...a){return gate(this,o,a)}}},5)})();"""
BAR = """(s=>{const b=document.querySelector(s+' .gobar');if(!b)return null;return {role:b.getAttribute('role'),now:b.getAttribute('aria-valuenow'),name:b.getAttribute('aria-label'),any:b.classList.contains('any'),w:Math.round(b.getBoundingClientRect().width)}})"""


async def page729(br, js='', vp=(1440, 900), hash='', wait=True, dark=True):
    ctx, pg, errs = await new_page(br, user=U700, vp=vp, dark=dark)
    await ctx.add_init_script("try{localStorage.setItem('pvx_forms_welcome1','1')}catch(e){}" + HOLD + js)
    await pg.goto(f'http://127.0.0.1:{PORT}/forms/' + hash)
    if wait: await until(pg, "!!document.querySelector('main [data-act=\"upload\"]')", 8000); await pg.wait_for_timeout(400)
    return ctx, pg, errs


async def give(pg, path):
    async with pg.expect_file_chooser() as fc:
        await pg.evaluate("document.querySelector('main [data-act=\"upload\"]').click()")
    await (await fc.value).set_files(path)


@section(id='t729', title='n729 · Forms: Gauges, Progress indicators, Rating indicators (a bar that moves while a scan is read, with Stop; long waits say so; a list that fails is not an empty one; Preview says it is working)',
         apps=['forms'], topics=['progress', 'loading', 'feedback', 'privacy'], engines=('chromium', 'webkit'))
async def s_t729(br):
    allerrs = []; scan = _scan729()
    # 1 · finding the boxes on a scan
    ctx, pg, errs = await page729(br, "window.__bars=[];new MutationObserver(()=>{const b=document.querySelector('.rev .gobar'),t=document.querySelector('#findT');if(!t)return;const v=[b?b.getAttribute('aria-valuenow'):null,t.textContent];const l=__bars[__bars.length-1];if(!l||l[0]!==v[0]||l[1]!==v[1])__bars.push(v)}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});")
    await give(pg, scan); await until(pg, "!!document.querySelector('#findT')", 15000)
    b0 = await pg.evaluate(BAR, '.rev'); stop = await pg.evaluate("(b=>b?b.textContent:null)(document.querySelector('[data-act=find-stop]'))"); spin = await pg.evaluate("document.querySelectorAll('.rev .spin').length")
    await until(pg, "!document.querySelector('#findT')&&document.querySelectorAll('.bitem').length>0", 90000); await pg.wait_for_timeout(300)
    seq = await pg.evaluate("__bars"); nums = [int(x[0]) for x in seq if x[0] is not None]; n1 = await pg.evaluate("document.querySelectorAll('.bitem').length")
    ok('n729: finding the boxes shows one bar, from the start to the end, with Stop', bool(b0) and b0['role'] == 'progressbar' and b0['name'] == 'Finding the boxes' and b0['w'] > 100 and spin == 0 and stop == 'Stop', (b0, spin, stop))
    ok('n729: on a scan the bar follows the reading, never goes back, and passes half way only on the second page (it was a spinner)',
       len(set(nums)) >= 5 and nums == sorted(nums) and max(nums) >= 90 and all(int(x[0]) >= 50 for x in seq if x[0] is not None and 'page 2' in x[1]) and any(0 < int(x[0]) < 50 for x in seq if x[0] is not None), seq[:4] + seq[-4:])
    ok('n729: what it finds is the same: ten blanks on two pages', n1 == 10, n1)
    allerrs += errs; await ctx.close()
    # 2 · Stop
    ctx, pg, errs = await page729(br); await give(pg, scan); await until(pg, "/Getting|Reading/.test((document.querySelector('#findT')||{}).textContent||'')", 20000)
    await pg.evaluate("(document.querySelector('[data-act=find-stop]')||{click(){}}).click()"); await pg.wait_for_timeout(1500)
    s1 = await pg.evaluate("({go:!!document.querySelector('#findT'),n:document.querySelectorAll('.bitem').length,on:document.activeElement.dataset.act,btn:(document.querySelector('[data-act=find]')||{}).textContent,say:(document.querySelector('.rev p')||{}).textContent,err:document.querySelectorAll('.toast.err,.mtoast.err').length})")
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(900); await pg.evaluate("document.querySelector('.tile').click()"); await pg.wait_for_timeout(1500)
    s2 = await pg.evaluate("[!!document.querySelector('.map'),!!document.querySelector('#findT')]"); allerrs += errs; await ctx.close()
    ok('n729: Stop ends it at once, leaves Find the boxes ready, says nothing went wrong, and it doesn\'t start again by itself',
       not s1['go'] and s1['n'] == 0 and s1['on'] == 'find' and s1['btn'] == 'Find the boxes' and 'didn’t find' not in (s1['say'] or '') and s1['err'] == 0 and s2 == [True, False], (s1, s2))
    # 3 · Signed: a failure isn't an empty list
    ctx, pg, errs = await page729(br, "window.__slowMs=900;window.__hold='visit_docs';", hash='#signed', wait=False)
    await until(pg, "!!document.querySelector('.nothing,.slowly')", 8000); g1 = await pg.evaluate("[document.querySelector('main').innerText,document.querySelectorAll('main .spin').length]")
    await pg.wait_for_timeout(1300); g2 = await pg.evaluate("document.querySelector('main').innerText"); await pg.evaluate("window.__fail=1;__go()"); await pg.wait_for_timeout(400); g3 = await pg.evaluate("document.querySelector('main').innerText")
    await pg.evaluate("window.__fail=0;(document.querySelector('[data-act=retry-signed]')||{click(){}}).click()"); await pg.wait_for_timeout(600); g4 = await pg.evaluate("document.querySelector('main').innerText")
    allerrs += [e for e in errs if 'unavailable' not in str(e)]; await ctx.close()
    ok('n729: Signed says it\'s getting the signed forms, with a spinner, then that it\'s still waiting, with Try again', 'Getting the signed forms' in g1[0] and g1[1] == 1 and 'Still waiting' in g2 and 'Try again' in g2, (g1, g2))
    ok('n729: when the signed forms can\'t be read it says so, not "Nothing signed yet"; Try again gets them', 'Couldn’t get the signed forms' in g3 and 'Nothing signed' not in g3 and 'Nothing signed yet' in g4, (g3, g4))
    # 4 · Preview, saving, a button at work
    ctx, pg, errs = await page729(br, "window.__slowMs=900;"); await add700(pg); await pg.wait_for_timeout(500)
    pv = await pg.evaluate("(async()=>{const f=PvxPdf.fill;let go;PvxPdf.fill=function(...a){return new Promise(r=>go=r).then(()=>f.apply(PvxPdf,a))};document.querySelector('[data-mode=rosie]').click();await new Promise(r=>setTimeout(r,700));const e=document.querySelector('.page .pgwait'),a=[e?e.textContent:'',e?+getComputedStyle(e).opacity:0];go();for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,100));if(!document.querySelector('.page .pgwait'))break}PvxPdf.fill=f;return [...a,!!document.querySelector('.page .pgwait')]})()")
    ok('n729: Preview says "Filling the form…" on the page until it\'s ready (nothing showed)', pv[0] == 'Filling the form…' and pv[1] > .9 and pv[2] is False, pv)
    bad = await pg.evaluate("(async()=>{document.querySelector('[data-mode=edit]').click();await new Promise(r=>setTimeout(r,200));window.__forms.state.tpl.boxes[0].rect[2]+=1;const f=PvxPdf.fill;PvxPdf.fill=()=>Promise.reject(new Error('t729'));document.querySelector('[data-mode=rosie]').click();await new Promise(r=>setTimeout(r,500));PvxPdf.fill=f;return [document.querySelector('.map-bar .seg [aria-checked=true]').textContent,document.querySelector('.page .pgwait')===null,document.body.innerText.includes('press Preview again')]})()")
    ok('n729: if it can\'t be filled, it goes back to Boxes and names the button to press', bad == ['Boxes', True, True], bad)
    await pg.evaluate("window.__hold='form_templates';window.__forms.state.note=null"); await pg.fill('#tname', 'Slow save'); await pg.wait_for_timeout(900); v1 = await pg.evaluate("document.querySelector('#saved').textContent"); await pg.wait_for_timeout(1200); v2 = await pg.evaluate("document.querySelector('#saved').textContent")
    await pg.evaluate("__go()"); await pg.wait_for_timeout(400); v3 = await pg.evaluate("document.querySelector('#saved').textContent"); allerrs += errs; await ctx.close()
    ok('n729: a save that takes long says "Still saving…", then Saved', (v1, v2, v3) == ('Saving…', 'Still saving…', 'Saved'), (v1, v2, v3))
    # 5 · a big PDF: the bar follows its parts, up and down
    big = os.path.join(tempfile.gettempdir(), 'pvx-t729-big-%d.pdf' % os.getpid()); raw = open(_fx, 'rb').read(); open(big, 'wb').write(raw + b'\n%' + os.urandom(1).hex().encode() * 1100000 + b'\n' + raw[raw.rfind(b'startxref'):])
    ctx, pg, errs = await page729(br, "window.__slowMs=60000;"); await pg.evaluate("window.__hold='form_templates/[^/]+/parts/'"); await give(pg, big); await until(pg, "!!document.querySelector('.toast')", 5000); await pg.wait_for_timeout(1500)
    u0 = await pg.evaluate(BAR, '.toast'); await pg.evaluate("__step();__step()"); await pg.wait_for_timeout(400); u1 = await pg.evaluate(BAR, '.toast'); sp = await pg.evaluate("document.querySelectorAll('.toast .spin').length")
    await pg.evaluate("__go()"); await until(pg, "document.querySelectorAll('.paper .box').length>=7", 15000); left = await pg.evaluate("document.querySelectorAll('.toast .gobar').length"); hs = await pg.evaluate("location.hash"); await pg.wait_for_timeout(900)
    ok('n729: adding a big PDF shows a bar that follows what has gone up, with no spinner beside it, and goes when it\'s done', u0 and u0['any'] and u1 and u1['now'] and 20 < int(u1['now']) < 95 and sp == 0 and left == 0, (u0, u1, sp, left))
    await pg.evaluate("window.__hold='form_templates/[^/]+/parts/'"); await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(700); await pg.evaluate("document.querySelector('.tile').click()"); await pg.wait_for_timeout(600)
    d0 = await pg.evaluate("(document.querySelector('.pgwait')||{textContent:null}).textContent"); await pg.evaluate("window.__step&&(__step(),__step())"); await pg.wait_for_timeout(400); d1 = await pg.evaluate(BAR, '.pgwait')
    await pg.evaluate("__go()"); await pg.wait_for_timeout(1500); d2 = await pg.evaluate("document.querySelectorAll('.pgwait').length"); allerrs += errs; await ctx.close()
    ok('n729: opening it says "Getting the PDF…" with the same kind of bar', d0 == 'Getting the PDF…' and d1 and d1['now'] and 20 < int(d1['now']) <= 95 and d2 == 0, (d0, d1, d2))
    # 6 · the library, and signing out
    ctx, pg, errs = await page729(br, "window.__slowMs=900;window.__hold='form_templates';"); w1 = await pg.evaluate("(document.querySelector('main [role=status]')||{}).textContent"); await pg.wait_for_timeout(1200); w2 = await pg.evaluate("(document.querySelector('main .slowly')||{innerText:''}).innerText")
    await pg.evaluate("__go()"); await pg.wait_for_timeout(500); w3 = await pg.evaluate("[document.querySelectorAll('.slowly').length,document.querySelectorAll('.slot').length>0]"); await pg.evaluate("document.querySelector('[data-tab=signed]').click()"); await pg.wait_for_timeout(500)
    m1 = await pg.evaluate("window.__forms.signed()!==null"); await pg.evaluate("firebase.auth().signOut()"); await pg.wait_for_timeout(700); m2 = await pg.evaluate("window.__forms.signed()"); allerrs += errs; await ctx.close()
    ok('n729: the library says it\'s getting your forms, then that it\'s still waiting, with Try again', w1 == 'Getting your forms…' and 'Still waiting' in w2 and 'Try again' in w2 and w3 == [0, True], (w1, w2, w3))
    ok('n729: signing out also forgets the list of signed forms (it holds owners\' names)', m1 and m2 is None, (m1, m2))
    ok('n729: no page errors', not allerrs, allerrs[:3])
