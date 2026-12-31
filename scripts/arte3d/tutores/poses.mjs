// Las poses y clips salen del MISMO código que mueve a los tutores en la clase (lib/ai/omegax-face.ts y omegax-tutor-rig.ts): lo que se ve en Blender es lo que hace la app.
import { readFileSync, writeFileSync } from "node:fs";
const face = await import("@/lib/ai/omegax-face"), rig = await import("@/lib/ai/omegax-tutor-rig"), { TUTORS } = await import("@/lib/ai/omegax-tutors");
const [, , id, entrada, salida] = process.argv, bones = JSON.parse(readFileSync(entrada, "utf8")), num = (q) => [q.x, q.y, q.z, q.w].map((v) => +v.toFixed(5));
const joints = (pose, hands) => { const j = new Map(); rig.armJoints(bones, 1, hands[0], j); rig.armJoints(bones, -1, hands[1], j); rig.bodyJoints(pose, j); return Object.fromEntries([...j].map(([k, q]) => [k, num(q)])); };
const gestos = Object.fromEntries(Object.entries(rig.HANDS).map(([g, h]) => { const R = rig.restHand ? rig.restHand(id) : rig.HANDS.rest.right; return [g, joints(face.NEUTRAL, [rig.handState(h.right), rig.handState(h.left ?? R)])]; }));
const musculos = Object.fromEntries(face.EMOTIONS.map((e) => [e, rig.muscles({ ...face.NEUTRAL, ...face.EXPRESSION[e].pose })]));
const vis = await import("@/lib/ai/omegax-visemes"), visemas = Object.fromEntries(vis.VISEMES.map((v) => [v, rig.muscles({ ...face.NEUTRAL, smile: 0.15, ...vis.SHAPES[v] })]));
// Clips: se graba al actor de la clase. Quieto, escuchar, pensar, hablar… (la respiración y el parpadeo van dentro de todos).
const CLIPS = { reposo: "neutral", escuchar: "escuchando", pensar: "pensando", hablar: "hablando", senalar: "hablando", dibujar: "dibujando", celebrar: "celebrando", reir: "riendo", corregir: "corrigiendo", animar: "animando", disculparse: "disculpa", interrumpirse: "interrumpido", pausa: "pausado", saludar: "saludando", sorpresa: "sorprendido", confusion: "confundido" }, frase = vis.soundsOf("mira lo que pasa cuando la célula se divide"), PASO = 1000 / 24;
const clips = Object.fromEntries(Object.entries(CLIPS).map(([clip, emotion]) => {
  let a = face.createActor(id === "simon" ? 3 : 8); const rest = rig.HANDS.rest.right, hands = [rig.handState(rest), rig.handState(rest)], cuadros = [], habla = clip === "hablar" || clip === "senalar";
  for (let i = 0; i <= 96; i += 1) {
    const t = i * PASO, loud = habla ? 0.22 + 0.2 * Math.abs(Math.sin(t * 0.011)) : 0, mouth = habla ? vis.speak({ open: 0.5, wide: 0, hiss: 0, loud }, vis.shapeAt(frase, ((t / 1000) * 11) % 44)) : null;
    a = face.act(a, { now: t + 1, dt: PASO, tutor: TUTORS[id], feeling: { emotion, level: 1 }, mouth, look: clip === "senalar" ? { x: 0.8, y: -0.3 } : null, speaking: habla }); const g = rig.HANDS[clip === "senalar" ? "point" : a.gesture];
    rig.reach(hands[0], g.right, PASO); rig.reach(hands[1], g.left ?? rest, PASO);
    if (i % 2 === 0) cuadros.push({ j: { ...joints(a.pose, hands), ojoI: num(rig.eyeTurn(a.pose)), ojoD: num(rig.eyeTurn(a.pose)) }, m: Object.fromEntries(Object.entries(rig.muscles(a.pose)).map(([k, x]) => [k, +x.toFixed(3)])) });
  }
  return [clip, cuadros];
}));
writeFileSync(salida, JSON.stringify({ clips, gestos, musculos, visemas, neutral: rig.muscles(face.NEUTRAL) }));
