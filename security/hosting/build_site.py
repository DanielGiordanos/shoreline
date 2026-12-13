#!/usr/bin/env python3
"""Assemble what Firebase Hosting serves for shoreline.pravix.app into _site/ (Dec 12 2026; security audit of Dec 7,
findings H2 and M3: plain HTTP and no security headers on GitHub Pages).

Serves the same files GitHub Pages serves today: every tracked file, except a path with any part starting with "_" or "."
(GitHub Pages' Jekyll build never published those: _source/, _ci/, .github/), plus what no page needs and nobody outside
should read: security/ (tests and this script), the Firestore rules, firebase.json and the Pages CNAME.
Usage: python3 security/hosting/build_site.py [repo] [out]   (defaults: this repo, <repo>/_site)"""
import os, shutil, subprocess, sys

repo = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..'))
out = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(repo, '_site'))
SKIP_TOP = {'security', 'firebase.json', 'CNAME', '.firebaserc'}

def served(path):
    parts = path.split('/')
    if any(p.startswith(('_', '.')) for p in parts): return False
    if parts[0] in SKIP_TOP or parts[0].startswith('firestore.rules'): return False
    return True

files = [f for f in subprocess.run(['git', '-C', repo, 'ls-files', '-z'], capture_output=True, check=True).stdout.decode().split('\0') if f]
shutil.rmtree(out, ignore_errors=True)
n = size = 0
for f in files:
    if not served(f) or not os.path.isfile(os.path.join(repo, f)): continue
    dst = os.path.join(out, f); os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(os.path.join(repo, f), dst); n += 1; size += os.path.getsize(dst)
print(f'{n} files, {size / 1e6:.1f} MB -> {out}')
