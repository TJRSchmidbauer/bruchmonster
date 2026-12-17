import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, randInt, pick } from '../src/core/rng.js';
import { frac, compare, format, parseAnswer, isSimplified } from '../src/core/fractions.js';
import { KINDS, generate, checkAnswer } from '../src/tasks/generators.js';

const SEEDS = 200;
const LEVELS = [1, 2, 3];
const ALL = Object.entries(KINDS).flatMap(([world, kinds]) => kinds.map((kind) => [world, kind]));

const WIDGET = {
  platzieren: 'numberline', schaetzen: 'numberline', vergleichen: 'choice', dazwischen: 'input',
  darstellen: 'strips', erweitern: 'input', kuerzen: 'input', addieren: 'input', subtrahieren: 'input',
  'bruchteil-vom-bruchteil': 'input', 'anteil-von-groesse': 'input', rezept: 'input',
  'teilen-durch-nat': 'input', 'fehler-finden': 'mark', 'regel-entdecken': 'choice',
  einmaleins: 'input', teilbarkeit: 'choice', ggt: 'input', kgv: 'input',
};
const ANSWER = {
  platzieren: 'position', schaetzen: 'position', vergleichen: 'choice', 'fehler-finden': 'marks',
  'regel-entdecken': 'choice', teilbarkeit: 'choice',
};

function* fracsIn(o) {
  if (o && typeof o === 'object') {
    const keys = Object.keys(o);
    if (keys.length === 2 && keys.includes('n') && keys.includes('d') && Number.isInteger(o.n)) yield o;
    else for (const v of Object.values(o)) yield* fracsIn(v);
  }
}

test('rng: deterministisch, in [0,1), randInt/pick im Bereich', () => {
  const a = makeRng(42), b = makeRng(42), c = makeRng(43);
  const sa = [a(), a(), a()], sb = [b(), b(), b()];
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, [c(), c(), c()]);
  const r = makeRng(1);
  for (let i = 0; i < 1000; i++) {
    const x = r();
    assert.ok(x >= 0 && x < 1);
    const k = randInt(r, 3, 5);
    assert.ok(Number.isInteger(k) && k >= 3 && k <= 5);
    assert.ok(['a', 'b'].includes(pick(r, ['a', 'b'])));
  }
});

test('KINDS entspricht der Spezifikation', () => {
  assert.deepEqual(KINDS.strahl, ['platzieren', 'schaetzen', 'vergleichen', 'dazwischen']);
  assert.deepEqual(KINDS.streifen, ['darstellen', 'erweitern', 'kuerzen', 'addieren', 'subtrahieren', 'bruchteil-vom-bruchteil']);
  assert.deepEqual(KINDS.alltag, ['anteil-von-groesse', 'rezept', 'teilen-durch-nat']);
  assert.deepEqual(KINDS.detektiv, ['fehler-finden', 'regel-entdecken']);
  assert.deepEqual(KINDS.dojo, ['einmaleins', 'teilbarkeit', 'ggt', 'kgv']);
});

for (const [world, kind] of ALL) {
  for (const level of LEVELS) {
    test(`${world}/${kind} L${level}: ${SEEDS} Seeds gueltig und loesbar`, () => {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const t = generate(kind, level, makeRng(seed));
        const ctx = `${kind} L${level} seed ${seed}`;
        assert.equal(t.world, world, ctx);
        assert.equal(t.kind, kind, ctx);
        assert.equal(t.level, level, ctx);
        assert.equal(typeof t.id, 'string', ctx);
        assert.ok(t.prompt.length > 0 && t.prompt.length <= 200, `${ctx}: Prompt-Laenge ${t.prompt.length}`);
        assert.equal(t.widget.type, WIDGET[kind], ctx);
        assert.equal(t.answer.type, ANSWER[kind] ?? 'frac', ctx);
        assert.equal(t.hints.length, 3, ctx);
        for (const h of t.hints) assert.ok(typeof h === 'string' && h.trim().length > 0, ctx);
        if (world !== 'dojo') assert.ok(['strips', 'numberline'].includes(t.explain.type), ctx);
        else assert.ok(t.explain === null || t.explain.type === 'strips', ctx);
        for (const f of world === 'dojo' ? [] : fracsIn(t)) {
          assert.ok(f.d >= 1 && f.d <= 60, `${ctx}: Nenner ${f.d}`);
          assert.ok(f.n >= 0 && f.n / f.d <= 12, `${ctx}: Ergebnis ${f.n}/${f.d} > 12`);
        }
        const res = checkAnswer(t, t.answer.value);
        assert.equal(res.correct, true, `${ctx}: Eigenprobe fehlgeschlagen ${JSON.stringify(t.answer)}`);
        if (t.answer.type === 'frac' && t.answer.accept !== 'between' && t.answer.accept !== 'exact' && world !== 'dojo') {
          const text = format(t.answer.value);
          assert.equal(checkAnswer(t, text).correct, true, `${ctx}: String-Eigenprobe ${text}`);
        }
      }
    });
  }
}

