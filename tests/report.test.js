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
  assert.equal(rows[0].split(';').length, 8 + KIND_LIST.length);
  assert.ok(rows[1].startsWith('"\'=SUMME(A1);""x"""'), rows[1].slice(0, 40));
  assert.ok(rows[2].includes(';alles;'));
  assert.equal(percent(0.456), '46 %');
});
