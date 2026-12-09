// Die fünf Welten: Name, Farbe, kurze Beschreibung und ein eigenes SVG-Motiv.
import { h } from './dom.js';

export const WORLDS = [
  { key: 'strahl', name: 'Zahlenstrahl-Labor', color: '#14A9BD', blurb: 'Brüche auf den Strahl setzen, schätzen und vergleichen.' },
  { key: 'streifen', name: 'Bruchstreifen-Werkstatt', color: '#FF8A1F', blurb: 'Streifen zerschneiden, erweitern, kürzen und zusammenlegen.' },
  { key: 'alltag', name: 'Alltag und Rezepte', color: '#7DB82F', blurb: 'Pizza teilen, Rezepte umrechnen, Anteile ausrechnen.' },
  { key: 'detektiv', name: 'Fehler-Detektiv', color: '#7B5CFF', blurb: 'Finde den Fehler, bevor er das Monster verwirrt.' },
  { key: 'dojo', name: 'Zahlen-Dojo', color: '#F2709C', blurb: 'Einmaleins, Teiler, ggT und kgV: Fitness für die Bruchrechnung.' },
];

export const KIND_LABELS = {
  platzieren: 'Brüche platzieren',
  schaetzen: 'Brüche schätzen',
  vergleichen: 'Brüche vergleichen',
  dazwischen: 'Brüche dazwischen finden',
  darstellen: 'Brüche darstellen',
  erweitern: 'Brüche erweitern',
  kuerzen: 'Brüche kürzen',
  addieren: 'Brüche addieren',
  subtrahieren: 'Brüche subtrahieren',
  'bruchteil-vom-bruchteil': 'Bruchteil vom Bruchteil',
  'anteil-von-groesse': 'Anteile von Größen',
  rezept: 'Rezepte umrechnen',
  'teilen-durch-nat': 'Brüche teilen',
  'fehler-finden': 'Fehler finden',
  'regel-entdecken': 'Regeln entdecken',
  einmaleins: 'Kleines Einmaleins',
  teilbarkeit: 'Teilbarkeit und Primzahlen',
  ggt: 'Größter gemeinsamer Teiler (ggT)',
  kgv: 'Kleinstes gemeinsames Vielfaches (kgV)',
};

export const WHY_TEXT = {
  fehler: 'Das hat zuletzt noch gehakt.',
  neu: 'Das hast du noch nie probiert.',
  'lange-her': 'Das ist schon eine Weile her.',
};

export const worldByKey = (key) => WORLDS.find((w) => w.key === key);

const INK = '#2B1B3D';
const S = { stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

const MOTIFS = {
  strahl: () => [
    h('line', { x1: 8, y1: 46, x2: 92, y2: 46, ...S }),
    ...[14, 36, 58, 80].map((x) => h('line', { x1: x, y1: 38, x2: x, y2: 54, ...S })),
    h('path', { d: 'M58 14 L58 32 M50 26 L58 34 L66 26', fill: 'none', ...S }),
  ],
  streifen: () => [
    h('rect', { x: 10, y: 14, width: 80, height: 16, rx: 5, fill: '#FFFFFF', ...S }),
    h('rect', { x: 10, y: 38, width: 40, height: 16, rx: 5, fill: '#FFD43B', ...S }),
    h('rect', { x: 50, y: 38, width: 40, height: 16, rx: 5, fill: '#FFFFFF', ...S }),
    h('rect', { x: 10, y: 62, width: 26, height: 16, rx: 5, fill: '#FFD43B', ...S }),
  ],
  alltag: () => [
    h('path', { d: 'M18 40 H82 V62 Q82 78 66 78 H34 Q18 78 18 62 Z', fill: '#FFFFFF', ...S }),
    h('path', { d: 'M12 40 H88', ...S }),
    h('path', { d: 'M34 30 Q30 22 36 16 M50 30 Q46 22 52 16 M66 30 Q62 22 68 16', fill: 'none', ...S }),
  ],
  dojo: () => [
    h('rect', { x: 12, y: 12, width: 76, height: 66, rx: 10, fill: '#FFFFFF', ...S }),
    h('path', { d: 'M30 30 L48 48 M48 30 L30 48', ...S }),
    h('path', { d: 'M62 34 H78 M70 26 V42', ...S }),
    h('path', { d: 'M28 64 H44 M58 60 H78 M58 68 H78', ...S }),
  ],
  detektiv: () => [
    h('circle', { cx: 42, cy: 42, r: 22, fill: '#FFFFFF', ...S }),
    h('path', { d: 'M58 58 L82 82', ...S, 'stroke-width': 8 }),
    h('path', { d: 'M33 42 H51 M42 33 V51', ...S }),
  ],
};

export function motif(key) {
  return h('svg', { class: 'tile__motif', viewBox: '0 0 100 90', 'aria-hidden': 'true', focusable: 'false' }, MOTIFS[key]());
}

export const LEVELS = [
  { n: 1, name: 'Aufwärmen' },
  { n: 2, name: 'Knobeln' },
  { n: 3, name: 'Monsterschwer' },
];

// 0 bis 3 Sterne je Aufgabenart: >= 3 richtig = 1, >= 10 = 2, >= 25 mit >= 80 % = 3.
export function kindStars(m) {
  const right = m?.right ?? 0;
  const total = right + (m?.wrong ?? 0);
  if (right >= 25 && right / total >= 0.8) return 3;
  if (right >= 10) return 2;
  if (right >= 3) return 1;
  return 0;
}