test('gleicher Seed erzeugt gleiche Aufgabe', () => {
  for (const [, kind] of ALL) {
    for (const level of LEVELS) {
      assert.deepEqual(generate(kind, level, makeRng(7)), generate(kind, level, makeRng(7)));
    }
  }
});

test('verschiedene Seeds erzeugen Abwechslung', () => {
  for (const [, kind] of ALL) {
    const prompts = new Set();
    for (let s = 1; s <= 50; s++) { const t = generate(kind, 2, makeRng(s)); prompts.add(t.prompt + JSON.stringify(t.widget.data)); };
    assert.ok(prompts.size >= 10, `${kind}: nur ${prompts.size} verschiedene Aufgaben`);
  }
});

test('unbekannte Art wirft', () => {
  assert.throws(() => generate('quatsch', 1, makeRng(1)));
});

test('kuerzen L2: 2/4 bei Loesung 1/2 ist nicht-gekuerzt', () => {
  const t = generate('kuerzen', 2, makeRng(3));
  const task = { ...t, answer: { ...t.answer, value: frac(1, 2) } };
  assert.deepEqual(checkAnswer(task, '2/4'), { correct: false, note: 'nicht-gekuerzt' });
  assert.deepEqual(checkAnswer(task, '1/2'), { correct: true });
  assert.equal(checkAnswer(task, '1/3').correct, false);
  assert.equal(checkAnswer(task, '1/3').note, undefined);
});

test('erweitern: exakter Nenner verlangt', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const t = generate('erweitern', 2, makeRng(seed));
    assert.equal(t.answer.accept, 'exact');
    const v = t.answer.value;
    assert.equal(checkAnswer(t, `${v.n}/${v.d}`).correct, true);
    assert.equal(checkAnswer(t, `${v.n * 2}/${v.d * 2}`).correct, false);
    assert.equal(checkAnswer(t, `${v.n + 1}/${v.d}`).correct, false);
  }
});

test('kuerzen: mustBeSimplified und Aufgabe ist wirklich kuerzbar', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 100; seed++) {
      const t = generate('kuerzen', level, makeRng(seed));
      assert.equal(t.answer.mustBeSimplified, true);
      assert.ok(t.meta.a.n > t.answer.value.n || t.meta.a.d > t.answer.value.d);
      const v = t.answer.value;
      assert.deepEqual(checkAnswer(t, `${v.n * 2}/${v.d * 2}`), { correct: false, note: 'nicht-gekuerzt' });
    }
  }
});

test('subtrahieren: nie negativ, nie null', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const t = generate('subtrahieren', level, makeRng(seed));
      assert.ok(t.answer.value.n > 0, `L${level} seed ${seed}`);
      assert.equal(compare(t.meta.a, t.meta.b), 1);
      assert.equal(t.meta.op, 'sub');
    }
  }
});

test('Stufen: L1 gleichnamig <= 12, L2 ungleichnamig <= 20', () => {
  for (const kind of ['addieren', 'subtrahieren']) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const t1 = generate(kind, 1, makeRng(seed));
      assert.equal(t1.meta.a.d, t1.meta.b.d);
      assert.ok(t1.meta.a.d <= 12);
      const t2 = generate(kind, 2, makeRng(seed));
      assert.notEqual(t2.meta.a.d, t2.meta.b.d);
      assert.ok(t2.meta.a.d <= 20 && t2.meta.b.d <= 20);
    }
  }
});

test('dazwischen: Bereich offen, Randwerte falsch', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 100; seed++) {
      const t = generate('dazwischen', level, makeRng(seed));
      const [lo, hi] = t.answer.range;
      assert.equal(t.answer.accept, 'between');
      assert.equal(compare(lo, hi), -1);
      assert.equal(checkAnswer(t, format(lo)).correct, false);
      assert.equal(checkAnswer(t, format(hi)).correct, false);
    }
  }
});

