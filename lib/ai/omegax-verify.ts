/**
 * Arithmetic that the tutor states is recomputed before it is said or written. Only claims made of numbers alone are judged
 * ("1/2 + 1/3 = 5/6", "20 % de 50 es 10"); anything with a unit change, a variable or a symbol it cannot read is left alone.
 * It proves an equality false; it never certifies that an explanation is right.
 */
const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };

/** Numbers with a dot or a comma can be read two ways in Spanish (1.500 = mil quinientos or 1,5). Every reading is tried. */
function readings(token: string): number[] {
  const out = new Set<number>();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(token)) out.add(Number(token.replace(/\./g, "").replace(",", ".")));
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(token)) out.add(Number(token.replace(/,/g, "")));
  if (/^\d+([.,]\d+)?$/.test(token)) out.add(Number(token.replace(",", ".")));
  return [...out];
}
type Tok = { n: number[] } | { op: string };
function tokenize(src: string): Tok[] | null {
  const s = src.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => "^" + (m.length > 1 ? "(" + [...m].map((c) => SUP[c]).join("") + ")" : SUP[m])).replace(/[×·✕∗]/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-");
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    if (/\s/.test(s[i])) { i += 1; continue; }
    const num = /^\d+(?:[.,]\d+)*/.exec(s.slice(i));
    if (num) { const n = readings(num[0]); if (!n.length) return null; out.push({ n }); i += num[0].length; continue; }
    if ("+-*/^()√%".includes(s[i])) { out.push({ op: s[i] }); i += 1; continue; }
    return null;
  }
  return out;
}
/** Recursive descent over one choice of readings. NaN when it is not a complete expression. */
function evaluate(tokens: Tok[], choice: number[]): number {
  let i = 0, k = 0;
  const vals = tokens.map((t) => ("n" in t ? t.n[choice[k++] ?? 0] ?? t.n[0] : NaN));
  const op = () => { const t = tokens[i]; return t && "op" in t ? t.op : ""; };
  const atom = (): number => {
    if (op() === "(") { i += 1; const v = sum(); if (op() !== ")") return NaN; i += 1; return v; }
    if (op() === "√") { i += 1; return Math.sqrt(atom()); }
    if (i < tokens.length && "n" in tokens[i]) { const v = vals[i]; i += 1; return v; }
    return NaN;
  };
  const post = (): number => { let v = atom(); while (op() === "%") { i += 1; v /= 100; } return v; };
  const power = (): number => { const b = post(); if (op() !== "^") return b; i += 1; return b ** unary(); };
  const unary = (): number => { if (op() === "-") { i += 1; return -unary(); } if (op() === "+") { i += 1; return unary(); } return power(); };
  const product = (): number => { let v = unary(); while (op() === "*" || op() === "/") { const o = op(); i += 1; const r = unary(); v = o === "*" ? v * r : v / r; } return v; };
  function sum(): number { let v = product(); while (op() === "+" || op() === "-") { const o = op(); i += 1; const r = product(); v = o === "+" ? v + r : v - r; } return v; }
  const v = sum();
  return i === tokens.length ? v : NaN;
}
function values(src: string): number[] {
  const tokens = tokenize(src);
  if (!tokens?.length) return [];
  const nums = tokens.flatMap((t) => ("n" in t ? [t.n.length] : []));
  const total = nums.reduce((a, b) => a * b, 1);
  if (total > 64) return [];
  const out: number[] = [];
  for (let c = 0; c < total; c += 1) { let r = c; const choice = nums.map((n) => { const d = r % n; r = Math.floor(r / n); return d; }); const v = evaluate(tokens, choice); if (Number.isFinite(v)) out.push(v); }
  return out;
}
/** The value of an answer option made only of numbers ("1/2", "0,5", "50 %"), with its unit apart; null when it has words. */
export function optionValue(option: string): { value: number; unit: string } | null {
  const m = /^\s*(?:\$\s?)?([\d(√−–-][\d\s.,+\-−–*/×·÷^()√⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*%?)\s*([\p{L}°/²³]*)\.?\s*$/u.exec(option);
  if (!m) return null;
  const all = [...new Set(values(m[1].trim()))];
  // "1.500" can be read two ways: it is not compared.
  return all.length === 1 ? { value: all[0], unit: m[2].toLowerCase() } : null;
}
/** Decimals written decide the tolerance: «1/3 = 0,33» is right as rounded; «≈» allows 2 %. */
function close(a: number, b: number, shown: string, approx: boolean): boolean {
  const decimals = Math.max(0, ...(shown.match(/[.,](\d+)/g) ?? []).map((d) => d.length - 1));
  const tolerance = Math.max(0.5000001 * 10 ** -decimals * (decimals ? 1 : 1e-6), 1e-9 * Math.max(1, Math.abs(a)), approx ? 0.02 * Math.max(Math.abs(a), Math.abs(b)) : 0);
  return Math.abs(a - b) <= tolerance;
}
export type FalseClaim = { claim: string; expected: string };
const EXPR = "[\\d(√−–-][\\d\\s.,+\\-−–*/×·÷^()√%⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*";
const fmt = (v: number) => String(Math.round(v * 1e6) / 1e6).replace(".", ",");

export function falseClaims(text: string): FalseClaim[] {
  const found: FalseClaim[] = [];
  // Chains "a = b = c" are judged link by link.
  for (const sentence of text.split(/[\n;:¿?¡!«»"]|\.\s|,\s(?=[^\d])/)) {
    const parts = sentence.split(/(=|≈)/);
    for (let i = 1; i + 1 < parts.length; i += 2) {
      const left = new RegExp("(" + EXPR + ")\\s*$").exec(parts[i - 1]);
      const right = new RegExp("^\\s*(" + EXPR + ")").exec(parts[i + 1]);
      if (!left || !right) continue;
      // "Entonces 2 + 2": a whole word with its space is prose. "x 3", "m 2": a variable or a unit.
      const lead = parts[i - 1].slice(0, left.index);
      const before = /(?:^|[^\p{L}])\p{L}{4,}\s*$/u.test(lead) && /^\s|\s$/.test(lead.slice(-1) + left[0]) ? "" : lead.trimEnd().slice(-1);
      const rest = parts[i + 1].slice(right[0].length);
      const after = rest.trimStart().slice(0, 1);
      // A letter or a sign glued to the numbers is a variable, a unit or a cut expression: not ours to judge.
      if (/[\p{L}\p{N}_^)°$]/u.test(before) || /[\p{L}°$/^(]/u.test(after)) continue;
      const l = left[1].trim().replace(/[.,]$/, ""), r = right[1].trim().replace(/[.,\s+\-*/]+$/, "");
      if (!/[+\-−–*/×·÷^√%⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(l.slice(1) + r.slice(1)) && !/√/.test(l + r)) continue;
      const a = values(l), b = values(r);
      if (!a.length || !b.length) continue;
      if (!a.some((x) => b.some((y) => close(x, y, l + " " + r, parts[i] === "≈")))) found.push({ claim: `${l} ${parts[i]} ${r}`, expected: fmt(a[0]) });
    }
  }
  for (const m of text.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|por ciento) de (?:\$\s?)?(\d+(?:[.,]\d+)*)\s+(?:es|son|da)\s+(?:igual a\s+)?(?:\$\s?)?(\d+(?:[.,]\d+)*)(?!\s*(?:%|\/|por ciento))/gi)) {
    const [p, n, r] = [readings(m[1]), readings(m[2]), readings(m[3])];
    if (p.length && n.length && r.length && !p.some((x) => n.some((y) => r.some((v) => close((x * y) / 100, v, m[3], false))))) found.push({ claim: m[0], expected: fmt((p[0] * n[0]) / 100) });
  }
  return found;
}
const SUBS = "₀₁₂₃₄₅₆₇₈₉";
/** Atoms of one side of an equation; null when something in it is not a plain formula. */
function atoms(side: string): Map<string, number> | null {
  const total = new Map<string, number>();
  for (const raw of side.split(/\s\+\s/)) {
    const term = raw.trim().replace(/\((?:s|l|g|ac|aq)\)/g, "").trim();
    const m = /^(\d*)\s*((?:[A-Z][a-z]?\d*|\((?:[A-Z][a-z]?\d*)+\)\d*)+)$/.exec(term);
    if (!m) return null;
    const flat = m[2].replace(/\(((?:[A-Z][a-z]?\d*)+)\)(\d*)/g, (_, inner: string, n: string) => inner.replace(/([A-Z][a-z]?)(\d*)/g, (__: string, e: string, k: string) => e + (Number(k) || 1) * (Number(n) || 1)));
    for (const [, e, n] of flat.matchAll(/([A-Z][a-z]?)(\d*)/g)) total.set(e, (total.get(e) ?? 0) + (Number(m[1]) || 1) * (Number(n) || 1));
  }
  return total.size ? total : null;
}
/** Chemical equations that do not conserve atoms. A side with words, light, energy or charges is not judged. */
export function unbalanced(text: string): FalseClaim[] {
  const out: FalseClaim[] = [];
  const plainText = text.replace(/[₀-₉]/g, (c) => String(SUBS.indexOf(c)));
  const SIDE = "(?:\\d*\\s?(?:[A-Z][a-z]?\\d*|\\((?:[A-Z][a-z]?\\d*)+\\)\\d*)+(?:\\s?\\((?:s|l|g|ac|aq)\\))?)(?:\\s\\+\\s\\d*\\s?(?:[A-Z][a-z]?\\d*|\\((?:[A-Z][a-z]?\\d*)+\\)\\d*)+(?:\\s?\\((?:s|l|g|ac|aq)\\))?)*";
  for (const m of plainText.matchAll(new RegExp("(" + SIDE + ")\\s*(?:→|->|⟶|⇌)\\s*(" + SIDE + ")(\\s*\\+\\s*\\S+|[²³⁺⁻+\\-]|\\s*→)?", "g"))) {
    const before = plainText.slice(0, m.index).trimEnd().slice(-1);
    if (before === "+" || /[²³⁺⁻]/.test(m[0])) continue;
    // "+ energía" after the products is not matter; anything else that was not read leaves the equation unjudged.
    if (m[3] && !/^\s*\+\s*(?:energ|calor|luz)/i.test(m[3])) continue;
    // "A → B" of a chain of ideas is not an equation: at least one digit or a sum must be there.
    if (!/\d|\s\+\s/.test(m[1] + m[2])) continue;
    const l = atoms(m[1]), r = atoms(m[2]);
    if (!l || !r) continue;
    const bad = [...new Set([...l.keys(), ...r.keys()])].filter((e) => (l.get(e) ?? 0) !== (r.get(e) ?? 0));
    if (bad.length) out.push({ claim: m[1].trim() + " → " + m[2].trim(), expected: "sin balancear: " + bad.map((e) => `${e} ${l.get(e) ?? 0} y ${r.get(e) ?? 0}`).join(", ") });
  }
  return out;
}

/** Factor to one base unit, by kind. Time and mass and length and volume: what a school problem converts. */
const UNIT: Record<string, [string, number]> = { mm: ["L", 1e-3], cm: ["L", 1e-2], dm: ["L", 0.1], m: ["L", 1], km: ["L", 1e3], mg: ["M", 1e-3], g: ["M", 1], kg: ["M", 1e3], t: ["M", 1e6], ms: ["T", 1e-3], s: ["T", 1], min: ["T", 60], h: ["T", 3600], ml: ["V", 1e-3], l: ["V", 1], "cm³": ["V", 1e-3], "m³": ["V", 1e3], "cm²": ["A", 1e-4], "m²": ["A", 1], "km²": ["A", 1e6], "m/s": ["R", 1], "km/h": ["R", 1 / 3.6], pa: ["P", 1], kpa: ["P", 1e3], j: ["E", 1], kj: ["E", 1e3] };
export function wrongUnits(text: string): FalseClaim[] {
  const out: FalseClaim[] = [];
  const u = "(km\\/h|m\\/s|km²|cm²|m²|cm³|m³|mm|cm|dm|km|mg|kg|ms|min|mL|ml|kPa|Pa|kJ|J|L|m|g|t|s|h)";
  for (const m of text.matchAll(new RegExp("(?<![\\d.,/×·*+\\-−=^]\\s?)(?<![\\p{L}\\d])(\\d+(?:[.,]\\d+)*)\\s?" + u + "\\s*(?:=|≈|son|equivalen? a|es igual a)\\s*(\\d+(?:[.,]\\d+)*)\\s?" + u + "(?![\\p{L}\\d/²³])", "gu"))) {
    const a = UNIT[m[2].toLowerCase()], b = UNIT[m[4].toLowerCase()];
    if (!a || !b || m[2] === m[4]) continue;
    if (a[0] !== b[0]) { if (m[0].includes("=")) out.push({ claim: m[0], expected: "miden cosas distintas" }); continue; }
    const l = readings(m[1]).map((n) => n * a[1]), r = readings(m[3]).map((n) => n * b[1]);
    if (l.length && r.length && !l.some((x) => r.some((y) => Math.abs(x - y) <= 0.01 * Math.max(x, y)))) out.push({ claim: m[0], expected: fmt(l[0] / b[1]) + " " + m[4] });
  }
  return out;
}

/** Years nobody disputes. [who, first year, last year]: only a plain statement of when it happened is judged. */
const DATES: Array<[RegExp, number, number]> = [
  [/bogotazo|(?:asesinato|muerte) de (?:jorge eliecer )?gaitan/, 1948, 1948], [/batalla de boyaca/, 1819, 1819], [/grito de independencia|florero de llorente/, 1810, 1810], [/guerra de los mil dias/, 1899, 1902],
  [/separacion de panama/, 1903, 1903], [/frente nacional/, 1958, 1974], [/primera guerra mundial|gran guerra/, 1914, 1918], [/segunda guerra mundial/, 1939, 1945], [/revolucion francesa/, 1789, 1799], [/revolucion rusa/, 1917, 1917],
  [/tratado de versalles/, 1919, 1919], [/(?:atentado|asesinato)[^.]{0,30}(?:sarajevo|francisco fernando)/, 1914, 1914], [/caida del muro de berlin/, 1989, 1989], [/disolucion de la (?:urss|union sovietica)/, 1991, 1991], [/crisis de los misiles/, 1962, 1962],
  [/revolucion cubana/, 1953, 1959], [/llegada (?:de colon )?a america|llegada de colon/, 1492, 1492], [/declaracion universal de (?:los )?derechos humanos/, 1948, 1948], [/crac(?:k)? (?:de la bolsa|bursatil)/, 1929, 1929], [/toma de la bastilla/, 1789, 1789], [/llegada (?:del hombre )?a la luna/, 1969, 1969], [/batalla de waterloo/, 1815, 1815],
];
const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function wrongDates(text: string): FalseClaim[] {
  const out: FalseClaim[] = [];
  for (const sentence of strip(text).split(/[.;:\n¿?¡!]|,\s(?=[a-z])/)) {
    // Two events or two years in one clause: not safe to say which belongs to which.
    const hits = DATES.filter(([who]) => who.test(sentence)), years = [...sentence.matchAll(/\b(1[4-9]\d\d|20[0-2]\d)\b/g)];
    if (hits.length !== 1 || years.length !== 1 || /\b(?:antes|despues|tras|desde|hasta|anos? (?:mas|antes)|consecuencia|aniversario|constitucion|ley)\b/.test(sentence)) continue;
    const [, first, last] = hits[0], year = Number(years[0][1]);
    const begins = /\b(?:empezo|comenzo|inicio|estallo|empieza|comienza|inicia|estalla)\b[^,]{0,25}\b\d{4}/.test(sentence), ends = /\b(?:termino|acabo|finalizo|termina|finaliza)\b[^,]{0,25}\b\d{4}/.test(sentence);
    const happens = /\b(?:ocurrio|ocurre|sucedio|fue|se firmo|se produjo|tuvo lugar)\b[^,]{0,30}\b(?:en|de)\s(?:el ano )?\d{4}/.test(sentence);
    if (begins ? year !== first : ends ? year !== last : happens && (year < first || year > last)) out.push({ claim: sentence.trim().slice(0, 120), expected: begins ? String(first) : ends ? String(last) : first === last ? String(first) : first + "–" + last });
  }
  return out;
}
export const checkClaims = (text: string): FalseClaim[] => [...falseClaims(text), ...unbalanced(text), ...wrongUnits(text), ...wrongDates(text)];
export const isArithmeticFalse = (text: string) => falseClaims(text).length > 0;
