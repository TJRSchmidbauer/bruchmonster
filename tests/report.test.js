import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, classSummary, reportText, parseReport, classCsv, KIND_LIST, percent } from '../src/core/report.js';
import { defaultProfile, importProfile, exportProfile } from '../src/core/storage.js';
import { KIND_LABELS } from '../src/ui/worlds.js';

const prof = (name, mastery) => ({ ...defaultProfile(name, 'x1'), mastery });
const m = (right, wrong) => ({ right, wrong, last: 1 });

test('analyze: Staerken, Schwaechen und Nichtgeuebtes', () => {
  const a = analyze(prof('Mia', { kuerzen: m(9, 1), vergleichen: m(2, 6), platzieren: m(2, 1), ggt: m(4, 0) }));
  assert.deepEqual(a.strong.map((k) => k.kind), ['kuerzen']);
  assert.deepEqual(a.weak.map((k) => k.kind), ['vergleichen']);
  assert.ok(!a.weak.some((k) => k.kind === 'platzieren'), '3 Versuche, 67 % ist nicht schwach');
  assert.ok(!a.strong.some((k) => k.kind === 'ggt'), 'unter 5 Versuchen keine Staerke');
  assert.equal(a.untouched.length, KIND_LIST.length - 4);
  assert.equal(a.right, 17);
  assert.equal(a.wrong, 8);
  assert.equal(Math.round(a.rate * 100), 68);
});

test('analyze: leeres Profil und alte Spielstaende ohne Dojo-Arten', () => {
  const a = analyze(prof('Neu', {}));
  assert.equal(a.rate, null);
  assert.equal(a.strong.length + a.weak.length, 0);
  assert.equal(a.untouched.length, KIND_LIST.length);
});

test('analyze: hoechstens drei Staerken und Schwaechen, sortiert', () => {
  const mastery = {};
  for (const [i, k] of ['kuerzen', 'erweitern', 'addieren', 'subtrahieren', 'einmaleins'].entries()) mastery[k] = m(10 + i, 0);
  for (const [i, k] of ['ggt', 'kgv', 'vergleichen', 'rezept'].entries()) mastery[k] = m(i, 5);
  const a = analyze(prof('X', mastery));
  assert.equal(a.strong.length, 3);
  assert.equal(a.weak.length, 3);
  assert.equal(a.weak[0].kind, 'ggt');
});

test('Spielstand-Roundtrip: Analyse gleich vor und nach Export/Import (Speicherformat unberuehrt)', () => {
  const p = prof('Mia', { kuerzen: m(9, 1), ggt: m(1, 4) });
  const back = importProfile(exportProfile(p));
  assert.ok(back.ok);
  assert.deepEqual(analyze(back.profile).kinds, analyze(p).kinds);
});

test('classSummary: schwache Arten brauchen mindestens zwei Kinder', () => {
  const one = analyze(prof('A', { ggt: m(0, 5) }));
  assert.equal(classSummary([one]).needs.length, 0);
  const two = analyze(prof('B', { ggt: m(1, 4) }));
  const s = classSummary([one, two]);
  assert.deepEqual(s.needs.map((k) => k.kind), ['ggt']);
  assert.equal(s.kinds.find((k) => k.kind === 'ggt').attempts, 10);
});

test('Bericht: Text lesbar, Roundtrip ueber parseReport', () => {
  const p = prof('Mia Ä', { kuerzen: m(9, 1), vergleichen: m(2, 6), einmaleins: m(5, 5) });
  const t = reportText(p, KIND_LABELS, '2026-12-09');
  assert.match(t, /Name: Mia Ä/);
  assert.match(t, /Stärken/);
  assert.match(t, /Brüche kürzen: 90 % bei 10 Versuchen/);
  assert.match(t, /Brüche vergleichen: 25 % bei 8 Versuchen/);
  assert.ok(!/Münzen: |coins/i.test(t.replace('keine Münzen', '')), 'keine Spielstanddaten');
  const r = parseReport(t);
  assert.ok(r.ok);
  assert.equal(r.profile.name, 'Mia Ä');
  assert.deepEqual(analyze(r.profile).kinds.map((k) => [k.right, k.wrong]), analyze(p).kinds.map((k) => [k.right, k.wrong]));
});

test('parseReport: Abwehr kaputter und boeser Eingaben', () => {
  assert.equal(parseReport('hallo').reason, 'kein-bericht');
  assert.equal(parseReport('BRUCHMONSTER-BERICHT-1 {kaputt').reason, 'beschaedigt');
  assert.equal(parseReport(`BRUCHMONSTER-BERICHT-1 ${JSON.stringify({ v: 1, name: 'A', kinds: { kuerzen: [-1, 2] } })}`).reason, 'beschaedigt');
  assert.equal(parseReport(`BRUCHMONSTER-BERICHT-1 ${JSON.stringify({ v: 1, name: 'A', kinds: { kuerzen: [1.5, 2] } })}`).reason, 'beschaedigt');
  assert.equal(parseReport(`BRUCHMONSTER-BERICHT-1 ${JSON.stringify({ v: 2, name: 'A', kinds: {} })}`).reason, 'beschaedigt');
  assert.equal(parseReport('x'.repeat(30_000)).reason, 'zu-gross');
  const ok = parseReport(`BRUCHMONSTER-BERICHT-1 ${JSON.stringify({ v: 1, name: '‮ab​'.padEnd(40, 'z'), kinds: { kuerzen: [1, 2], __proto__x: [1, 1], gibtsnicht: [1, 1] } })}`);
  assert.ok(ok.ok);
  assert.equal(ok.profile.name.length, 20);
  assert.ok(!/[‮​]/.test(ok.profile.name));
  assert.deepEqual(Object.keys(ok.profile.mastery), ['kuerzen']);
});

