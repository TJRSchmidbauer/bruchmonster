// Mögliche Ursachen und Fördertipps je Aufgabenart. Sie gelten für die Aufgabenart, nicht für ein einzelnes Kind:
// Die App weiß, wo ein Kind oft danebenliegt, nicht aber warum. Die Hinweise sind typische Fehlvorstellungen aus der Bruchdidaktik.
export const FOERDER = {
  platzieren: {
    ursache: 'Striche statt Abstände gezählt, Zähler und Nenner vertauscht, 0 und 1 nicht als Strecke gesehen.',
    tipp: 'Die Strecke von 0 bis 1 selbst in gleiche Teile teilen lassen und von 0 aus Schritt für Schritt abzählen.',
  },
  schaetzen: {
    ursache: 'Der Bruch wird nur nach Zähler oder Nenner beurteilt, Anker wie 0, 1/2 und 1 werden nicht genutzt.',
    tipp: 'Immer fragen: Ist der Bruch näher an 0, an 1/2 oder an 1? Erst grob einordnen, dann genau platzieren.',
  },
  vergleichen: {
    ursache: 'Ganzzahldenken: „größerer Nenner oder größere Zahlen heißt größerer Bruch“.',
    tipp: 'Streifen übereinanderlegen. Gleichen Zähler und gleichen Nenner getrennt üben, dann gleichnamig machen.',
  },
  dazwischen: {
    ursache: 'Die Vorstellung „zwischen zwei Brüchen liegt nichts“ (Nachfolgerdenken wie bei natürlichen Zahlen).',
    tipp: 'Den Zahlenstrahl feiner teilen oder beide Brüche auf einen größeren gemeinsamen Nenner erweitern.',
  },
  darstellen: {
    ursache: 'Ungleiche Teile gezählt, gefärbte Teile als Nenner genommen, bei unechten Brüchen kein zweites Ganzes.',
    tipp: 'Erst das Ganze gleichmäßig teilen, dann färben. Darstellungen wechseln: Streifen, Kreis, Zahlenstrahl.',
  },
  erweitern: {
    ursache: 'Nur Zähler oder Nenner verändert, oder die Zahl addiert statt malgenommen.',
    tipp: 'Am Streifen feiner teilen: Beide Zahlen mit derselben Zahl malnehmen, der gefärbte Teil bleibt gleich lang.',
  },
  kuerzen: {
    ursache: 'Durch verschiedene Zahlen geteilt, nicht vollständig gekürzt, oder „Differenz“ statt Faktor gekürzt.',
    tipp: 'Gemeinsamen Teiler (ggT) bestimmen, Teilbarkeitsregeln wiederholen (Zahlen-Dojo), am Ende prüfen, ob noch etwas geht.',
  },
  addieren: {
    ursache: 'Zähler plus Zähler und Nenner plus Nenner, oder ungleichnamige Brüche ohne Hauptnenner.',
    tipp: 'Erst gleichnamig machen (Streifen umteilen), dann nur die Stücke zählen. Der Nenner bleibt.',
  },
  subtrahieren: {
    ursache: 'Zähler minus Zähler und Nenner minus Nenner, oder ungleichnamig ohne Hauptnenner.',
    tipp: 'Wie beim Addieren: gleichnamig machen, dann Stücke wegnehmen. Das Ergebnis am Zahlenstrahl prüfen.',
  },
  'bruchteil-vom-bruchteil': {
    ursache: 'Addiert statt malgenommen, oder wie beim Addieren gleichnamig gemacht.',
    tipp: '„von“ bedeutet mal. Am Streifen den Bruchteil nochmals teilen, dann Zähler mal Zähler, Nenner mal Nenner.',
  },
  'anteil-von-groesse': {
    ursache: 'Mit dem Nenner malgenommen statt geteilt, Zähler vergessen, Einheit verloren.',
    tipp: 'Erst den Einheitsbruch bilden (G : Nenner), dann mit dem Zähler malnehmen. Mit der Einheit weiterrechnen.',
  },
  rezept: {
    ursache: 'Nur eine Zutat umgerechnet oder additiv statt multiplikativ gerechnet.',
    tipp: 'Zuerst den Umrechnungsfaktor bestimmen, dann alle Zutaten damit rechnen, am besten in einer Tabelle.',
  },
  'teilen-durch-nat': {
    ursache: 'Zähler und Nenner beide geteilt, oder nicht gesehen, dass auch der Nenner malgenommen werden kann.',
    tipp: 'Am Streifen jedes Stück weiter teilen: Der Nenner wird mit der Zahl malgenommen (Teilen durch 3 heißt „in 3 gleiche Teile“).',
  },
  'fehler-finden': {
    ursache: 'Folgefehler statt des ersten Fehlers markiert, Zeilen nicht der Reihe nach geprüft.',
    tipp: 'Zeile für Zeile prüfen, immer eine Schätzprobe machen und nur den ersten Fehler markieren.',
  },
  'regel-entdecken': {
    ursache: 'Eine Regel wird behauptet, aber nicht begründet.',
    tipp: 'Beispiele sammeln, Muster benennen, Vermutung aufstellen und mit einem Bild oder einer Rechnung begründen.',
  },
  einmaleins: {
    ursache: 'Schwere Reihen (6, 7, 8, 9) sind nicht automatisiert, Umkehraufgaben fallen schwer.',
    tipp: 'Zerlegen (7 · 8 = 5 · 8 + 2 · 8), Tauschaufgaben nutzen, täglich kurz üben statt selten lang.',
  },
  teilbarkeit: {
    ursache: 'Regeln für 3 und 9 (Quersumme) oder 6 und 12 (zwei Regeln zusammen) verwechselt, Scheinprimzahlen wie 51 oder 91.',
    tipp: 'Regelkarte anlegen, bei 6 und 12 beide Teilregeln prüfen, bei Primzahlen kleine Teiler 2, 3, 5, 7 ausprobieren.',
  },
  ggt: {
    ursache: 'Den ersten statt den größten gemeinsamen Teiler genommen, bei drei Zahlen nur zwei betrachtet.',
    tipp: 'Alle Teiler beider Zahlen aufschreiben, den größten gemeinsamen markieren. Bei großen Zahlen das Euklid-Verfahren.',
  },
  kgv: {
    ursache: 'Das Produkt statt des kleinsten gemeinsamen Vielfachen genommen, ggT und kgV verwechselt.',
    tipp: 'Vielfache der größeren Zahl aufschreiben, bis eines auch durch die andere teilbar ist. Kontrolle: kgV = Produkt : ggT.',
  },
};
