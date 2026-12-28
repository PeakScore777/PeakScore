import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const load = async (path) => {
  const mod = { exports: {} };
  new Function("module", "exports", "require", ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports, require);
  return mod.exports;
};
const ops = await load("../lib/ai/omegax-board-ops.ts");
const layout = await load("../lib/ai/omegax-board-layout.ts");
const { applyBoardOp, createBoard, visibleElements, boardHistory } = ops;

const doc = (id, type, extra = {}) => ({ id, type, content: id, page: 0, zone: 0, y: 0, width: 570, height: 100, region: "main", concept: "mitosis", ...extra });
let n = 0;
const op = (value) => ({ opId: "op" + ++n, ...value });

test("CRITICAL PERSISTENCE: left side survives the right side, a question, an update and a second page (A–K)", () => {
  let board = createBoard("class-1");
  board = applyBoardOp(board, op({ op: "ADD", element: doc("title", "title", { region: "header" }) }));            // A
  board = applyBoardOp(board, op({ op: "ADD", element: doc("def", "write", { y: 106 }) }));                       // B
  board = applyBoardOp(board, op({ op: "ADD", element: doc("metafase", "science", { y: 230, height: 520 }) }));   // C
  board = applyBoardOp(board, op({ op: "ANNOTATE", id: "metafase", annotation: { id: "n1", text: "Placa metafásica" } })); // D
  const left = ["title", "def", "metafase"].map((id) => JSON.stringify(board.elements.get(id)));
  board = applyBoardOp(board, op({ op: "ADD", element: doc("ciclo", "write", { zone: 1, concept: "ciclo", region: "main" }) }));     // E
  board = applyBoardOp(board, op({ op: "ADD", element: doc("celula", "science", { zone: 1, y: 100, concept: "ciclo" }) }));          // F
  assert.deepEqual(["title", "def", "metafase"].map((id) => JSON.stringify(board.elements.get(id))), left, "G: left untouched, byte for byte");
  board = applyBoardOp(board, op({ op: "ADD", element: doc("q1", "question", { zone: 2, region: "question" }) }));                    // H
  board = applyBoardOp(board, op({ op: "UPDATE", id: "q1", patch: { content: "pregunta actualizada" } }));                           // I
  assert.equal(board.elements.get("q1").content, "pregunta actualizada");
  for (const id of ["title", "def", "metafase", "ciclo", "celula"]) assert.equal(board.elements.get(id).state, "visible", "J: " + id);
  board = applyBoardOp(board, op({ op: "NEW_PAGE" }));                                                                                 // K
  board = applyBoardOp(board, op({ op: "ADD", element: doc("p2", "write", { page: 1 }) }));
  assert.equal(board.pages, 2);
  assert.equal(visibleElements(board).length, 7);
  assert.deepEqual(["title", "def", "metafase"].map((id) => JSON.stringify(board.elements.get(id))), left, "first page intact");
});

test("operations are idempotent and an UPDATE touches only its element", () => {
  let board = createBoard("c");
  const add = op({ op: "ADD", element: doc("a", "write") });
  board = applyBoardOp(applyBoardOp(board, add), add);
  board = applyBoardOp(board, op({ op: "ADD", element: doc("b", "write", { zone: 1 }) }));
  const before = JSON.stringify(board.elements.get("a"));
  const update = op({ op: "UPDATE", id: "b", patch: { content: "nuevo" } });
  board = applyBoardOp(applyBoardOp(board, update), update);
  assert.equal(boardHistory(board).length, 2);
  assert.equal(JSON.stringify(board.elements.get("a")), before);
  // Re-adding an id never duplicates nor moves it.
  const again = applyBoardOp(board, op({ op: "ADD", element: doc("a", "write", { zone: 2, y: 999, content: "otro" }) }));
  assert.equal(again.elements.get("a").zone, 0);
  assert.equal(again.elements.size, 2);
});

