// Lehrkraft-Ansicht: Spielstaende und Lernberichte der Klasse einlesen, Staerken und Schwaechen sehen, CSV speichern.
// Alles bleibt im Arbeitsspeicher dieser Seite. Nichts wird gespeichert oder gesendet.
import { h, button, announce } from '../dom.js';
import { go } from '../router.js';
import { importProfile, importProfileFromCode } from '../../core/storage.js';
import { analyze, classSummary, classCsv, parseReport, percent } from '../../core/report.js';
import { KIND_LABELS } from '../worlds.js';
import { FOERDER } from '../../core/foerder.js';
import { moodleXml, AUFGABENTEXT, KI_PROMPT, classPrompt } from '../../core/lernplattform.js';
import { copyToClipboard } from '../backup.js';
import { legalFooter, URLS, extLink } from '../legal.js';

const MAX_DATEI_BYTES = 200_000;
const MAX_KINDER = 100;
const FEHLER = {
  'kein-json': 'keine Spielstand-Datei', 'falsches-format': 'gehört nicht zu Bruchmonster', verfaelscht: 'verändert oder unvollständig',
  'zu-gross': 'viel zu groß', beschaedigt: 'beschädigt', 'kein-code': 'kein Spielstand-Code', 'kein-bericht': 'kein Lernbericht',
};

const label = (k) => KIND_LABELS[k.kind] ?? k.kind;
const names = (list) => (list.length ? list.map(label).join(', ') : '–');

