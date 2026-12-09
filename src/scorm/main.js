// SCORM-Baustein: Das Kind fuegt seinen Spielstand-Code ein, die Seite wertet ihn aus und meldet das Ergebnis an die Lernplattform.
// Laeuft komplett im Browser, ohne Netz.
import { h, button } from '../ui/dom.js';
import { importProfile, importProfileFromCode } from '../core/storage.js';
import { analyze, percent } from '../core/report.js';
import { KIND_LABELS } from '../ui/worlds.js';
import { FOERDER } from '../core/foerder.js';
import { scormPlan, findApi, report, lmsName, finish } from './scorm.js';

const FEHLER = {
  'kein-code': 'Das sieht nicht nach einem Spielstand-Code aus. Er beginnt mit BM2-. Kopiere ihn noch einmal ganz.',
  'kein-json': 'Das ist kein Spielstand-Code.',
  'falsches-format': 'Das gehört nicht zu Bruchmonster.',
  verfaelscht: 'Dieser Code ist unvollständig oder wurde verändert. Kopiere ihn noch einmal ganz.',
  'zu-gross': 'Dieser Text ist viel zu lang für einen Spielstand-Code.',
  beschaedigt: 'Der Code ist beschädigt.',
};
const label = (k) => KIND_LABELS[k.kind] ?? k.kind;

const api = findApi(window);
const root = document.getElementById('app');
let message = '';
let result = null;

function read(text) {
  const t = text.trim();
  return t.startsWith('{') ? importProfile(t) : importProfileFromCode(t);
}

function submit() {
  const text = root.querySelector('#code').value;
  const r = read(text);
  if (!r.ok) { message = FEHLER[r.reason] ?? FEHLER.beschaedigt; result = null; return draw(); }
  message = '';
  const sent = report(api, scormPlan(r.profile, lmsName(api)));
  result = { a: analyze(r.profile), sent };
  draw();
}

function view() {
  const a = result.a;
  const { sent } = result;
  return h('section', { class: 'card', 'aria-labelledby': 'erg-h' },
    h('h2', { id: 'erg-h' }, `${a.name}, das ist dein Ergebnis`),
    h('p', { class: sent.ok ? 'ok' : 'warn', role: 'status' }, sent.ok
      ? 'Deine Lehrkraft sieht dein Ergebnis jetzt in der Lernplattform.'
      : api ? `Das Ergebnis konnte nicht an die Lernplattform gemeldet werden (${sent.fehler}). Sag deiner Lehrkraft Bescheid.`
        : 'Hier ist keine Lernplattform verbunden, das Ergebnis wird nur angezeigt.'),
    a.rate == null ? h('p', null, 'Du hast noch nichts geübt. Spiel ein paar Runden und komm wieder.') : h('p', null, `Insgesamt ${a.right} richtig und ${a.wrong} falsch (${percent(a.rate)}).`),
    h('h3', null, 'Das kannst du schon gut'),
    h('ul', null, a.strong.length ? a.strong.map((k) => h('li', null, `${label(k)}: ${percent(k.rate)} bei ${k.attempts} Versuchen`)) : h('li', null, 'Noch keine eindeutige Stärke. Das kommt mit etwas mehr Übung.')),
    h('h3', null, 'Das solltest du noch üben'),
    h('ul', null, a.weak.length ? a.weak.map((k) => h('li', null, h('strong', null, `${label(k)}: ${percent(k.rate)}`), h('br'), `Tipp: ${FOERDER[k.kind].tipp}`)) : h('li', null, 'Nichts Auffälliges.')));
}

function draw() {
  root.replaceChildren(...[
    h('h1', null, 'Bruchmonster: Lernbericht'),
    h('p', null, 'Öffne in Bruchmonster dein Profil, tippe bei deinem Namen auf „Code kopieren“ und füge den Code hier ein.'),
    h('label', { for: 'code' }, 'Dein Spielstand-Code'),
    h('textarea', { id: 'code', rows: 5, spellcheck: 'false', autocomplete: 'off', placeholder: 'BM2-…' }),
    message ? h('p', { class: 'warn', role: 'alert' }, message) : null,
    button('Auswerten und abgeben', { variant: 'primary', 'data-act': 'submit', onClick: submit }),
    result ? view() : null,
    h('p', { class: 'small' }, 'Alles geschieht in deinem Browser. Der Code enthält deinen Namen und deine Übungsergebnisse, nicht mehr.'),
  ].filter(Boolean));
}

window.addEventListener('pagehide', () => finish(api));
draw();
