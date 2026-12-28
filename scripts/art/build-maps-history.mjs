/**
 * Builds public/omegax-maps/{colombia-regiones,europa-1914,europa-1920}.json.
 * Usage: node scripts/art/build-maps-history.mjs <data folder>   (same folder as build-maps.mjs, plus:)
 *   eco/<ECO_ID>.json          RESOLVE Ecoregions 2017 (Dinerstein et al. 2017, CC BY 4.0), copy in github.com/gentopia/ecoregions-geojson
 *   h1914.geojson h1920.geojson  github.com/aourednik/historical-basemaps, world_1914 / world_1920 (GPL-3.0)
 *
 * COLOMBIA, how the limits were decided (nothing follows a department, with one declared exception):
 *   1. Every ecoregion inside Colombia belongs to one natural region (table ECO). Its edge is a natural edge.
 *   2. The Andes end where their montane, páramo and inter-Andean dry-valley ecoregions end: the foothill, the criterion of
 *      Gómez et al. (2020), Servicio Geológico Colombiano, doi 10.32685/pub.esp.35.2019.01.
 *   3. East of the Andes, Orinoquia and Amazonia are separated by the Guaviare river (same source). Upstream of San José del
 *      Guaviare the river is the Guayabero, whose course is taken from the southern edge of Meta, which follows it (the exception).
 *   4. "Magdalena-Urabá moist forests" crosses two regions: north of 7.8° N it is Caribe, south of it (Magdalena Medio) Andina. OUR choice.
 *
 * 1914, corrections made to the source: Armenia, Azerbaijan and Georgia appear there as separate countries; in 1914 they were
 * provinces of the Russian Empire, so they are merged into it. 1920: "USSR" (founded in December 1922) is renamed.
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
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
function emit(name, { W, H, projection, fit, step, km, center, shapes, back, rivers, places, fronts, source, extra }) {
  const P = projection.fitExtent([[6, 6], [W - 6, H - 6]], fit).clipExtent([[0, 0], [W, H]]);
  const path = d3.geoPath(P).digits(1);
  const dLon = ((km / 6371) * (180 / Math.PI)) / Math.cos((center[1] * Math.PI) / 180);
  const a = P([center[0] - dLon / 2, center[1]]), b = P([center[0] + dLon / 2, center[1]]);
  const line = (pts) => path({ type: "LineString", coordinates: pts });
  const out = { view: name, w: W, h: H, graticule: path(d3.geoGraticule().step([step, step])()), step, ...(back ? { back: back.map((f) => path(f)).filter(Boolean).join("") } : {}),
    shapes: shapes.flatMap((f) => { const d = path(f); if (!d) return []; const c = path.centroid(f); return [{ id: f.id, name: f.id, d, c: c.map(Math.round), a: Math.round(path.area(f)) }]; }),
    rivers: (rivers ?? []).flatMap(([n, f]) => { const d = path(f); return d ? [{ name: n, d }] : []; }),
    places: Object.fromEntries(Object.entries(places).map(([k, ll]) => [k, P(ll).map(round)])),
    ...(fronts ? { fronts: Object.fromEntries(Object.entries(fronts).map(([k, v]) => [k, { name: v.name, d: v.line ? line(v.line) : "", at: P(v.at ?? v.line[Math.floor(v.line.length / 2)]).map(round) }])) } : {}),
    scale: { km, px: round(Math.hypot(a[0] - b[0], a[1] - b[1])) }, source, ...extra };
  const json = JSON.stringify(out);
  writeFileSync(new URL("../../public/omegax-maps/" + name + ".json", import.meta.url), json);
  console.log(name, Math.round(json.length / 1024) + " KB", out.shapes.map((s) => s.name + ":" + s.a).join(", "));
}

// ── Colombia ────────────────────────────────────────────────────────────────
const ECO = {
  Andina: [448, 457, 460, 477, 486, 526, 538, 542, 590, 591, 593, 447],
  Caribe: [499, 594, 539, 546, 602, 611],
  "Pacífica": [454, 461, 516, 615],
  Este: [446, 464, 466, 469, 473, 483, 484, 490, 498, 503, 505, 512, 520, 572],
};
const regionOf = new Map(Object.entries(ECO).flatMap(([r, ids]) => ids.map((i) => [i, r])));
const eco = readdirSync(dir + "/eco").flatMap((file) => { const id = Number(file.split(".")[0]); const j = read("eco/" + file); return (j.features ?? [j]).map((f) => ({ type: "Feature", properties: { eco: id, r: regionOf.get(id) ?? "Magdalena-Uraba" }, geometry: f.geometry })); });
save("c_eco.json", eco);
const departments = read("ne_10m_admin_1_states_provinces.geojson").features.filter((f) => f.properties.adm0_a3 === "COL");
save("c_dep.json", departments.map((f) => ({ type: "Feature", properties: { n: f.properties.name }, geometry: f.geometry })));
run("@c_dep.json", "-dissolve", "-o", "@c_country.json", "format=geojson", "force");
run("@c_dep.json", "-filter", 'n=="Meta"', "-o", "@c_meta.json", "format=geojson", "force");
run("@c_eco.json", "-clip", "@c_country.json", "-dissolve", "r", "-o", "@c_r.json", "format=geojson", "force");
// Guaviare: this reach is labelled "Guainía" in Natural Earth; its mouth in the Orinoco (4.09° N, 67.73° W) identifies it.
const riverFeature = read("ne_10m_rivers.geojson").features.find((f) => f.properties.name === "Guainía" && f.geometry);
const river = (riverFeature.geometry.type === "LineString" ? [riverFeature.geometry.coordinates] : riverFeature.geometry.coordinates).flat();
const vichada = departments.find((f) => f.properties.name === "Vichada");
{ // evidence: distance from the river to the Vichada southern border
  const ring = vichada.geometry.coordinates.flat(vichada.geometry.type === "MultiPolygon" ? 2 : 1);
  const east = river.filter(([x]) => x > -70.6 && x < -68.2);
  const d = east.map((p) => Math.min(...ring.map((q) => d3.geoDistance(p, q) * 6371))).sort((a, b) => a - b);
  console.log("Guaviare vs. límite sur de Vichada: mediana", d[Math.floor(d.length / 2)].toFixed(1), "km, máx.", d.at(-1).toFixed(1), "km");
}
const lower = river.filter(([x]) => x > -72.7).sort((a, b) => a[0] - b[0]);
save("c_north.json", [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...lower, [-66, 4.1], [-66, 13], [-72.7, 13], lower[0]]] } }]);
run("-i", "@c_north.json", "@c_meta.json", "combine-files", "-merge-layers", "force", "-dissolve2", "-o", "@c_ori_zone.json", "format=geojson", "force");
run("@c_r.json", "-filter", 'r=="Este"', "-clip", "@c_ori_zone.json", "-dissolve", "-o", "@c_ori.json", "format=geojson", "force");
// Piedmont of Casanare/Arauca west of 72.7° W and north of Meta also drains to the Orinoco.
save("c_pied.json", [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-75, 4.2], [-72.6, 4.2], [-72.6, 13], [-75, 13], [-75, 4.2]]] } }]);
run("-i", "@c_ori_zone.json", "@c_pied.json", "combine-files", "-merge-layers", "force", "-dissolve2", "-o", "@c_ori_zone.json", "format=geojson", "force");
run("@c_r.json", "-filter", 'r=="Este"', "-clip", "@c_ori_zone.json", "-dissolve", "-o", "@c_ori.json", "format=geojson", "force");
const cut = (n, s) => save(n, [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-83, s[0]], [-66, s[0]], [-66, s[1]], [-83, s[1]], [-83, s[0]]]] } }]);
cut("c_n78.json", [7.8, 14]); cut("c_s78.json", [-5, 7.8]);
run("@c_r.json", "-filter", 'r=="Magdalena-Uraba"', "-clip", "@c_n78.json", "-o", "@c_mu_n.json", "format=geojson", "force");
run("@c_r.json", "-filter", 'r=="Magdalena-Uraba"', "-clip", "@c_s78.json", "-o", "@c_mu_s.json", "format=geojson", "force");
// The eastern lowlands are what is left of the country east of the Andes: taking the remainder (and not only the listed
// ecoregions) closes the flooded-forest strips along the rivers, which belong to Amazonia but are separate records.
save("c_east.json", [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-77.6, -5], [-66, -5], [-66, 7.6], [-73.2, 7.6], [-73.2, 5.2], [-77.6, 0.9], [-77.6, -5]]] } }]);
run("@c_country.json", "-clip", "@c_east.json", "-o", "@c_low.json", "format=geojson", "force");
run("@c_r.json", "-filter", 'r!="Este" && r!="Magdalena-Uraba"', "-dissolve", "-o", "@c_west.json", "format=geojson", "force");
run("@c_low.json", "-erase", "@c_west.json", "-clip", "@c_ori_zone.json", "-o", "@c_ori.json", "format=geojson", "force");
run("@c_low.json", "-erase", "@c_west.json", "-erase", "@c_ori_zone.json", "-o", "@c_ama.json", "format=geojson", "force");
const geoms = (p) => { const j = read(p); return j.type === "GeometryCollection" ? j.geometries : j.type === "FeatureCollection" ? j.features.map((f) => f.geometry) : [j]; };
const base = read("c_r.json").features;
const pick = (r) => base.filter((f) => f.properties.r === r).map((f) => f.geometry);
const sets = { Andina: [...pick("Andina"), ...geoms("c_mu_s.json")], Caribe: [...pick("Caribe"), ...geoms("c_mu_n.json")], "Pacífica": pick("Pacífica"), "Orinoquía": geoms("c_ori.json"), "Amazonía": geoms("c_ama.json") };
save("c_all.json", Object.entries(sets).flatMap(([r, gs]) => gs.filter(Boolean).map((geometry) => ({ type: "Feature", properties: { r }, geometry }))));
run("@c_all.json", "-dissolve2", "r", "-filter-slivers", "min-area=30km2", "-simplify", "9%", "keep-shapes", "-o", "@c_final.json", "format=geojson", "force");
// San Andrés (27 km²) would be removed as a sliver: it is added after the clean-up, unsimplified.
const insular = departments.filter((f) => /San Andr/.test(f.properties.name ?? "")).map((f) => ({ type: "Feature", properties: { r: "Insular" }, geometry: f.geometry }));
const colombia = [...read("c_final.json").features.filter((f) => f.geometry), ...insular].map((f) => ({ ...f, id: f.properties.r })).map((f, i, all) => (i < all.length - insular.length ? rewind(f) : f));
run("@c_country.json", "-simplify", "14%", "keep-shapes", "-o", "@c_outline.json", "format=geojson", "force");
const outline = geoms("c_outline.json").map((geometry) => rewind({ type: "Feature", geometry }));
run("@ne_50m_admin_0_countries.geojson", "-clip", "bbox=-90,-12,-58,18", "-filter", 'ADM0_A3!="COL"', "-o", "@c_back.json", "format=geojson", "force");
const RIVERS = { Magdalena: "Magdalena", Cauca: "Cauca", Orinoco: "Orinoco", Meta: "Meta", "Guainía": "Guaviare", "Caquetá": "Caquetá", Putumayo: "Putumayo", Amazonas: "Amazonas", Atrato: "Atrato" };
run("@ne_10m_rivers.geojson", "-simplify", "40%", "-o", "@c_riv.json", "format=geojson", "force");
const rv = read("c_riv.json").features.filter((f) => f.geometry && RIVERS[f.properties.name]).map((f) => [RIVERS[f.properties.name], f]);
emit("colombia-regiones", { W: 760, H: 860, projection: d3.geoMercator(), fit: box(-82, -4.4, -66.6, 13.2), step: 5, km: 200, center: [-74, 4], shapes: colombia, back: read("c_back.json").features.map(rewind), rivers: rv,
  places: { "Bogotá": [-74.07, 4.71], "Medellín": [-75.57, 6.25], Cali: [-76.53, 3.45], Barranquilla: [-74.8, 10.97], "Quibdó": [-76.66, 5.69], Villavicencio: [-73.63, 4.14], Leticia: [-69.94, -4.21], "San Andrés": [-81.7, 12.58], Malpelo: [-81.6, 4.0], Gorgona: [-78.18, 2.97], "San José del Guaviare": [-72.64, 2.57], "Santa Marta": [-74.2, 11.24], Yopal: [-72.4, 5.34], Tumaco: [-78.76, 1.8], "Mitú": [-70.23, 1.25] },
  source: "Ecorregiones: RESOLVE 2017 (Dinerstein et al., CC BY 4.0), agrupadas por OmegaX. Criterio de límites: Gómez et al. 2020, Servicio Geológico Colombiano. Costas y ríos: Natural Earth.", extra: { outline: "" } });
{ // the national outline is drawn over the regions, so any strip the ecoregions leave uncovered is visible and not hidden
  const file = new URL("../../public/omegax-maps/colombia-regiones.json", import.meta.url); const j = JSON.parse(readFileSync(file, "utf8"));
  const P = d3.geoMercator().fitExtent([[6, 6], [754, 854]], box(-82, -4.4, -66.6, 13.2)).clipExtent([[0, 0], [760, 860]]); const path = d3.geoPath(P).digits(1);
  j.outline = outline.map((f) => path(f)).join(""); writeFileSync(file, JSON.stringify(j));
  const km2 = (fs) => fs.reduce((n, f) => n + d3.geoArea(f), 0) * 6371 ** 2; const total = km2(outline);
  console.log("Área país", Math.round(total), "km²; cubierta", ((km2(colombia) / total) * 100).toFixed(1) + " %;", colombia.map((f) => f.id + " " + Math.round(km2([f]) / 1000) + " mil km²").join(", "));
}