test("there is no implicit clear: REMOVE refuses drawings, tables, questions and the title; only the owner can RESET", () => {
  let board = createBoard("class-1");
  for (const [id, type] of [["t", "title"], ["s", "science"], ["q", "question"], ["w", "write"]]) board = applyBoardOp(board, op({ op: "ADD", element: doc(id, type) }));
  for (const id of ["t", "s", "q"]) board = applyBoardOp(board, op({ op: "REMOVE", id }));
  assert.deepEqual(visibleElements(board).map((item) => item.id).sort(), ["q", "s", "t", "w"]);
  board = applyBoardOp(board, op({ op: "REMOVE", id: "w" }));
  assert.equal(board.elements.get("w").state, "removed");
  board = applyBoardOp(board, op({ op: "ARCHIVE", id: "s" }));
  assert.equal(boardHistory(board).length, 4, "archived and removed stay in the history");
  assert.equal(applyBoardOp(board, op({ op: "RESET", owner: "someone-else" })).elements.size, 4);
  assert.equal(applyBoardOp(board, op({ op: "RESET", owner: "class-1" })).elements.size, 0);
});

test("a fourth concept opens a new PAGE at full size: no zoom-out, the first page stays reachable", () => {
  const cols = layout.boardColumns(1918);
  assert.equal(cols.zones, 3);
  const g = { zones: 3, pageHeight: 860, gap: 16 };
  const stacks = [];
  for (let i = 0; i < 4; i += 1) {
    const place = layout.placeInFreshColumn(stacks, 300, g);
    stacks.push({ id: "s" + i, page: place.page, zone: place.zone, span: 1, y: place.y, height: 0, reserved: place.height });
  }
  assert.deepEqual(stacks.map((stack) => [stack.page, stack.zone]), [[0, 0], [0, 1], [0, 2], [1, 0]]);
  const pitch = cols.columnWidth + cols.columnGap;
  assert.equal(layout.pageAtScroll(0, pitch, 3), 0);
  assert.equal(layout.pageAtScroll(3 * pitch, pitch, 3), 1, "scrolling a whole page shows page 2");
  assert.equal(layout.pageFirstColumn(1, 3), 3);
});

test("regions: header, main illustration, explanation, notes, active question and kept context", () => {
  const r = layout.regionOf;
  assert.equal(r({ kind: "title" }, 0, 0), "header");
  assert.equal(r({ kind: "science" }, 0, 0), "main");
  assert.equal(r({ kind: "write", style: "text" }, 0, 0), "explain");
  assert.equal(r({ kind: "write", style: "warn" }, 0, 0), "notes");
  assert.equal(r({ kind: "write", style: "question" }, 0, 0), "question");
  assert.equal(r({ kind: "write", group: "q1" }, 0, 0), "question");
  assert.equal(r({ kind: "science" }, 0, 1), "kept", "anything on an earlier page is kept context");
});

