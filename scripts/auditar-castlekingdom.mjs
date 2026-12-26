// Auditoría de CastleKingdom (Royal Kingdom 5.0). Solo lectura: cruza Database/castle_database.csv con las exportaciones de public/
// (por hash) y con lo que realmente aparece en la escena. Escribe docs/CASTLEKINGDOM-INVENTARIO.md.
// Uso: node scripts/auditar-castlekingdom.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createJiti } from "jiti";

const RAIZ = path.resolve(import.meta.dirname, "..");
const FUENTE = path.join(RAIZ, "assets-source/clanes/medieval/CastleKingdom");
const PUBLICOS = ["public/game/el-dorado/clanes", "public/assets/clans/medieval"].map((p) => path.join(RAIZ, p));
const md5 = (f) => crypto.createHash("md5").update(fs.readFileSync(f)).digest("hex");
const recorrer = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? recorrer(p, out) : out.push(p); } return out; };

function csv(texto) {
  const filas = []; let fila = [], cel = "", q = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (q) { if (c === '"' && texto[i + 1] === '"') { cel += '"'; i++; } else if (c === '"') q = false; else cel += c; }
    else if (c === '"') q = true; else if (c === ",") { fila.push(cel); cel = ""; }
    else if (c === "\n") { fila.push(cel); filas.push(fila); fila = []; cel = ""; } else if (c !== "\r") cel += c;
  }
  if (cel || fila.length) { fila.push(cel); filas.push(fila); }
  const [cab, ...resto] = filas;
  return resto.filter((r) => r.length === cab.length).map((r) => Object.fromEntries(cab.map((k, i) => [k, r[i]])));
}

// 1) fuente
const filas = csv(fs.readFileSync(path.join(FUENTE, "Database/castle_database.csv"), "utf8"));
const archivosFuente = recorrer(FUENTE).filter((f) => f.endsWith(".png"));
const porCarpeta = {};
for (const f of archivosFuente) { const k = path.relative(FUENTE, f).split(path.sep)[0]; porCarpeta[k] = (porCarpeta[k] ?? 0) + 1; }

// 2) exportaciones (hash de cada PNG público) -> ruta pública
const hashPublico = new Map();
for (const base of PUBLICOS) if (fs.existsSync(base)) for (const f of recorrer(base).filter((x) => x.endsWith(".png"))) {
  const h = md5(f); (hashPublico.get(h) ?? hashPublico.set(h, []).get(h)).push(path.relative(RAIZ, f));
}

// 3) uso en código (cadena con el nombre del archivo o su clave) y en la escena
const codigo = [];
for (const d of ["lib", "components", "app"]) if (fs.existsSync(path.join(RAIZ, d))) for (const f of recorrer(path.join(RAIZ, d))) if (/\.(ts|tsx)$/.test(f)) codigo.push(fs.readFileSync(f, "utf8"));
const textoCodigo = codigo.join("\n");
const manifest = JSON.parse(fs.readFileSync(path.join(RAIZ, "public/game/el-dorado/clanes/kingdom/manifest.json"), "utf8"));
const clavesManifest = new Set(manifest.assets.map((a) => a.key));

