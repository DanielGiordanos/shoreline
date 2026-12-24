"""n725 · Forms against the HIG: Color wells, Combo boxes, Digit entry views (round 26 of Forms' own pass).
Forms on the fake Firebase with the synthetic t700 consent PDF; made-up questions, no names."""
from core import *
from forms_t700 import forms700, add700

PICK = "(t=>{const e=[...document.querySelectorAll('.bitem')].find(x=>x.textContent.includes(t));if(e)e.click();return !!e})"
LIST = """(id=>{const i=document.getElementById(id),l=document.getElementById(id+'-list');if(!i||!l)return null;const r=l.getBoundingClientRect(),q=i.getBoundingClientRect();
 return {open:!l.hidden,exp:i.getAttribute('aria-expanded'),heads:[...l.querySelectorAll('h5')].map(e=>e.textContent),items:[...l.querySelectorAll('[role=option] span')].map(e=>e.textContent),
  w:[Math.round(r.width),Math.round(q.width)],h:Math.min(999,...[...l.querySelectorAll('[role=option]')].map(e=>Math.round(e.getBoundingClientRect().height))),
  cut:[...l.querySelectorAll('[role=option]')].filter(e=>e.scrollWidth>e.clientWidth+1).length,seen:r.top>=0&&r.bottom<=innerHeight+1}})"""
VAL = "(id=>(document.getElementById(id)||{}).value)"
CHEV = "(()=>{const c=document.querySelector('[data-combo=blabel]');return c?getComputedStyle(c).display:''})()"


async def choice(pg):
    """make the form's tick box one of several boxes"""
    await pg.evaluate(PICK, 'Agree'); await pg.wait_for_timeout(300)
    await pg.evaluate("(document.querySelector('[data-act=change]')||{click(){}}).click()"); await pg.wait_for_timeout(200)
    await pg.evaluate("document.querySelector('[data-src=\"family.choice\"]').click()"); await pg.wait_for_timeout(300)


async def put(pg, id, txt):
    await pg.focus('#' + id); await pg.evaluate("document.activeElement.select()"); await pg.keyboard.type(txt); await pg.wait_for_timeout(120)


async def twin(pg):
    """copy the selected box and paste it: a second box on the same question"""
    await pg.keyboard.press('Escape'); await pg.evaluate("document.activeElement.blur()")
    await pg.evaluate("document.querySelector('.page .box.on').focus()")
    await pg.evaluate("""(()=>{const d=new DataTransfer();const f=k=>document.activeElement.dispatchEvent(new ClipboardEvent(k,{bubbles:true,cancelable:true,clipboardData:d}));f('copy');f('paste')})()""")
    await pg.wait_for_timeout(500)


@section(id='t725', title='n725 · Forms: Color wells, Combo boxes, Digit entry views (the question and its answers are combo boxes, one question stays one question, the question has its Spanish)',
         apps=['forms'], topics=['fields', 'keyboard', 'touch', 'data'], engines=('chromium', 'webkit'))
