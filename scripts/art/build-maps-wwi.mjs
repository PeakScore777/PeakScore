/**
 * Builds public/omegax-maps/{europa-1914,europa-1920}.json from Natural Earth only (public domain).
 * node scripts/art/build-maps-wwi.mjs <folder with the Natural Earth files and node_modules/{d3-geo,mapshaper}>
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const dir = process.argv[2];
const require = createRequire(dir + "/x.js");
const d3 = require("d3-geo");
const bin = require.resolve("mapshaper/bin/mapshaper");
const read = (p) => JSON.parse(readFileSync(dir + "/" + p, "utf8"));
const save = (p, features) => writeFileSync(dir + "/" + p, JSON.stringify({ type: "FeatureCollection", features }));
const run = (...args) => execFileSync(process.execPath, [bin, ...args.map((a) => a.replaceAll("@", dir + "/"))], { stdio: ["ignore", "ignore", "inherit"] });
const rewind = (f) => { const g = f.geometry; (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []).forEach((rs) => rs.forEach((r) => r.reverse())); return f; };
const box = (w, s, e, n) => ({ type: "MultiPoint", coordinates: [[w, s], [e, s], [e, n], [w, n], [(w + e) / 2, n], [(w + e) / 2, s]] });
const round = (n) => Math.round(n * 10) / 10;
function emit(name, { W, H, projection, fit, nameAt, crops, step, km, center, shapes, back, rivers, places, fronts, source, extra }) {
  const P = projection.fitExtent([[6, 6], [W - 6, H - 6]], fit).clipExtent([[0, 0], [W, H]]);
  const path = d3.geoPath(P).digits(1);
  const dLon = ((km / 6371) * (180 / Math.PI)) / Math.cos((center[1] * Math.PI) / 180);
  const a = P([center[0] - dLon / 2, center[1]]), b = P([center[0] + dLon / 2, center[1]]);
  const line = (pts) => path({ type: "LineString", coordinates: pts });
  const out = { view: name, w: W, h: H, graticule: path(d3.geoGraticule().step([step, step])()), step, ...(back ? { back: back.map((f) => path(f)).filter(Boolean).join("") } : {}),
    shapes: shapes.flatMap((f) => { const d = path(f); if (!d) return []; const c = nameAt?.[f.id] ? P(nameAt[f.id]) : path.centroid(f); return [{ id: f.id, name: f.id, d, c: c.map(Math.round), a: Math.round(path.area(f)) }]; }),
    rivers: (rivers ?? []).flatMap(([n, f]) => { const d = path(f); return d ? [{ name: n, d }] : []; }),
    places: Object.fromEntries(Object.entries(places).map(([k, ll]) => [k, P(ll).map(round)])),
    ...(fronts ? { fronts: Object.fromEntries(Object.entries(fronts).map(([k, v]) => [k, { name: v.name, d: v.line ? line(v.line) : "", at: P(v.at ?? v.line[Math.floor(v.line.length / 2)]).map(round) }])) } : {}),
    scale: { km, px: round(Math.hypot(a[0] - b[0], a[1] - b[1])) }, source, ...(crops ? { crops: Object.fromEntries(Object.entries(crops).map(([k, [w, s, e, n]]) => { const pts = [[w, s], [e, s], [e, n], [w, n], [18, n], [18, s]].map((q) => P(q)); const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); const x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys)); return [k, [x, y, Math.min(W, Math.max(...xs)) - x, Math.min(H, Math.max(...ys)) - y].map(Math.round)]; })) } : {}), ...extra };
  const json = JSON.stringify(out);
  writeFileSync(new URL("../../public/omegax-maps/" + name + ".json", import.meta.url), json);
  console.log(name, Math.round(json.length / 1024) + " KB", out.shapes.map((s) => s.name + ":" + s.a).join(", "));
}

// ── Europe 1914 and 1920–21 from today's provinces ───────────────────────────
/**
 * Natural Earth has no 1914 borders. They are rebuilt here by grouping TODAY's provinces (public domain), and where a modern
 * province was split in 1914 it is cut by a line written below through the towns on the old frontier. Approximate by design:
 * see "source" and docs/OMEGAX-CORRECCIONES-FUENTES.md. No data from historical-basemaps (GPL-3.0) is read by this script.
 */
