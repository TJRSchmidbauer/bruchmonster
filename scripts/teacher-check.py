#!/usr/bin/env python3
"""Prueft Lehrkraft-Ansicht, Lernbericht-Download und Fehler-Training im echten Browser (Dateien aus /tmp/cls,
erzeugt vom Aufrufer). Aufruf: python3 scripts/teacher-check.py"""
import pathlib, sys, json
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML = 'file://' + str(ROOT / 'dist/bruchmonster.html')
CLS = pathlib.Path('/tmp/cls')
ok = fail = 0
def check(name, cond, extra=''):
    global ok, fail
    if cond: ok += 1
    else: fail += 1
    print(('OK   ' if cond else 'FAIL ') + name + (f'  {extra}' if extra and not cond else ''))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox'])
    ctx = b.new_context(accept_downloads=True, viewport={'width': 1000, 'height': 900})
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(HTML); pg.wait_for_timeout(300)

    pg.click('[data-act="lehrer"]'); pg.wait_for_selector('.screen--lehrer')
    pg.set_input_files('#lehrer-dateien', [str(CLS / 'mia.json'), str(CLS / 'ben.json'), str(CLS / 'zoe-bericht.txt'), str(CLS / 'kaputt.json')])
    pg.wait_for_selector('.lehrer__table'); pg.wait_for_timeout(300)
    rows = pg.locator('.lehrer__table tbody tr')
    check('drei Kinder gelesen', rows.count() == 3, rows.count())
    check('kaputte Datei gemeldet', 'kaputt.json' in pg.inner_text('.notice'), pg.inner_text('.notice'))
    txt = pg.inner_text('.lehrer__table')
    check('Mia: Stärke Kürzen, Üben Vergleichen', 'Brüche kürzen' in txt and 'Brüche vergleichen' in txt)
    check('Bericht als Quelle', '(Bericht)' in txt and '(Spielstand)' in txt)
    check('Klassenüberblick nennt ggT', 'Größter gemeinsamer Teiler' in pg.inner_text('#klasse-h ~ p'), pg.inner_text('#klasse-h ~ p'))
    pg.fill('#lehrer-codes', (CLS / 'code.txt').read_text())
    pg.click('[data-act="lehrer-codes"]'); pg.wait_for_timeout(300)
    check('zwei Codes dazu', pg.locator('.lehrer__table tbody tr').count() == 5, pg.locator('.lehrer__table tbody tr').count())
    pg.fill('#lehrer-codes', 'Abgabe 1:\n' + (CLS / 'zoe-bericht.txt').read_text() + '\nAbgabe 2:\n' + (CLS / 'zoe-bericht.txt').read_text().replace('Zoe', 'Zed'))
    pg.click('[data-act="lehrer-codes"]'); pg.wait_for_timeout(300)
    check('zwei eingefügte Berichte', pg.locator('.lehrer__table tbody tr').count() == 7, pg.locator('.lehrer__table tbody tr').count())
    check('Förderhinweis in der Klassenübersicht', pg.locator('.lehrer__foerder details').count() >= 1)
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.click('[data-act="lehrer-ki"]'); pg.wait_for_timeout(400)
    clip = pg.evaluate('navigator.clipboard.readText()')
    check('KI-Auftrag in der Zwischenablage', 'Name: Mia' in clip and 'Erfinde nichts' in clip, clip[:60])
    for act, name, needle in [('lp-xml', '.xml', b'<quiz>'), ('lp-text', '.txt', 'Lernbericht aus Bruchmonster'.encode()), ('lp-prompt', '.txt', 'Erfinde nichts'.encode())]:
        with pg.expect_download() as dl:
            pg.click(f'[data-act="{act}"]')
        content = pathlib.Path(dl.value.path()).read_bytes()
        check(f'Download {act}', dl.value.suggested_filename.endswith(name) and needle in content, dl.value.suggested_filename)
    with pg.expect_download() as d:
        pg.click('[data-act="lehrer-csv"]')
    path = d.value.suggested_filename
    data = pathlib.Path(d.value.path()).read_bytes()
    check('CSV-Name', path.startswith('bruchmonster-klasse-') and path.endswith('.csv'), path)
    check('CSV mit BOM und Zeilen', data.startswith(b'\xef\xbb\xbfName;') and data.decode('utf-8-sig').count('\r\n') == 8, data[:60])
    pg.click('text=Entfernen >> nth=0'); pg.wait_for_timeout(200)
    check('Entfernen', pg.locator('.lehrer__table tbody tr').count() == 6)
    pg.click('text=Zurück'); pg.wait_for_selector('#neuer-name')

    # Kind: spielen, Fehler machen, Lernbericht, Fehler-Training
    pg.fill('#neuer-name', 'Tim'); pg.click('[data-act="create"]'); pg.wait_for_selector('.hub__monster')
    check('kein Fehler-Training ohne Fehler', pg.locator('[data-act="training"]').count() == 0)
    with pg.expect_download() as d:
        pg.click('[data-act="report"]')
    rep = pathlib.Path(d.value.path()).read_text()
    check('Lernbericht-Datei', 'Bruchmonster – Lernbericht' in rep and 'BRUCHMONSTER-BERICHT-1 ' in rep and 'Name: Tim' in rep)
    check('Lernbericht ohne Spielstandfelder', 'coins' not in rep and 'owned' not in rep)
    # Profil mit Fehlern per Code laden (alter Spielstand ohne Dojo-Eintraege)
    pg.click('.topbar__name'); pg.wait_for_selector('#import-code')
    code = (CLS / 'code.txt').read_text().split()[0]
    pg.fill('#import-code', code); pg.click('[data-act="load-code"]'); pg.wait_for_selector('.hub__monster')
    check('Fehler-Training erscheint bei Übungsbedarf', pg.locator('[data-act="training"]').count() == 1)
    pg.click('[data-act="training"]'); pg.wait_for_selector('[data-act="training-start"]')
    check('Training nennt ggT', 'Größter gemeinsamer Teiler' in pg.inner_text('.lead'))
    pg.click('[data-act="training-start"]'); pg.wait_for_selector('.dots')
    prompt = pg.inner_text('.prompt') if pg.query_selector('.prompt') else pg.inner_text('.screen')
    check('Training zeigt ggT-Aufgabe', any(w in prompt for w in ('ggT', 'Teiler', 'kürzen', 'Bänder', 'Quadrat')), prompt[:80])
    pg.screenshot(path='/tmp/training.png')
    b.close()
print(f'{ok} von {ok + fail} Pruefungen bestanden; Konsolenfehler: {errs}')
sys.exit(0 if fail == 0 and not errs else 1)