test('classCsv: BOM, Semikolon, Anfuehrungszeichen, Formel-Schutz, eine Spalte je Aufgabenart', () => {
  const a = analyze(prof('=SUMME(A1);"x"', { kuerzen: m(9, 1) }));
  const b = analyze(prof('Ben', {}));
  const csv = classCsv([a, b], KIND_LABELS, '2026-12-09');
  assert.ok(csv.startsWith('﻿Name;Stand;Richtig;Falsch;Trefferquote %;'));
  const rows = csv.trim().split('\r\n');
  assert.equal(rows.length, 3);
  assert.equal(rows[0].split(';').length, 9 + KIND_LIST.length);
  assert.ok(rows[1].startsWith('"\'=SUMME(A1);""x"""'), rows[1].slice(0, 40));
  assert.ok(rows[2].includes(';alles;'));
  assert.ok(rows[0].includes('Fördertipps'));
  assert.equal(percent(0.456), '46 %');
});

test('Foerderhinweise: jede Aufgabenart hat Ursache und Tipp, der Bericht nennt sie bei Uebungsbedarf', async () => {
  const { FOERDER } = await import('../src/core/foerder.js');
  for (const { kind } of KIND_LIST) {
    assert.ok(FOERDER[kind]?.ursache.length > 20 && FOERDER[kind]?.tipp.length > 20, kind);
  }
  assert.deepEqual(Object.keys(FOERDER).sort(), KIND_LIST.map((e) => e.kind).sort());
  const t = reportText(prof('Mia', { vergleichen: m(2, 6) }), KIND_LIST.reduce((o, e) => ({ ...o, [e.kind]: e.kind }), {}), '2026-12-09');
  assert.match(t, /Förderhinweise/);
  assert.match(t, /Mögliche Ursache: Ganzzahldenken/);
  assert.ok(parseReport(t).ok, 'Bericht bleibt lesbar');
  const clean = reportText(prof('Ben', { kuerzen: m(9, 1) }), {}, '2026-12-09');
  assert.ok(!/Förderhinweise/.test(clean));
});

test('Lernplattform: Moodle-XML ist wohlgeformt, Aufgabentext nennt den Weg, Prompt enthaelt die Regeln', async () => {
  const { moodleXml, AUFGABENTEXT, KI_PROMPT } = await import('../src/core/lernplattform.js');
  const { parseHTML } = await import('linkedom');
  const xml = moodleXml();
  assert.ok(xml.startsWith('<?xml'));
  const doc = parseHTML(xml.replace(/^<\?xml[^>]*>/, '')).document;
  assert.equal(doc.querySelectorAll('question').length, 1);
  assert.equal(doc.querySelector('question').getAttribute('type'), 'essay');
  assert.equal(xml.split('<![CDATA[').length, xml.split(']]>').length, 'CDATA offen/zu gleich viele');
  assert.match(AUFGABENTEXT, /Lernbericht für die Lehrkraft/);
  assert.match(KI_PROMPT, /Erfinde nichts/);
  assert.match(KI_PROMPT, /\[Berichte hier einfügen\]/);
});

test('docs/lernplattform stimmt mit den Textbausteinen überein (node scripts/export-lernplattform.mjs)', async () => {
  const fs = await import('node:fs');
  const { moodleXml, AUFGABENTEXT, KI_PROMPT } = await import('../src/core/lernplattform.js');
  const read = (f) => fs.readFileSync(new URL(`../docs/lernplattform/${f}`, import.meta.url), 'utf8');
  assert.equal(read('bruchmonster-lernbericht-frage.xml'), moodleXml());
  assert.equal(read('aufgabentext-fuer-kinder.txt'), `${AUFGABENTEXT}\n`);
  assert.equal(read('ki-prompt-foerderanalyse.txt'), `${KI_PROMPT}\n`);
});

test('classPrompt: Prompt mit Zahlen je Kind, ohne Platzhalter und ohne Spielstanddaten', async () => {
  const { classPrompt } = await import('../src/core/lernplattform.js');
  const { FOERDER } = await import('../src/core/foerder.js');
  const a = analyze(prof('Mia', { kuerzen: m(9, 1), vergleichen: m(2, 6) }));
  const b = analyze(prof('Ben', {}));
  const t = classPrompt([a, b], KIND_LABELS, FOERDER);
  assert.ok(!t.includes('[Berichte hier einfügen]'));
  assert.match(t, /Name: Mia/);
  assert.match(t, /Brüche kürzen \(90 %, 10 Versuche\)/);
  assert.match(t, /Ganzzahldenken/);
  assert.match(t, /Name: Ben\nNoch nichts geübt/);
  assert.match(t, /Erfinde nichts/);
  assert.ok(!/coins|owned|BRUCHMONSTER-BERICHT/.test(t));
});