const jiti = createJiti(import.meta.url, { alias: { "@": RAIZ } });
const cap = await jiti.import("../lib/game/clanes/capital.ts");
const kit = await jiti.import("../lib/game/clanes/castillo-kit.ts");
const her = await jiti.import("../lib/game/clanes/heraldica.ts");
const CL = ["murallas", "torres", "porton", "vigia", "salon", "jardines", "estandartes", "biblioteca", "cuartel", "herreria", "establos", "almacen"];
const visibles = new Map(); // ruta pública -> niveles donde aparece
const marca = (ruta, nivel) => { if (!ruta) return; const k = ruta.replace(/^\//, "").replace(/^public\//, ""); (visibles.get(k) ?? visibles.set(k, new Set()).get(k)).add(nivel); };
const NIVELES = [1, 10, 20, 30, 40];
const rutaPub = (a) => `public${a}`;
for (const n of NIVELES) for (const lotes of [0, 6]) {
  const c = cap.capitalDe(Object.fromEntries(CL.map((k) => [k, n])), lotes);
  const lvl = lotes ? `${n}+parcelas` : String(n);
  if (c.lienzos.some((l) => l.masa.length)) for (const l of c.lienzos) if (l.masa.length) marca(rutaPub(kit.TILESETS[l.oscuro ? "muro_oscuro" : "muro_claro"].archivo), lvl);
  if (c.foso.length) for (const t of ["muro_agua_claro", "muro_agua_oscuro", "orilla"]) marca(rutaPub(kit.TILESETS[t].archivo), lvl);
  for (const o of c.objs) {
    if (o.id.startsWith("c:")) {
      const t = kit.parseTorre(o.id);
      const capas = t ? kit.capasTorre(t) : (() => { const [, , mat, est] = o.id.split(":"); return kit.capasPorton(mat, est); })();
      for (const k of capas) marca(rutaPub(k.archivo), lvl);
    } else if (o.id.startsWith("k:")) {
      const a = manifest.assets.find((x) => x.key === o.id.slice(2)); if (a) marca(`game/el-dorado/clanes/kingdom/${a.file}`, lvl);
    } else if (o.id === "puente") marca(rutaPub(kit.PUENTE.archivo), lvl);
    else if (o.id.startsWith("j:")) {
      const [, tipo, coat] = o.id.split(":");
      marca(tipo === "armoured" ? "game/el-dorado/clanes/kingdom/assets/armoured_horse_idle_right_32x32_2f.png" : `game/el-dorado/clanes/kingdom/assets/horse_${coat === "base" ? "" : `${coat}_`}walk_4dir_4f.png`, lvl);
    } else if (o.id.startsWith("h:") || o.id === "bandera") {
      // La heráldica depende del clan: se marcan las piezas que recibirían clanes de cada tintura (muestra de 6 clanes).
      for (const [c, e, m] of [["#c0392b", "cruz", "leon"], ["#2c6fbb", "franjas", "aguila"], ["#2f8f4e", "diagonal", "torre"], ["#7b3fa0", "partido", "luna"], ["#222222", "chevron", "lobo"], ["#e4bc5b", "cruz", "sol"]]) {
        const h = her.heraldicaDe(c, e, m);
        const f = o.id === "h:colgante" ? h.colgante : o.id === "h:gallardete" ? h.gallardete : o.id === "h:tabardo" ? h.tabardo : o.id === "h:escudo" ? "ESCUDO" : h.estandarte;
        if (f === "ESCUDO") for (const q of [h.escudo.campo, h.escudo.emblema, h.escudo.marco]) marca(`public${q}`, lvl);
        else if (f) marca(`public${f}`, lvl);
      }
    }
  }
  // Habitantes de la corte: hoja de caminar de cada personaje y hojas de acción (corte/).
  for (const npc of c.npcs) if (npc.sprite !== "vecino") { marca(`game/el-dorado/clanes/corte/${npc.rol}.png`, lvl); for (const p of npc.paradas) if (p.accion) marca(`game/el-dorado/clanes/corte/${p.accion}.png`, lvl); }
}

// 4) matriz por categoría
const estado = (r) => {
  const rutas = hashPublico.get(r.hash) ?? [];
  const base = path.basename(r.file, ".png");
  const refCodigo = rutas.some((p) => textoCodigo.includes(path.basename(p))) || textoCodigo.includes(base) || clavesManifest.has(base);
  const vis = rutas.map((p) => visibles.get(p.replace(/^public\//, ""))).filter(Boolean);
  if (r.categoria.startsWith("04_")) return { e: "Excluido con justificación", niveles: "" };
  if (vis.length) return { e: "Visible en el juego", niveles: [...new Set(vis.flatMap((s) => [...s]))].join(", ") };
  if (refCodigo && rutas.length) return { e: "Referenciado en código", niveles: "" };
  if (rutas.length) return { e: "Exportado", niveles: "" };
  return { e: "Solo fuente", niveles: "" };
};
const cat = {};
const sinUso = [];
for (const f of filas) {
  const file = path.join(FUENTE, f.file);
  const existe = fs.existsSync(file);
  const r = { categoria: f.category, file: f.file, tag: f.tag, frames: Number(f.frames) || 1, hash: existe ? md5(file) : "" };
  const s = estado(r);
  const c = (cat[f.category] ??= { filas: 0, originales: 0, recolores: 0, derivadas: 0, ejemplos: 0, texto: 0, frames: 0, estados: {}, ejemplosVisibles: [] });
  c.filas++; c.frames += r.frames;
  ({ original: "originales", recolor: "recolores", derived: "derivadas", example: "ejemplos", text: "texto" })[f.tag] && c[({ original: "originales", recolor: "recolores", derived: "derivadas", example: "ejemplos", text: "texto" })[f.tag]]++;
  c.estados[s.e] = (c.estados[s.e] ?? 0) + 1;
  if (s.e === "Exportado" || s.e === "Referenciado en código") sinUso.push(`${s.e}: ${(hashPublico.get(r.hash) ?? []).join(", ")}`);
  if (s.e === "Visible en el juego" && c.ejemplosVisibles.length < 6) c.ejemplosVisibles.push(`${path.basename(f.file)} (nivel ${s.niveles})`);
}

const estados = ["Solo fuente", "Exportado", "Referenciado en código", "Integrado en el renderizador", "Visible en el juego", "Excluido con justificación"];
let md = `# CastleKingdom: inventario real (Royal Kingdom 5.0)\n\nGenerado por \`scripts/auditar-castlekingdom.mjs\` (solo lectura). Fuente: \`assets-source/clanes/medieval/CastleKingdom\`. Licencia: ver \`public/game/el-dorado/CREDITOS.md\` y los LICENSE del paquete (uso en juegos permitido como parte de una obra mayor; prohibido redistribuirlo como biblioteca independiente, usarlo como NFT o como datos de entrenamiento de IA).\n\n`;
md += `- PNG físicos en el paquete: **${archivosFuente.length}**. Filas en la base de datos (piezas lógicas, sin contar derivadas masivas): **${filas.length}**.\n- Un sprite exportado a varias resoluciones o una hoja de N cuadros cuenta como **una** pieza; los cuadros se cuentan aparte.\n- "Visible en el juego" = el archivo público exportado aparece en la escena generada para ese nivel (L1, 10, 20, 30, 40 y 40 con seis parcelas). Cargar un PNG en memoria no cuenta.\n- Los estados "Integrado en el renderizador" y "Referenciado en código" se distinguen así: el primero exige que la pieza tenga dibujo en \`reino-escena.ts\`; esta herramienta solo puede comprobar el segundo, por eso las piezas integradas pero sin aparecer en escena salen como "Referenciado en código".\n\n`;
md += `## Matriz por categoría\n\n| Categoría | PNG físicos | Filas BD | Originales | Recolores | Derivadas | Ejemplos | Texto UI | Cuadros (suma) | ${estados.join(" | ")} |\n|---|---|---|---|---|---|---|---|---|${estados.map(() => "---").join("|")}|\n`;
for (const k of Object.keys(cat).sort()) { const c = cat[k]; md += `| ${k} | ${porCarpeta[k] ?? 0} | ${c.filas} | ${c.originales} | ${c.recolores} | ${c.derivadas} | ${c.ejemplos} | ${c.texto} | ${c.frames} | ${estados.map((e) => c.estados[e] ?? 0).join(" | ")} |\n`; }
md += `\n## Piezas visibles hoy, por categoría\n\n`;
for (const k of Object.keys(cat).sort()) md += `- **${k}**: ${cat[k].ejemplosVisibles.join("; ") || "ninguna visible todavía"}\n`;
md += `\n## Exportadas que todavía no aparecen en la escena\n\n${[...new Set(sinUso)].map((x) => `- ${x}`).join("\n") || "ninguna"}\n\n## Exclusiones justificadas\n\n- **04_Castle_Interiors**: son interiores; el Reino es una vista urbana exterior y los interiores quedan fuera del render urbano (spec 5.0 §1).\n- **Example_Screens / Previews**: referencia de composición; nunca se usan como fondo ni como imagen aplanada.\n- **07_Portraits, 14_Kingdom_UI**: pertenecen a la interfaz/diálogos, no a la escena urbana.\n`;
fs.writeFileSync(path.join(RAIZ, "docs/CASTLEKINGDOM-INVENTARIO.md"), md);
console.log(md.split("## Piezas")[0].split("## Matriz")[1]);
