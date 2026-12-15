import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import {
  AMULETS, BOX_WAIT_MS, HERO, MAX_BOX, RUN_SIZE,
  buildMap, chestOffer, choices, clampHp, createQueue, critWindow, enemyDamage, heroDamage,
  newProgress, nextCard, planRun, requeue, review, rng, sanitizeProgress,
} from "../lib/game/logic.mjs";
import { APLICAR, CONCEPTOS, TEMAS } from "../lib/game/server/zona-selva.mjs";

const INDEX = {
  conceptos: CONCEPTOS.map((c) => ({ id: c.id, tema: c.tema })),
  aplicar: APLICAR.map((a) => ({ id: a.id, conceptos: a.conceptos })),
};
const ENEMIES = { normal: ["olvidadizo", "calavera", "lobo"], elite: "lobo-alfa", guardian: "jaguar" };
const DAY = 86_400_000;

test("banco de conceptos: completo, sin repetidos y sin pistas por el largo", () => {
  const ids = new Set();
  for (const c of [...CONCEPTOS, ...APLICAR]) {
    assert.ok(/^[a-z0-9-]{2,40}$/.test(c.id), `id válido ${c.id}`);
    assert.ok(!ids.has(c.id), `id repetido ${c.id}`);
    ids.add(c.id);
    const options = [c.correcta, ...c.distractores];
    assert.equal(c.distractores.length, 3, `3 distractores en ${c.id}`);
    assert.equal(new Set(options).size, 4, `opciones distintas en ${c.id}`);
    assert.ok(options.every((o) => o.trim().length > 0 && o.length <= 70), `opciones cortas en ${c.id}`);
    assert.ok(c.pregunta.length <= 130, `pregunta corta en ${c.id}`);
    assert.ok(c.explicacion.length > 20 && c.explicacion.length <= 180, `explicación en ${c.id}`);
  }
  for (const c of CONCEPTOS) {
    assert.ok(TEMAS[c.tema], `tema de ${c.id}`);
    assert.ok(c.frente.length <= 40 && c.reverso.length <= 170, `flashcard de ${c.id}`);
  }
  for (const a of APLICAR) for (const ref of a.conceptos) assert.ok(CONCEPTOS.some((c) => c.id === ref), `${a.id} -> ${ref}`);
  assert.ok(CONCEPTOS.length >= 40);
  // Que la correcta no sea casi siempre la opción más larga (por azar sería ~25 %).
  const all = [...CONCEPTOS, ...APLICAR];
  const longest = all.filter((c) => c.correcta.length > Math.max(...c.distractores.map((d) => d.length))).length;
  assert.ok(longest / all.length <= 0.15, `la correcta es la más larga en ${longest} de ${all.length}`);
});

test("las respuestas nunca llegan a un componente del navegador", () => {
  const roots = ["components", "app"].map((d) => path.join(process.cwd(), d));
  const offenders = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) { walk(full); continue; }
      if (!/\.(tsx?|mjs|js)$/.test(name)) continue;
      const text = readFileSync(full, "utf8");
      if (/zona-selva|game\/server\//.test(text) && !full.includes(`${path.sep}api${path.sep}`)) offenders.push(full);
    }
  };
  roots.forEach(walk);
  assert.deepEqual(offenders, []);
  assert.ok(readFileSync("lib/game/server/bank.ts", "utf8").startsWith('import "server-only";'));
});

test("repaso: acertar sube de caja y espera más; fallar vuelve a la caja 1", () => {
  const t0 = 1_000_000;
  let p = newProgress();
  p = review(p, "celula", true, t0);
  assert.equal(p.cards.celula.box, 2);
  assert.equal(p.cards.celula.due, t0 + BOX_WAIT_MS[2]);
  // Acertar otra vez el mismo día no sube: hay que esperar a que toque.
  const sameDay = review(p, "celula", true, t0 + 1000);
  assert.equal(sameDay.cards.celula.box, 2);
  assert.equal(sameDay.cards.celula.right, 2);
  let t = t0;
  for (let i = 0; i < 10; i++) { t = p.cards.celula.due; p = review(p, "celula", true, t); }
  assert.equal(p.cards.celula.box, MAX_BOX);
  const before = p;
  p = review(p, "celula", false, t);
  assert.equal(p.cards.celula.box, 1);
  assert.equal(p.cards.celula.due, t);
  // Fallar y acertar en la revancha la deja en la caja 2, para mañana.
  p = review(p, "celula", true, t + 5);
  assert.equal(p.cards.celula.box, 2);
  assert.equal(p.cards.celula.due, t + 5 + BOX_WAIT_MS[2]);
  assert.equal(p.cards.celula.wrong, 1);
  assert.equal(before.cards.celula.box, MAX_BOX, "no muta el progreso anterior");
});

test("progreso guardado: lo dañado o ajeno se descarta sin romper", () => {
  assert.deepEqual(sanitizeProgress(null), newProgress());
  assert.deepEqual(sanitizeProgress({ v: 99 }), newProgress());
  const p = sanitizeProgress({ v: 1, runs: -4, wins: "x", cards: { celula: { box: 99, due: -1, right: 3, wrong: NaN }, "<script>": { box: 1 } } });
  assert.equal(p.runs, 0);
  assert.equal(p.wins, 0);
  assert.equal(p.cards.celula.box, MAX_BOX);
  assert.equal(p.cards.celula.due, 0);
  assert.equal(p.cards.celula.wrong, 0);
  assert.equal(p.cards["<script>"], undefined);
});

