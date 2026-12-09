// Fehler-Training: eine Runde mit den Aufgabenarten, bei denen es beim Kind noch hakt.
// Nimmt nur den lokalen Lernstand (mastery) und speichert nichts Neues.
import { h, button } from '../dom.js';
import { go } from '../router.js';
import { pickTask } from '../../tasks/generators.js';
import { analyze } from '../../core/report.js';
import { KIND_LABELS, LEVELS } from '../worlds.js';
import { createRunner } from '../runner.js';
import { createTaskView } from './taskview.js';

const ROUND = 5;
let levelMemory = 2;

export function weakKinds(profile) {
  return analyze(profile).weak.map((k) => k.kind);
}

export function renderTraining(root, _params, app) {
  let level = levelMemory;
  let runner = null;
  let view = null;
  let session = null;
  const kinds = weakKinds(app.profile);

  const body = h('div', { class: 'world__body' });
  const back = button('Zurück', { variant: 'ghost', onClick: () => go('hub') });
  root.append(h('div', { class: 'screen screen--world', style: '--world:#E0457B' },
    h('header', { class: 'world__head' }, back, h('h1', { class: 'title world__title' }, 'Fehler-Training')), body));

  // Jede Aufgabe kommt aus einer der Arten, bei denen es hakt; die Zufallszahl der Runde waehlt sie.
  const mixed = (_kind, lvl, rng) => pickTask(kinds[Math.floor(rng() * kinds.length)], lvl, rng);

  function intro() {
    view?.destroy();
    view = null;
    const levelBtns = LEVELS.map((l) => h('button', {
      type: 'button', class: 'level', 'aria-pressed': String(l.n === level),
      onclick: () => { level = l.n; levelMemory = l.n; levelBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(LEVELS[i].n === level))); },
    }, h('span', { class: 'level__n' }, `Stufe ${l.n}`), h('span', { class: 'level__name' }, l.name)));
    body.replaceChildren(
      kinds.length
        ? h('p', { class: 'lead' }, `Eine Runde mit dem, was noch hakt: ${kinds.map((k) => KIND_LABELS[k] ?? k).join(', ')}.`)
        : h('p', { class: 'lead' }, 'Im Moment hakt nichts. Probier eine Welt aus dem Hub.'),
      kinds.length ? h('section', { 'aria-labelledby': 'tl-h' },
        h('h2', { class: 'section-title', id: 'tl-h' }, 'Wie schwer?'),
        h('div', { class: 'levels', role: 'group', 'aria-labelledby': 'tl-h' }, levelBtns),
        button('Los geht’s', { variant: 'primary', 'data-act': 'training-start', onClick: start })) : button('Zum Hub', { variant: 'primary', onClick: () => go('hub') }));
  }

  function start() {
    session = { size: ROUND, done: 0, coins: 0, right: 0 };
    runner = createRunner({
      profile: app.profile, kind: kinds[0], level, rng: app.rng, today: app.today(), pickTask: mixed,
      onUpdate: (p, ev) => { app.setProfile(p); if (ev?.card) app.toast(`Neue Sammelkarte: ${ev.card.name}`); },
    });
    mount();
  }

  function mount() {
    view = createTaskView({ app, runner, session, onNext: next, onSkip: () => { runner.next(); view.show(); } });
    body.replaceChildren(h('p', { class: 'world__sub' }, `Stufe ${level}, ${LEVELS[level - 1].name}`), view.el);
  }

  function next() {
    session.done++;
    if (session.done % session.size === 0) return summary();
    runner.next();
    view.show();
  }

  function summary() {
    view.destroy();
    body.replaceChildren(h('div', { class: 'card summary' },
      h('h2', { class: 'card__title', tabindex: '-1', id: 'sum-h' }, 'Runde geschafft!'),
      h('p', { class: 'lead' }, `${session.right} von ${session.size} richtig, ${session.coins} ${session.coins === 1 ? 'Münze' : 'Münzen'} gesammelt.`),
      h('div', { class: 'summary__actions' },
        button('Noch eine Runde', { variant: 'primary', onClick: () => { session.coins = 0; session.right = 0; runner.next(); mount(); } }),
        button('Zurück zur Karte', { onClick: () => go('hub') }))));
    body.querySelector('#sum-h')?.focus();
  }

  intro();
  return () => view?.destroy();
}