const SET = (s) => new Set(s.split("|"));
const TRANSYLVANIA = SET("Alba|Arad|Bihor|Bistrita-Nasaud|Brasov|Caras-Severin|Cluj|Covasna|Harghita|Hunedoara|Maramures|Mures|Salaj|Satu Mare|Sibiu|Timis|Suceava");
const VOJVODINA = SET("Južno-Backi|Južno-Banatski|Severno-Backi|Severno-Banatski|Srednje-Banatski|Sremski|Zapadno-Backi");
const BAY = SET("Kotor|Herceg Novi|Tivat|Budva");
const HEJAZ = SET("Tabuk|Al Madinah|Makkah|Al Bahah|`Asir");
const GALICIA = SET("L'viv|Ivano-Frankivs'k|Ternopil'|Transcarpathia|Chernivtsi");
const PRUSSIA = SET("Pomeranian|West Pomeranian|Lubusz|Lower Silesian|Opole|Warmian-Masurian|Greater Poland|Kuyavian-Pomeranian|Silesian");
const ALSACE = SET("Haute-Rhin|Bas-Rhin|Moselle");
const LITTORAL = SET("Goriška|Obalno-kraška|Notranjsko-kraška");
const SIMPLE = { NLD: "Países Bajos", BEL: "Bélgica", LUX: "Luxemburgo", CHE: "Suiza", ESP: "España", PRT: "Portugal", NOR: "Noruega", SWE: "Suecia", DNK: "Dinamarca", FRA: "Francia", ITA: "Italia", SMR: "Italia", VAT: "Italia", GBR: "Reino Unido", IRL: "Reino Unido", IMN: "Reino Unido", CYP: "Reino Unido", CYN: "Reino Unido", ALB: "Albania", IRN: "Persia" };
const SOVIET = "Rusia soviética (guerra civil)";
/** Zones where a modern province is cut. */
const CUT = {
  /** West frontier of Russian Poland: Drwęca, Toruń–Słupca, Prosna, Praszka, Herby, corner of the three emperors, north of Kraków, Vistula. */
  rusa: [[19.7, 53.25], [19.05, 53.11], [18.72, 52.99], [18.7, 52.92], [18.42, 52.72], [18.28, 52.55], [18.05, 52.46], [17.8, 52.31], [17.66, 52.15], [17.68, 52.07], [17.85, 51.95], [18.02, 51.77], [18.1, 51.5], [18.15, 51.3], [18.42, 51.05], [18.62, 50.9], [18.85, 50.75], [19.08, 50.58], [19.12, 50.42], [19.08, 50.3], [19.155, 50.237], [19.35, 50.23], [19.6, 50.2], [19.8, 50.19], [19.97, 50.15], [20.2, 50.1], [20.4, 50.1], [20.75, 50.22], [21.3, 50.4], [23, 50.4], [23, 53.25]],
  "silesia-austriaca": [[18.2, 49.91], [18.6, 49.91], [18.82, 49.93], [19.0, 49.96], [19.16, 50.05], [19.6, 50.05], [19.6, 49.2], [18.2, 49.2]],
  schleswig: [[7.8, 55.26], [8.9, 55.32], [9.3, 55.44], [10.12, 55.42], [10.12, 54.6], [7.8, 54.6]],
  memel: [[20.7, 55.86], [21.35, 55.85], [21.5, 55.55], [21.7, 55.35], [22.15, 55.2], [22.62, 55.08], [22.0, 54.9], [20.7, 54.9]],
  tracia: [[24.8, 40.7], [24.7, 41.3], [24.7, 41.8], [26.8, 41.8], [26.8, 40.3], [24.8, 40.3]],
  dodecaneso: [[26.2, 38], [30, 38], [30, 35], [26.2, 35]],
  danzig: [[18.42, 54.55], [18.42, 54.05], [18.85, 54.0], [19.45, 54.3], [19.45, 54.55]],
  "pomerania-alemana": [[15, 55], [17.75, 55], [17.55, 54.4], [17.4, 53.4], [15, 53.4]],
  marienwerder: [[18.85, 54.0], [19.9, 54.2], [19.9, 53.4], [19.0, 53.55]],
  besarabia: [[28, 45], [30.7, 45.9], [30.3, 46.4], [29.9, 46.5], [28, 46.7]],
};
const G = "Imperio alemán", AH = "Austria-Hungría", R = "Imperio ruso", O = "Imperio otomano";
/** Owner in 1914 and in 1920–21 of a province, or [owner, zone, owner inside the zone]. */
function in1914(a, n, region) {
  if (a === "DEU" || (a === "FRA" && ALSACE.has(n)) || (a === "RUS" && n === "Kaliningrad")) return G;
  if (a === "POL") return n === "Subcarpathian" ? AH : n === "Lesser Poland" ? [AH, "rusa", R] : n === "Silesian" ? [G, "rusa", R, "silesia-austriaca", AH] : n === "Greater Poland" || n === "Kuyavian-Pomeranian" ? [G, "rusa", R] : PRUSSIA.has(n) ? G : R;
  if (["AUT", "HUN", "CZE", "SVK", "SVN", "HRV", "BIH"].includes(a) || (a === "ITA" && (/^Trentino/.test(region) || n === "Trieste" || n === "Gorizia")) || (a === "SRB" && VOJVODINA.has(n)) || (a === "ROU" && TRANSYLVANIA.has(n)) || (a === "UKR" && GALICIA.has(n)) || (a === "MNE" && BAY.has(n))) return AH;
  if (a === "SRB" || a === "KOS" || a === "MKD") return "Serbia";
  if (a === "MNE") return "Montenegro";
  if (a === "ROU" || (a === "BGR" && (n === "Dobrich" || n === "Silistra"))) return "Rumania";
  if (a === "BGR") return "Bulgaria";
  if (a === "GRC") return n === "Anatoliki Makedonia kai Thraki" ? ["Grecia", "tracia", "Bulgaria"] : n === "Notio Aigaio" ? ["Grecia", "dodecaneso", "Italia"] : "Grecia";
  if (a === "DNK" && n === "Syddanmark") return ["Dinamarca", "schleswig", G];
  if (a === "LTU" && (n === "Klaipedos" || n === "Taurages")) return [R, "memel", G];
  if (["RUS", "BLR", "UKR", "MDA", "EST", "LVA", "LTU", "FIN", "ALD", "GEO", "ARM", "AZE", "KAZ", "TKM", "UZB", "KGZ", "TJK"].includes(a) || (a === "TUR" && ["Kars", "Ardahan", "Iğdir", "Artvin"].includes(n))) return R;
  if (["TUR", "SYR", "LBN", "ISR", "PSX", "JOR", "IRQ"].includes(a) || (a === "SAU" && HEJAZ.has(n))) return O;
  return SIMPLE[a] ?? "";
}
function in1920(a, n, region) {
  if (a === "DEU" || (a === "RUS" && n === "Kaliningrad")) return "Alemania";
  if (a === "POL") return n === "Pomeranian" ? ["Polonia", "pomerania-alemana", "Alemania", "marienwerder", "Alemania", "danzig", "Ciudad Libre de Dánzig"] : n === "Silesian" ? ["Alemania", "rusa", "Polonia", "silesia-austriaca", "Polonia"] : ["West Pomeranian", "Lubusz", "Lower Silesian", "Opole", "Warmian-Masurian"].includes(n) ? "Alemania" : "Polonia";
  if (a === "UKR") return n === "Transcarpathia" ? "Checoslovaquia" : n === "Chernivtsi" ? "Rumania" : ["L'viv", "Ivano-Frankivs'k", "Ternopil'", "Volyn", "Rivne"].includes(n) ? "Polonia" : n === "Odessa" ? [SOVIET, "besarabia", "Rumania"] : SOVIET;
  if (a === "BLR") return n === "Grodno" || n === "Brest" ? "Polonia" : SOVIET;
  if (a === "CZE" || a === "SVK") return "Checoslovaquia";
  if (a === "ROU" || a === "MDA" || (a === "BGR" && (n === "Dobrich" || n === "Silistra"))) return "Rumania";
  if ((a === "SVN" && LITTORAL.has(region)) || (a === "HRV" && n === "Istarska")) return "Italia";
  if (["SRB", "KOS", "MKD", "MNE", "BIH", "HRV", "SVN"].includes(a)) return "Reino SCS (Yugoslavia)";
  if (a === "GRC") return n === "Notio Aigaio" ? ["Grecia", "dodecaneso", "Italia"] : "Grecia";
  if (a === "LTU") return n === "Vilniaus" ? "Polonia" : n === "Klaipedos" || n === "Taurages" ? ["Lituania", "memel", "Memel (administración aliada)"] : "Lituania";
  if (["RUS", "GEO", "ARM", "AZE", "KAZ", "TKM", "UZB", "KGZ", "TJK"].includes(a)) return SOVIET;
  if (a === "SAU") return "";
  return { AUT: "Austria", HUN: "Hungría", BGR: "Bulgaria", EST: "Estonia", LVA: "Letonia", FIN: "Finlandia", ALD: "Finlandia", TUR: "Sultanato otomano", SYR: "Siria (mandato francés)", LBN: "Siria (mandato francés)", IRQ: "Mesopotamia (mandato británico)", ISR: "Palestina (mandato británico)", PSX: "Palestina (mandato británico)", JOR: "Palestina (mandato británico)" }[a] ?? SIMPLE[a] ?? "";
}
/** Where the name goes when the centre of the land falls outside the usual view or on another country. */
const NAME_AT = { [R]: [35.5, 54.2], [SOVIET]: [36.5, 53.8], "Reino Unido": [-1.6, 52.7], [O]: [33.5, 39.1], "Sultanato otomano": [33.5, 39.1], Italia: [12.3, 43.1], Francia: [2.4, 46.7], [G]: [10.9, 50.4], Alemania: [10.6, 50.4], [AH]: [18.6, 47.2], Polonia: [20.6, 52.0], "Reino SCS (Yugoslavia)": [19.2, 44.3], Rumania: [26, 45.4] };
const PLACES = { Sarajevo: [18.41, 43.86], "Berlín": [13.4, 52.52], Viena: [16.37, 48.21], Constantinopla: [28.98, 41.01], "París": [2.35, 48.86], Londres: [-0.13, 51.51], Petrogrado: [30.32, 59.94], Roma: [12.5, 41.9], "Brest-Litovsk": [23.69, 52.1], Versalles: [2.13, 48.8], "Compiègne": [2.91, 49.43], "Verdún": [5.38, 49.16], Tannenberg: [20.13, 53.5], Caporetto: [13.58, 46.25], "Galípoli": [26.4, 40.24], Bagdad: [44.4, 33.31], "Jerusalén": [35.23, 31.78], Belgrado: [20.46, 44.82], "Sofía": [23.32, 42.7] };
/** Fronts: schematic lines through towns near which each front ran (longitude, latitude). They are guides, not surveyed positions. */
const FRONTS = {
  occidental: { name: "Occidental", line: [[2.75, 51.15], [2.88, 50.85], [2.78, 50.29], [2.95, 49.9], [3.0, 49.58], [3.33, 49.38], [4.1, 49.28], [5.4, 49.2], [5.54, 48.9], [6.4, 48.75], [6.95, 48.28], [7.1, 47.5]] },
  "serbia-1914": { name: "Serbia", line: [[19.0, 44.9], [19.2, 44.2], [19.4, 43.6]] },
  "oriental-1914": { name: "Oriental", line: [[21.6, 54.6], [20.6, 53.4], [20.9, 52.2], [21.4, 50.8], [23.3, 50.4], [24.6, 49.6]] },
  oriental: { name: "Oriental", line: [[24.0, 56.9], [26.5, 55.87], [26.7, 54.85], [26.1, 53.1], [26.1, 52.1], [25.7, 50.4], [25.3, 49.4], [26.1, 48.2]] },
  italiano: { name: "Italiano", line: [[10.45, 46.53], [10.9, 45.85], [11.5, 45.95], [12.1, 46.55], [13.4, 46.45], [13.6, 46.1], [13.65, 45.78]] },
  piave: { name: "Piave", line: [[10.45, 46.53], [10.9, 45.85], [11.5, 45.85], [12.0, 45.88], [12.65, 45.52]] },
  salonica: { name: "Salónica", line: [[19.5, 40.5], [20.8, 40.75], [21.35, 41.05], [22.0, 41.15], [22.75, 41.2], [23.75, 40.85]] },
  galipoli: { name: "Galípoli", line: [[26.18, 40.05], [26.3, 40.3]] },
  "caucaso-1915": { name: "Cáucaso", line: [[41.6, 41.4], [42.4, 40.4], [43.2, 39.5]] },
  "caucaso-1917": { name: "Cáucaso", line: [[39.0, 41.0], [39.4, 39.8], [41.5, 38.8], [43.3, 38.2]] },
  "mesopotamia-1915": { name: "Mesopotamia (Kut)", line: [[45.5, 32.75], [45.95, 32.35]] },
  "mesopotamia-1917": { name: "Mesopotamia (Bagdad)", line: [[43.7, 33.6], [44.6, 33.9]] },
  "sinai-1915": { name: "Canal de Suez", line: [[32.3, 31.2], [32.35, 30.6], [32.55, 30.0]] },
  "palestina-1917": { name: "Palestina (Gaza)", line: [[34.45, 31.5], [34.8, 31.25]] },
  "palestina-1918": { name: "Palestina (Megido)", line: [[34.9, 32.35], [35.55, 32.2]] },
};

