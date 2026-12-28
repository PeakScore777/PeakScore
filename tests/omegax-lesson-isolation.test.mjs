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
const { lessonIdFor, sameLesson } = await load("../lib/ai/omegax-lesson.ts");
const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const CLASSES = [
  { subject: "Ciencias Naturales", topic: "Mitosis", title: "Mitosis" },
  { subject: "Ciencias Naturales", topic: "Circuitos eléctricos", title: "Un circuito eléctrico" },
  { subject: "Ciencias Sociales", topic: "El Bogotazo", title: "El Bogotazo" },
  { subject: "Ciencias Naturales", topic: "Estructura atómica", title: "Estructura atómica" },
];

test("every class has its own stable lessonId, and a new opening of the same lesson is a different class", () => {
  const ids = CLASSES.map((lesson, nonce) => lessonIdFor({ ...lesson, nonce }));
  assert.equal(new Set(ids).size, 4);
  assert.equal(lessonIdFor(CLASSES[0]), lessonIdFor({ ...CLASSES[0] }), "stable for the same lesson");
  assert.ok(!sameLesson(lessonIdFor({ ...CLASSES[0], nonce: 1 }), lessonIdFor({ ...CLASSES[0], nonce: 2 })));
  for (const id of ids) assert.match(id, /^lesson:[a-z0-9-]+:[a-z0-9-]+:[a-z0-9-]+#\d+$/);
});

test("the class carries its lessonId into the board owner, the DOM and every tutor request", async () => {
  const engine = await read("../components/aprender/OmegaXStuddyClass.tsx");
  assert.match(engine, /lessonId\?: string;/);
  assert.match(engine, /boardOwnerRef = useRef\("class-" \+ lessonId/);
  assert.match(engine, /data-lesson-id=\{lessonId\}/);
  assert.equal((engine.match(/body: JSON\.stringify\(\{\s*(?:lessonId, topic, title, subject, event: "answer-key"|\s*lessonId,)/g) ?? []).length, 2, "the block request and the answer-key request both name the lesson");
  const real = await read("../components/aprender/LessonAITutor.tsx");
  assert.match(real, /key=\{studdyClass\.key\}\s*\n\s*lessonId=\{lessonIdFor\(/, "the real app remounts a class per opening and names it");
});

test("the dev board no longer teaches every class under a fixed «Mitosis» title", async () => {
  const page = await read("../app/dev/omegax-board/page.tsx");
  assert.ok(!/title="Mitosis"/.test(page), "the title belongs to the lesson, not to the page");
  assert.match(page, /key=\{lessonId\}/, "a different lesson is a different component instance");
  for (const lesson of ["bio", "fis", "soc", "qui"]) assert.match(page, new RegExp(`\\b${lesson}: \\{ key: "${lesson}"`));
  assert.match(page, /const calls: Record<string, number> = \{\}/, "block counters are per lesson");
  const titles = [...page.matchAll(/title: "([^"]+)", blocks/g)].map((match) => match[1]);
  assert.ok(new Set(titles).size >= 7, "every scripted lesson has its own title: " + titles.join(" | "));
});
