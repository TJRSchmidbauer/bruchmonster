#!/usr/bin/env python3
"""Prueft das SCORM-Paket im echten Browser mit einer nachgebauten SCORM-1.2-Schnittstelle (window.API).
Vorher: node scripts/build-scorm.mjs und die Dateien in /tmp/cls (siehe teacher-check.py). Aufruf: python3 scripts/scorm-check.py"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCO = 'file://' + str(ROOT / 'dist/scorm/index.html')
CLS = pathlib.Path('/tmp/cls')
code = (CLS / 'code.txt').read_text().split()[0]
ok = fail = 0
def check(name, cond, extra=''):
    global ok, fail
    if cond: ok += 1
    else: fail += 1
    print(('OK   ' if cond else 'FAIL ') + name + (f'  {extra}' if extra and not cond else ''))

MOCK = """
window.__calls = [];
window.API = {
  LMSInitialize: (x) => { window.__calls.push(['init']); return 'true'; },
  LMSGetValue: (k) => k === 'cmi.core.student_name' ? 'Mustermann, Cem' : '',
  LMSSetValue: (k, v) => { window.__calls.push([k, v]); return 'true'; },
  LMSCommit: () => { window.__calls.push(['commit']); return 'true'; },
  LMSFinish: () => { window.__calls.push(['finish']); return 'true'; },
};
"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox'])
    errs = []
    reqs = []
    # mit Lernplattform
    pg = b.new_context(viewport={'width': 800, 'height': 900}).new_page()
    pg.add_init_script(MOCK)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('request', lambda r: reqs.append(r.url) if not r.url.startswith(('file:', 'data:')) else None)
    pg.goto(SCO); pg.wait_for_selector('#code')
    pg.fill('#code', 'quatsch'); pg.click('[data-act="submit"]'); pg.wait_for_timeout(200)
    check('Fehlermeldung bei falschem Code', 'Spielstand-Code' in pg.inner_text('.warn'))
    check('nichts gemeldet bei Fehler', pg.evaluate('window.__calls.length') == 0)
    pg.fill('#code', code); pg.click('[data-act="submit"]'); pg.wait_for_selector('#erg-h')
    calls = pg.evaluate('window.__calls')
    d = {k: v for k, *v in calls if k not in ('init', 'commit', 'finish')}
    check('Ergebnis angezeigt', 'Cem' in pg.inner_text('#erg-h'))
    check('Meldung an die Lernplattform', 'Deine Lehrkraft sieht dein Ergebnis' in pg.inner_text('[role=status]'))
    check('Initialisierung und Commit', calls[0][0] == 'init' and calls[-1][0] == 'commit')
    check('Gesamtquote 17 %', d.get('cmi.core.score.raw') == ['17'], d.get('cmi.core.score.raw'))
    check('Status completed', d.get('cmi.core.lesson_status') == ['completed'])
    check('19 Ziele', sum(1 for k in d if k.startswith('cmi.objectives.') and k.endswith('.id')) == 19)
    check('Name und Konto', 'Cem (Konto: Mustermann, Cem)' in d.get('cmi.interactions.0.student_response', [''])[0])
    check('Foerderhinweis fuer ggT', any('Ursache' in v[0] for k, v in d.items() if k.endswith('student_response')))
    # Fremde Datei (versiegelte Sicherungsdatei als Text) geht auch
    sealed = (CLS / 'mia.json').read_text()
    pg.fill('#code', sealed); pg.click('[data-act="submit"]'); pg.wait_for_timeout(300)
    check('Sicherungsdatei als Text', 'Mia' in pg.inner_text('#erg-h'))
    pg.screenshot(path='/tmp/scorm.png', full_page=True)
    # ohne Lernplattform
    pg2 = b.new_context().new_page()
    pg2.on('pageerror', lambda e: errs.append(str(e)))
    pg2.goto(SCO); pg2.fill('#code', code); pg2.click('[data-act="submit"]'); pg2.wait_for_selector('#erg-h')
    check('ohne Lernplattform: Hinweis', 'keine Lernplattform' in pg2.inner_text('[role=status]'))
    check('keine Netzanfragen', not reqs, reqs)
    check('kein null im Text', 'null' not in pg2.inner_text('#app'))
    b.close()
print(f'{ok} von {ok + fail} Pruefungen bestanden; Konsolenfehler: {errs}')
sys.exit(0 if fail == 0 and not errs else 1)
