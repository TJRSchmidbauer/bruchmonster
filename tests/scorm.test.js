import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scormId, scormPlan, findApi, report, objectiveStatus } from '../src/scorm/scorm.js';
import { KIND_LIST } from '../src/core/report.js';

const m = (right, wrong) => ({ right, wrong, last: 1 });
const prof = (mastery) => ({ name: 'Mia', mastery });
const get = (plan, key) => plan.find(([k]) => k === key)?.[1];

test('scormId: nur Buchstaben, Ziffern, - und _', () => {
  assert.equal(scormId('Brüche kürzen'), 'Brueche_kuerzen');
  assert.equal(scormId('Größter gemeinsamer Teiler (ggT)'), 'Groesster_gemeinsamer_Teiler_ggT');
  for (const e of KIND_LIST) assert.match(scormId(e.kind), /^[A-Za-z0-9_-]+$/);
});

test('scormPlan: Gesamtquote, Status, ein Ziel je Aufgabenart', () => {
  const plan = scormPlan(prof({ kuerzen: m(9, 1), vergleichen: m(2, 6), ggt: m(1, 1) }), 'Mia Muster');
  assert.equal(get(plan, 'cmi.core.score.raw'), '60');
  assert.equal(get(plan, 'cmi.core.lesson_status'), 'completed');
  assert.equal(get(plan, 'cmi.core.score.max'), '100');
  const ids = plan.filter(([k]) => /^cmi\.objectives\.\d+\.id$/.test(k)).map(([, v]) => v);
  assert.equal(ids.length, KIND_LIST.length);
  assert.equal(new Set(ids).size, ids.length, 'Kennungen eindeutig');
  const at = (kind) => KIND_LIST.findIndex((e) => e.kind === kind);
  assert.equal(get(plan, `cmi.objectives.${at('kuerzen')}.status`), 'passed');
  assert.equal(get(plan, `cmi.objectives.${at('vergleichen')}.status`), 'failed');
  assert.equal(get(plan, `cmi.objectives.${at('ggt')}.status`), 'incomplete');
  assert.equal(get(plan, `cmi.objectives.${at('kgv')}.status`), 'not attempted');
  assert.equal(get(plan, `cmi.objectives.${at('kgv')}.score.raw`), undefined);
  assert.equal(get(plan, `cmi.objectives.${at('vergleichen')}.score.raw`), '25');
});

test('scormPlan: Interaktionen nennen Name, Staerken und Foerderhinweise, Antworten hoechstens 255 Zeichen', () => {
  const plan = scormPlan(prof({ kuerzen: m(9, 1), vergleichen: m(2, 6) }), 'Mia Muster');
  assert.match(get(plan, 'cmi.interactions.0.student_response'), /Mia \(Konto: Mia Muster\)/);
  assert.equal(get(plan, 'cmi.interactions.1.result'), 'correct');
  assert.equal(get(plan, 'cmi.interactions.2.result'), 'wrong');
  assert.match(get(plan, 'cmi.interactions.2.student_response'), /Ganzzahldenken/);
  for (const [k, v] of plan) {
    if (k.endsWith('student_response')) assert.ok(v.length <= 255, k);
    if (k.endsWith('.id')) assert.match(v, /^[A-Za-z0-9_-]+$/, `${k}=${v}`);
  }
});

test('scormPlan: leerer Spielstand ist "incomplete" ohne Punktzahl', () => {
  const plan = scormPlan(prof({}));
  assert.equal(get(plan, 'cmi.core.lesson_status'), 'incomplete');
  assert.equal(get(plan, 'cmi.core.score.raw'), undefined);
});

test('objectiveStatus', () => {
  assert.equal(objectiveStatus({ kind: 'a', attempts: 5, rate: 0.7 }, new Set()), 'completed');
});

test('findApi: sucht in den uebergeordneten Fenstern', () => {
  const api = { LMSInitialize() {} };
  const top = { API: api }; top.parent = top;
  const mid = { parent: top };
  const sco = { parent: mid };
  assert.equal(findApi(sco), api);
  const lonely = {}; lonely.parent = lonely;
  assert.equal(findApi(lonely), null);
  const blocked = { get API() { throw new Error('cross-origin'); }, parent: null };
  assert.equal(findApi(blocked), null);
});

test('report: sendet alle Felder, committet, ohne Schnittstelle ein Fehlerergebnis', () => {
  const calls = [];
  const api = {
    LMSInitialize: (x) => { calls.push(['init', x]); return 'true'; },
    LMSSetValue: (k, v) => { calls.push([k, v]); return 'true'; },
    LMSCommit: () => { calls.push(['commit']); return 'true'; },
  };
  const plan = scormPlan(prof({ kuerzen: m(9, 1) }));
  const r = report(api, plan);
  assert.equal(r.ok, true);
  assert.equal(calls[0][0], 'init');
  assert.equal(calls.at(-1)[0], 'commit');
  assert.equal(calls.length, plan.length + 2);
  assert.equal(report(null, plan).ok, false);
  assert.equal(report({ LMSInitialize: () => 'false' }, plan).ok, false);
  assert.equal(report({ LMSInitialize: () => { throw new Error('x'); } }, plan).ok, false);
});
