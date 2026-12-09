// Lernbericht: Staerken und Schwaechen aus den Uebungsergebnissen. Reine Logik ohne UI.
// Grundlage ist nur profile.mastery = { art: { right, wrong, last } }; am Speicherformat aendert sich nichts.
import { KINDS } from '../tasks/generators.js';
import { FOERDER } from './foerder.js';

export const KIND_LIST = Object.entries(KINDS).flatMap(([world, kinds]) => kinds.map((kind) => ({ world, kind })));
const KNOWN = new Set(KIND_LIST.map((e) => e.kind));

// Mindestversuche und Grenzen. "Stark": mindestens 5 Versuche, mindestens 80 % richtig.
// "Uebungsbedarf": mindestens 3 Versuche, unter 60 % richtig.
export const STRONG = { attempts: 5, rate: 0.8 };
export const WEAK = { attempts: 3, rate: 0.6 };
export const TOP = 3;

const pct = (x) => Math.round(x * 100);

// profile: { name, mastery }. Gibt je Aufgabenart die Zahlen und die Einordnung zurueck.
export function analyze(profile) {
  const mastery = profile.mastery ?? {};
  const kinds = KIND_LIST.map(({ world, kind }) => {
    const m = mastery[kind] ?? { right: 0, wrong: 0, last: 0 };
    const attempts = m.right + m.wrong;
    return { world, kind, right: m.right, wrong: m.wrong, attempts, rate: attempts > 0 ? m.right / attempts : null, last: m.last || 0 };
  });
  const strong = kinds.filter((k) => k.attempts >= STRONG.attempts && k.rate >= STRONG.rate)
    .sort((a, b) => b.rate - a.rate || b.attempts - a.attempts).slice(0, TOP);
  const weak = kinds.filter((k) => k.attempts >= WEAK.attempts && k.rate < WEAK.rate)
    .sort((a, b) => a.rate - b.rate || b.attempts - a.attempts).slice(0, TOP);
  const untouched = kinds.filter((k) => k.attempts === 0);
  const right = kinds.reduce((n, k) => n + k.right, 0);
  const wrong = kinds.reduce((n, k) => n + k.wrong, 0);
  const total = right + wrong;
  const last = Math.max(0, ...kinds.map((k) => k.last));
  return { name: profile.name, kinds, strong, weak, untouched, right, wrong, rate: total > 0 ? right / total : null, last };
}

// Gesamtbild einer Gruppe: je Aufgabenart alle Versuche zusammen, dazu die schwaechsten Arten.
export function classSummary(analyses) {
  const kinds = KIND_LIST.map(({ world, kind }) => {
    let right = 0;
    let wrong = 0;
    let pupils = 0;
    for (const a of analyses) {
      const k = a.kinds.find((x) => x.kind === kind);
      right += k.right;
      wrong += k.wrong;
      if (k.attempts >= WEAK.attempts) pupils++;
    }
    const attempts = right + wrong;
    return { world, kind, right, wrong, attempts, pupils, rate: attempts > 0 ? right / attempts : null };
  });
  const needs = kinds.filter((k) => k.pupils >= 2 && k.rate < WEAK.rate).sort((a, b) => a.rate - b.rate).slice(0, TOP);
  return { kinds, needs };
}

export const percent = (rate) => (rate == null ? '' : `${pct(rate)} %`);

// ---- Lernbericht als Textdatei --------------------------------------------------------------
const MARK = 'BRUCHMONSTER-BERICHT-1 ';
export const REPORT_MAX_CHARS = 20_000;

function line(label, k) {
  return `${label}: ${k.right} richtig, ${k.wrong} falsch (${pct(k.rate)} %)`;
}

