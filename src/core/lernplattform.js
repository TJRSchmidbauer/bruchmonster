// Material für die Lernplattform (zum Beispiel mebis, Moodle): Frage zum Import, Aufgabentext und KI-Prompt.
// Reine Textbausteine, kein Netz. Dieselben Texte liegen in docs/lernplattform/ (siehe scripts/export-lernplattform.mjs).

export const AUFGABENTEXT = `Lernbericht aus Bruchmonster einfügen

1. Öffne Bruchmonster und wähle dein Monster.
2. Tippe auf „Lernbericht für die Lehrkraft“ (oder auf der Profilseite bei deinem Namen auf „Lernbericht“). Eine Textdatei wird gespeichert.
3. Öffne die Datei, markiere den ganzen Text (Strg + A, dann Strg + C) und füge ihn hier ein (Strg + V).
4. Ändere nichts am Text, auch nicht am letzten Teil mit der Überschrift „Maschinenlesbarer Teil“.

Im Bericht stehen nur dein Name (ein Spitzname reicht) und deine Übungsergebnisse. Deine Lehrkraft sieht daran, wo du stark bist und wo du noch Übung brauchst.`;

export const HINWEISE_BEWERTUNG = `Hinweise für die Lehrkraft:
- Der eingefügte Text enthält oben die Auswertung: Trefferquote, Stärken, Aufgaben zum Üben mit möglichen Ursachen und Fördertipps.
- Stärke: mindestens 5 Versuche und 80 % richtig oder mehr. Übungsbedarf: mindestens 3 Versuche und unter 60 % richtig.
- Die Zahlen gelten für alle drei Stufen zusammen. Die Ursachen sind typische Fehlvorstellungen der Aufgabenart, keine Diagnose für das einzelne Kind.
- Der Bericht ist nicht gegen Änderungen geschützt.
- Mehrere Berichte lassen sich in der Bruchmonster-Lehrkraft-Ansicht („Für Lehrkräfte“ im Seitenfuß) einfügen und als Klassenübersicht auswerten.`;

export const KI_PROMPT = `Du bist eine erfahrene Mathematiklehrkraft und Fachdidaktikerin für die 6. Klasse (Bruchrechnung, Bayern, LehrplanPLUS). Ich füge gleich mehrere „Bruchmonster-Lernberichte“ meiner Klasse ein. Jeder beginnt mit „Bruchmonster – Lernbericht“ und enthält Name (Spitzname), Trefferquote, Stärken, Aufgaben zum Üben und die Ergebnisse je Aufgabenart. Den Abschnitt „Maschinenlesbarer Teil“ kannst du ignorieren.

Regeln:
- Stütze dich nur auf die Zahlen in den Berichten. Erfinde nichts. Bei weniger als 3 Versuchen je Aufgabenart sagst du, dass die Datenlage zu dünn ist.
- Die Zahlen gelten für alle drei Schwierigkeitsstufen zusammen. Ursachen sind Vermutungen, keine Diagnose.
- Verwende nur die Spitznamen aus den Berichten. Schließe nichts auf Person, Herkunft oder Leistungsniveau außerhalb von Bruchmonster.

Aufgabe:
1. Klassenüberblick: Bei welchen Aufgabenarten hakt es bei mehreren Kindern? Bei welchen ist die Klasse stark? Höchstens 5 Sätze.
2. Fehleranalyse: Nenne für die 3 schwächsten Aufgabenarten die typischen Fehlvorstellungen (zum Beispiel „größerer Nenner heißt größerer Bruch“ oder „Zähler plus Zähler, Nenner plus Nenner“) und woran man sie im Unterricht erkennt.
3. Förderbedarf je Kind: Eine Tabelle mit Name, Förderschwerpunkt (höchstens 2 Aufgabenarten), Stärke und einem konkreten Fördertipp.
4. Gruppen: Bilde 2 bis 4 Fördergruppen nach gemeinsamem Förderschwerpunkt und schlage je Gruppe eine 20-minütige Übung mit Material vor (zum Beispiel Streifen, Zahlenstrahl, Aufgabenkarten).
5. Nächste Stunde: Ein Vorschlag für die ersten 10 Minuten, der die häufigste Fehlvorstellung aufgreift.

Antworte auf Deutsch, knapp und in Stichpunkten oder Tabellen. Hier sind die Berichte:

[Berichte hier einfügen]`;

// Auswertung der Klasse als Text für eine KI: der Prompt, darunter je Kind eine kurze Zusammenfassung aus den Zahlen.
// analyses: Ergebnisse von analyze(); labels: Namen der Aufgabenarten; foerder: Ursachen und Tipps je Art.
export function classPrompt(analyses, labels, foerder) {
  const pct = (x) => `${Math.round(x * 100)} %`;
  const L = (k) => labels[k.kind] ?? k.kind;
  const blocks = analyses.map((a) => [
    `Name: ${a.name}`,
    a.rate == null ? 'Noch nichts geübt.' : `Gesamt: ${a.right} richtig, ${a.wrong} falsch (${pct(a.rate)})`,
    `Stärken: ${a.strong.length ? a.strong.map((k) => `${L(k)} (${pct(k.rate)}, ${k.attempts} Versuche)`).join('; ') : 'keine eindeutigen'}`,
    `Üben: ${a.weak.length ? a.weak.map((k) => `${L(k)} (${pct(k.rate)}, ${k.attempts} Versuche; mögliche Ursache: ${foerder[k.kind].ursache})`).join('; ') : 'nichts Auffälliges'}`,
    `Noch nicht geübt: ${a.untouched.length ? a.untouched.map(L).join(', ') : 'nichts'}`,
  ].join('\n'));
  return KI_PROMPT.replace('[Berichte hier einfügen]', blocks.join('\n\n'));
}

const cdata = (s) => `<![CDATA[${s}]]>`;
const html = (s) => s.split('\n').map((l) => (l.trim() === '' ? '' : `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`)).filter(Boolean).join('\n');

// Moodle-XML mit einer Freitext-Frage (Essay). Import: Fragensammlung > Importieren > Moodle XML,
// danach die Frage in einen Test einfügen. Das Antwortfeld ist Klartext mit fester Schrift, damit nichts umformatiert wird.
export function moodleXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<quiz>
  <question type="essay">
    <name><text>Bruchmonster – Lernbericht einfügen</text></name>
    <questiontext format="html"><text>${cdata(html(AUFGABENTEXT))}</text></questiontext>
    <generalfeedback format="html"><text></text></generalfeedback>
    <defaultgrade>1.0000000</defaultgrade>
    <penalty>0.0000000</penalty>
    <hidden>0</hidden>
    <responseformat>monospaced</responseformat>
    <responserequired>1</responserequired>
    <responsefieldlines>20</responsefieldlines>
    <minwordlimit></minwordlimit>
    <maxwordlimit></maxwordlimit>
    <attachments>0</attachments>
    <attachmentsrequired>0</attachmentsrequired>
    <graderinfo format="html"><text>${cdata(html(HINWEISE_BEWERTUNG))}</text></graderinfo>
    <responsetemplate format="html"><text></text></responsetemplate>
  </question>
</quiz>
`;
}