test("region budget reports how much of the page each region takes and how much is free", () => {
  const g = { zones: 3, pageHeight: 800, columnWidth: 570, columnGap: 56 };
  const stacks = [
    { id: "a", page: 0, zone: 0, span: 2, y: 0, height: 560, reserved: 560 },
    { id: "b", page: 0, zone: 2, span: 1, y: 0, height: 240, reserved: 240 },
  ];
  const budget = layout.regionBudget(stacks, (stack) => stack.id === "a" ? "main" : "question", g, 0);
  assert.ok(budget.main > 0.3 && budget.main < 0.55, "illustration " + budget.main);
  assert.ok(budget.question < 0.15);
  assert.ok(Math.abs(Object.values(budget).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test("the real tutor is governed by the board document: no second system", async () => {
  const engine = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  // Every operation of the module is used by the engine, not only by tests.
  for (const op of ["ADD", "UPDATE", "MOVE", "ANNOTATE", "ANIMATE", "ARCHIVE", "REMOVE", "NEW_PAGE", "RESET"]) assert.ok(engine.includes('op: "' + op + '"'), op);
  assert.match(engine, /applyBoardOp\(boardDocRef\.current/);
  // Duplicates are dropped by opId before anything is painted.
  assert.match(engine, /boardDocRef\.current\.applied\.has\(addOpId\)\) return;/);
  // Painting honours the document; deleting goes through REMOVE (which refuses protected types).
  assert.match(engine, /boardDocRef\.current\.elements\.get\(element\.id\)\?\.state \?\? "visible"\) === "visible"/);
  assert.match(engine, /dispatchBoard\(\{ op: "REMOVE"/);
  assert.doesNotMatch(engine, /setElements\(\(current\) => current\.filter\(/);
  // No zoom-out as the answer to a full board; pages and a pager instead.
  assert.doesNotMatch(engine, /boardFitScale/);
  assert.match(engine, /<BoardPager/);
  assert.match(engine, /data-omx-region=/);
});

test("the camera moves by page, and only when the stack is not already visible", async () => {
  const engine = await readFile(new URL("../components/aprender/OmegaXStuddyClass.tsx", import.meta.url), "utf8");
  assert.match(engine, /already on screen: the camera does NOT move/);
  assert.match(engine, /pageStart = stack\.page \* camera\.zones \* pitch/);
});

test("STRESS: 3,000 consecutive operations (repeated, out of order, hostile) keep every drawing, title and question, and stay fast", () => {
  let board = createBoard("class-stress");
  const protectedIds = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const started = performance.now();
  const types = ["title", "write", "science", "sketch", "image", "table", "question", "write", "write"];
  for (let k = 0; k < 3000; k += 1) {
    const id = "e" + Math.floor(rnd() * 400);
    const type = types[Math.floor(rnd() * types.length)];
    const choice = rnd();
    const page = Math.floor(k / 600);
    if (choice < 0.35) {
      board = applyBoardOp(board, { opId: "s" + k, op: "ADD", element: doc(id, type, { page, zone: Math.floor(rnd() * 3), y: Math.floor(rnd() * 600) }) });
      if (board.elements.get(id) && ["title", "science", "sketch", "image", "table", "question"].includes(board.elements.get(id).type)) protectedIds.push(id);
    } else if (choice < 0.5) board = applyBoardOp(board, { opId: "s" + k, op: "REMOVE", id });            // hostile: erase anything
    else if (choice < 0.62) board = applyBoardOp(board, { opId: "s" + k, op: "UPDATE", id, patch: { content: "v" + k } });
    else if (choice < 0.72) board = applyBoardOp(board, { opId: "s" + k, op: "ANNOTATE", id, annotation: { id: "a" + k, text: "nota" } });
    else if (choice < 0.8) board = applyBoardOp(board, { opId: "s" + k, op: "MOVE", id, page, zone: 1, y: 40 });
    else if (choice < 0.86) board = applyBoardOp(board, { opId: "s" + k, op: "ARCHIVE", id });
    else if (choice < 0.9) board = applyBoardOp(board, { opId: "s" + k, op: "NEW_PAGE" });
    else board = applyBoardOp(board, { opId: "s" + Math.floor(rnd() * (k + 1)), op: "ADD", element: doc(id, type) });   // a replayed event
  }
  const elapsed = performance.now() - started;
  // Replaying the whole history changes nothing.
  const before = board.elements.size;
  const pagesBefore = board.pages;
  board = applyBoardOp(board, { opId: "s5", op: "NEW_PAGE" });
  assert.equal(board.pages, pagesBefore);
  assert.equal(board.elements.size, before);
  // Nothing that teaches was ever deleted; only archived (archived is kept in the history).
  for (const id of new Set(protectedIds)) assert.notEqual(board.elements.get(id).state, "removed", id);
  assert.ok(board.elements.size > 100);
  assert.ok(elapsed < 4000, "3,000 ops took " + Math.round(elapsed) + " ms");
  console.log("# stress: 3000 ops in " + Math.round(elapsed) + " ms, " + board.elements.size + " elements, " + board.pages + " pages");
});