// labels: { art: 'Brüche kürzen' }. date: 'JJJJ-MM-TT'.
export function reportText(profile, labels, date) {
  const a = analyze(profile);
  const L = (k) => labels[k.kind] ?? k.kind;
  const lines = [
    'Bruchmonster – Lernbericht',
    `Name: ${profile.name}`,
    `Stand: ${date}`,
    a.rate == null ? 'Noch nichts geübt.' : `Insgesamt: ${a.right} richtig, ${a.wrong} falsch (${pct(a.rate)} %)`,
    '',
    'Stärken (mindestens 5 Versuche, 80 % richtig oder mehr):',
    ...(a.strong.length ? a.strong.map((k) => `- ${L(k)}: ${pct(k.rate)} % bei ${k.attempts} Versuchen`) : ['- noch keine eindeutigen Stärken']),
    '',
    'Zum Üben empfohlen (mindestens 3 Versuche, unter 60 % richtig):',
    ...(a.weak.length ? a.weak.map((k) => `- ${L(k)}: ${pct(k.rate)} % bei ${k.attempts} Versuchen`) : ['- nichts Auffälliges']),
    '',
    ...(a.weak.length ? ['Förderhinweise (typisch für die Aufgabenart, keine Diagnose):', ...a.weak.flatMap((k) => [
      `- ${L(k)}`, `  Mögliche Ursache: ${FOERDER[k.kind].ursache}`, `  Fördertipp: ${FOERDER[k.kind].tipp}`]), ''] : []),
    `Noch nicht geübt: ${a.untouched.length ? a.untouched.map(L).join(', ') : 'nichts, alles probiert'}`,
    '',
    'Alle geübten Aufgabenarten:',
    ...a.kinds.filter((k) => k.attempts > 0).map((k) => `${L(k)}: ${line('', k).slice(2)}`),
    '',
    'Hinweis: Die Zahlen gelten für alle drei Stufen zusammen. Die Datei enthält nur den Namen und diese Übungsergebnisse, keine Münzen und kein Monster.',
    '',
    '--- Maschinenlesbarer Teil, bitte nicht ändern ---',
  ];
  const data = { v: 1, name: profile.name, date, kinds: {} };
  for (const k of a.kinds) if (k.attempts > 0) data.kinds[k.kind] = [k.right, k.wrong];
  return `${lines.join('\n')}\n${MARK}${JSON.stringify(data)}\n`;
}

// Liest eine Berichtsdatei. Ergebnis: { ok: true, profile: { name, mastery } } oder { ok: false, reason }.
// Der Bericht ist nicht versiegelt: Wer ihn von Hand aendert, aendert die Zahlen. Die App prueft nur Form und Grenzen.
export function parseReport(text) {
  if (typeof text !== 'string' || text.length > REPORT_MAX_CHARS) return { ok: false, reason: 'zu-gross' };
  const at = text.lastIndexOf(MARK);
  if (at < 0) return { ok: false, reason: 'kein-bericht' };
  let data;
  try {
    data = JSON.parse(text.slice(at + MARK.length).split('\n')[0]);
  } catch {
    return { ok: false, reason: 'beschaedigt' };
  }
  if (!data || typeof data !== 'object' || data.v !== 1 || typeof data.name !== 'string' || !data.kinds || typeof data.kinds !== 'object') {
    return { ok: false, reason: 'beschaedigt' };
  }
  const mastery = {};
  for (const [kind, v] of Object.entries(data.kinds)) {
    if (!KNOWN.has(kind)) continue;
    if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => Number.isInteger(n) && n >= 0 && n <= 1_000_000)) return { ok: false, reason: 'beschaedigt' };
    mastery[kind] = { right: v[0], wrong: v[1], last: 0 };
  }
  const name = Array.from(data.name.replace(/[\p{Cc}​-‏‪-‮⁦-⁩﻿]/gu, '').trim()).slice(0, 20).join('') || 'Unbekannt';
  return { ok: true, profile: { name, mastery } };
}

// ---- CSV fuer Excel und Lernplattform -------------------------------------------------------
// Semikolon, UTF-8 mit BOM, Zeilenende CRLF: so oeffnen es deutsche Excel- und Moodle-Importe ohne Zeichensalat.
function cell(v) {
  let s = String(v ?? '');
  // Tabellenprogramme fuehren Zellen aus, die mit = + - @ beginnen, als Formel aus. Ein Apostroph davor verhindert das.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function classCsv(analyses, labels, date) {
  const L = (k) => labels[k.kind] ?? k.kind;
  const head = ['Name', 'Stand', 'Richtig', 'Falsch', 'Trefferquote %', 'Stärken', 'Zum Üben', 'Fördertipps', 'Noch nicht geübt',
    ...KIND_LIST.map((e) => `${labels[e.kind] ?? e.kind} %`)];
  const rows = analyses.map((a) => [
    a.name, date, a.right, a.wrong, a.rate == null ? '' : pct(a.rate),
    a.strong.map(L).join(', '), a.weak.map(L).join(', '), a.weak.map((k) => `${L(k)}: ${FOERDER[k.kind].tipp}`).join(' | '), a.untouched.length === KIND_LIST.length ? 'alles' : a.untouched.map(L).join(', '),
    ...a.kinds.map((k) => (k.rate == null ? '' : pct(k.rate))),
  ]);
  return `﻿${[head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
}
