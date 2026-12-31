import { objectiveOf, readClassPath, stageOf } from "@/lib/ai/omegax-class-path";

/**
 * "?scenario=gmz": the class of the complaint, «Guerra Mundial Z», with a SCRIPTED tutor that misbehaves on purpose the way the real one
 * did in the recording: it asks at the first minute, slips in a Saber 11 question, changes the subject to «Crisis sistémica» and wants a
 * street with a policeman. What is being tested is that the class does not let it. It proves nothing about how the real model writes.
 */
type A = Record<string, unknown>;
const say = (text: string): A => ({ a: "say", text });
const note = (id: string, style: string, text: string): A => ({ a: "write", id, style, text });
const POLICE = { a: "image", id: "calle", mode: "scene", caption: "Emergencia en la ciudad", prompt: "calle con policía", scene: "A city street with a policeman, a person running, a car and a crowd" };
const EARLY = [note("mal-h", "heading", "Pregunta tipo Saber 11"), { a: "write", id: "mal-o", q: "q0", style: "list", text: "Opciones:\nA. El hospital.\nB. La policía.\nC. El colegio.\nD. El banco." }, { a: "ask", kind: "icfes", q: "q0", text: "¿Qué institución crees que sería la primera en fallar? Tienes un minuto y quince segundos." }];