test('Positionsaufgaben: Toleranz', () => {
  const t = generate('platzieren', 1, makeRng(5));
  const x = t.answer.value.n / t.answer.value.d;
  assert.equal(checkAnswer(t, x + t.answer.tolerance * 0.9).correct, true);
  assert.equal(checkAnswer(t, x + t.answer.tolerance * 1.5).correct, false);
  assert.equal(t.answer.tolerance, 1 / (2 * t.widget.data.ticks));
  const s = generate('schaetzen', 3, makeRng(5));
  assert.equal(s.answer.tolerance, 0.04);
  assert.equal(s.widget.data.ticks, 0);
});

test('checkAnswer: ungueltige Eingaben werfen nie', () => {
  const t = generate('addieren', 1, makeRng(1));
  assert.deepEqual(checkAnswer(t, ''), { correct: false, invalid: 'leer' });
  assert.deepEqual(checkAnswer(t, '1/0'), { correct: false, invalid: 'nenner-null' });
  assert.deepEqual(checkAnswer(t, '-1/2'), { correct: false, invalid: 'negativ' });
  assert.deepEqual(checkAnswer(t, 'abc'), { correct: false, invalid: 'format' });
  assert.deepEqual(checkAnswer(t, 5), { correct: false, invalid: 'format' });
  assert.deepEqual(checkAnswer(t, null), { correct: false, invalid: 'format' });
  assert.deepEqual(checkAnswer(t, undefined), { correct: false, invalid: 'format' });
  const c = generate('vergleichen', 1, makeRng(1));
  assert.equal(checkAnswer(c, 'x').invalid, 'format');
  assert.equal(checkAnswer(c, (c.answer.value + 1) % 3).correct, false);
});

test('vergleichen: Index passt zu <, =, >', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 100; seed++) {
      const t = generate('vergleichen', level, makeRng(seed));
      assert.deepEqual(t.widget.data.options, ['<', '=', '>']);
      assert.equal(t.answer.value, compare(t.meta.a, t.meta.b) + 1);
    }
  }
});

test('Detektiv: Zeilen 3-4, Index im Bereich, Optionen 3-4', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const f = generate('fehler-finden', level, makeRng(seed));
      const n = f.widget.data.steps.length;
      assert.ok(n >= 3 && n <= 4, `${n} Zeilen`);
      assert.ok(f.answer.value >= 1 && f.answer.value < n);
      const r = generate('regel-entdecken', level, makeRng(seed));
      const o = r.widget.data.options;
      assert.ok(o.length >= 3 && o.length <= 4);
      assert.equal(new Set(o).size, o.length);
      assert.ok(r.answer.value >= 0 && r.answer.value < o.length);
    }
  }
});

function* stringsIn(o) {
  if (typeof o === 'string') yield o;
  else if (o && typeof o === 'object') for (const v of Object.values(o)) yield* stringsIn(v);
}

test('Texte: alle Nenner <= 60, keine Dezimalzahlen', () => {
  for (const [, kind] of ALL) {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const t = generate(kind, level, makeRng(seed));
        const texts = [t.prompt, ...t.hints, ...stringsIn(t.widget.data)];
        for (const s of texts) {
          const ctx = `${kind} L${level} seed ${seed}: "${s}"`;
          for (const m of s.matchAll(/(\d+)\s*\/\s*(\d+)/g)) {
            assert.ok(Number(m[2]) <= 60, `${ctx}: Nenner ${m[2]}`);
          }
          assert.ok(!/\d,\d/.test(s) && !/\d\.\d/.test(s), `${ctx}: Dezimalzahl`);
        }
      }
    }
  }
});

test('schaetzen: Tipp 3 hat verschiedene, gekuerzte Endpunkte oder "genau bei"', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const h = generate('schaetzen', level, makeRng(seed)).hints[2];
      const m = /zwischen (.+?) und (.+?)\. /.exec(h);
      if (!m) { assert.match(h, /genau auf einem Viertel-Strich/, h); continue; }
      assert.notEqual(m[1], m[2], h);
      for (const e of [m[1], m[2]]) {
        const p = parseAnswer(e);
        assert.ok(p.ok && isSimplified(p.value), `${h}: Endpunkt ${e}`);
      }
    }
  }
});

