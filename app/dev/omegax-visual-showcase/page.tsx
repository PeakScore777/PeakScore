"use client";

/**
 * OMEGAX VISUAL SHOWCASE — /dev/omegax-visual-showcase
 * Independent classes of the five Saber 11 tests opened in the REAL class engine (through /dev/omegax-board, which runs OmegaXStuddyClass
 * against a SCRIPTED tutor). The narration is a SIMULATION, not Gemini Live and not real voice. The plan, the visual
 * strategy and the resource decision shown beside each class come from the real planners; the status column says
 * plainly which resources exist and which do not. Development only.
 */
import { useMemo, useState } from "react";
import { buildLessonPlan } from "@/lib/ai/omegax-lesson-plan";
import { planResource } from "@/lib/ai/omegax-resource-plan";
import { planVisualStrategy } from "@/lib/ai/omegax-modality";
import { ASSETS } from "@/lib/ai/omegax-assets";

type Status = "disponible" | "parcial" | "no disponible";
type Showcase = {
  key: string; title: string; subject: string; topic: string; concepts: string[];
  modes: Array<{ id: string; label: string; scenario: string; blocks?: number }>;
  resources: Array<{ what: string; status: Status; note: string }>;
  questions: string[];
};
const CLASSES: Showcase[] = [
  { key: "bogota", title: "El Bogotazo", subject: "Ciencias Sociales", topic: "El Bogotazo",
    concepts: ["contexto político", "quién era Gaitán", "9 de abril de 1948", "reacción social", "consecuencias y La Violencia", "Frente Nacional"],
    modes: [{ id: "escena", label: "Escena + zoom", scenario: "soc" }],
    resources: [
      { what: "Ilustración raster semirrealista de Bogotá 1948", status: "no disponible", note: "Requiere generación (Cloudflare Workers AI, sin credenciales ni red aquí) o un recurso histórico con licencia comprobada. El tablero lo dice y no la sustituye con geometría." },
      { what: "Retrato de Gaitán", status: "no disponible", note: "Sin fuente documentada con derechos comprobados: no se inventa." },
      { what: "Capas animadas (arquitectura, multitud, tranvía, humo)", status: "no disponible", note: "Dependen de la escena raster." },
    ],
    questions: ["¿Qué hecho desencadenó el Bogotazo?", "¿Con qué proceso posterior se relaciona La Violencia?", "¿Qué acuerdo político se firmó en 1958?"] },
  { key: "celula", title: "La célula animal", subject: "Ciencias Naturales", topic: "La célula animal",
    concepts: ["membrana", "núcleo y nucléolo", "mitocondrias", "retículo rugoso y liso", "Golgi", "lisosomas"],
    modes: [{ id: "completa", label: "Completa + señalar + zoom", scenario: "A" }, { id: "progresiva", label: "Construcción progresiva", scenario: "B" }, { id: "capas", label: "Por capas", scenario: "C" }, { id: "comparar", label: "Animal vs. vegetal", scenario: "D" }],
    resources: [
      { what: "Ilustración científica pintada (SwissBioPics, CC BY 4.0)", status: "disponible", note: "Misma geometría en los modos completo, progresivo y por capas. Ver licencias en el registro de activos." },
      { what: "Centríolos", status: "parcial", note: "Se muestran solo si el recurso validado los trae; no se añadieron figuras genéricas." },
    ],
    questions: ["¿Qué orgánulo produce la mayor parte del ATP?", "¿En qué se diferencia el retículo rugoso del liso?", "¿Dónde se empaquetan las proteínas para su envío?"] },
  { key: "mitosis", title: "La mitosis", subject: "Ciencias Naturales", topic: "La mitosis",
    concepts: ["profase", "prometafase", "metafase", "anafase", "telofase", "citocinesis"],
    modes: [{ id: "secuencia", label: "Secuencia de 6 etapas", scenario: "mit" }, { id: "veg", label: "Citocinesis vegetal", scenario: "veg" }, { id: "una", label: "Metafase (ilustración pintada)", scenario: "bio", blocks: 1 }],
    resources: [
      { what: "Metafase: ilustración pintada original", status: "disponible", note: "Un recurso validado (dibujo propio, script propio)." },
      { what: "Profase, prometafase, anafase, telofase, citocinesis: ilustración propia por etapa", status: "parcial", note: "Existen como diagramas construidos por código con las estructuras de cada etapa; NO son ilustraciones pintadas de la calidad de la metafase. No se aprueban como tales." },
      { what: "Comparar dos etapas / retroceder", status: "parcial", note: "El motor avanza etapa a etapa; la comparación lado a lado de etapas arbitrarias no está implementada." },
    ],
    questions: ["¿En qué fase se alinean los cromosomas en el ecuador?", "¿Qué se separa en la anafase?", "¿Qué diferencia hay entre citocinesis animal y vegetal?"] },
  { key: "gm", title: "La Primera Guerra Mundial", subject: "Ciencias Sociales", topic: "La Primera Guerra Mundial",
    concepts: ["Europa antes de 1914", "causas", "Sarajevo", "bloques", "trincheras", "frentes", "entrada de EE. UU.", "Revolución rusa", "armisticio", "tratados de paz"],
    modes: [{ id: "clase", label: "Mapa por períodos y cronología", scenario: "gm" }],
    resources: [
      { what: "Mapa de causas / relaciones", status: "disponible", note: "Diagrama de causas calculado por el motor." },
      { what: "Cuadro de bloques (Triple Alianza vs. Potencias Centrales)", status: "disponible", note: "Tabla de texto que separa los bloques de antes y durante la guerra." },
      { what: "Cronología 1914–1918 y tratados 1918–1923", status: "disponible", note: "Receta de línea de tiempo del motor." },
      { what: "Fotografía real de una trinchera (Somme, 1916)", status: "disponible", note: "John Warwick Brooke, IWM Q 3990. Dominio público." },
      { what: "Mapas de 1914 y 1920 por períodos, con frentes", status: "disponible", note: "Fronteras aproximadas con provincias actuales de Natural Earth (dominio público). Los frentes son trazados esquemáticos de OmegaX." },
    ],
    questions: ["¿Qué hecho de 1914 detonó la guerra?", "¿Qué cambió en los bloques entre 1914 y 1915?", "¿Qué país salió de la guerra en 1917 y por qué?"] },
  { key: "fun", title: "Funciones", subject: "Matemáticas", topic: "Función lineal y cuadrática", concepts: ["fórmula", "tabla", "gráfica", "vértice", "intersecciones"],
    modes: [{ id: "g", label: "Gráfica, tabla y puntos", scenario: "mat" }, { id: "e", label: "Datos y recta numérica", scenario: "est" }],
    resources: [{ what: "Gráfica calculada, puntos clave y tabla de valores", status: "disponible", note: "Vértice, raíces e intersecciones salen de la fórmula." }, { what: "Barras, histograma, sectores, dispersión, recta numérica", status: "disponible", note: "Media, mediana, moda y rango calculados." }],
    questions: ["¿Qué representa el vértice en la altura de un balón?"] },
  { key: "qui", title: "Átomo y enlaces", subject: "Ciencias Naturales", topic: "Estructura atómica", concepts: ["protones", "neutrones", "electrones", "enlace covalente", "tipos de enlace"],
    modes: [{ id: "q", label: "Átomo, agua y tipos de enlace", scenario: "qui" }],
    resources: [{ what: "Modelo de capas y molécula de agua", status: "parcial", note: "Esquemas por código, no ilustración pintada; la voz aclara que las órbitas son un modelo." }],
    questions: ["¿Por qué la sal conduce disuelta y el azúcar no?"] },
  { key: "fis", title: "Circuito y movimiento", subject: "Ciencias Naturales", topic: "Circuitos eléctricos", concepts: ["corriente", "electrones", "interruptor"],
    modes: [{ id: "c", label: "Circuito animado", scenario: "fis" }, { id: "m", label: "Movimiento acelerado", scenario: "mov" }],
    resources: [{ what: "Circuito con corriente convencional y electrones", status: "disponible", note: "Animado." }, { what: "Animación de un móvil sobre su trayectoria", status: "no disponible", note: "El movimiento se enseña con sus gráficas; todavía no hay animación propia." }],
    questions: ["¿Qué pasa con el bombillo si se abre el interruptor?"] },
  { key: "geo", title: "Regiones de Colombia", subject: "Ciencias Sociales", topic: "Regiones naturales de Colombia", concepts: ["Andina", "Caribe", "Pacífica", "Orinoquía", "Amazonía"],
    modes: [{ id: "g", label: "Mapa real", scenario: "geo" }],
    resources: [{ what: "Mapa con departamentos, ríos, escala y norte", status: "disponible", note: "Ecorregiones RESOLVE 2017 (CC BY 4.0) agrupadas con el criterio del Servicio Geológico Colombiano." }],
    questions: ["¿Por qué se concentra la población en los Andes?"] },
  { key: "lec", title: "Texto argumentativo", subject: "Lectura Crítica", topic: "Tesis y argumentos", concepts: ["tesis", "razón", "conector", "condición"],
    modes: [{ id: "l", label: "Texto y mapa del argumento", scenario: "lec" }],
    resources: [{ what: "Texto original marcado", status: "disponible", note: "El texto no se reemplaza por imágenes." }], questions: ["¿Qué evidencia le falta al autor?"] },
  { key: "ing", title: "Reading a notice", subject: "Inglés", topic: "Reading a notice", concepts: ["place", "purpose", "must"],
    modes: [{ id: "i", label: "Aviso y vocabulario", scenario: "ing" }],
    resources: [{ what: "Aviso original con pistas marcadas y tabla", status: "disponible", note: "Texto real en inglés." }, { what: "Escena ilustrada del lugar", status: "no disponible", note: "Requiere el generador de imágenes." }], questions: ["Where can you see this notice?"] },
];
/** Four different things that must never be read as one. Edit a line only with evidence of a real run. */
const VALIDATION: Array<[string, Status, string]> = [
  ["Renderer", "disponible", "Probado: capturas y mediciones del tablero en navegador."],
  ["Narración", "parcial", "Simulada: textos fijos del laboratorio, sin voz."],
  ["Modelo conectado", "no disponible", "Sin probar: aquí no hay credenciales ni salida a la API."],
  ["Gemini Live", "no disponible", "Sin probar."],
];
const SIZES: Array<[string, number, number]> = [["1918×1032", 1918, 1032], ["1366×768", 1366, 768], ["820×1180", 820, 1180], ["390×844", 390, 844]];
const COLOR: Record<Status, string> = { disponible: "#1d7a46", parcial: "#a86a00", "no disponible": "#b3261e" };