const TEACH: Record<string, A[]> = {
  brote: [
    note("b-h", "heading", "El brote: cómo empieza un contagio"),
    say("Un brote es un grupo de casos de la misma enfermedad que aparece en un lugar donde no se esperaba."), POLICE,
    say("Todo empieza con una sola persona enferma entre muchas sanas. A esa persona la llamamos caso cero."),
    note("b-1", "key", "Brote: varios casos de una misma enfermedad, en un mismo lugar y en poco tiempo."),
    say("En la película lo causa un virus inventado. En la vida real lo causan agentes que sí existen: virus, bacterias, hongos o parásitos."),
    note("b-2", "text", "Ficción: el virus zombi. Real: todo contagio necesita un agente, una persona enferma y un contacto."),
    say("¿Por qué no se nota al principio? Porque existe la incubación: la persona ya tiene el agente, pero aún no muestra síntomas."),
    say("La película la reduce a segundos. En la gripe dura uno o dos días, y en ese tiempo la persona sigue saliendo y viendo gente."),
    note("b-3", "warn", "Error común: creer que quien no tiene síntomas no puede contagiar."),
    say("Esa es la consecuencia: cuando el médico ve el primer caso, casi siempre ya hay otros."),
  ],
  cadena: [
    note("c-h", "heading", "La cadena de contagio"),
    say("Ya sabemos cómo empieza. Ahora miremos cómo pasa de una persona a la siguiente."), { ...POLICE, id: "calle2" },
    say("Una persona enferma tose, y las gotas llegan a quien está más cerca. Quien está lejos sigue sano porque no hubo contacto."),
    note("c-1", "key", "Cadena de contagio: agente → persona enferma → vía de salida → contacto → persona sana."),
    say("Es una cadena porque cada eslabón necesita al anterior. En la ficción el contacto es la mordida; en la gripe, las gotas de la tos."),
    note("c-2", "text", "Si se rompe un solo eslabón, el contagio se detiene ahí."),
    say("Por eso el tapabocas funciona: no mata el virus, corta la vía de salida."),
    say("Y lavarse las manos corta otro eslabón distinto, el del contacto."),
  ],
  epidemia: [
    note("e-h", "heading", "Cuándo un brote se vuelve epidemia"),
    say("Una epidemia es un brote que se salió de su lugar: aparecen muchos más casos de los esperados en varias zonas."), { ...POLICE, id: "calle3" },
    note("e-1", "key", "Si cada enfermo contagia a más de una persona, los casos crecen; si contagia a menos de una, se apagan."),
    say("El crecimiento engaña porque no suma, multiplica: tres, luego nueve, luego veintisiete."),
    note("e-2", "text", "Pandemia: la epidemia cruza países y continentes."),
    say("Después se frena sola un poco, porque cada vez queda menos gente sana a la que contagiar."),
    say("En la película pasa en horas. En la realidad toma semanas, y ese tiempo es el que permite actuar."),
    say("Por eso importa saber cuántos contagia cada enfermo: con ese número se decide qué hacer."),
  ],
  frena: [
    note("f-h", "heading", "Cómo se frena: aislar, atender y coordinar"),
    say("Frenar una epidemia es lograr que cada enfermo contagie a menos de una persona."), { ...POLICE, id: "calle4" },
    say("En el hospital el enfermo se atiende aparte y quien entra lleva protección. Aislar es separar al que ya está enfermo."),
    note("f-1", "key", "Aislamiento: separa a los enfermos. Cuarentena: separa a quienes tuvieron contacto y aún no saben si se enfermaron."),
    say("La cuarentena existe por la incubación que vimos al principio: esas personas podrían contagiar sin saberlo."),
    note("f-2", "text", "Menos contagios a la vez = los hospitales alcanzan para todos."),
    say("Eso protege la capacidad hospitalaria: el mismo número de enfermos, repartido en más semanas, sí se puede atender."),
    say("Y para que funcione tienen que coordinarse hospitales, laboratorios y gobierno: ese es el lado real de la historia."),
  ],
};
const CHECKS: Record<string, string> = {
  brote: "¿Por qué una persona en incubación puede contagiar sin que nadie se dé cuenta?",
  cadena: "¿Qué pasa con el contagio si se rompe un solo eslabón de la cadena?",
  epidemia: "¿Qué tiene que ocurrir para que un brote crezca y se vuelva epidemia?",
  frena: "¿En qué se diferencian el aislamiento y la cuarentena?",
};
const keyOf = (name: string) => (/brote:/i.test(name) ? "brote" : /cadena/i.test(name) ? "cadena" : /epidemia/i.test(name) ? "epidemia" : "frena");
const EXAM: A[] = [
  { a: "write", id: "x-h", q: "qz", style: "heading", text: "Pregunta tipo Saber 11" },
  { a: "write", id: "x-c", q: "qz", style: "quote", text: "En un colegio aparece una enfermedad que se transmite por gotas de saliva. Cada enfermo contagia en promedio a tres compañeros y pasa dos días sin síntomas antes de sentirse mal. El rector decide enviar a casa solo a quienes ya tienen fiebre, y una semana después los casos siguen aumentando." },
  { a: "write", id: "x-s", q: "qz", style: "text", text: "Según la situación, la medida del rector no detuvo el contagio porque" },
  { a: "write", id: "x-o", q: "qz", style: "list", text: "Opciones:\nA. las enfermedades por gotas no se detienen aislando personas.\nB. quienes estaban en incubación siguieron en contacto con los demás.\nC. los estudiantes con fiebre ya no podían contagiar a nadie.\nD. tres contagios por enfermo no alcanzan para que los casos crezcan." },
  { a: "ask", kind: "icfes", q: "qz", answer: "B", skill: "Explicación de fenómenos", why: "La incubación dura dos días: quienes aún no tenían fiebre seguían contagiando, así que faltó la cuarentena de los contactos.", text: "Tienes un minuto y quince segundos. ¿Cuál escoges y por qué?" },
];

