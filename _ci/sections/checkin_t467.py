"""Client Check-In — the n467 build's own checks (Nov 30 2026): HIG Typography, Writing, Charting data.
The words owners read and sign were 11-13 pt (iOS body is 17); owner-facing text named the internal product (Flow),
staff jargon (CSR, structured problems) and another company's software, in nine languages; some English labels were
in title case; the reason box's error asked to "tell us" instead of saying what to do."""
import re
from core import *
from helpers import *

LANGS = ['English', 'Français', 'Español', '中文', 'Português', 'Русский', '한국어', 'العربية', '日本語']
SIZES = """(()=>{const fs=e=>e&&e.getClientRects().length?parseFloat(getComputedStyle(e).fontSize):null,q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length);
 const min=s=>{const v=all(s).map(fs);return v.length?Math.min(...v):null};
 return {legal:min('.consent-legal-copy'),cs:min('.cs'),ct:min('.ct'),q:min('#consentDetail > label'),head:min('.consent-card-head strong'),notice:fs(q('[data-step="4"] .notice')),lead:fs(q('#lead')),
  label:min('.step.active label'),powered:fs(q('.powered')),
  track:[q('#title'),q('.attention-legal .cost-amount, .consent-metric b'),q('#next')].map(e=>e?getComputedStyle(e).letterSpacing:'none')}})()"""
SMALLEST = """(()=>{let m=99,w='';const t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=t.nextNode()){if(!n.textContent.trim())continue;const e=n.parentElement;
 if(!e||e.closest('script,style,#staffPanel,[aria-hidden=true],.pvx-n463-sr')||!e.getClientRects().length)continue;let p=e,h=false;while(p){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden'){h=true;break}p=p.parentElement}if(h)continue;
 const f=parseFloat(getComputedStyle(e).fontSize);if(f>0&&f<m){m=f;w=n.textContent.trim().slice(0,24)}}return [m,w]})()"""
# What an owner can see: the page minus the staff panel and the staff-only interpretation cards (hidden for everyone)
OWNER = """(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,style,#staffPanel,#relationshipCard,#timelineCard,#negativeCard,#anythingTitle,#anythingSub').forEach(e=>e.remove());
 const a=[...c.querySelectorAll('[placeholder],[aria-label],[title]')].map(e=>[e.getAttribute('placeholder'),e.getAttribute('aria-label'),e.getAttribute('title')].join(' '));
 return c.textContent+' '+a.join(' ')})()"""
TABLES = """(()=>{const out=[];const skip=new Set(['fastTrack','staffConfirm','timelineSub','storySub','anythingSub','timelineTitle','storyTitle']);
 const walk=(o,p)=>{if(typeof o==='string'){out.push([p,o]);return}if(o&&typeof o==='object')for(const k of Object.keys(o)){if(!skip.has(k))walk(o[k],p+'.'+k)}};
 for(const [n,t] of [['i18n',i18n],['FI',FI],['REV',REV_I18N],['FAST',FAST_UI],['VAL',validationCopy]])for(const L of Object.keys(t))walk(t[L],n+'.'+L);return out})()"""
BAD = re.compile(r'(?<![A-Za-z])Flow(?![A-Za-z])|WoofWare|\bCSR\b')


async def ci(br, vp=(820, 1180), big=False):
    ctx, pg, errs = await new_page(br, vp=vp, touch=True)
    await ctx.add_init_script("window.__ciIdleMs=[9e9,9e9,9e9]")
    if big: await ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='200%'})")
    await pg.goto(f'http://127.0.0.1:{PORT}/checkin/'); await pg.wait_for_selector('#next', state='attached'); await pg.wait_for_timeout(1200)
    return ctx, pg, errs


async def lang(pg, L):
    await pg.click('#langTrigger'); await pg.wait_for_timeout(250); await pg.click(f'.lang-option[data-lang="{L}"]'); await pg.wait_for_timeout(350)


@section(id='c467', title='n467 · Check-In · Typography, Writing, Charting data: owners read and sign at a readable size; plain words without Flow, CSR or another company in all nine languages; sentence case; errors say what to do',
         apps=['checkin'], topics=['typography', 'writing'], engines=('chromium', 'webkit'))
