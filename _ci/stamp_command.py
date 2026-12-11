"""Writes the ?v= of the Command Center's files (cc1, Dec 8 2026).

  python3 _ci/stamp_command.py .           after a change to command/*.js, command/app.css or assets/pvx-config.js
  python3 _ci/stamp_command.py . --check   says whether every address is current (the suite runs this: command_cc1)

A file's address carries the start of its SHA-256, as Flow's do (n383), so a changed file is a new address and no
browser or service worker keeps serving the old one. Two files name the others:
  command/index.html         names command/boot.js, app.css, settings.js, app.js and assets/pvx-config.js
  assets/pvx-appearance.js   names assets/pvx-config.js and assets/pvx-apply.js (it loads them on every staff page)
cc2 added assets/pvx-apply.js, and the pages that name the two files themselves because they don't load
pvx-appearance.js: client check-in, the family tracker, the form-verification page and Yakuri's pages.
cc3 added assets/pvx-scope.js (what a person's record lets them open, on screen), which two files load:
assets/pvx-appearance.js and yakuri/pvx-guard-n243.js. Yakuri's three pages name that guard beside them
("pvx-guard-n243.js?v="), so they are stamped after it.
cc4 added command/insights-core.js and command/insights.js (the Insights section), named by command/index.html.
cc5 added command/pulse.js and Anesia's engine (anesia/engine.js), which the Command Center now names too: a change to
the engine needs this script run, and cc1 fails until it is.
cc6 added the live mirror: the Command Center opens Anesia's own page (watch mode), so Anesia's page is stamped here too.
anesia/index.html names app.css, app.js and engine.js by relative address ("app.js?v=").
cc9 added command/now-core.js and command/now.js (today's charges and tonight, in Insights), and Treatment Sheets' store.js,
which now keeps each open sheet's charges for the Command Center: treatment/index.html names it by relative address.
cc11 added command/money-core.js and command/money.js (the Money section), named by command/index.html; then command/numbers.js (how figures move); cc13 command/floor-core.js and command/floor.js (the hospital now, on Pulse). cc15 command/more-core.js and command/more.js (stays, staffing ahead, scorecards, notes).
"""
import sys, os, re, hashlib

NAMES = {'command/index.html': ['command/boot.js', 'command/app.css', 'command/settings.js', 'command/insights-core.js', 'command/now-core.js', 'command/now.js', 'command/insights.js', 'command/money-core.js', 'command/money.js', 'command/numbers.js', 'command/program.js', 'command/floor-core.js', 'command/floor.js', 'command/more-core.js', 'command/more.js', 'anesia/engine.js', 'command/pulse.js', 'command/app.js', 'assets/pvx-config.js'],
         'assets/pvx-appearance.js': ['assets/pvx-config.js', 'assets/pvx-apply.js', 'assets/pvx-scope.js'],
         'yakuri/pvx-guard-n243.js': ['assets/pvx-scope.js']}
# cc2: the pages without a sign-in, and Yakuri's pages, name the reader and the applier themselves
for _page in ('checkin/index.html', 'flow-client-checkin.html', 'track.html', 'v/index.html',
              'yakuri/index.html', 'yakuri/interactions.html', 'yakuri/medical.html'):
    NAMES[_page] = ['assets/pvx-config.js', 'assets/pvx-apply.js']


def stamp(site, write=True):
    """returns the list of addresses that were stale"""
    stale = []
    for holder, files in NAMES.items():
        p = os.path.join(site, holder); t = open(p, encoding='utf-8').read(); new = t
        for f in files:
            v = hashlib.sha256(open(os.path.join(site, f), 'rb').read()).hexdigest()[:10]
            found = re.findall(r'/' + re.escape(f) + r'\?v=([0-9a-f]{10})', new)
            if not found: stale.append(f'{holder}: {f} is not named with a ?v='); continue
            if any(x != v for x in found): stale.append(f'{holder}: {f} should be ?v={v}, is ?v={found[0]}')
            new = re.sub(r'(/' + re.escape(f) + r'\?v=)[0-9a-f]{10}', r'\g<1>' + v, new)
        if write and new != t: open(p, 'w', encoding='utf-8').write(new)
    # cc3: Yakuri's pages name their guard by a relative address; the guard was stamped just above, so its own ?v= is final
    g = hashlib.sha256(open(os.path.join(site, 'yakuri/pvx-guard-n243.js'), 'rb').read()).hexdigest()[:10]
    for page in ('yakuri/index.html', 'yakuri/interactions.html', 'yakuri/medical.html'):
        p = os.path.join(site, page); t = open(p, encoding='utf-8').read()
        found = re.findall(r'pvx-guard-n243\.js\?v=([0-9a-f]{10})', t)
        if not found: stale.append(f'{page}: pvx-guard-n243.js is not named with a ?v='); continue
        if any(x != g for x in found):
            stale.append(f'{page}: pvx-guard-n243.js should be ?v={g}, is ?v={found[0]}')
            if write: open(p, 'w', encoding='utf-8').write(re.sub(r'(pvx-guard-n243\.js\?v=)[0-9a-f]{10}', r'\g<1>' + g, t))
    # cc6: Anesia's page names its own files by a relative address
    for page, files in (('anesia/index.html', ('anesia/app.css', 'anesia/app.js', 'anesia/engine.js')), ('treatment/index.html', ('treatment/store.js',))):
        p = os.path.join(site, page); t = open(p, encoding='utf-8').read(); new = t
        for f in files:
            v = hashlib.sha256(open(os.path.join(site, f), 'rb').read()).hexdigest()[:10]
            rx = r'(["\'])' + re.escape(os.path.basename(f)) + r'\?v=([0-9a-f]{10})'
            found = [m[1] for m in re.findall(rx, new)]
            if not found: stale.append(f'{page}: {os.path.basename(f)} is not named with a ?v='); continue
            if any(x != v for x in found): stale.append(f'{page}: {os.path.basename(f)} should be ?v={v}, is ?v={found[0]}')
            new = re.sub(rx, lambda m: m.group(1) + os.path.basename(f) + '?v=' + v, new)
        if write and new != t: open(p, 'w', encoding='utf-8').write(new)
    return stale


if __name__ == '__main__':
    site = sys.argv[1] if len(sys.argv) > 1 else '.'
    check = '--check' in sys.argv
    stale = stamp(site, write=not check)
    if check:
        print('\n'.join(stale) if stale else 'Command Center: every ?v= is current.'); sys.exit(1 if stale else 0)
    print(f'Command Center: {len(stale)} address(es) updated.' if stale else 'Command Center: nothing to update.')
