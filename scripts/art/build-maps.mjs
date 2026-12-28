/**
 * Builds public/omegax-maps/*.json from Natural Earth (public domain).
 * Usage: node scripts/art/build-maps.mjs <folder with the Natural Earth geojson files and node_modules/{d3-geo,mapshaper}>
 * Every coordinate is projected from real longitude/latitude; nothing is drawn by hand. Borders are the present-day ones.
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const dir = process.argv[2];
const require = createRequire(dir + "/x.js");
const d3 = require("d3-geo");
const bin = require.resolve("mapshaper/bin/mapshaper");
const shape = (src, out, ...cmds) => { execFileSync(process.execPath, [bin, dir + "/" + src, ...cmds, "-o", dir + "/" + out, "format=geojson", "force"], { stdio: "ignore" }); const json = JSON.parse(readFileSync(dir + "/" + out, "utf8")); json.features.forEach(rewind); return json; };
// mapshaper writes RFC 7946 rings (counter-clockwise exterior); d3-geo reads the opposite order, so every ring is reversed.
/**
 * Russia's polygons in Natural Earth include Kaliningrad and Crimea (de facto). They are kept as their own shapes, so a map
 * that colours "Rusia" neither gives East Prussia to the 1914 Allies nor settles a disputed border.
 */
function detach(features) {
  const russia = features.find((f) => f.properties.ADM0_A3 === "RUS");
  if (!russia || russia.geometry.type !== "MultiPolygon") return features;
  const parts = [["Kaliningrado", "KGD", 19, 54, 23.2, 55.6], ["Crimea (en disputa)", "XCR", 32, 44, 36.9, 46.4]].map(([name, id, w, s, e, n]) => {
    const inside = (rings) => rings[0].every(([x, y]) => x > w && x < e && y > s && y < n);
    const mine = russia.geometry.coordinates.filter(inside);
    russia.geometry.coordinates = russia.geometry.coordinates.filter((r) => !inside(r));
    return mine.length ? [{ type: "Feature", properties: { ADM0_A3: id, NAME: name, NAME_ES: name }, geometry: { type: "MultiPolygon", coordinates: mine } }] : [];
  });
  return [...features, ...parts.flat()];
}
function rewind(f) { const g = f.geometry; const polys = g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : []; polys.forEach((rings) => rings.forEach((r) => r.reverse())); }
const box = (w, s, e, n) => ({ type: "MultiPoint", coordinates: [[w, s], [e, s], [e, n], [w, n], [(w + e) / 2, n], [(w + e) / 2, s]] });
const VIEWS = {
  colombia: { W: 760, H: 860, projection: d3.geoMercator(), fit: box(-82, -4.4, -66.6, 13.2), lines: 5, scaleKm: 200, center: [-74, 4] },
  europa: { W: 1000, H: 760, projection: d3.geoConicConformal().parallels([40, 58]).rotate([-15, 0]), fit: box(-9, 35, 41, 61), lines: 10, scaleKm: 500, center: [12, 48] },
  america: { W: 760, H: 900, projection: d3.geoNaturalEarth1().rotate([80, 0]), fit: box(-122, -54, -36, 60), lines: 15, scaleKm: null, center: [-75, 0] },
  mundo: { W: 1100, H: 560, projection: d3.geoNaturalEarth1(), fit: { type: "Sphere" }, lines: 30, scaleKm: null, center: [0, 0] },
};
const RIVERS = { colombia: ["Magdalena", "Cauca", "Orinoco", "Meta", "Guaviare", "Caquetá", "Putumayo", "Amazonas", "Atrato", "Vichada"], europa: ["Rhine", "Rhein", "Danube", "Donau", "Elbe", "Vistula", "Seine", "Volga", "Dnipro", "Dnepre", "Po", "Loire", "Oder", "Rhône", "Tajo", "Ebro"], america: ["Amazonas", "Mississippi", "Missouri", "Paraná", "Orinoco", "Magdalena"], mundo: [] };
const RIVER_ES = { Rhine: "Rin", Rhein: "Rin", Danube: "Danubio", Donau: "Danubio", Elbe: "Elba", Vistula: "Vístula", Seine: "Sena", Dnipro: "Dniéper", Dnepre: "Dniéper", Loire: "Loira", "Rhône": "Ródano" };
/** Gazetteer: longitude, latitude (degrees). Public geographic facts. */
const PLACES = {
  colombia: { "Bogotá": [-74.07, 4.71], "Medellín": [-75.57, 6.25], Cali: [-76.53, 3.45], Barranquilla: [-74.8, 10.97], Cartagena: [-75.51, 10.4], "Cúcuta": [-72.51, 7.89], Bucaramanga: [-73.12, 7.12], Pasto: [-77.28, 1.21], Leticia: [-69.94, -4.21], Villavicencio: [-73.63, 4.14], "Quibdó": [-76.66, 5.69], "Santa Marta": [-74.2, 11.24], Tunja: [-73.36, 5.54], "Puente de Boyacá": [-73.43, 5.45], Riohacha: [-72.91, 11.54], "Popayán": [-76.61, 2.44], Neiva: [-75.28, 2.94], Buenaventura: [-77.03, 3.88], "San Andrés": [-81.7, 12.58], Mompox: [-74.43, 9.24], Arauca: [-70.76, 7.08], Yopal: [-72.4, 5.34], Florencia: [-75.61, 1.61], Mitú: [-70.23, 1.25], "Marquetalia": [-75.86, 2.9], "Ciénaga": [-74.25, 11.01] },
  europa: { Berlín: [13.4, 52.52], Viena: [16.37, 48.21], París: [2.35, 48.86], Londres: [-0.13, 51.51], Roma: [12.5, 41.9], "San Petersburgo": [30.32, 59.94], Moscú: [37.62, 55.76], Estambul: [28.98, 41.01], "Sofía": [23.32, 42.7], Belgrado: [20.46, 44.82], Bucarest: [26.1, 44.43], Sarajevo: [18.41, 43.86], Budapest: [19.04, 47.5], Praga: [14.42, 50.09], Varsovia: [21.01, 52.23], Bruselas: [4.35, 50.85], Atenas: [23.73, 37.98], Madrid: [-3.7, 40.42], Lisboa: [-9.14, 38.72], Verdún: [5.38, 49.16], Somme: [2.7, 50.0], Ypres: [2.88, 50.85], Tannenberg: [20.13, 53.5], "Galípoli": [26.4, 40.24], Versalles: [2.13, 48.8], Stalingrado: [44.51, 48.71], "Normandía": [-0.6, 49.35], "Núremberg": [11.08, 49.45], Dánzig: [18.65, 54.35], Caporetto: [13.58, 46.25] },
  america: { "Bogotá": [-74.07, 4.71], Caracas: [-66.9, 10.48], Quito: [-78.47, -0.18], Lima: [-77.04, -12.05], "La Paz": [-68.15, -16.49], Santiago: [-70.67, -33.45], "Buenos Aires": [-58.38, -34.6], Brasilia: [-47.88, -15.79], "Ciudad de México": [-99.13, 19.43], Washington: [-77.04, 38.91], "Nueva York": [-74.0, 40.71], "La Habana": [-82.37, 23.11], "Ciudad de Panamá": [-79.52, 8.98], Cusco: [-71.98, -13.53], Ayacucho: [-74.22, -13.16] },
  mundo: { "Bogotá": [-74.07, 4.71], Washington: [-77.04, 38.91], Moscú: [37.62, 55.76], Pekín: [116.4, 39.9], Londres: [-0.13, 51.51], París: [2.35, 48.86], Berlín: [13.4, 52.52], Tokio: [139.69, 35.69], Hiroshima: [132.46, 34.39], "Nueva Delhi": [77.21, 28.61], "El Cairo": [31.24, 30.04], "Ciudad del Cabo": [18.42, -33.92], Sídney: [151.21, -33.87], Seúl: [126.98, 37.57], Hanói: [105.85, 21.03], "La Habana": [-82.37, 23.11], Kioto: [135.77, 35.01] },
};
const sources = {
  colombia: () => ({ units: shape("ne_10m_admin_1_states_provinces.geojson", "o_col.json", "-filter", 'adm0_a3=="COL"', "-simplify", "14%", "keep-shapes"), back: shape("ne_50m_admin_0_countries.geojson", "o_colb.json", "-clip", "bbox=-90,-12,-58,18", "-filter", 'ADM0_A3!="COL"') }),
  europa: () => ({ units: shape("ne_50m_admin_0_countries.geojson", "o_eu.json", "-clip", "bbox=-30,25,65,74", "-simplify", "55%", "keep-shapes") }),
  america: () => ({ units: shape("ne_50m_admin_0_countries.geojson", "o_am.json", "-clip", "bbox=-140,-58,-28,72", "-simplify", "22%", "keep-shapes") }),
  mundo: () => ({ units: shape("ne_110m_admin_0_countries.geojson", "o_w.json", "-filter", 'ADM0_A3!="ATA"') }),
};
for (const [view, v] of Object.entries(VIEWS)) {
  const P = v.projection.fitExtent([[6, 6], [v.W - 6, v.H - 6]], v.fit);
  if (view !== "mundo") P.clipExtent([[0, 0], [v.W, v.H]]);
  const path = d3.geoPath(P).digits(1);
  const { units, back } = sources[view]();
  if (view !== "colombia") units.features = detach(units.features);
  const name = (p) => view === "colombia" ? ({ Bogota: "Bogotá", null: "" }[p.name] ?? p.name ?? "") : (p.NAME_ES || p.NAME);
  const shapes = units.features.flatMap((f) => { const d = path(f); const n = name(f.properties); if (!d || !n) return []; const [cx, cy] = path.centroid(f); return [{ id: view === "colombia" ? n : f.properties.ADM0_A3, name: n, d, c: [Math.round(cx), Math.round(cy)], a: Math.round(path.area(f)) }]; });
  const rv = RIVERS[view];
  const rivers = rv.length ? shape(view === "mundo" ? "ne_50m_rivers_lake_centerlines.geojson" : "ne_10m_rivers.geojson", "o_r.json", "-simplify", view === "colombia" ? "40%" : "12%").features.filter((f) => rv.includes(f.properties.name)).flatMap((f) => { const d = path(f); return d ? [{ name: RIVER_ES[f.properties.name] ?? f.properties.name, d }] : []; }) : [];
  const places = Object.fromEntries(Object.entries(PLACES[view]).map(([k, ll]) => [k, P(ll).map((n) => Math.round(n * 10) / 10)]));
  let scale;
  if (v.scaleKm) { const [lon, lat] = v.center; const dLon = (v.scaleKm / 6371) * (180 / Math.PI) / Math.cos((lat * Math.PI) / 180); const a = P([lon - dLon / 2, lat]); const b = P([lon + dLon / 2, lat]); scale = { km: v.scaleKm, px: Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 10) / 10 }; }
  const out = { view, w: v.W, h: v.H, graticule: path(d3.geoGraticule().step([v.lines, v.lines])()), step: v.lines, ...(view === "mundo" ? { sphere: path({ type: "Sphere" }) } : {}), ...(back ? { back: back.features.map((f) => path(f)).filter(Boolean).join("") } : {}), shapes, rivers, places, ...(scale ? { scale } : {}), source: "Natural Earth (dominio público)" };
  const json = JSON.stringify(out);
  writeFileSync(new URL("../../public/omegax-maps/" + view + ".json", import.meta.url), json);
  console.log(view, Math.round(json.length / 1024) + " KB", shapes.length, "formas", rivers.length, "tramos", JSON.stringify(scale ?? null), shapes.slice(0, 40).map((s) => s.name).join(","));
}