test('anteil-von-groesse: Euro nur bei ganzzahligem Ergebnis', () => {
  let euro = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const level of [1, 2, 3]) {
      const t = generate('anteil-von-groesse', level, makeRng(seed));
      const v = t.answer.value;
      const whole = v.d === 1;
      if (!whole) assert.ok(!/Euro/.test(t.prompt), `Bruchbetrag in Euro: ${t.prompt}`);
      if (/Euro/.test(t.prompt)) euro++;
    }
  }
  assert.ok(euro > 0, 'Euro kommt bei ganzen Ergebnissen weiterhin vor');
});

test('Schwierigkeit: vergleichen Stufe 3 ist knapp oder gleichwertig, nie über 1/2 entscheidbar', () => {
  for (let seed = 0; seed < 300; seed++) {
    const { a, b } = generate('vergleichen', 3, makeRng(seed)).meta;
    const va = a.n / a.d;
    const vb = b.n / b.d;
    assert.notEqual(a.d, b.d, 'nie gleicher Nenner');
    if (va === vb) continue;
    assert.ok(Math.abs(va - vb) <= 1 / 24 + 1e-12, `zu weit auseinander: ${a.n}/${a.d} ${b.n}/${b.d}`);
    assert.ok((va - 0.5) * (vb - 0.5) > 0, 'beide auf derselben Seite von 1/2');
    assert.ok(a.d % b.d !== 0 && b.d % a.d !== 0, 'kein Nenner Vielfaches des anderen');
  }
});

test('Schwierigkeit: vergleichen Stufe 2 nie gleicher Nenner, höchstens 1/4 Abstand', () => {
  for (let seed = 0; seed < 300; seed++) {
    const { a, b } = generate('vergleichen', 2, makeRng(seed)).meta;
    assert.notEqual(a.d, b.d);
    assert.ok(Math.abs(a.n / a.d - b.n / b.d) <= 0.25 + 1e-12);
  }
});

test('Schwierigkeit: platzieren ab Stufe 2 passt Einteilung nicht zum Nenner', () => {
  for (const level of [2, 3]) {
    for (let seed = 0; seed < 200; seed++) {
      const t = generate('platzieren', level, makeRng(seed));
      assert.notEqual(t.widget.data.ticks, t.answer.value.d, `Stufe ${level}`);
      const steps = (t.answer.value.n * t.widget.data.ticks) / t.answer.value.d;
      assert.ok(Number.isInteger(steps), 'Ziel liegt auf einem Strich');
    }
  }
});

test('Schwierigkeit: dazwischen Stufe 3 sind direkte Nachbarn', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { a, b } = generate('dazwischen', 3, makeRng(seed)).meta;
    assert.equal(b.n * a.d - a.n * b.d, a.d === b.d ? a.d : 1);
  }
});

test('Schwierigkeit: erweitern Stufe 3 verlangt erst kürzen', () => {
  for (let seed = 0; seed < 200; seed++) {
    const t = generate('erweitern', 3, makeRng(seed));
    const { a, targetD } = t.meta;
    assert.notEqual(targetD % a.d, 0, 'Zielnenner kein Vielfaches');
    assert.ok(checkAnswer(t, `${t.answer.value.n}/${t.answer.value.d}`).correct);
  }
});

test('Schwierigkeit: kürzen Stufe 3 mit großem Faktor', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { k } = generate('kuerzen', 3, makeRng(seed)).meta;
    assert.ok(k >= 12);
  }
});

test('Schwierigkeit: Bruchteil Stufe 3 lässt sich über Kreuz kürzen', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { a, b } = generate('bruchteil-vom-bruchteil', 3, makeRng(seed)).meta;
    const g = (x, y) => (y ? g(y, x % y) : x);
    assert.ok(g(a.n, b.d) > 1 || g(b.n, a.d) > 1);
  }
});

test('Schwierigkeit: Rückwärts-Anteil liefert das Ganze', () => {
  let seen = 0;
  for (let seed = 0; seed < 200; seed++) {
    const t = generate('anteil-von-groesse', 3, makeRng(seed));
    if (!t.prompt.includes('insgesamt')) continue;
    seen++;
    const { a, quantity } = t.meta;
    const w = t.answer.value;
    assert.equal(a.n * w.n * 1, quantity.value * a.d * w.d, `${a.n}/${a.d} von ${w.n}/${w.d} = ${quantity.value}`);
  }
  assert.ok(seen > 50);
});