export default function Showcase() {
  const [classKey, setClassKey] = useState("bogota");
  const [modeId, setModeId] = useState<string | null>(null);
  const [size, setSize] = useState(SIZES[1]);
  const cls = CLASSES.find((c) => c.key === classKey) ?? CLASSES[0];
  const mode = cls.modes.find((m) => m.id === modeId) ?? cls.modes[0];
  const plan = useMemo(() => buildLessonPlan({ topic: cls.topic, subject: cls.subject, concepts: cls.concepts.slice(0, 5) }), [cls]);
  const resource = useMemo(() => planResource({ topic: cls.topic, subject: cls.subject }), [cls]);
  const strategy = useMemo(() => planVisualStrategy({ topic: cls.topic }), [cls]);
  if (process.env.NODE_ENV === "production") return null;
  const src = `/dev/omegax-board?scenario=${mode.scenario}${mode.blocks ? `&blocks=${mode.blocks}` : ""}&v=${classKey}-${mode.id}`;
  const scale = Math.min(1, 900 / size[1]);
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 16, display: "grid", gap: 12 }}>
      <h1 style={{ margin: 0 }}>OmegaX · Clases demostrativas ({CLASSES.length})</h1>
      <p style={{ margin: 0, color: "#b3261e" }}>Narración SIMULADA (tutor con guion): no es Gemini Live ni voz real. El tablero es el renderer real.</p>
      <nav style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {CLASSES.map((c) => <button key={c.key} onClick={() => { setClassKey(c.key); setModeId(null); }} style={{ padding: "6px 12px", fontWeight: c.key === classKey ? 700 : 400 }}>{c.title}</button>)}
        <span style={{ width: 24 }} />
        {cls.modes.map((m) => <button key={m.id} onClick={() => setModeId(m.id)} style={{ padding: "6px 12px", fontWeight: m.id === mode.id ? 700 : 400 }}>{m.label}</button>)}
        <span style={{ width: 24 }} />
        {SIZES.map((item) => <button key={item[0]} onClick={() => setSize(item)} style={{ padding: "6px 12px", fontWeight: item === size ? 700 : 400 }}>{item[0]}</button>)}
      </nav>
      <section style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 380px", gap: 16, alignItems: "start" }}>
        <div style={{ width: size[1] * scale, height: size[2] * scale, border: "1px solid #ccc", overflow: "hidden" }}>
          <iframe key={src + size[0]} title={cls.title} src={src} style={{ width: size[1], height: size[2], border: 0, transform: `scale(${scale})`, transformOrigin: "0 0" }} />
        </div>
        <aside style={{ display: "grid", gap: 10, fontSize: 14 }}>
          <div><b>Plan pedagógico</b> (buildLessonPlan): {plan.objective}<ol style={{ margin: "4px 0 0 18px" }}>{plan.segments.map((s) => <li key={s.id}>{s.op}: {s.objective}</li>)}</ol></div>
          <div><b>Estrategia visual</b>: {strategy.strategy}{strategy.kind ? " · " + strategy.kind : ""} · <b>Recurso</b>: {resource.family} / {resource.format} / {resource.engine}</div>
          <div><b>Qué está validado</b><ul style={{ margin: "4px 0 0 18px" }}>{VALIDATION.map(([what, status, note]) => <li key={what}><b style={{ color: COLOR[status] }}>{status === "disponible" ? "PROBADO" : status === "parcial" ? "SIMULADA" : "SIN VALIDAR"}</b> · {what}<br /><small>{note}</small></li>)}</ul></div>
          <div><b>Estado de los recursos</b>
            <ul style={{ margin: "4px 0 0 18px" }}>{cls.resources.map((r) => <li key={r.what}><b style={{ color: COLOR[r.status] }}>{r.status.toUpperCase()}</b> · {r.what}<br /><small>{r.note}</small></li>)}</ul></div>
          <div><b>Preguntas de comprobación</b><ul style={{ margin: "4px 0 0 18px" }}>{cls.questions.map((q) => <li key={q}>{q}</li>)}</ul></div>
          <div><small>Activos registrados: {ASSETS.map((a) => a.id + " (" + a.status + ")").join(", ")}</small></div>
        </aside>
      </section>
    </main>
  );
}
