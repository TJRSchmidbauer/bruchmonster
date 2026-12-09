// Welt "Zahlen-Dojo": einmaleins, teilbarkeit, ggt, kgv. Alle Antworten sind natuerliche Zahlen.
// Das Dojo trainiert, was Brueche brauchen: sicheres Einmaleins, Teiler und Vielfache, ggT zum Kuerzen,
// kgV fuer den Hauptnenner.
import { randInt, pick, shuffle } from '../../core/rng.js';
import { frac, gcd, lcm } from '../../core/fractions.js';
import { makeTask } from '../types.js';
import { retry } from './shared.js';

const WORLD = 'dojo';

const intTask = (rng, { kind, level, prompt, value, hints, explain = null, meta = {} }) => makeTask(rng, {
  world: WORLD, kind, level, prompt,
  widget: { type: 'input', data: { integer: true } },
  answer: { type: 'frac', value: frac(value, 1), accept: 'exact' },
  hints, explain, meta: { ...meta, value },
});

// Auswahlaufgabe: die richtige Zahl wird zwischen die falschen gemischt.
function choiceTask(rng, { kind, level, prompt, correct, wrong, hints, meta = {} }) {
  const all = [correct, ...wrong].map(String);
  const options = shuffle(rng, all);
  return makeTask(rng, {
    world: WORLD, kind, level, prompt,
    widget: { type: 'choice', data: { options } },
    answer: { type: 'choice', value: options.indexOf(String(correct)) },
    hints, explain: null, meta: { ...meta, correct },
  });
}

const array = (rows, parts) => ({ type: 'strips', data: { rows: Array.from({ length: rows }, () => ({ parts, filled: parts })) } });
const digitSum = (n) => String(n).split('').reduce((s, c) => s + Number(c), 0);
const divisors = (n) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
const smallestFactor = (n) => { for (let p = 2; p * p <= n; p++) if (n % p === 0) return p; return n; };
const isPrime = (n) => n > 1 && smallestFactor(n) === n;

// ---------------------------------------------------------------------------
// Kleines Einmaleins
// Stufe 1: Reihen 2, 3, 4, 5, 10, auch als Umkehrung (Division).
// Stufe 2: alle Reihen, die schweren Aufgaben (6·7, 7·8, 6·9 …), Division und fehlender Faktor.
// Stufe 3: Zehner-Einmaleins (6 · 70, 40 · 8, 4200 : 70) und Rechenvorteile (4 · 7 · 25).
const HARD = [[6, 7], [6, 8], [6, 9], [7, 8], [7, 9], [8, 9], [4, 7], [4, 8], [4, 9], [3, 7], [3, 8], [3, 9],
  [7, 7], [8, 8], [9, 9], [6, 6], [5, 7], [5, 8], [5, 9]];

function strategy(a, b) {
  const [s, l] = a <= b ? [a, b] : [b, a];
  if (s === 2) return [`Verdopple ${l}.`, `2 · ${l} = ${l} + ${l}`];
  if (s === 10) return ['Bei 10 hängst du eine Null an.', `10 · ${l} = ${l}0`];
  if (s === 5) return [`Rechne erst 10 · ${l} und nimm davon die Hälfte.`, `5 · ${l} = ${10 * l} : 2`];
  if (l > 5) return [`Nimm die bekannte 5er-Reihe zu Hilfe: erst ${s} · 5.`, `${s} · ${l} = ${s} · 5 + ${s} · ${l - 5} = ${5 * s} + ${s * (l - 5)}`];
  return [`Rechne ${s} mal ${l} als Summe: ${Array(l).fill(s).join(' + ')}.`, `${s} · ${l}`];
}