// ---- Zahlen-Dojo ---------------------------------------------------------------------------------
const gcd2 = (a, b) => (b ? gcd2(b, a % b) : a);
const lcm2 = (a, b) => (a / gcd2(a, b)) * b;
const val = (t) => t.answer.value.n;

test('Dojo: Antworten sind ganze Zahlen, "14/2" zählt nicht als 7', () => {
  const t = generate('ggt', 1, makeRng(3));
  const v = val(t);
  assert.equal(checkAnswer(t, String(v)).correct, true);
  assert.equal(checkAnswer(t, `${v * 2}/2`).correct, false);
  assert.equal(checkAnswer(t, String(v + 1)).correct, false);
  assert.equal(t.widget.data.integer, true);
});

test('Dojo: einmaleins rechnet richtig und die Stufen unterscheiden sich', () => {
  const seen = { 1: new Set(), 2: new Set(), 3: new Set() };
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 300; seed++) {
      const t = generate('einmaleins', level, makeRng(seed));
      const { a, b, c, op } = t.meta;
      seen[level].add(op);
      const want = { mul: a * b, div: b, missing: undefined, zehner: undefined, 'zehner-div': undefined, vorteil: a * b * c }[op];
      if (want !== undefined) assert.equal(val(t), want, t.prompt);
      if (op === 'mul') assert.ok(t.prompt.includes(`${a} · ${b}`), t.prompt);
      if (op === 'div') assert.ok(t.prompt.includes(`${a * b} : ${a}`), t.prompt);
      if (op === 'missing') assert.equal(a * b, Number(t.prompt.match(/= (\d+)/)[1]));
      if (level === 1) assert.ok([2, 3, 4, 5, 10].includes(a) || op === 'div', `L1 Reihe ${a}`);
      if (level === 2) assert.ok(a >= 3 && b >= 3 || op === 'div', `L2 ${a} ${b}`);
      if (level === 3) assert.ok(['zehner', 'zehner-div', 'vorteil'].includes(op), op);
    }
  }
  assert.ok(seen[1].has('mul') && seen[1].has('div') && !seen[1].has('missing'));
  assert.ok(seen[2].has('missing'));
  assert.ok(seen[3].has('vorteil') && seen[3].has('zehner'));
});

test('Dojo: einmaleins Stufe 2 enthält die schweren Aufgaben', () => {
  const hard = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const t = generate('einmaleins', 2, makeRng(seed));
    if (t.meta.op === 'mul') hard.add([t.meta.a, t.meta.b].sort().join('x'));
  }
  for (const k of ['6x7', '7x8', '6x9', '8x9']) assert.ok(hard.has(k), k);
});

test('Dojo: teilbarkeit hat genau eine richtige Antwort', () => {
  const traps = { 6: 0, 9: 0, 12: 0, 10: 0 };
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 300; seed++) {
      const t = generate('teilbarkeit', level, makeRng(seed));
      const opts = t.widget.data.options.map(Number);
      assert.equal(new Set(opts).size, 4, t.prompt);
      const correct = opts[t.answer.value];
      const { d, n, prime } = t.meta;
      if (prime) {
        const isP = (x) => { for (let q = 2; q * q <= x; q++) if (x % q === 0) return false; return x > 1; };
        assert.deepEqual(opts.map(isP), opts.map((_, i) => i === t.answer.value), t.prompt);
      } else if (n) {
        assert.ok(n % correct !== 0 && opts.filter((x) => n % x === 0).length === 3, t.prompt);
      } else {
        assert.deepEqual(opts.map((x) => x % d === 0), opts.map((_, i) => i === t.answer.value), `${t.prompt} ${opts}`);
        if (opts.some((x, i) => i !== t.answer.value && ((d === 6 && x % 3 === 0) || (d === 9 && x % 3 === 0) || (d === 12 && x % 4 === 0) || (d === 10 && x % 5 === 0)))) traps[d]++;
      }
      assert.equal(correct, t.meta.correct);
    }
  }
  for (const d of [6, 9, 12, 10]) assert.ok(traps[d] > 20, `Fallen bei ${d}: ${traps[d]}`);
});