export function downloadText(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderLehrer(root, params, app) {
  const back = params.back === 'hub' ? 'hub' : 'profile';
  const pupils = []; // { id, name, quelle: 'Spielstand' | 'Bericht', a: analyze() }
  let nextId = 1;
  let message = '';
  const out = h('div', { class: 'lehrer__out' });

  function add(profile, quelle) {
    if (pupils.length >= MAX_KINDER) return `Mehr als ${MAX_KINDER} Kinder auf einmal geht nicht.`;
    pupils.push({ id: nextId++, quelle, a: analyze(profile) });
    return '';
  }

  function readText(text, nameForError) {
    if (text.includes('BRUCHMONSTER-BERICHT-1 ')) {
      const r = parseReport(text);
      return r.ok ? { err: add(r.profile, 'Bericht') } : { err: `${nameForError}: ${FEHLER[r.reason] ?? 'nicht lesbar'}` };
    }
    const r = importProfile(text);
    return r.ok ? { err: add(r.profile, 'Spielstand') } : { err: `${nameForError}: ${FEHLER[r.reason] ?? 'nicht lesbar'}` };
  }

  async function handleFiles(files) {
    const problems = [];
    let added = 0;
    for (const file of Array.from(files)) {
      if (file.size > MAX_DATEI_BYTES) { problems.push(`${file.name}: ${FEHLER['zu-gross']}`); continue; }
      let text;
      try { text = await file.text(); } catch { problems.push(`${file.name}: ${FEHLER.beschaedigt}`); continue; }
      const { err } = readText(text, file.name);
      if (err) problems.push(err); else added++;
    }
    finish(added, problems);
  }

  // Eingefuegter Text: Lernberichte (aus der Lernplattform kopiert) und/oder Spielstand-Codes, beliebig gemischt.
  function handleCodes(raw) {
    const problems = [];
    let added = 0;
    const reports = raw.match(/BRUCHMONSTER-BERICHT-1 [^\n]*/g) ?? [];
    for (const [i, line] of reports.entries()) {
      const r = parseReport(line);
      if (!r.ok) { problems.push(`Bericht ${i + 1}: ${FEHLER[r.reason] ?? 'nicht lesbar'}`); continue; }
      const err = add(r.profile, 'Bericht');
      if (err) problems.push(err); else added++;
    }
    const rest = raw.replace(/BRUCHMONSTER-BERICHT-1 [^\n]*/g, '');
    const parts = rest.split(/(?=BM2-)/).map((x) => x.trim()).filter((x) => x.includes('BM2-'));
    parts.forEach((code, i) => {
      const r = importProfileFromCode(code);
      if (!r.ok) { problems.push(`Code ${i + 1}: ${FEHLER[r.reason] ?? 'nicht lesbar'}`); return; }
      const err = add(r.profile, 'Spielstand');
      if (err) problems.push(err); else added++;
    });
    if (reports.length + parts.length === 0) problems.push('Nichts Lesbares gefunden. Ein Lernbericht enthält die Zeile „BRUCHMONSTER-BERICHT-1“, ein Code beginnt mit BM2-.');
    finish(added, problems);
  }

  function finish(added, problems) {
    message = [added ? `${added} gelesen.` : '', ...problems].filter(Boolean).join(' ');
    announce(message);
    draw();
  }

  function csv() {
    const date = app.today?.() ?? new Date().toISOString().slice(0, 10);
    downloadText(`bruchmonster-klasse-${date}.csv`, classCsv(pupils.map((p) => p.a), KIND_LABELS, date), 'text/csv;charset=utf-8');
  }

  // Die Zahlen aller eingelesenen Kinder als fertiger KI-Auftrag. Geht die Zwischenablage nicht, wird eine Datei gespeichert.
  async function kiText() {
    const text = classPrompt(pupils.map((p) => p.a), KIND_LABELS, FOERDER);
    if (await copyToClipboard(text)) message = 'Der KI-Auftrag ist kopiert. Füge ihn in eine KI ein, die deine Schule dafür freigegeben hat.';
    else { downloadText('bruchmonster-ki-auftrag.txt', `${text}\n`, 'text/plain;charset=utf-8'); message = 'Kopieren geht hier nicht. Der KI-Auftrag wurde als Datei gespeichert.'; }
    announce(message);
    draw();
  }

  function table() {
    return h('div', { class: 'tablewrap' }, h('table', { class: 'lehrer__table' },
      h('caption', { class: 'sr-only' }, 'Kinder mit Trefferquote, Stärken und Übungsbedarf'),
      h('thead', null, h('tr', null, ['Name', 'Richtig / falsch', 'Quote', 'Stärken', 'Zum Üben', ''].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, pupils.map((p) => h('tr', null,
        h('th', { scope: 'row' }, p.a.name, h('span', { class: 'small lehrer__src' }, ` (${p.quelle})`)),
        h('td', null, `${p.a.right} / ${p.a.wrong}`),
        h('td', null, percent(p.a.rate) || '–'),
        h('td', null, names(p.a.strong)),
        h('td', null, names(p.a.weak)),
        h('td', null, button('Entfernen', { variant: 'ghost', 'aria-label': `${p.a.name} entfernen`,
          onClick: () => { pupils.splice(pupils.findIndex((x) => x.id === p.id), 1); message = ''; draw(); } })))))));
  }

  function summary() {
    const s = classSummary(pupils.map((p) => p.a));
    const rows = s.kinds.filter((k) => k.attempts > 0).sort((a, b) => a.rate - b.rate);
    return h('section', { class: 'card', 'aria-labelledby': 'klasse-h' },
      h('h2', { class: 'card__title', id: 'klasse-h' }, 'Die Klasse im Überblick'),
      h('p', null, s.needs.length ? `Hier hakt es bei mehreren: ${names(s.needs)}.` : 'Keine Aufgabenart fällt bei mehreren Kindern deutlich ab.'),
      s.needs.length ? h('div', { class: 'lehrer__foerder' }, s.needs.map((k) => h('details', null,
        h('summary', null, `Förderhinweis: ${label(k)}`),
        h('p', null, h('strong', null, 'Mögliche Ursache: '), FOERDER[k.kind].ursache),
        h('p', null, h('strong', null, 'Fördertipp: '), FOERDER[k.kind].tipp)))) : null,
      rows.length ? h('ul', { class: 'lehrer__bars' }, rows.map((k) => h('li', null,
        h('span', { class: 'lehrer__bar-name' }, label(k)),
        h('span', { class: 'lehrer__bar', role: 'img', 'aria-label': `${percent(k.rate)} richtig bei ${k.attempts} Versuchen` },
          h('span', { class: 'lehrer__bar-fill', style: `width:${Math.round(k.rate * 100)}%` })),
        h('span', { class: 'small' }, `${percent(k.rate)} (${k.attempts})`)))) : null);
  }

  function draw() {
    const input = h('input', { id: 'lehrer-dateien', class: 'sr-only', type: 'file', multiple: true, accept: '.json,.txt,application/json,text/plain', tabindex: -1,
      onchange: (ev) => { const f = Array.from(ev.target.files); ev.target.value = ''; handleFiles(f); } });
    const codes = h('textarea', { id: 'lehrer-codes', class: 'field codebox__text', rows: 3, spellcheck: 'false', autocomplete: 'off', placeholder: 'Lernberichte aus der Lernplattform oder Codes (BM2-…)' });
    root.replaceChildren(h('div', { class: 'screen screen--lehrer' },
      h('header', { class: 'world__head' }, button('Zurück', { variant: 'ghost', onClick: () => go(back) }), h('h1', { class: 'world__title' }, 'Für Lehrkräfte')),
      h('p', { class: 'lead' }, 'Lies Spielstand-Dateien, Spielstand-Codes oder Lernberichte deiner Klasse ein und sieh, wo die Kinder stark sind und wo es hakt.'),
      h('p', { class: 'small' }, 'Alles geschieht nur in diesem Browserfenster. Die Daten werden weder gespeichert noch gesendet und sind weg, sobald du die Seite verlässt. Die Zahlen gelten für alle drei Stufen zusammen.'),
      message ? h('p', { class: 'notice', role: 'status' }, message) : null,
      h('div', { class: 'card import' },
        h('h2', { class: 'card__title' }, 'Kinder einlesen'),
        h('div', { class: 'dropzone' },
          h('p', { class: 'dropzone__hint small' }, 'Zieh mehrere Dateien hierher, oder wähle sie aus.'),
          input,
          button('Dateien auswählen', { variant: 'secondary', 'data-act': 'lehrer-dateien', onClick: () => root.querySelector('#lehrer-dateien').click() })),
        h('p', { class: 'small' }, 'Geeignet: Sicherungsdateien (.json) und Lernberichte (.txt), die die Kinder in der App erzeugen, auch aus der Lernplattform heruntergeladen.'),
        h('label', { for: 'lehrer-codes', class: 'field__label' }, 'Oder füge Lernberichte oder Spielstand-Codes ein (mehrere nacheinander möglich)'),
        codes,
        button('Einfügen und lesen', { variant: 'secondary', 'data-act': 'lehrer-codes', onClick: () => handleCodes(root.querySelector('#lehrer-codes').value) })),
      pupils.length ? h('section', { class: 'card', 'aria-labelledby': 'kinder-h' },
        h('h2', { class: 'card__title', id: 'kinder-h' }, `${pupils.length} ${pupils.length === 1 ? 'Kind' : 'Kinder'}`),
        table(),
        h('div', { class: 'lehrer__actions' },
          button('Als CSV speichern', { variant: 'primary', 'data-act': 'lehrer-csv', onClick: csv }),
          button('Auswertung für KI kopieren', { variant: 'secondary', 'data-act': 'lehrer-ki', onClick: kiText }),
          button('Alle entfernen', { variant: 'ghost', onClick: () => { pupils.length = 0; message = ''; draw(); } })),
        h('p', { class: 'small' }, 'Die CSV hat Semikolons und UTF-8, sie öffnet sich in Excel und lässt sich in Tabellen der Lernplattform übernehmen. Ein Lernbericht ist nicht versiegelt: Wer die Datei von Hand ändert, ändert die Zahlen. Spielstand-Dateien sind gegen Ändern geschützt.')) : null,
      pupils.length ? summary() : null,
      h('section', { class: 'card', 'aria-labelledby': 'lp-h' },
        h('h2', { class: 'card__title', id: 'lp-h' }, 'Für die Lernplattform (mebis)'),
        h('p', null, 'Die Kinder fügen ihren Lernbericht in einen Test oder eine Aufgabe ein. In dem Text stehen oben schon Stärken, Übungsbedarf, mögliche Ursachen und Fördertipps, du siehst sie also direkt in der Abgabe. Für die ganze Klasse kannst du die Abgaben hier einfügen oder von einer KI auswerten lassen.'),
        h('div', { class: 'lehrer__actions' },
          button('Test-Frage (Moodle-XML)', { variant: 'secondary', 'data-act': 'lp-xml', onClick: () => downloadText('bruchmonster-lernbericht-frage.xml', moodleXml(), 'application/xml;charset=utf-8') }),
          button('Aufgabentext für Kinder', { variant: 'secondary', 'data-act': 'lp-text', onClick: () => downloadText('bruchmonster-aufgabentext.txt', `${AUFGABENTEXT}\n`, 'text/plain;charset=utf-8') }),
          button('KI-Prompt zur Auswertung', { variant: 'secondary', 'data-act': 'lp-prompt', onClick: () => downloadText('bruchmonster-ki-prompt.txt', `${KI_PROMPT}\n`, 'text/plain;charset=utf-8') })),
        h('p', null, 'Besser als ein eingefügter Bericht: das SCORM-Paket. Die Kinder fügen ihren Spielstand-Code ein, die Lernplattform zeigt dir dann je Aufgabenart Quote und Status und die Förderhinweise. Das Paket liegt im Repository: ', extLink(URLS.lernplattform, 'docs/lernplattform'), '.'),
        h('p', { class: 'small' }, 'Der KI-Prompt ist für eine KI gedacht, die deine Schule für solche Daten freigegeben hat. Die Berichte enthalten nur Spitznamen und Übungszahlen. Bitte keine echten Nachnamen verwenden.')),
      legalFooter(back, false)));
  }

  // Ziehen und Ablegen auf die ganze Seite, damit eine daneben fallengelassene Datei die App nicht verlaesst.
  const hasFiles = (ev) => Array.from(ev.dataTransfer?.types ?? []).includes('Files');
  const zone = () => root.querySelector('.dropzone');
  const onOver = (ev) => { if (hasFiles(ev)) { ev.preventDefault(); zone()?.classList.add('dropzone--over'); } };
  const onLeave = () => zone()?.classList.remove('dropzone--over');
  const onDrop = (ev) => { if (!hasFiles(ev)) return; ev.preventDefault(); onLeave(); handleFiles(ev.dataTransfer.files); };
  const events = [['dragover', onOver], ['dragleave', onLeave], ['drop', onDrop]];
  for (const [n, f] of events) document.addEventListener(n, f);
  draw();
  return () => { for (const [n, f] of events) document.removeEventListener(n, f); };
}