async def s_c467(br):
    errs = []
    # 1 · sizes on the consent step, iPad and iPhone
    got = {}
    for vp in ((820, 1180), (390, 844)):
        ctx, pg, e = await ci(br, vp)
        await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(300)
        got[vp[0]] = await pg.evaluate(SIZES)
        sm = []
        for n in (1, 2, 3, 4, 5):
            await pg.evaluate(f"current={n};update()"); await pg.wait_for_timeout(150)
            sm.append(await pg.evaluate(SMALLEST))
        got[f'{vp[0]}min'] = min(sm)
        errs += e; await ctx.close()
    a = got[820]
    ok('Typography · what an owner signs and confirms reads at 15 pt: both consent acknowledgments, each choice’s description and the step’s introduction (they were 11–13); the choices’ titles 17 and the questions 15, above their descriptions',
       a['legal'] >= 15 and a['cs'] >= 15 and a['lead'] >= 15 and a['ct'] >= 17 and a['q'] >= 15 and a['head'] >= 15 and a['notice'] >= 14 and a['ct'] > a['cs'] and got[390]['legal'] >= 15, got)
    ok('Typography · nothing an owner reads is under 11 pt on an iPad or an iPhone (“Powered by” was 9); labels are 13',
       got['820min'][0] >= 11 and got['390min'][0] >= 11 and a['powered'] >= 11 and a['label'] >= 13, [got['820min'], got['390min'], a['powered'], a['label']])
    # 2 · larger text still doubles them; the font's own tracking
    ctx, pg, e = await ci(br, big=True)
    await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(300)
    b = await pg.evaluate(SIZES)
    errs += e; await ctx.close()
    ok('Typography · with text at 200 % the reading sizes double (they follow the iPad’s text size), and the title, cost figures and Continue use the font’s own tracking (they were tightened by hand)',
       b['legal'] >= 2 * a['legal'] - 1 and b['cs'] >= 2 * a['cs'] - 1 and set(a['track']) == {'normal'}, [a['legal'], b['legal'], a['cs'], b['cs'], a['track']])
    # 3 · nine languages: no Flow, CSR or WoofWare in anything an owner can see, nor in the strings that can reach them
    hits = {}
    for L in LANGS:
        ctx, pg, e = await ci(br)
        if L != 'English': await lang(pg, L)
        await pg.click('#dobAgeBtn')
        text = ''
        for n in (1, 2, 3, 4, 5):
            await pg.evaluate(f"current={n};update()"); await pg.wait_for_timeout(120)
            if n == 3: await pg.fill('#reason', 'vomiting since yesterday'); await pg.wait_for_timeout(500)
            text += await pg.evaluate(OWNER)
        if L in ('English', 'Español'):
            await pg.evaluate("current=3;update()"); await pg.fill('#reason', ''); await pg.click('#reason'); await pg.keyboard.type('He is not breathing well and collapsed', delay=3); await pg.wait_for_timeout(700)
            text += await pg.evaluate(OWNER)
        if L == 'English': tables = await pg.evaluate(TABLES)
        found = sorted(set(m.group(0) for m in BAD.finditer(text)))
        if found: hits[L] = [found, [text[max(0, m.start() - 40):m.end() + 20] for m in BAD.finditer(text)][:2]]
        errs += e; await ctx.close()
    bad_t = [t for t in tables if BAD.search(t[1])]
    ok('Writing · in all nine languages, nothing an owner sees names Flow, CSR or WoofWare (it read “This begins your pet’s Flow intake”, “Flow understood”, “CSR priority”), nor does any string that can reach them',
       not hits and not bad_t, [hits, bad_t[:6]])
    # 4 · English wording: sentence case, plain words, an error that says what to do
    ctx, pg, e = await ci(br)
    w = {}
    w['eyebrow'] = await pg.evaluate("document.querySelector('.eyebrow').textContent")
    w['petName'] = await pg.evaluate("document.querySelector('label[for=petName]').textContent")
    await pg.evaluate("current=3;update()"); await pg.evaluate("document.getElementById('next').click()"); await pg.wait_for_timeout(300)
    w['reasonErr'] = await pg.evaluate("document.getElementById('reasonError').textContent")
    w['structured'] = await pg.evaluate("document.getElementById('structuredTitle').textContent")
    await pg.evaluate("current=4;update()"); await pg.wait_for_timeout(200)
    w['title4'] = await pg.evaluate("document.getElementById('title').textContent")
    w['dnr'] = await pg.evaluate("document.querySelectorAll('[data-step=\"4\"] .ct')[1].textContent")
    await pg.check('input[name=stab][value=DOCTOR_FIRST]'); await pg.wait_for_timeout(200)
    w['live'] = await pg.evaluate("[authCprK.textContent,authCprV.textContent,authStabK.textContent,authStabV.textContent]")
    await pg.evaluate("current=5;update()"); await pg.wait_for_timeout(200)
    w['review'] = await pg.evaluate("[...document.querySelectorAll('.review-row span')].map(e=>e.textContent).slice(-1)[0]")
    w['reviewStab'] = await pg.evaluate("[...document.querySelectorAll('.review-row b')][6].textContent")
    w['submit'] = await pg.evaluate("document.getElementById('next').textContent")
    w['lead1'] = await pg.evaluate("i18n.English.steps[0][2]")
    errs += e; await ctx.close()
    ok('Writing · English labels in sentence case (“Emergency check-in”, “Pet’s name”, “CPR and emergency consent”, “Do not resuscitate”, “Submit check-in”); the review says “Priority” and “Speak with me first”, the live summary “CPR choice · Not chosen yet”',
       w['eyebrow'] == 'Emergency check-in' and w['petName'] == 'Pet’s name' and w['title4'] == 'CPR and emergency consent' and w['dnr'] == 'Do not resuscitate'
       and w['submit'].strip() == 'Submit check-in' and w['review'] == 'Priority' and w['reviewStab'] == 'Speak with me first'
       and w['live'] == ['CPR choice', 'Not chosen yet', 'Stabilization choice', 'Speak with me first'], w)
    ok('Writing · the reason box’s error says what to do (“Describe what’s happening with your pet before continuing.”, not “Please tell us…”); “What you described” replaces “Flow understood”; step 1 says “This starts your pet’s check-in…”',
       w['reasonErr'] == 'Describe what’s happening with your pet before continuing.' and w['structured'] == 'What you described' and w['lead1'].startswith('This starts your pet’s check-in'), w)
    ok('No page errors (n467)', not errs, errs)