test('Dojo: ggt und kgv stimmen, Stufen steigen an', () => {
  const max = { ggt: [0, 0, 0], kgv: [0, 0, 0] };
  for (const kind of ['ggt', 'kgv']) {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 300; seed++) {
        const t = generate(kind, level, makeRng(seed));
        const nums = t.meta.nums;
        const want = kind === 'ggt' ? nums.reduce(gcd2) : nums.reduce(lcm2);
        assert.equal(val(t), want, `${t.prompt}`);
        for (const n of nums) assert.ok(t.prompt.includes(String(n)), t.prompt);
        if (kind === 'ggt') assert.ok(want >= 2, 'ggT 1 wäre langweilig');
        max[kind][level - 1] = Math.max(max[kind][level - 1], Math.max(...nums));
        // Der letzte Tipp nennt das Ergebnis.
        assert.ok(t.hints[2].includes(String(want)), `${t.prompt} -> ${t.hints[2]}`);
      }
    }
  }
  assert.ok(max.ggt[0] <= 24 && max.ggt[1] > 40 && max.ggt[2] > 100, JSON.stringify(max));
  assert.ok(max.kgv[0] <= 6 && max.kgv[1] > 10 && max.kgv[2] >= 20, JSON.stringify(max));
});

test('Dojo: ggt Stufe 3 hat die Kürzen-Aufgabe und die Drei-Zahlen-Falle', () => {
  let kuerzen = 0; let drei = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const t = generate('ggt', 3, makeRng(seed));
    if (t.meta.kuerzen) kuerzen++;
    if (t.meta.nums.length === 3) {
      drei++;
      const [a, b, c] = t.meta.nums;
      assert.ok(gcd2(a, b) > val(t) || gcd2(b, c) > val(t) || gcd2(a, c) > val(t), 'Zwei Zahlen teilen mehr als alle drei');
    }
  }
  assert.ok(kuerzen > 40 && drei > 40, `${kuerzen} ${drei}`);
});

test('Dojo: kgv Stufe 3 hat Hauptnenner-Aufgaben mit teilerfremden Zählern', () => {
  let hn = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const t = generate('kgv', 3, makeRng(seed));
    if (!t.meta.hauptnenner) continue;
    hn++;
    const [d1, d2] = t.meta.nums;
    assert.equal(val(t), lcm2(d1, d2));
    assert.ok(t.prompt.includes('/'), 'Brüche im Prompt');
    assert.ok(gcd2(d1, d2) > 1 && val(t) > Math.max(d1, d2));
  }
  assert.ok(hn > 60, `${hn}`);
});

test('pickTask wiederholt keine Aufgabe in kurzer Folge (alle Arten, alle Stufen)', async () => {
  const { pickTask, resetRecent } = await import('../src/tasks/generators.js');
  resetRecent();
  for (const [, kind] of ALL) {
    for (const level of LEVELS) {
      const rng = makeRng(7 + level);
      const seen = [];
      for (let i = 0; i < 5; i++) {
        const t = pickTask(kind, level, rng);
        const fp = JSON.stringify([t.prompt, t.widget.type === 'choice' ? [...t.widget.data.options].sort() : t.widget.data]);
        assert.ok(!seen.includes(fp), `${kind} L${level}: Wiederholung bei Aufgabe ${i + 1}: ${t.prompt}`);
        seen.push(fp);
      }
    }
  }
});

test('Auswahlaufgaben: richtige Antwort verteilt sich gleichmaessig ueber die Plaetze', async () => {
  const { KIND_LIST } = await import('../src/core/report.js');
  const { makeRng } = await import('../src/core/rng.js');
  const { pickTask, resetRecent } = await import('../src/tasks/generators.js');
  const stats = new Map(); // Anzahl Optionen -> Zaehler je Platz
  for (const { kind } of KIND_LIST) for (const level of [1, 2, 3]) for (let s = 1; s <= 150; s++) {
    resetRecent();
    const t = pickTask(kind, level, makeRng(s * 7919 + 13));
    if (t.widget.type !== 'choice') continue;
    const o = t.widget.data.options;
    if (o.length < 3 || o.join('') === '<=>') continue; // Vergleichszeichen haben eine feste Reihenfolge
    const c = stats.get(o.length) ?? stats.set(o.length, Array(o.length).fill(0)).get(o.length);
    c[t.answer.value]++;
  }
  assert.ok(stats.size > 0);
  for (const [n, c] of stats) {
    const total = c.reduce((a, b) => a + b, 0);
    for (const x of c) assert.ok(x > (total / n) * 0.75 && x < (total / n) * 1.25, `${n} Optionen: ${c}`);
  }
});
