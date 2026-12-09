// Spielstand als Datei speichern (rein lokal, ohne Server).
import { h } from './dom.js';
import { exportProfile } from '../core/storage.js';
import { reportText } from '../core/report.js';
import { KIND_LABELS } from './worlds.js';

export function downloadProfile(profile) {
  const safe = profile.name.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'monster';
  const url = URL.createObjectURL(new Blob([exportProfile(profile)], { type: 'application/json' }));
  const a = h('a', { href: url, download: `bruchmonster-${safe}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Lernbericht fuer die Lehrkraft: lesbarer Text mit Staerken und Schwaechen, ohne Spielstand (rein lokal).
export function downloadReport(profile, today) {
  const safe = profile.name.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'monster';
  const url = URL.createObjectURL(new Blob([reportText(profile, KIND_LABELS, today)], { type: 'text/plain;charset=utf-8' }));
  const a = h('a', { href: url, download: `bruchmonster-lernbericht-${safe}.txt` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