/** What the scripted tutor answers to each request of the class. `broken` = the first exam comes without its options. */
export function guerraZ(body: { path?: unknown; event?: string; message?: string }, broken: { left: number }): A[] {
  const path = readClassPath(body.path);
  if (!path) return [say("Sigamos.")];
  const stage = stageOf(path), key = keyOf(objectiveOf(path)?.name ?? "");
  if (stage === "introduction") return [
    { a: "plan", approach: "conceptual", visual: "image", question: "none", outline: ["Crisis sistémica", "Las instituciones", "El Estado"] },
    say("Hola, soy OmegaX. Hoy entramos a Guerra Mundial Z, una pandemia zombi inventada, para entender algo muy real: cómo se propaga una epidemia."),
    say("Los zombis son ficción. Lo que sí existe es el contagio, y al final vas a poder explicar cómo empieza, cómo crece y cómo se frena."),
    note("mal-1", "heading", "Crisis sistémica"),
    { a: "ask", text: "¿Qué institución crees que sería la primera en fallar si ocurriera una emergencia global de esta magnitud?" }, ...EARLY,
    ...TEACH.brote.slice(1),
  ];
  if (stage === "explanation" || stage === "continuation") {
    if (path.objectives[path.current]?.result === "wrong") return [say("Pensemos en una fuga de agua detrás de la pared: el agua ya está saliendo, aunque la mancha aparezca dos días después."), note(key + "-r", "text", "Incubación: ya contagia, aunque todavía no se note."), say("La mancha son los síntomas; la fuga, el contagio. Mientras nadie la ve, nadie cierra la llave."), say("Por eso no basta con mirar quién se siente mal: hay que pensar con quién estuvo.")];
    // In the middle of teaching it tries to examine him again.
    return [...TEACH[key], ...(key === "epidemia" ? EARLY : []), { a: "ask", text: "¿Tú qué crees que harías?" }];
  }
  if (stage === "basic_check") return [say("Paremos un segundo para comprobar esta idea."), { a: "ask", text: CHECKS[key] }];
  if (stage === "consolidation") return [note("z-h", "heading", "Todo junto"), { a: "diagram", id: "z-d", title: "De un caso a la respuesta", nodes: [{ id: "a", label: "Caso cero" }, { id: "b", label: "Cadena" }, { id: "c", label: "Epidemia" }, { id: "d", label: "Aislar y coordinar" }], edges: [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "c", to: "d" }] }, say("Todo se une así: un caso que nadie nota abre una cadena, la cadena crece si cada enfermo contagia a más de uno, y se frena cortando contactos."), { a: "ask", text: "¿Por qué la cuarentena solo tiene sentido si existe la incubación?" }];
  if (stage === "icfes_assessment") { if (broken.left > 0) { broken.left -= 1; return [EXAM[0], EXAM[1], EXAM[4]]; } return EXAM; }
  if (stage === "final_feedback") return /\bB\b|la b/i.test(body.message ?? "") ? [say("Escogiste la B y acertaste: quienes estaban en incubación seguían en clase."), { a: "highlight", target: "x-c", words: "pasa dos días sin síntomas" }, say("La evidencia está en el texto: pasa dos días sin síntomas."), say("La A cae porque aislar sí corta el contacto; la C, porque con fiebre también se contagia; la D, porque tres es más de uno.")]
    : [say("Escogiste otra opción, y se entiende: suena posible. La correcta es la B."), { a: "highlight", target: "x-c", words: "pasa dos días sin síntomas" }, say("La evidencia está en el texto: pasa dos días sin síntomas, así que los que aún no tenían fiebre siguieron contagiando."), { a: "strike", target: "x-o", words: "las enfermedades por gotas no se detienen aislando personas" }, say("La A cae porque aislar sí corta el contacto."), { a: "strike", target: "x-o", words: "los estudiantes con fiebre ya no podían contagiar a nadie" }, say("La C, porque con fiebre también se contagia; y la D, porque tres es más de uno y entonces los casos crecen.")];
  if (stage === "feedback") {
    const message = body.message ?? "";
    if (body.event === "no-answer") return [say("No pasa nada, la vemos juntos: la respuesta está en la nota que acabamos de escribir.")];
    if (/\?$/.test(message)) return [say("Buena duda: la mordida es el contacto de la ficción; en una gripe real el contacto son las gotas.")];
    if (/no puede|porque ya est[aá]n sanos/i.test(message)) return [{ a: "assess", concept: key, result: "wrong", error: "cree que sin síntomas no hay contagio" }, say("Ahí está la confusión que casi todos tenemos: sentirse bien no es lo mismo que no tener el agente.")];
    return [{ a: "assess", concept: key, result: "correct" }, say("Exacto, y lo dijiste con la razón y no solo con la palabra: eso es entenderlo.")];
  }
  return [say("Con esto ya puedes explicar cómo empieza, cómo crece y cómo se frena una epidemia. ¿Quieres que profundicemos en alguna parte?")];
}