test("primera partida: 12 conceptos nuevos, 3 de introducción y sin repetidos", () => {
  const plan = planRun(INDEX, newProgress(), Date.now(), rng(7));
  assert.equal(plan.combate.length, RUN_SIZE.nuevos);
  assert.equal(new Set(plan.combate).size, plan.combate.length);
  assert.equal(plan.intro.length, 3);
  assert.deepEqual(plan.combate.slice(0, 3), plan.intro, "la primera pelea arranca con lo que enseñó el Sabio");
  assert.ok(plan.recordar.every((id) => !plan.intro.includes(id)), "las flashcards no repiten la introducción");
  assert.equal(plan.aplicar.length, RUN_SIZE.aplicar);
  const valid = new Set(CONCEPTOS.map((c) => c.id));
  assert.ok([...plan.combate, ...plan.recordar].every((id) => valid.has(id)));
});

test("partidas siguientes: primero lo vencido y nunca más de 12 nuevos", () => {
  const now = 10 * DAY;
  let p = newProgress();
  // 20 vistos: la mitad vencidos (fallados), la otra mitad al día.
  CONCEPTOS.slice(0, 20).forEach((c, i) => { p = review(p, c.id, i % 2 === 1, now - 2 * DAY); });
  const plan = planRun(INDEX, p, now, rng(3));
  const due = CONCEPTOS.slice(0, 20).filter((c, i) => i % 2 === 0).map((c) => c.id);
  assert.ok(due.every((id) => plan.combate.includes(id)), "todo lo vencido entra");
  assert.ok(plan.combate.filter((id) => !p.cards[id]).length <= RUN_SIZE.nuevos);
  assert.equal(plan.intro.length, 0);
  assert.ok(plan.combate.length <= RUN_SIZE.combate);
  assert.ok(plan.recordar.some((id) => due.includes(id)), "las flashcards repasan lo fallado");
});

test("todo dominado: la partida igual tiene cartas", () => {
  let p = newProgress();
  for (const c of CONCEPTOS) for (let i = 0; i < 6; i++) p = review(p, c.id, true, (p.cards[c.id]?.due ?? 0));
  const plan = planRun(INDEX, p, 1, rng(1));
  assert.ok(plan.combate.length >= 12);
});

test("cola de combate: nunca se vacía y la fallada vuelve tras unas cartas", () => {
  const q = createQueue(["a", "b", "c", "d", "e"]);
  assert.equal(nextCard(q), "a");
  requeue(q, "a", 3);
  assert.deepEqual(q.pending.slice(0, 4), ["b", "c", "d", "a"]);
  for (let i = 0; i < 200; i++) assert.ok(typeof nextCard(q) === "string");
  const single = createQueue(["solo"]);
  for (let i = 0; i < 20; i++) assert.equal(nextCard(single), "solo");
});

test("mapa: 7 filas, guardián al final, enemigos asignados y reproducible", () => {
  const a = buildMap(ENEMIES, rng(42));
  const b = buildMap(ENEMIES, rng(42));
  assert.deepEqual(a, b);
  assert.equal(a.rows.length, 7);
  assert.equal(a.rows.at(-1)[0].type, "guardian");
  assert.equal(a.rows.at(-1)[0].enemy, "jaguar");
  for (const node of a.rows.flat()) {
    if (["combate", "elite", "guardian"].includes(node.type)) assert.ok(node.enemy, `${node.id} tiene enemigo`);
    else assert.equal(node.enemy, null);
  }
  assert.deepEqual(choices(a, -1), a.rows[0]);
  assert.deepEqual(choices(a, 6), []);
});

test("daño: crítico, destello, racha y colmillo suman; la corteza bloquea", () => {
  const base = heroDamage({ crit: false, destello: false, streak: 0, applies: false, amulets: [] });
  const crit = heroDamage({ crit: true, destello: false, streak: 0, applies: false, amulets: [] });
  const dest = heroDamage({ crit: true, destello: true, streak: 0, applies: false, amulets: [] });
  const fang = heroDamage({ crit: false, destello: false, streak: 0, applies: false, amulets: ["colmillo"] });
  const streak = heroDamage({ crit: false, destello: false, streak: 99, applies: false, amulets: [] });
  assert.ok(base > 0 && crit > base && dest > crit && fang > base && streak > base);
  assert.equal(streak, heroDamage({ crit: false, destello: false, streak: 5, applies: false, amulets: [] }), "la racha tiene tope");
  assert.equal(enemyDamage({ atk: 15 }, { blocked: true }), 0);
  assert.equal(enemyDamage({ atk: 15 }, { blocked: false }), 15);
  assert.equal(critWindow(["pluma"]), critWindow([]) + 5_000);
  assert.equal(clampHp(140), HERO.maxHp);
  assert.equal(clampHp(-3), 0);
});

test("cofre: ofrece amuletos que no tienes", () => {
  const offer = chestOffer(["colmillo"], rng(5));
  assert.equal(offer.length, 2);
  assert.ok(offer.every((id) => id !== "colmillo" && AMULETS[id]));
  assert.deepEqual(chestOffer(Object.keys(AMULETS), rng(5)), []);
});

test("partida simulada de principio a fin sin cartas vacías", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const random = rng(seed);
    let progress = newProgress();
    for (let run = 0; run < 4; run++) {
      const plan = planRun(INDEX, progress, run * 2 * DAY, random);
      const q = createQueue(plan.combate);
      for (let turn = 0; turn < 60; turn++) {
        const id = nextCard(q);
        assert.ok(CONCEPTOS.some((c) => c.id === id), `carta válida ${id}`);
        const ok = random() > 0.35;
        progress = review(progress, id, ok, run * 2 * DAY + turn);
        if (!ok) requeue(q, id);
      }
    }
    assert.equal(sanitizeProgress(JSON.parse(JSON.stringify(progress))).cards.celula?.box ?? 0, progress.cards.celula?.box ?? 0);
  }
});
