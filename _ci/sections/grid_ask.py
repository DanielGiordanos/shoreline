"""Answers Grid's own alert (n622, #pvx-ask) in a check the way pg.on('dialog') answered the browser's confirm(),
and records what it asked: the title, a blank line, then the message."""
HOOK = r"""(()=>{ if (window.__askHook) return; window.__askHook = 1; if (window.__askAnswer === undefined) window.__askAnswer = true;
  new MutationObserver(() => { const d = document.getElementById('pvx-ask'); if (!d || d.__seen) return; d.__seen = 1;
    const txt = d.querySelector('h2').textContent + '\n\n' + [...d.querySelectorAll('p')].map(p => p.textContent).join('\n');
    try { window.__askSeen(txt); } catch (e) {}
    const a = window.__askAnswer; if (a === null) return; setTimeout(() => { const b = d.querySelector('[data-a="' + (a ? 1 : 0) + '"]'); if (b) b.click(); }, 0);
  }).observe(document, {childList: true, subtree: true}); })(); 0"""


async def ask_on(pg, answer=True, log=None):
    """answer: True chooses the action, False chooses Cancel, None leaves the alert open. Returns the list it records into."""
    log = [] if log is None else log
    pg._ask_log = log
    if not getattr(pg, '_ask_bound', False):
        async def seen(t): pg._ask_log.append(t)
        await pg.expose_function('__askSeen', seen); pg._ask_bound = True
        await pg.context.add_init_script(HOOK)
    await pg.evaluate("a => { window.__askAnswer = a; }", answer)
    await pg.evaluate(HOOK)
    return log