async def s_t725(br):
    allerrs = []
    ctx, pg, errs = await forms700(br, dark=True)
    await add700(pg); await pg.wait_for_timeout(400); await choice(pg)
    has = await pg.evaluate("!!document.getElementById('bgroup-list')")
    ok('n725: the question and its answer are combo boxes, each with its own list', has, has)
    if not has: await ctx.close(); return
    await put(pg, 'bgroup', 'Blood products if needed?'); await put(pg, 'bgroupes', 'Hemoderivados?')
    # the answer: a chevron on a Mac, likely answers under headings, the Spanish comes along
    chev = await pg.evaluate(CHEV)
    await pg.click('[data-combo=blabel]'); await pg.wait_for_timeout(150); a = await pg.evaluate(LIST, 'blabel')
    foc = await pg.evaluate("document.activeElement.id")
    await pg.click('#blabel-list [role=option]:has-text("Yes")'); await pg.wait_for_timeout(200)
    yes = [await pg.evaluate(VAL, 'blabel'), await pg.evaluate(VAL, 'blabeles'), (await pg.evaluate(LIST, 'blabel'))['open'], await pg.evaluate("document.querySelector('.bitem.on b,.bitem[aria-selected=true] b').textContent")]
    ok('n725: on a Mac a chevron opens the list with the cursor kept in the field; common answers under a heading, as wide as the field, none cut',
       chev != 'none' and foc == 'blabel' and a['open'] and a['exp'] == 'true' and 'Common answers' in a['heads'] and {'Yes', 'No'} <= set(a['items']) and a['w'][0] == a['w'][1] and not a['cut'] and a['seen'], (chev, foc, a))
    ok('n725: choosing Yes fills its Spanish too and names the box', yes[0] == 'Yes' and yes[1] == 'Sí' and not yes[2] and yes[3].startswith('Yes'), yes)
    # a second box on the same question
    await twin(pg)
    await pg.focus('#blabel'); await pg.evaluate("document.activeElement.select()"); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(150)
    b2 = await pg.evaluate(LIST, 'blabel')
    await pg.keyboard.type('n'); await pg.wait_for_timeout(120); nar = await pg.evaluate(LIST, 'blabel')
    await pg.keyboard.press('ArrowDown'); act = await pg.evaluate("document.getElementById(document.activeElement.getAttribute('aria-activedescendant')||'x')?.textContent")
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    no = [await pg.evaluate(VAL, 'blabel'), await pg.evaluate(VAL, 'blabeles')]
    same = await pg.evaluate("document.getElementById('gsame').textContent")
    ok('n725: an answer another box already gives isn\'t offered again; typing narrows the list; ↓ and Return choose',
       'Yes' not in b2['items'] and nar['items'] == ['No'] and act == 'No' and no == ['No', 'No'] and same == 'Other answers: Yes', (b2, nar, act, no, same))
    # Escape closes only the list
    await pg.keyboard.press('Alt+ArrowDown'); await pg.wait_for_timeout(120); o1 = (await pg.evaluate(LIST, 'blabel'))['open']
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
    o2 = [(await pg.evaluate(LIST, 'blabel') or {}).get('open'), await pg.evaluate("document.activeElement.id")]
    ok('n725: ⌥↓ opens the whole list and Escape closes only the list: the box stays selected', o1 and o2 == [False, 'blabel'], (o1, o2))
    # typed a little differently, it's still one question; its Spanish is shared
    await put(pg, 'bgroup', 'something else'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(150)
    alone = await pg.evaluate("document.getElementById('gsame').textContent")
    await put(pg, 'bgroup', 'blood products, if needed '); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(250)
    one = [await pg.evaluate(VAL, 'bgroup'), await pg.evaluate(VAL, 'bgroupes'), await pg.evaluate("document.getElementById('gsame').textContent")]
    ok('n725: the same question typed a little differently joins the one on the form, with its Spanish, and the field says which answers it has',
       alone == 'No other box has this question yet.' and one == ['Blood products if needed?', 'Hemoderivados?', 'Other answers: Yes'], (alone, one))
    await put(pg, 'bgroupes', 'Productos sanguíneos'); await pg.wait_for_timeout(1500)
    await pg.evaluate(PICK, 'Yes'); await pg.wait_for_timeout(300); es = await pg.evaluate(VAL, 'bgroupes')
    ok('n725: the question\'s Spanish is kept once for all its boxes', es == 'Productos sanguíneos', es)
    # another form offers it
    await pg.evaluate("document.querySelector('[data-act=back]').click()"); await pg.wait_for_timeout(1200)
    await add700(pg); await pg.wait_for_timeout(500); await choice(pg)
    f2 = await pg.evaluate(LIST, 'bgroup')
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    v2 = [await pg.evaluate(VAL, 'bgroup'), await pg.evaluate(VAL, 'bgroupes')]
    await pg.evaluate("document.activeElement.blur()"); await pg.keyboard.press('ControlOrMeta+z'); await pg.wait_for_timeout(400)
    v3 = await pg.evaluate(VAL, 'bgroup')
    ok('n725: a question from another form is offered at once, brings its Spanish, and one Undo takes it back',
       f2['open'] and f2['heads'] == ['On other forms'] and f2['items'] == ['Blood products if needed?'] and v2 == ['Blood products if needed?', 'Productos sanguíneos'] and v3 == '', (f2, v2, v3))
    allerrs += errs; await ctx.close()

    # iPhone, light: no chevron, a tap opens, 44 pt, 16 px
    ctx, pg, errs = await forms700(br, vp=(390, 844), dark=False, touch=True)
    await add700(pg); await pg.wait_for_timeout(400); await choice(pg); await put(pg, 'bgroup', 'Blood products?')
    await pg.wait_for_timeout(300); await pg.tap('#blabel'); await pg.wait_for_timeout(400)
    t = await pg.evaluate(LIST, 'blabel'); c2 = await pg.evaluate(CHEV); fz = await pg.evaluate("['bgroup','bgroupes','blabel','blabeles'].map(i=>parseFloat(getComputedStyle(document.getElementById(i)).fontSize))")
    await pg.tap('#blabel-list [role=option]:has-text("No")'); await pg.wait_for_timeout(200)
    tv = [await pg.evaluate(VAL, 'blabel'), (await pg.evaluate(LIST, 'blabel'))['open']]
    allerrs += errs; await ctx.close()
    ok('n725: on an iPhone a tap in the field opens the list (no chevron), choices are 44 pt, the fields 16 px so Safari doesn\'t zoom, and a tap chooses',
       t['open'] and c2 == 'none' and t['h'] >= 44 and t['seen'] and min(fz) >= 16 and tv == ['No', False], (t, c2, fz, tv))
    ok('n725: no page errors', not allerrs, allerrs[:3])