const provinces = read("ne_10m_admin_1_states_provinces.geojson").features.filter((f) => f.geometry);
const zone = (k) => { save("w_zone.json", [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...CUT[k], CUT[k][0]]] } }]); };
for (const [year, owner, years] of [[1914, in1914, "1914"], [1920, in1920, "1920–1921"]]) {
  const whole = [], split = [];
  for (const f of provinces) {
    const p = f.properties, o = owner(p.adm0_a3, p.name ?? "", p.region ?? "");
    if (!o) continue;
    if (Array.isArray(o)) split.push([f, o]); else whole.push({ type: "Feature", properties: { n: o }, geometry: f.geometry });
  }
  for (const [f, [base, ...cuts]] of split) {
    save("w_rest.json", [{ type: "Feature", properties: { n: base }, geometry: f.geometry }]);
    for (let i = 0; i < cuts.length; i += 2) {
      zone(cuts[i]);
      run("@w_rest.json", "-clip", "@w_zone.json", "-each", `n=${JSON.stringify(cuts[i + 1])}`, "-o", "@w_in.json", "format=geojson", "force");
      run("@w_rest.json", "-erase", "@w_zone.json", "-o", "@w_rest.json", "format=geojson", "force");
      whole.push(...read("w_in.json").features ?? []);
    }
    whole.push(...read("w_rest.json").features ?? []);
  }
  save("w_all.json", whole.filter((f) => f.geometry));
  run("@w_all.json", "-clip", "bbox=-45,15,95,76", "-snap", "-dissolve2", "n", "-simplify", "3.2%", "keep-shapes", "-o", "@w_out.json", "format=geojson", "force");
  const projection = d3.geoConicConformal().parallels([34, 56]).rotate([-18, 0]);
  const W = 1900, H = 1100;
  const world = read("ne_50m_admin_0_countries.geojson").features.filter((f) => { const b = d3.geoBounds(f); return b[0][1] < 70 && b[1][1] > 15 && b[0][0] < 100 && b[1][0] > -50; });
  save("w_world.json", world.map((f) => ({ type: "Feature", properties: { n: 1 }, geometry: f.geometry })));
  run("@w_world.json", "-clip", "bbox=-45,15,95,76", "-simplify", "12%", "keep-shapes", "-o", "@w_world.json", "format=geojson", "force");
  const worldSimple = read("w_world.json").features.map(rewind);
  emit("europa-" + year, { W, H, projection, fit: box(-12, 29.5, 49, 61.5), step: 10, km: 500, center: [15, 47], nameAt: NAME_AT, crops: { europa: [-10, 36, 34, 60.5], total: [-9, 30, 47, 60] },
    shapes: read("w_out.json").features.map(rewind).map((f) => ({ ...f, id: f.properties.n })), back: worldSimple, places: PLACES, fronts: FRONTS,
    source: `Fronteras de ${years} aproximadas por OmegaX con provincias actuales de Natural Earth (dominio público); no es un mapa de archivo.` });
}