function einmaleins(level, rng) {
  if (level === 3) return einmaleinsZehner(rng);
  let a;
  let b;
  if (level === 1) {
    a = pick(rng, [2, 3, 4, 5, 10]);
    b = randInt(rng, 2, 10);
  } else if (rng() < 0.75) {
    [a, b] = pick(rng, HARD);
    if (rng() < 0.5) [a, b] = [b, a];
  } else {
    a = randInt(rng, 3, 9);
    b = randInt(rng, 3, 9);
  }
  const p = a * b;
  const [tip, work] = strategy(a, b);
  const form = rng();
  const divShare = level === 1 ? 0.2 : 0.3;
  const missShare = level === 1 ? 0 : 0.25;
  if (form < divShare) {
    return intTask(rng, {
      kind: 'einmaleins', level, prompt: `Rechne: ${p} : ${a} = ?`, value: b,
      hints: [
        `Teilen ist die Umkehrung vom Malnehmen. Frag dich: ${a} mal wie viel ergibt ${p}?`,
        `Geh die ${a}er-Reihe durch: ${a}, ${2 * a}, ${3 * a} … bis du bei ${p} bist.`,
        `${a} · ${b} = ${p}, also ${p} : ${a} = ${b}.`,
      ],
      explain: a <= 10 && b <= 10 ? array(a, b) : null, meta: { a, b, op: 'div' },
    });
  }
  if (form < divShare + missShare) {
    const left = rng() < 0.5;
    return intTask(rng, {
      kind: 'einmaleins', level, prompt: left ? `Welche Zahl fehlt? ? · ${b} = ${p}` : `Welche Zahl fehlt? ${a} · ? = ${p}`,
      value: left ? a : b,
      hints: [
        'Die fehlende Zahl findest du mit der Umkehraufgabe: Teile das Ergebnis durch die bekannte Zahl.',
        left ? `${p} : ${b} = ?` : `${p} : ${a} = ?`,
        `${a} · ${b} = ${p}. Gesucht ist ${left ? a : b}.`,
      ],
      explain: array(a, b), meta: { a, b, op: 'missing' },
    });
  }
  return intTask(rng, {
    kind: 'einmaleins', level, prompt: `Rechne: ${a} · ${b} = ?`, value: p,
    hints: [tip, work, `${a} · ${b} = ${p}.`],
    explain: array(a, b), meta: { a, b, op: 'mul' },
  });
}

