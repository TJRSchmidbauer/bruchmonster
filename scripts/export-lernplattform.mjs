// Schreibt die Materialien für die Lernplattform nach docs/lernplattform/. Aufruf: node scripts/export-lernplattform.mjs
import fs from 'node:fs';
import { moodleXml, AUFGABENTEXT, KI_PROMPT, HINWEISE_BEWERTUNG } from '../src/core/lernplattform.js';

const dir = new URL('../docs/lernplattform/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(new URL('bruchmonster-lernbericht-frage.xml', dir), moodleXml());
fs.writeFileSync(new URL('aufgabentext-fuer-kinder.txt', dir), `${AUFGABENTEXT}\n`);
fs.writeFileSync(new URL('hinweise-fuer-lehrkraefte.txt', dir), `${HINWEISE_BEWERTUNG}\n`);
fs.writeFileSync(new URL('ki-prompt-foerderanalyse.txt', dir), `${KI_PROMPT}\n`);
console.log('geschrieben: docs/lernplattform/');
