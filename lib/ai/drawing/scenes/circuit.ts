import { ellipse, lerp, line, move, poly, smooth, type Pt } from "../kit";
import { SceneBuilder, type DrawScene } from "../scene";

const K = { ink: "#2f2a33", wire: "#c8452f", wire2: "#33476b", metal: "#c9ced8", metalInk: "#5b6270", brass: "#d9a83a" };
export const CIRCUIT_LAYERS = [{ title: "La pila", parts: ["pila"] }, { title: "Los conductores", parts: ["conductor"] }, { title: "El interruptor", parts: ["interruptor"] }, { title: "La resistencia", parts: ["resistencia"] }, { title: "El bombillo", parts: ["bombillo", "filamento"] }, { title: "La corriente convencional", parts: ["corriente"] }, { title: "Los electrones", parts: ["electrones"] }];
/**
 * A series circuit whose light, current and electrons all come from ONE state: `closed` goes from 0 (open) to 1 (closed). Current
 * exists only when the blade touches its contact, so the drawing can never show a lit bulb in an open circuit.
 */
export function circuitAt(closed: number): DrawScene {
  const s = new SceneBuilder({ id: "circuit", concept: "Circuito en serie", family: "fisica", w: 1100, h: 640, layers: CIRCUIT_LAYERS }), on = closed > 0.985 ? 1 : 0;
  s.linear("can", [[0, "#ffe08a"], [0.32, "#f3b63a"], [1, "#a9701a"]]); s.linear("dark", [[0, "#6d6a78"], [0.35, "#3c3946"], [1, "#1d1b24"]]); s.linear("steel", [[0, "#f3f5f9"], [0.45, "#b9c0cc"], [1, "#7b8494"]]); s.linear("clay", [[0, "#f6e3c0"], [0.45, "#e2c08a"], [1, "#a97f45"]]);
  s.radial("glass", [[0, "#ffffff", 0.95], [0.6, "#e3eef6", 0.75], [1, "#a9c1d3", 0.8]]); s.radial("lit", [[0, "#fffbe0"], [0.45, "#ffe680"], [1, "#ffc531"]], [0.5, 0.46, 0.6]); s.radial("halo", [[0, "#ffe57a", 0.85], [0.5, "#ffe57a", 0.28], [1, "#ffe57a", 0]], [0.5, 0.5, 0.5]); s.linear("wood", [[0, "#d9a873"], [1, "#a8713c"]]);
  const L = 170, R = 930, T = 120, B = 530, r = 34;
  // The loop in the direction of the conventional current: out of +, along the top, down the right, back along the bottom to −.
  const wires: Array<[string, string, string, Pt[]]> = [
    ["cable-a", `M ${L} 236 L ${L} ${T + r} Q ${L} ${T} ${L + r} ${T} L 372 ${T}`, K.wire, [[L, 236], [L, T], [372, T]]], ["cable-b", `M 628 ${T} L ${R - r} ${T} Q ${R} ${T} ${R} ${T + r} L ${R} 262`, K.wire, [[628, T], [R, T], [R, 262]]],
    ["cable-c", `M ${R} 428 L ${R} ${B - r} Q ${R} ${B} ${R - r} ${B} L 690 ${B}`, K.wire2, [[R, 428], [R, B], [690, B]]], ["cable-d", `M 420 ${B} L ${L + r} ${B} Q ${L} ${B} ${L} ${B - r} L ${L} 416`, K.wire2, [[420, B], [L, B], [L, 416]]],
  ];
  for (const [id, d, c, hull] of wires) s.add(id, "conductor " + id, 1, (pen) => pen.hull(hull).line(d, 15, K.ink).line(d, 11, c).line(d.replace(/(\d+)/g, (n) => n), 3, "#ffffff", 0.32));
  s.add("pila", "pila", 0, (pen) => {
    const x = L, w = 46, body = (a: number, b: number): Pt[] => [...ellipse(x, a, w, 11, 0, 12, 180, 360), ...ellipse(x, b, w, 11, 0, 12, 0, 180)];
    pen.fill(poly(move(body(258, 398), 8, 9)), K.ink, 0.13);
    pen.line(poly(body(300, 398)), 3, K.ink).fill(poly(body(300, 398)), "#3c3946", 1, "dark").line(poly(body(258, 304)), 3, K.ink).fill(poly(body(258, 304)), K.brass, 1, "can");
    pen.line(smooth(ellipse(x, 304, w, 11, 0, 10, 0, 180), false), 2, K.ink).line(smooth(ellipse(x, 258, w, 11, 0, 20)), 2.4, K.ink).fill(smooth(ellipse(x, 258, w, 11, 0, 20)), "#ffeab0");
    const cap: Pt[] = [...ellipse(x, 238, 15, 5, 0, 10, 180, 360), ...ellipse(x, 255, 15, 5, 0, 10, 0, 180)]; pen.line(poly(cap), 2.2, K.ink).fill(poly(cap), K.metal, 1, "steel");
    pen.fill(poly([[x - 32, 276], [x - 23, 279], [x - 23, 396], [x - 32, 394]]), "#ffffff", 0.32);
    pen.line(line([x + 2, 270], [x + 2, 294]) + " " + line([x - 10, 282], [x + 14, 282]), 5, K.ink).line(line([x - 11, 372], [x + 13, 372]), 5.5, "#ffffff").text("1,5 V", [x + 1, 338], 25, "#ffffff");
    pen.hull([[x - w, 236], [x + w, 236], [x + w, 409], [x - w, 409]]);
  });
  // ── knife switch on its wooden base ──
  const pivot: Pt = [440, 506], tip: Pt = [672, 506], ang = lerp(-34, 0, closed) * Math.PI / 180, len = tip[0] - pivot[0] + 14, end: Pt = [pivot[0] + Math.cos(ang) * len, pivot[1] + Math.sin(ang) * len];
  s.add("base-interruptor", "interruptor", 2, (pen) => {
    const top: Pt[] = [[404, 520], [708, 520], [726, 548], [386, 548]]; pen.fill(poly(move([...top.slice(0, 2), [726, 570], [386, 570]], 6, 8)), K.ink, 0.12).line(poly([[386, 548], [726, 548], [726, 568], [386, 568]]), 2.6, K.ink).fill(poly([[386, 548], [726, 548], [726, 568], [386, 568]]), "#8d5c2f").line(poly(top), 2.6, K.ink).fill(poly(top), "#c99258", 1, "wood");
    for (const k of [0.3, 0.62]) pen.line(line([lerp(404, 386, k) + 14, 520 + 28 * k], [lerp(708, 726, k) - 20, 520 + 28 * k]), 1.2, "#7c4d22", 0.5);
    for (const [x, y] of [pivot, tip]) { const post: Pt[] = [[x - 13, y - 10], [x + 13, y - 10], [x + 13, y + 26], [x - 13, y + 26]]; pen.line(poly(post), 2.4, K.ink).fill(poly(post), K.metal, 1, "steel"); }
    pen.hull([[386, 496], [726, 496], [726, 570], [386, 570]]);
  });
  s.add("cuchilla", "interruptor cuchilla", 2, (pen) => {
    const n: Pt = [-Math.sin(ang) * 6, Math.cos(ang) * 6], bar: Pt[] = [[pivot[0] + n[0], pivot[1] + n[1]], [end[0] + n[0], end[1] + n[1]], [end[0] - n[0], end[1] - n[1]], [pivot[0] - n[0], pivot[1] - n[1]]], g = move([[end[0] - 4, end[1] - 11], [end[0] + 50, end[1] - 11], [end[0] + 58, end[1]], [end[0] + 50, end[1] + 11], [end[0] - 4, end[1] + 11]], 0, 0, 1, ang * 57.2958, end[0], end[1]);
    pen.line(poly(bar), 2.4, K.ink).fill(poly(bar), K.metal, 1, "steel").line(poly(g), 2.4, K.ink).fill(poly(g), "#26232c", 1, "dark").line(smooth(ellipse(pivot[0], pivot[1], 9, 9, 0, 12)), 2.2, K.ink).fill(smooth(ellipse(pivot[0], pivot[1], 9, 9, 0, 12)), K.brass); pen.hull([...bar, ...g]);
  });
  // ── resistor with its colour code: 10 ohm, 5 % (brown, black, black, gold) ──
  s.add("resistencia", "resistencia", 3, (pen) => {
    const body: Pt[] = [[404, T - 26], [432, T - 34], [462, T - 27], [540, T - 27], [570, T - 34], [598, T - 26], [606, T], [598, T + 26], [570, T + 34], [540, T + 27], [462, T + 27], [432, T + 34], [404, T + 26], [396, T]];
    pen.line(line([370, T], [400, T]) + " " + line([602, T], [630, T]), 8, K.metalInk).line(line([370, T], [400, T]) + " " + line([602, T], [630, T]), 4, K.metal).fill(smooth(move(body, 5, 9)), K.ink, 0.13).line(smooth(body), 3, K.ink).fill(smooth(body), "#e2c08a", 1, "clay");
    pen.within(smooth(body), () => { for (const [x, c] of [[428, "#7b4a21"], [470, "#26222a"], [506, "#26222a"], [566, "#d4a72c"]] as const) pen.fill(poly([[x - 9, T - 40], [x + 9, T - 40], [x + 9, T + 40], [x - 9, T + 40]]), c); pen.fill(poly([[400, T - 24], [602, T - 24], [602, T - 14], [400, T - 14]]), "#ffffff", 0.38); }).hull([[370, T - 34], [630, T - 34], [630, T + 34], [370, T + 34]]);
  });
  // ── bulb: envelope, posts, filament, screw base ──
  const by = 330, bulb: Pt[] = [[R - 20, 404], [R - 26, 384], [R - 52, 360], [R - 64, 322], [R - 52, 282], [R - 22, 260], [R, 256], [R + 22, 260], [R + 52, 282], [R + 64, 322], [R + 52, 360], [R + 26, 384], [R + 20, 404]];
  s.add("bombillo", "bombillo", 4, (pen) => {
    pen.fill(smooth(ellipse(R, 318, 152, 152, 0, 24)), "#ffe57a", on || 0.001, "halo");
    pen.line(line([R, 236], [R, 262]), 11, K.wire);
    pen.line(smooth(bulb), 3, K.ink).fill(smooth(bulb), "#e8f1f7", 1, "glass").fill(smooth(bulb), "#ffe680", on ? 0.95 : 0.001, "lit");
    pen.line(line([R - 11, 404], [R - 24, by - 6]) + " " + line([R + 11, 404], [R + 24, by - 6]), 3, K.metalInk);
    for (const [k, c] of [[0, 404], [1, 414], [2, 424]] as const) { const t: Pt[] = [[R - 23 + k, c], [R + 23 - k, c], [R + 24 - k, c + 9], [R - 24 + k, c + 9]]; pen.line(poly(t), 2, K.ink).fill(poly(t), K.metal, 1, "steel"); }
    pen.line(smooth([[R - 42, 306], [R - 34, 284], [R - 16, 272]], false), 6, "#ffffff", 0.9).hull([[R - 65, 254], [R + 65, 254], [R + 65, 434], [R - 65, 434]]);
  });
  s.add("filamento", "filamento bombillo", 4, (pen) => { const p = Array.from({ length: 13 }, (_, i): Pt => [R - 24 + i * 4, by - 8 + (i % 2 ? -9 : 5)]); pen.line(poly(p, false), 3.4, on ? "#e2570c" : "#6c6672").line(poly(p, false), 1.6, "#fff7c9", on || 0.001).hull(p); }, { inside: "bombillo" });
  // ── what moves ──
  const loop = `M ${L} 236 L ${L} ${T + r} Q ${L} ${T} ${L + r} ${T} L ${R - r} ${T} Q ${R} ${T} ${R} ${T + r} L ${R} 262`, back = `M ${R} 428 L ${R} ${B - r} Q ${R} ${B} ${R - r} ${B} L 690 ${B}`, last = `M 420 ${B} L ${L + r} ${B} Q ${L} ${B} ${L} ${B - r} L ${L} 416`;
  const off = 30, outer = `M ${L - off} 226 L ${L - off} ${T - off + r} Q ${L - off} ${T - off} ${L - off + r} ${T - off} L 372 ${T - off}`, outer2 = `M 640 ${T - off} L ${R + off - r} ${T - off} Q ${R + off} ${T - off} ${R + off} ${T - off + r} L ${R + off} 236`, outer3 = `M ${R + off} 440 L ${R + off} ${B + off - r} Q ${R + off} ${B + off} ${R + off - r} ${B + off} L 750 ${B + off}`, outer4 = `M 366 ${B + off} L ${L - off + r} ${B + off} Q ${L - off} ${B + off} ${L - off} ${B + off - r} L ${L - off} 430`;
  s.add("corriente", "corriente", 5, (pen) => { for (const d of [outer, outer2, outer3, outer4]) pen.line(d, 4, "#c8352b", on || 0.001, { flow: "conventional", dash: "16 11" }); for (const h of [[[258, T - off - 10], [276, T - off], [258, T - off + 10]], [[790, T - off - 10], [808, T - off], [790, T - off + 10]], [[840, B + off - 10], [822, B + off], [840, B + off + 10]], [[300, B + off - 10], [282, B + off], [300, B + off + 10]]] as Pt[][]) pen.line(poly(h, false), 5, "#c8352b", on || 0.001); pen.hull([[L - off, T - off - 10], [380, T - off - 10], [380, T - off + 12], [L - off, T - off + 12]]); });
  s.add("electrones", "electrones", 6, (pen) => { for (const d of [loop, back, last]) pen.line(d, 9, "#a9e4ff", on || 0.001, { flow: "electrons", dash: "0.1 30" }); pen.hull([[L + 40, T - 6], [370, T - 6], [370, T + 6], [L + 40, T + 6]]); });
  return s.done([{ a: "cable-a", b: "pila", max: 60 }, { a: "cable-a", b: "resistencia", max: 40 }, { a: "cable-b", b: "resistencia", max: 40 }, { a: "cable-b", b: "bombillo", max: 70 }, { a: "cable-c", b: "bombillo", max: 70 }, { a: "cable-d", b: "pila", max: 60 }]);
}
export const circuitLabels = (closed: boolean) => [
  { part: "pila", text: "Pila", long: "Pila: mantiene la diferencia de potencial", anchor: [130, 340] as [number, number], side: "left" as const }, { part: "resistencia", text: "Resistencia", long: "Resistencia: limita la corriente", anchor: [534, 148] as [number, number], side: "right" as const },
  { part: "bombillo", text: closed ? "Bombillo encendido" : "Bombillo apagado", long: closed ? "Bombillo encendido: hay corriente" : "Bombillo apagado: no hay corriente", anchor: [986, 340] as [number, number], side: "right" as const },
  { part: "interruptor", text: closed ? "Interruptor cerrado" : "Interruptor abierto", long: closed ? "Interruptor cerrado: el camino está completo" : "Interruptor abierto: el camino está roto", anchor: [716, 556] as [number, number], side: "right" as const },
  { part: "conductor", text: "Conductor", long: "Conductor de cobre", anchor: [170, 480] as [number, number], side: "left" as const },
  ...(closed ? [{ part: "corriente", text: "Corriente convencional", long: "Corriente convencional: del + al − por fuera de la pila", anchor: [200, 90] as [number, number], side: "left" as const }, { part: "electrones", text: "Electrones", long: "Electrones: se mueven al contrario", anchor: [300, 120] as [number, number], side: "left" as const }] : []),
];