function einmaleinsZehner(rng) {
  const [a, b] = pick(rng, HARD.filter(([x, y]) => x !== 5 && y !== 5));
  const form = pick(rng, ['a-b0', 'a0-b', 'a0-b0', 'div10', 'div100', 'vorteil', 'a-b0']);
  const base = a * b;
  const hintBase = `Rechne erst die Grundaufgabe ${a} · ${b} = ${base}.`;
  switch (form) {
    case 'a-b0':
      return intTask(rng, {
        kind: 'einmaleins', level: 3, prompt: `Rechne: ${a} · ${b * 10} = ?`, value: base * 10,
        hints: [hintBase, `${b * 10} = ${b} · 10. Du rechnest also ${a} · ${b} · 10.`, `${base} · 10 = ${base * 10}.`],
        explain: array(a, b), meta: { a, b, op: 'zehner' },
      });
    case 'a0-b':
      return intTask(rng, {
        kind: 'einmaleins', level: 3, prompt: `Rechne: ${a * 10} · ${b} = ?`, value: base * 10,
        hints: [hintBase, `${a * 10} = ${a} · 10. Das Ergebnis wird zehnmal so groß.`, `${base} · 10 = ${base * 10}.`],
        explain: array(a, b), meta: { a, b, op: 'zehner' },
      });
    case 'a0-b0':
      return intTask(rng, {
        kind: 'einmaleins', level: 3, prompt: `Rechne: ${a * 10} · ${b * 10} = ?`, value: base * 100,
        hints: [hintBase, 'Beide Zahlen haben eine Null zu viel. Zähle die Nullen und hänge sie hinten an.',
          `${base} und zwei Nullen: ${base * 100}.`],
        explain: array(a, b), meta: { a, b, op: 'zehner' },
      });
    case 'div10':
      return intTask(rng, {
        kind: 'einmaleins', level: 3, prompt: `Rechne: ${base * 10} : ${b} = ?`, value: a * 10,
        hints: [`Zerlege ${base * 10} in ${base} · 10.`, `${base} : ${b} = ${a}. Dann bleibt der Zehner übrig.`, `${a} · 10 = ${a * 10}.`],
        explain: array(a, b), meta: { a, b, op: 'zehner-div' },
      });
    case 'div100':
      return intTask(rng, {
        kind: 'einmaleins', level: 3, prompt: `Rechne: ${base * 100} : ${b * 10} = ?`, value: a * 10,
        hints: ['Streiche bei beiden Zahlen gleich viele Nullen weg.', `${base * 10} : ${b} = ?`,
          `${base * 10} : ${b} = ${a * 10}.`],
        explain: array(a, b), meta: { a, b, op: 'zehner-div' },
      });
    default: {
      const [x, z] = pick(rng, [[2, 5], [4, 25], [5, 20], [2, 50], [4, 5]]);
      const y = randInt(rng, 3, 9);
      return intTask(rng, {
        kind: 'einmaleins', level: 3, prompt: `Rechne geschickt: ${x} · ${y} · ${z} = ?`, value: x * y * z,
        hints: ['Beim Malnehmen darfst du die Reihenfolge tauschen. Welche zwei Zahlen ergeben zusammen etwas Rundes?',
          `${x} · ${z} = ${x * z}. Tausche, dann bleibt ${y} · ${x * z}.`, `${x * z} · ${y} = ${x * y * z}.`],
        meta: { a: x, b: y, c: z, op: 'vorteil' },
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Teilbarkeit und Primzahlen (Auswahl)
// Stufe 1: Endziffernregeln für 2, 5, 10. Stufe 2: Quersumme und letzte zwei Ziffern (3, 4, 6, 9) mit Fallen.
// Stufe 3: Primzahlen erkennen (51, 57, 91 sind keine), teilbar durch 12, "kein Teiler von".
const RULE = {
  2: 'Eine Zahl ist durch 2 teilbar, wenn ihre letzte Ziffer gerade ist (0, 2, 4, 6, 8).',
  5: 'Eine Zahl ist durch 5 teilbar, wenn sie auf 0 oder 5 endet.',
  10: 'Eine Zahl ist durch 10 teilbar, wenn sie auf 0 endet. Auf 5 endet sie nur durch 5 teilbar.',
  3: 'Bilde die Quersumme, also die Summe aller Ziffern. Ist sie durch 3 teilbar, ist es die Zahl auch.',
  9: 'Bilde die Quersumme. Ist sie durch 9 teilbar, ist es die Zahl auch. Durch 3 teilbar reicht nicht.',
  4: 'Schau nur auf die letzten zwei Ziffern. Sind sie durch 4 teilbar, ist es die ganze Zahl.',
  6: 'Durch 6 teilbar heißt: durch 2 und durch 3 teilbar. Prüfe beide Regeln.',
  12: 'Durch 12 teilbar heißt: durch 3 und durch 4 teilbar. Prüfe beide Regeln.',
};

function proof(n, d) {
  const q = Math.floor(n / d);
  if (n % d === 0) {
    if (d === 3 || d === 9) return `${n}: Quersumme ${digitSum(n)}, durch ${d} teilbar (${n} : ${d} = ${q}).`;
    if (d === 4) return `${n}: letzte Ziffern ${String(n).slice(-2)}, durch 4 teilbar (${n} : 4 = ${q}).`;
    return `${n} : ${d} = ${q}, geht ohne Rest auf.`;
  }
  if (d === 3 || d === 9) return `${n}: Quersumme ${digitSum(n)}, nicht durch ${d} teilbar.`;
  if (d === 4) return `${n}: letzte Ziffern ${String(n).slice(-2)}, nicht durch 4 teilbar.`;
  return `${n} : ${d} = ${q} Rest ${n % d}, geht nicht auf.`;
}

// Zieht drei verschiedene falsche Zahlen, je Platz mit eigener Bedingung (Falle).
function wrongNumbers(rng, lo, hi, conds, not) {
  const picked = [];
  for (const cond of conds) {
    const x = retry(() => {
      const v = randInt(rng, lo, hi);
      return !not(v) && cond(v) && !picked.includes(v) ? v : null;
    });
    picked.push(x);
  }
  return picked;
}

function teilbarkeit(level, rng) {
  if (level === 3) {
    const v = rng();
    if (v < 0.4) return primzahlAufgabe(rng);
    if (v < 0.75) return teilbarDurchZwoelf(rng);
    return keinTeiler(rng);
  }
  const d = level === 1 ? pick(rng, [2, 5, 10]) : pick(rng, [3, 4, 6, 9]);
  const [lo, hi] = level === 1 ? [20, 480] : [100, 990];
  const ok = (v) => v % d === 0;
  const any = () => true;
  const conds = {
    10: [(v) => v % 5 === 0, any, any], 2: [any, any, any], 5: [(v) => v % 5 !== 0 && v % 10 !== 0 && v % 5 > 0, any, any],
    3: [any, any, any],
    4: [(v) => v % 2 === 0, (v) => v % 2 === 0, any],
    6: [(v) => v % 3 === 0, (v) => v % 2 === 0, any],
    9: [(v) => v % 3 === 0, (v) => v % 3 === 0, any],
  }[d];
  const correct = retry(() => { const v = d * randInt(rng, Math.ceil(lo / d), Math.floor(hi / d)); return v >= lo ? v : null; });
  const wrong = wrongNumbers(rng, lo, hi, conds, ok);
  return choiceTask(rng, {
    kind: 'teilbarkeit', level, prompt: `Welche dieser Zahlen ist durch ${d} teilbar?`, correct, wrong,
    hints: [RULE[d], `Prüfe jede Zahl. Zum Beispiel ${proof(wrong[0], d)}`, `${proof(correct, d)} Das ist die richtige Antwort.`],
    meta: { d },
  });
}

const PRIMES = [53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157];
const SCHEIN = [51, 57, 87, 91, 77, 119, 133, 143, 121, 159, 161, 187, 203, 209, 117, 129, 111, 93];

function primzahlAufgabe(rng) {
  const correct = pick(rng, PRIMES);
  const wrong = shuffle(rng, SCHEIN).slice(0, 3);
  const how = wrong.map((w) => `${w} = ${smallestFactor(w)} · ${w / smallestFactor(w)}`).join(', ');
  return choiceTask(rng, {
    kind: 'teilbarkeit', level: 3, prompt: 'Welche dieser Zahlen ist eine Primzahl? Sie hat genau zwei Teiler: 1 und sich selbst.',
    correct, wrong,
    hints: ['Probiere die kleinen Primzahlen 2, 3, 5, 7 und 11 als Teiler aus. Findest du einen, ist die Zahl keine Primzahl.',
      'Vorsicht: Zahlen wie 51 oder 91 sehen wie Primzahlen aus, sind es aber nicht.', `Keine Primzahlen: ${how}. Übrig bleibt ${correct}.`],
    meta: { prime: true },
  });
}

function teilbarDurchZwoelf(rng) {
  const ok = (v) => v % 12 === 0;
  const correct = retry(() => 12 * randInt(rng, 9, 70));
  const wrong = wrongNumbers(rng, 100, 840, [(v) => v % 3 === 0, (v) => v % 4 === 0, (v) => v % 2 === 0 && v % 3 !== 0], ok);
  return choiceTask(rng, {
    kind: 'teilbarkeit', level: 3, prompt: 'Welche dieser Zahlen ist durch 12 teilbar?', correct, wrong,
    hints: [RULE[12], `Eine Zahl kann durch 3 oder durch 4 teilbar sein und trotzdem nicht durch 12. Beides muss stimmen. ${proof(wrong[0], 3)} ${proof(wrong[0], 4)}`,
      `${proof(correct, 3)} ${proof(correct, 4)} Also ist ${correct} durch 12 teilbar.`],
    meta: { d: 12 },
  });
}

function keinTeiler(rng) {
  const n = pick(rng, [36, 48, 60, 72, 84, 90, 96, 120]);
  const divs = divisors(n).filter((d) => d >= 2 && d <= 15);
  const wrong = shuffle(rng, divs).slice(0, 3);
  const correct = pick(rng, Array.from({ length: 13 }, (_, i) => i + 3).filter((x) => n % x !== 0));
  return choiceTask(rng, {
    kind: 'teilbarkeit', level: 3, prompt: `Welche dieser Zahlen ist kein Teiler von ${n}?`, correct, wrong,
    hints: ['Ein Teiler geht ohne Rest auf. Rechne bei jeder Zahl nach, ob die Division aufgeht.',
      `Zum Beispiel ${n} : ${wrong[0]} = ${n / wrong[0]}, das geht auf. Suche die Zahl, bei der ein Rest bleibt.`,
      `${n} : ${correct} = ${Math.floor(n / correct)} Rest ${n % correct}. Also ist ${correct} kein Teiler von ${n}.`],
    meta: { n },
  });
}

// ---------------------------------------------------------------------------
// ggT
function euclid(a, b) {
  let x = Math.max(a, b);
  let y = Math.min(a, b);
  const steps = [];
  while (y > 0) {
    steps.push(`${x} = ${Math.floor(x / y)} · ${y} + ${x % y}`);
    [x, y] = [y, x % y];
  }
  return { g: x, text: steps.join(', ') };
}

const coprime = (a, b) => gcd(a, b) === 1;
const teilerText = (n) => `Teiler von ${n}: ${divisors(n).join(', ')}.`;

function ggtSolution(nums, g) {
  if (nums.length === 3) {
    const [a, b, c] = nums;
    const x = gcd(a, b);
    return `ggT(${a}, ${b}) = ${x}, dann ggT(${x}, ${c}) = ${g}.`;
  }
  const [a, b] = nums;
  if (Math.max(a, b) <= 40) return `${teilerText(a)} ${teilerText(b)} Der größte gemeinsame ist ${g}.`;
  return `Euklid: ${euclid(a, b).text}. Der letzte Rest vor 0 ist der ggT: ${g}.`;
}

function ggt(level, rng) {
  let nums;
  let prompt;
  let kind = 'ggt';
  if (level === 1) {
    const [a, b] = retry(() => {
      const g = randInt(rng, 2, 6);
      const p = randInt(rng, 1, 4);
      const q = randInt(rng, 1, 4);
      const x = g * p;
      const y = g * q;
      return p !== q && coprime(p, q) && x <= 24 && y <= 24 ? [x, y] : null;
    });
    nums = [a, b];
    prompt = `Bestimme den ggT von ${a} und ${b}.`;
  } else if (level === 2) {
    const [a, b] = retry(() => {
      const g = randInt(rng, 2, 9);
      const p = randInt(rng, 2, 9);
      const q = randInt(rng, 2, 9);
      return p !== q && coprime(p, q) && g * p <= 90 && g * q <= 90 ? [g * p, g * q] : null;
    });
    nums = [a, b];
    prompt = rng() < 0.55
      ? `Bestimme den ggT von ${a} und ${b}.`
      : pick(rng, [
        `Zwei Bänder, ${a} cm und ${b} cm lang, werden in gleich lange Stücke ohne Rest geschnitten. Wie lang ist ein Stück höchstens?`,
        `Ein Rechteck ${a} cm mal ${b} cm soll ohne Rest mit möglichst großen Quadraten ausgelegt werden. Wie lang ist eine Quadratseite?`,
      ]);
  } else {
    const form = rng();
    if (form < 0.35) {
      nums = retry(() => {
        const g = randInt(rng, 3, 12);
        const [p, q, r] = [randInt(rng, 2, 10), randInt(rng, 2, 10), randInt(rng, 2, 10)];
        // Falle: je zwei der drei Zahlen teilen mehr als den ggT aller drei.
        return gcd(gcd(p, q), r) === 1 && gcd(p, q) > 1 && new Set([p, q, r]).size === 3 ? [g * p, g * q, g * r] : null;
      });
      prompt = `Bestimme den ggT von ${nums[0]}, ${nums[1]} und ${nums[2]}.`;
    } else {
      const kuerzen = form < 0.65;
      // Beim Kürzen bleiben die Zahlen höchstens 60, damit der Nenner wie überall in der App klein bleibt.
      const top = kuerzen ? 60 : 180;
      nums = retry(() => {
        const g = randInt(rng, kuerzen ? 3 : 6, kuerzen ? 12 : 16);
        const p = randInt(rng, 3, 12);
        const q = randInt(rng, 3, 12);
        return p !== q && coprime(p, q) && g * p <= top && g * q <= top ? [Math.min(g * p, g * q), Math.max(g * p, g * q)] : null;
      });
      if (kuerzen) {
        const [a, b] = nums;
        const g = gcd(a, b);
        prompt = `Du willst ${a}/${b} so weit wie möglich kürzen. Durch welche Zahl musst du Zähler und Nenner teilen?`;
        const solution = `ggT(${a}, ${b}): ${euclid(a, b).text}. ggT = ${g}. Kürzen mit ${g} gibt ${a / g}/${b / g}.`;
        return intTask(rng, {
          kind, level, prompt, value: g,
          hints: ['Zum vollständigen Kürzen brauchst du den größten gemeinsamen Teiler von Zähler und Nenner, den ggT.',
            'Mit dem Euklid-Verfahren findest du ihn auch bei großen Zahlen: Teile die große durch die kleine Zahl, dann die kleine durch den Rest, und so weiter.',
            solution],
          meta: { nums, kuerzen: true },
        });
      }
      prompt = `Bestimme den ggT von ${nums[0]} und ${nums[1]}.`;
    }
  }
  const g = nums.length === 3 ? gcd(gcd(nums[0], nums[1]), nums[2]) : gcd(nums[0], nums[1]);
  return intTask(rng, {
    kind, level, prompt, value: g,
    hints: [
      nums.length === 3
        ? 'Der ggT ist der größte Teiler, der in allen Zahlen steckt. Bestimme erst den ggT von zwei Zahlen, dann den mit der dritten.'
        : 'Der ggT ist der größte Teiler, der in beiden Zahlen steckt. Schreibe die Teiler beider Zahlen auf.',
      nums.length === 3
        ? 'Achtung: Zwei der Zahlen können mehr gemeinsam haben als alle drei. Die dritte Zahl entscheidet am Ende mit.'
        : level >= 3 ? 'Bei großen Zahlen hilft Euklid: große durch kleine Zahl teilen, dann die kleine durch den Rest, bis der Rest 0 ist.'
          : 'Welche Teiler kommen in beiden Listen vor? Der größte davon ist der ggT.',
      ggtSolution(nums, g),
    ],
    meta: { nums },
  });
}

// ---------------------------------------------------------------------------
// kgV
function kgvSolution(nums, v) {
  if (nums.length === 3) {
    const [a, b, c] = nums;
    const x = lcm(a, b);
    return `kgV(${a}, ${b}) = ${x}, dann kgV(${x}, ${c}) = ${v}.`;
  }
  const [a, b] = nums;
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const list = [];
  for (let m = big; list.length < 14; m += big) {
    list.push(m);
    if (m % small === 0) break;
  }
  if (list.length < 14 && list[list.length - 1] === v) {
    return `Vielfache von ${big}: ${list.join(', ')}. ${v} ist auch durch ${small} teilbar, also kgV = ${v}.`;
  }
  const g = gcd(a, b);
  return `ggT(${a}, ${b}) = ${g}, also kgV = ${a} · ${b} : ${g} = ${a * b} : ${g} = ${v}.`;
}

function kgv(level, rng) {
  let nums;
  let prompt;
  if (level === 1) {
    nums = retry(() => {
      const a = randInt(rng, 2, 6);
      const b = randInt(rng, 2, 6);
      return a !== b ? [a, b] : null;
    });
    prompt = `Bestimme das kgV von ${nums[0]} und ${nums[1]}.`;
  } else if (level === 2) {
    nums = retry(() => {
      const a = randInt(rng, 4, 15);
      const b = randInt(rng, 4, 15);
      return a !== b && lcm(a, b) <= 120 && (a % b !== 0 && b % a !== 0 || rng() < 0.15) ? [a, b] : null;
    });
    const [a, b] = nums;
    prompt = rng() < 0.55
      ? `Bestimme das kgV von ${a} und ${b}.`
      : pick(rng, [
        `Bus A fährt alle ${a} Minuten, Bus B alle ${b} Minuten. Jetzt fahren beide los. Nach wie vielen Minuten fahren sie wieder gleichzeitig?`,
        `Zwei Lichter blinken alle ${a} und alle ${b} Sekunden. Gerade blinken beide. Nach wie vielen Sekunden blinken sie wieder gemeinsam?`,
      ]);
  } else {
    const form = rng();
    if (form < 0.4) {
      nums = retry(() => {
        const t = [randInt(rng, 2, 12), randInt(rng, 2, 12), randInt(rng, 2, 12)];
        const v = lcm(lcm(t[0], t[1]), t[2]);
        return new Set(t).size === 3 && v <= 360 && v < t[0] * t[1] * t[2] && v > Math.max(...t) * 2 ? t : null;
      });
      prompt = `Bestimme das kgV von ${nums[0]}, ${nums[1]} und ${nums[2]}.`;
    } else if (form < 0.8) {
      const { d1, d2, n1, n2 } = retry(() => {
        const x = randInt(rng, 6, 36);
        const y = randInt(rng, 6, 36);
        const p = randInt(rng, 1, x - 1);
        const q = randInt(rng, 1, y - 1);
        const L = lcm(x, y);
        return x !== y && gcd(x, y) > 1 && L <= 180 && L > Math.max(x, y) && gcd(p, x) === 1 && gcd(q, y) === 1
          ? { d1: x, d2: y, n1: p, n2: q } : null;
      });
      nums = [d1, d2];
      const v = lcm(d1, d2);
      return intTask(rng, {
        kind: 'kgv', level, prompt: `Bestimme den Hauptnenner von ${n1}/${d1} und ${n2}/${d2}.`, value: v,
        hints: ['Der Hauptnenner ist der kleinste gemeinsame Nenner. Das ist das kgV der beiden Nenner.',
          `Suche das kgV von ${d1} und ${d2}. Schreibe dazu die Vielfachen der größeren Zahl auf.`,
          `${kgvSolution(nums, v)} Der Hauptnenner ist ${v}.`],
        meta: { nums, hauptnenner: true },
      });
    } else {
      nums = retry(() => {
        const a = randInt(rng, 12, 30);
        const b = randInt(rng, 12, 30);
        return a !== b && gcd(a, b) > 1 && lcm(a, b) <= 400 ? [a, b] : null;
      });
      prompt = `Zwei Läufer brauchen für eine Runde ${nums[0]} und ${nums[1]} Sekunden. Sie starten gemeinsam. Nach wie vielen Sekunden sind sie wieder zusammen am Start?`;
    }
  }
  const v = nums.length === 3 ? lcm(lcm(nums[0], nums[1]), nums[2]) : lcm(nums[0], nums[1]);
  return intTask(rng, {
    kind: 'kgv', level, prompt, value: v,
    hints: [
      nums.length === 3
        ? 'Das kgV ist das kleinste Vielfache, das alle drei Zahlen teilen. Bestimme erst das kgV von zwei Zahlen, dann das mit der dritten.'
        : 'Das kgV ist das kleinste gemeinsame Vielfache. Schreibe die Vielfachen der größeren Zahl auf, bis eines auch durch die andere teilbar ist.',
      'Es gibt eine Abkürzung: kgV = Produkt der Zahlen : ggT. Den ggT kannst du über die gemeinsamen Teiler finden.',
      kgvSolution(nums, v),
    ],
    meta: { nums },
  });
}

export { einmaleins, teilbarkeit, ggt, kgv, isPrime };
