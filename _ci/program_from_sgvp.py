"""The intern program's calendar for the Command Center (cc19, Dec 11 2026).

  python3 _ci/program_from_sgvp.py .           writes command/program.js from sgvp/index.html
  python3 _ci/program_from_sgvp.py . --check   says whether command/program.js still matches (the suite runs this: cc19)

Pulse's "Interns on today" needs what only the SGVP page carries in its source: the blocks (PVX_CURR.periods), the two start
groups with their terms and phases, the services' names, the interns' names, the VCA holidays, the away placements, and the
published grid. The live parts (an admin's moves, time off, who is off on a holiday) come from Firestore as on SGVP. So a
change to the program on the SGVP page needs this script run, and cc19 fails until it is.
"""
import json, os, sys

KEYS = {'PVX_CURR': 'var PVX_CURR = ', 'PVX_EXTRA': 'window.PVX_EXTRA = ', 'SERVICES': 'const SERVICES = '}


def literal(src, marker):
    i = src.index(marker) + len(marker)
    value, _ = json.JSONDecoder().raw_decode(src[i:])
    return value


def build(site):
    src = open(os.path.join(site, 'sgvp/index.html'), encoding='utf-8').read()
    cur, extra, services = (literal(src, KEYS[k]) for k in ('PVX_CURR', 'PVX_EXTRA', 'SERVICES'))
    out = {
        'periods': [{'start': p['start'], 'end': p['end']} for p in cur['periods']],
        'groups': [{'name': g['name'], 'interns': g['interns'], 'start': g['start'], 'end': g['end'],
                    'blocks': [next(p['start'] for p in cur['periods'] if p['id'] == b) for b in g['blocks']],
                    'phases': [{'label': x['label'], 'start': x['start'], 'end': x['end']} for x in g.get('phases', [])] +
                              ([{'label': g['tail']['label'], 'start': g['tail']['start'], 'end': g['tail']['end']}] if g.get('tail') else [])}
                   for g in cur['groups'].values()],
        'services': [{'id': s['id'], 'name': s['name']} for s in services],
        'names': extra['names'],
        'holidays': extra['holidays'],
        'placements': [{'svc': x['svc'], 'start': x['start'], 'init': x['init'], 'title': x.get('title', ''), 'site': x.get('site', '')} for x in cur.get('placements', [])],
        'grid': cur['gridByDate'],
    }
    body = json.dumps(out, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return ('/* The intern program\'s calendar, copied from the SGVP page by _ci/program_from_sgvp.py (do not edit by hand).\n'
            '   Pulse\'s "Interns on today" (command/floor.js) reads it with the live grid, time off and holidays from Firestore. */\n'
            'window.ccProgram = ' + body + ';\n')


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else '.'
    path = os.path.join(site, 'command/program.js')
    want = build(site)
    if '--check' in sys.argv:
        have = open(path, encoding='utf-8').read() if os.path.exists(path) else ''
        if have != want:
            print('command/program.js is out of date with sgvp/index.html: run python3 _ci/program_from_sgvp.py .'); sys.exit(1)
        print('command/program.js matches the SGVP page.'); return
    open(path, 'w', encoding='utf-8').write(want); print('wrote', path, len(want), 'bytes')


if __name__ == '__main__':
    main()
