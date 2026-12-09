// SCORM 1.2: Auswertung eines Spielstands an die Lernplattform melden. Ohne DOM, damit sich alles testen laesst.
import { analyze, WEAK } from '../core/report.js';
import { KIND_LABELS } from '../ui/worlds.js';
import { FOERDER } from '../core/foerder.js';

// SCORM-Kennungen duerfen nur Buchstaben, Ziffern, "-" und "_" enthalten.
export function scormId(text) {
  return String(text).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
}

const cut = (s, n = 250) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const pct = (x) => Math.round(x * 100);

// Status je Aufgabenart nach SCORM 1.2: passed = Staerke, failed = Uebungsbedarf, incomplete = noch zu wenig Versuche.
export function objectiveStatus(k, strongIds) {
  if (k.attempts === 0) return 'not attempted';
  if (strongIds.has(k.kind)) return 'passed';
  if (k.attempts >= WEAK.attempts && k.rate < WEAK.rate) return 'failed';
  if (k.attempts < WEAK.attempts) return 'incomplete';
  return 'completed';
}

// Liste von [Feld, Wert] fuer LMSSetValue. profile: { name, mastery }, lmsName: Name im Kurs (kann leer sein).
export function scormPlan(profile, lmsName = '') {
  const a = analyze(profile);
  const strongIds = new Set(a.strong.map((k) => k.kind));
  const list = [];
  const set = (k, v) => list.push([k, String(v)]);

  set('cmi.core.score.min', 0);
  set('cmi.core.score.max', 100);
  if (a.rate != null) set('cmi.core.score.raw', pct(a.rate));
  set('cmi.core.lesson_status', a.rate == null ? 'incomplete' : 'completed');

  // Zielreport: eine Zeile je Aufgabenart mit Quote und Status.
  a.kinds.forEach((k, i) => {
    set(`cmi.objectives.${i}.id`, scormId(KIND_LABELS[k.kind] ?? k.kind));
    if (k.attempts > 0) set(`cmi.objectives.${i}.score.raw`, pct(k.rate));
    set(`cmi.objectives.${i}.status`, objectiveStatus(k, strongIds));
  });

  // Interaktionsreport: Name im Spielstand (zum Abgleich mit dem Konto) und die Foerderhinweise.
  let n = 0;
  const inter = (id, type, response, result) => {
    set(`cmi.interactions.${n}.id`, scormId(id));
    set(`cmi.interactions.${n}.type`, type);
    set(`cmi.interactions.${n}.student_response`, cut(response));
    set(`cmi.interactions.${n}.result`, result);
    n++;
  };
  inter('Spielstand_von', 'fill-in', `${profile.name}${lmsName ? ` (Konto: ${lmsName})` : ''}`, 'neutral');
  for (const k of a.strong) inter(`Staerke_${KIND_LABELS[k.kind] ?? k.kind}`, 'fill-in', `${pct(k.rate)} % bei ${k.attempts} Versuchen`, 'correct');
  for (const k of a.weak) {
    inter(`Ueben_${KIND_LABELS[k.kind] ?? k.kind}`, 'fill-in',
      `${pct(k.rate)} % bei ${k.attempts} Versuchen. Ursache: ${FOERDER[k.kind].ursache} Tipp: ${FOERDER[k.kind].tipp}`, 'wrong');
  }
  return list;
}

// Sucht die SCORM-Schnittstelle (window.API) in diesem und den uebergeordneten Fenstern.
export function findApi(win) {
  let w = win;
  for (let i = 0; i < 20 && w; i++) {
    try {
      if (w.API) return w.API;
    } catch { return null; }
    if (w.parent === w) break;
    w = w.parent;
  }
  try {
    if (win.opener && win.opener !== win && win.opener.API) return win.opener.API;
  } catch { /* kein Zugriff */ }
  return null;
}

// Sendet den Plan. Gibt { ok, fehler } zurueck. Wirft nie.
export function report(api, plan) {
  if (!api) return { ok: false, fehler: 'keine Lernplattform gefunden' };
  try {
    if (String(api.LMSInitialize('')) !== 'true') return { ok: false, fehler: 'Initialisierung abgelehnt' };
    const failed = [];
    for (const [k, v] of plan) if (String(api.LMSSetValue(k, v)) !== 'true') failed.push(k);
    api.LMSCommit('');
    return { ok: failed.length === 0 || failed.length < plan.length / 2, fehler: failed.length ? `${failed.length} Felder abgelehnt` : '' };
  } catch (e) {
    return { ok: false, fehler: String(e?.message ?? e) };
  }
}

export function lmsName(api) {
  try { return String(api?.LMSGetValue('cmi.core.student_name') ?? ''); } catch { return ''; }
}

export function finish(api) {
  try { api?.LMSFinish(''); } catch { /* egal */ }
}
