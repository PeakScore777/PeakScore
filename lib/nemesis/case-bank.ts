/**
 * Cases built on the spot. A template takes a seed, draws its figures and
 * COMPUTES the right answer and the wrong ones from them, so every question has
 * a solution that can be checked (tests/nemesis-cases.test.mjs does it for
 * hundreds of seeds). What she says out loud never contains the figures: her
 * voice is recorded, the numbers live on the board.
 */
import type { CaseArea, CaseFile, CaseQuestion, Evidence } from "./cases";
import type { Trap } from "./types";

export const TEMPLATE_IDS = ["mapa", "testimonios", "falacia", "experimento", "red", "hipotesis", "politicas", "contradiccion", "promedio", "aviso", "porcentajes", "fuentes"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
export const isTemplate = (v: unknown): v is TemplateId => TEMPLATE_IDS.includes(v as TemplateId);

type Rng = { int: (lo: number, hi: number, step?: number) => number; pick: <T>(list: readonly T[]) => T };
function random(seed: number): Rng {
  let s = (Math.abs(Math.trunc(seed)) % 2147483646) + 1;
  for (let i = 0; i < 4; i += 1) s = (s * 48271) % 2147483647;
  const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
  return { int: (lo, hi, step = 1) => lo + step * Math.floor(next() * (Math.floor((hi - lo) / step) + 1)), pick: (list) => list[Math.floor(next() * list.length)] };
}

/** Thousands with a point and decimals with a comma, as they are written in Colombia. */
export const es = (n: number, digits = 1): string => {
  const [whole, dec] = (Math.round(n * 10 ** digits) / 10 ** digits).toString().split(".");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (dec ? `,${dec}` : "");
};

/** Puts the right option in a random place. `wrong`: [text, what it overlooks]. */
function question(r: Rng, prompt: string, right: string, wrong: Array<[string, string]>, why: string): CaseQuestion {
  const at = r.int(0, 3) as 0 | 1 | 2 | 3;
  const list: Array<[string, string]> = wrong.slice(0, 3);
  list.splice(at, 0, [right, ""]);
  return { prompt, options: list.map((o) => o[0]) as CaseQuestion["options"], wrong: list.map((o) => o[1]) as CaseQuestion["wrong"], correct: at, why };
}
const idea = (id: string, name: string, seen: string[], counter: string): Trap => ({ id, name, seen, counter });
type Body = Omit<CaseFile, "id">;
const HYPO = "Datos hipotéticos";

const LEAF = "/nemesis/cases/hojarasca.webp";
const NYMPH = "/nemesis/cases/ninfa.webp";
const TROUT = "/nemesis/cases/trucha.webp";

const BUILD: Record<TemplateId, (r: Rng) => Body> = {
  mapa: (r) => {
    const low = r.int(2, 5);
    const up = low + r.int(4, 9);
    const gain = (up - low) * 5;
    const slope = r.pick([4, 5, 8, 10]);
    const run = (gain / slope) * 100;
    const map: Evidence = { k: "photo", src: "/nemesis/scenes/mapa.webp", alt: "Mapa topográfico del valle de Orsa", title: "VALLE DE ORSA, CURVAS DE NIVEL CADA 5 m", marks: [{ text: `CASERÍO: CURVA ${low}`, at: [420, 420], color: "amber" }, { text: `REFUGIO: CURVA ${up}`, at: [70, 200], color: "white" }] };
    return {
      kind: "mapa", area: "sociales", competency: "Pensamiento social: lectura de mapas", title: "La altura que nadie midió",
      context: "Antes de abrir un refugio en el valle alguien debía comprobar que quedaba por encima del agua. El mapa estaba en la pared.",
      accusation: "El mapa llevaba años colgado en esa pared. Nadie se tomó la molestia de leerlo hasta que hizo falta correr.",
      evidence: [map],
      question: question(r, `Las curvas de nivel del mapa están separadas 5 m de altura. El caserío está sobre la curva ${low} y el refugio sobre la curva ${up}. ¿Cuántos metros más alto está el refugio?`, `${gain} m.`, [[`${up - low} m.`, "Contaste curvas. Cada curva vale cinco metros."], [`${up * 5} m.`, "Esa es la altura del refugio desde la curva cero, no desde el caserío."], [`${gain + 5} m.`, "Contaste las líneas en lugar de los espacios entre ellas."]], `Hay ${up} − ${low} = ${up - low} intervalos entre las dos curvas. Cada uno son 5 m: ${up - low} × 5 = ${gain} m.`),
      ask: "Sabes cuánto sube. Eso no basta para salvar a nadie. ¿Qué más leerías en ese mapa antes de decidir por dónde sacas a la gente?",
      ideas: [idea("pendiente", "La pendiente: curvas juntas, terreno empinado", ["pendiente", "empinad", "curvas juntas", "separadas", "inclina", "juntas"], "Hay dos caminos que suben lo mismo. En uno las curvas están pegadas. ¿Qué significa eso para un anciano?"), idea("distancia", "La distancia que hay que recorrer", ["distancia", "lejos", "cerca", "recorr", "kilomet", "metros de camino", "tiempo"], "Me das altura y ninguna distancia. ¿Cuánto se tarda en llegar?"), idea("riesgo", "Por dónde corre el agua", ["rio", "agua", "valle", "cauce", "inund", "quebrada", "puente"], "Tu ruta es corta, bonita y cruza el río. Vuelve a mirar por dónde baja el agua.")],
      anchors: ["curva", "altura", "pendiente", "distancia", "rio", "ruta"],
      hardest: "Tienes la ruta perfecta. Falta la gente que no puede caminar, la que no quiere irse y la que no cree en tu mapa. ¿A quién avisas primero?",
      deepen: { line: "Ahora la parte que cansa las piernas. Quiero la pendiente del camino.", evidence: [map, { k: "table", title: HYPO, headers: ["Tramo", "Desnivel", "Distancia horizontal"], rows: [["Caserío a refugio", `${gain} m`, `${es(run)} m`]] }], question: question(r, `El camino sube ${gain} m a lo largo de ${es(run)} m medidos en horizontal. ¿Cuál es su pendiente media?`, `${slope} %.`, [[`${es(slope / 10)} %.`, "Te falta un cero: revisa la división."], [`${gain} %.`, "Eso son los metros que sube, no la pendiente."], [`${100 - slope} %.`, "Restaste de cien. La pendiente es desnivel entre distancia."]], `Pendiente = desnivel ÷ distancia horizontal = ${gain} ÷ ${es(run)} = ${es(slope / 100, 2)}, es decir, ${slope} %.`) },
    };
  },

  testimonios: (r) => {
    const m = r.int(11, 48);
    const t = `5:${m}`;
    return {
      kind: "testimonios", area: "sociales", competency: "Análisis de perspectivas y evaluación de fuentes", title: "Lo que oyó cada quien",
      context: "Tres días después de una emergencia, una comisión reúne versiones para saber a qué hora sonó la sirena.",
      accusation: "Pregúntales a cuatro personas qué pasó una noche y tendrás cuatro noches. Después escriben una sola y la llaman historia.",
      evidence: [{ k: "voices", people: [{ who: "Operador de radio", says: `Anoté en la bitácora «sirena» a las ${t}, mientras sonaba.` }, { who: "Vecino", says: "Yo dormía. Mi primo me contó que sonó como a las seis." }, { who: "Vocero de la entidad", says: "La sirena funcionó según el protocolo. No hay nada que revisar." }] }],
      question: question(r, "¿Cuál fuente es más confiable para establecer la hora en que sonó la sirena?", "La bitácora del operador, porque registró el hecho en el momento en que ocurría.", [["El vecino, porque vive en el lugar.", "Vivir allí no es haberlo oído. Dormía."], ["El vocero, porque representa a la entidad responsable.", "Es quien más gana con que nadie pregunte."], ["El promedio de las horas que dijo cada uno.", "Promediar un recuerdo ajeno con un registro solo empeora el registro."]], "Un registro escrito durante el hecho, por alguien presente, pesa más que un relato de segunda mano o una declaración de parte interesada."),
      ask: "Confías en una bitácora. Los papeles también se escriben al día siguiente. ¿Cómo comprobarías que esa hora es cierta?",
      ideas: [idea("contraste", "Contrastar con otra fuente independiente", ["otra fuente", "contrast", "compar", "otro registro", "otros testigos", "camara", "corrobor", "coincid"], "Una sola fuente, por buena que sea, es una sola fuente. ¿Con qué la cruzas?"), idea("interes", "Preguntar qué interés tiene cada voz", ["interes", "conviene", "parcial", "responsab", "gana", "sesgo", "neutral"], "No has preguntado qué se juega cada uno. El operador también podía perder su trabajo esa noche."), idea("cercania", "Distinguir testigo directo de rumor", ["directo", "presencial", "segunda mano", "le contaron", "estuvo", "rumor", "momento"], "Tratas todas las voces igual. Uno estaba allí y al otro se lo contaron.")],
      anchors: ["fuente", "registro", "testigo", "hora", "comparar", "interes"],
      hardest: "Bien. Y si la bitácora y las cámaras coinciden, pero todo el pueblo recuerda otra hora, ¿qué haces con el recuerdo del pueblo? ¿Lo tiras?",
      deepen: { line: "Aparece una quinta voz. Llegó tarde, como casi todas las que importan.", evidence: [{ k: "table", title: HYPO, headers: ["Fuente", "Hora", "Cómo lo supo"], rows: [["Bitácora de radio", t, "Anotó mientras sonaba"], ["Cámara de la escuela", `5:${m + 1}`, "Grabación automática"], ["Primo del vecino", "6:00", "Lo calculó después"]] }], question: question(r, "Con la nueva evidencia, ¿qué afirmación está mejor sustentada?", `La sirena sonó hacia las ${t}: dos registros independientes coinciden con un minuto de diferencia.`, [["La sirena sonó a las 6:00, porque es un número redondo y fácil de recordar.", "Justamente por eso desconfío de él."], ["No se puede saber nada, porque las tres horas son distintas.", "Un minuto no es una contradicción. Media hora sí."], ["La cámara demuestra que el operador mintió.", "Se llevan un minuto. Dos relojes hacen eso sin mentir."]], "Dos fuentes que no dependen una de otra coinciden casi por completo. Eso refuerza la hora más que cualquier recuerdo posterior.") },
    };
  },

  falacia: (r) => {
    const bank = [
      { says: "«Si no apoyan la represa, es porque quieren que el pueblo viva a oscuras».", name: "Falso dilema: presenta dos opciones como si no hubiera más.", why: "Reduce el asunto a apoyar la represa o vivir a oscuras, y deja fuera las demás alternativas." },
      { says: "«La ingeniera critica el proyecto, pero todos saben que se divorció el año pasado».", name: "Ataque a la persona: responde a quien habla y no a lo que dice.", why: "El divorcio no dice nada sobre si la crítica técnica es correcta." },
      { says: "«Dos países construyeron muros y su economía creció. Los muros hacen crecer la economía».", name: "Generalización apresurada: saca una regla de muy pocos casos.", why: "Con dos casos, y sin mirar otras causas, no se sostiene una regla." },
      { says: "«Millones de personas comparten el video, así que lo que dice tiene que ser cierto».", name: "Apelación a la popularidad: toma la cantidad de seguidores como prueba.", why: "Que muchos lo compartan no hace verdadera una afirmación." },
    ];
    const others = ["Analogía válida: compara dos casos realmente equivalentes.", "Argumento por ejemplo suficiente: aporta una muestra representativa."];
    const k = r.int(0, bank.length - 1);
    const f = bank[k];
    const g = bank[(k + r.int(1, bank.length - 1)) % bank.length];
    const wrong: Array<[string, string]> = [[g.name, "Ese error existe, pero no está en esta frase. Mira qué se afirma y con qué se apoya."], [others[0], "¿Equivalentes? Señálame en qué."], [others[1], "Pregúntate si lo que ofrece prueba lo que concluye."]];
    const h = bank[(k + 2) % bank.length === k ? (k + 1) % bank.length : (k + 2) % bank.length];
    return {
      kind: "falacia", area: "lectura", competency: "Evaluar la validez de un argumento", title: "Suena a razón",
      context: "Una frase de un debate público. Suena convincente y se repite mucho. Hay que decidir si prueba lo que dice.",
      accusation: "Les encanta ganar discusiones. Tener razón les parece un detalle que se puede arreglar después.",
      evidence: [{ k: "document", heading: "Dicho en el debate", body: [f.says], foot: "Frase elaborada para el ejercicio" }],
      question: question(r, "¿Cuál opción describe mejor el problema del razonamiento?", f.name, wrong, f.why),
      ask: "Le pusiste nombre. Los nombres tranquilizan mucho. Ahora explícame cómo se arregla: ¿qué tendría que decir esa persona para que su argumento se sostuviera?",
      ideas: [idea("premisa", "Señalar qué premisa no sostiene la conclusión", ["no prueba", "no demuestra", "no se sigue", "premisa", "conclusion", "no tiene que ver", "no implica", "no significa"], "Dices que está mal y no dices dónde se rompe. ¿Qué paso exacto da esa frase que no puede dar?"), idea("evidencia", "Decir qué evidencia haría falta", ["dato", "evidencia", "prueba", "estudio", "cifra", "demostrar", "mostrar", "medir"], "Le quitaste la razón y no le diste nada a cambio. ¿Qué dato te haría cambiar de opinión?"), idea("caridad", "Reconocer lo que sí podría ser cierto", ["aunque", "puede ser", "podria tener razon", "sin embargo", "es cierto", "tal vez", "no quiere decir que sea falso"], "Cuidado. Que el argumento sea malo no vuelve falsa la conclusión. ¿Distinguiste las dos cosas?")],
      anchors: ["argumento", "conclusion", "prueba", "evidencia", "razon", "dato"],
      hardest: "Impecable. Entonces dime por qué funciona. Esa frase convence a gente inteligente todos los días. ¿Qué te está ofreciendo que tu corrección no ofrece?",
      deepen: { line: "Otra. Esta la he oído en esta misma sala, con mejores trajes.", evidence: [{ k: "document", heading: "Dicho en la reunión", body: [h.says], foot: "Frase elaborada para el ejercicio" }], question: question(r, "¿Qué pregunta pondría mejor a prueba este razonamiento?", "¿Lo que se ofrece como apoyo demuestra realmente la conclusión, o hay otras explicaciones y opciones?", [["¿Quién la dijo y a qué partido pertenece?", "Si contestas por quién la dijo, cometes el mismo error que buscas."], ["¿Cuántas personas están de acuerdo con ella?", "Contar manos no es comprobar nada."], ["¿Está escrita sin errores de ortografía?", "Se puede mentir con una ortografía perfecta."]], "Un argumento se evalúa por la relación entre lo que apoya y lo que concluye, no por quién lo dice ni por cuántos lo aplauden.") },
    };
  },

  experimento: (r) => {
    const e = r.pick([
      { what: "si la luz influye en el crecimiento de una planta", vary: "la cantidad de luz", keep: "el agua, el suelo y la especie", keepKeys: ["agua", "suelo", "especie", "maceta"] },
      { what: "si la temperatura del agua cambia la velocidad a la que se disuelve la sal", vary: "la temperatura del agua", keep: "la cantidad de agua, la de sal y la agitación", keepKeys: ["cantidad", "sal", "agit", "volumen"] },
      { what: "si un fertilizante aumenta el número de frutos", vary: "la dosis de fertilizante", keep: "el riego, la luz y la variedad de la planta", keepKeys: ["riego", "luz", "variedad", "agua"] },
    ]);
    const n = r.int(8, 20, 2);
    const a = r.int(20, 34);
    const b = a + r.int(6, 14);
    return {
      kind: "experimento", area: "ciencias", competency: "Indagación: diseño experimental", title: "El experimento honesto",
      context: `Un grupo quiere averiguar ${e.what}. Antes de empezar tiene que decidir qué cambia y qué deja quieto.`,
      accusation: "Cambian cinco cosas a la vez, algo mejora, y salen a celebrar. Nunca saben cuál de las cinco fue.",
      evidence: [{ k: "document", heading: "Pregunta de investigación", body: [`Se quiere averiguar ${e.what}. Hay ${n * 2} unidades de prueba, repartidas en dos grupos de ${n}.`], foot: HYPO }],
      question: question(r, "¿Cuál diseño permite responder la pregunta?", `Cambiar solo ${e.vary} entre los dos grupos y mantener iguales ${e.keep}.`, [[`Cambiar a la vez ${e.vary} y ${e.keep}, para ahorrar tiempo.`, "Si cambias todo, no sabrás qué causó el resultado."], ["Usar un solo grupo y comparar con lo que dice internet.", "Sin grupo de comparación hecho en las mismas condiciones no hay experimento."], ["Repetirlo hasta que salga el resultado esperado.", "Eso no es repetir. Eso es insistir."]], `Si lo único distinto entre los grupos es ${e.vary}, la diferencia que aparezca se le puede atribuir. Lo demás tiene que quedar igual.`),
      ask: "Dejaste una sola cosa suelta. Muy ordenado. Dime ahora por qué necesitas tantas unidades en cada grupo, y no una sola bien cuidada.",
      ideas: [idea("azar", "La variación entre individuos y el azar", ["azar", "variab", "casualidad", "suerte", "distint", "individu", "aleator", "excepcion"], "Dos semillas de la misma planta crecen distinto sin que nadie las toque. ¿Qué hace eso con tu única muestra?"), idea("repetir", "Repetir para confiar en el resultado", ["repet", "varias", "promedio", "muestra", "mas unidades", "mas datos", "confiab"], "Una sola vez es una historia. ¿Cuántas necesitas para que sea un dato?"), idea("control", "El grupo de comparación", ["control", "compar", "grupo", "sin tratamiento", "referencia"], "Mejoró. ¿Mejoró respecto a qué?")],
      anchors: ["variable", "grupo", "control", "repetir", "azar", "comparar", ...e.keepKeys],
      hardest: "Diseñaste algo que yo respetaría. Te falta lo más difícil: ¿qué resultado te obligaría a aceptar que estabas equivocado? Dilo antes de mirar.",
      deepen: { line: "Aquí están los resultados. Procura no enamorarte de ellos.", evidence: [{ k: "chart", type: "bar", title: "Resultado medio de cada grupo", unit: "unidades", labels: ["Grupo A", "Grupo B"], values: [a, b] }], question: question(r, `El grupo A obtuvo una media de ${a} y el grupo B, de ${b}. ¿Qué conclusión es más prudente?`, `Los datos apoyan que ${e.vary} influye; convendría repetir el experimento para confirmarlo.`, [["Queda demostrado para siempre y en cualquier condición.", "Un experimento abre una puerta. No clausura el edificio."], ["No hay diferencia entre los grupos.", `La hay: ${b - a} unidades. Lo que se discute es qué significa.`], ["El grupo A trabajó con menos ganas.", "Las plantas y las sales no tienen ganas."]], `Hay una diferencia de ${b - a} unidades y solo cambió una variable: apoya la influencia. Repetirlo diría si se mantiene.`) },
    };
  },

  red: (r) => {
    const gone = r.pick(["ninfa", "trucha"] as const);
    const web: Evidence = { k: "web", title: "Red trófica del arroyo", nodes: [{ id: "h", name: "Hojarasca", src: LEAF }, { id: "n", name: "Ninfa de efímera", src: NYMPH }, { id: "t", name: "Trucha", src: TROUT }], links: [["h", "n"], ["n", "t"]] };
    const right = gone === "ninfa" ? "Se acumularía hojarasca y disminuirían las truchas." : "Aumentarían las ninfas y se consumiría más hojarasca.";
    const flip = gone === "ninfa" ? "Aumentarían las truchas y desaparecería la hojarasca." : "Disminuirían las ninfas y se acumularía hojarasca.";
    const eff = 10;
    const base = r.int(2, 9) * 1000;
    return {
      kind: "red-trofica", area: "ciencias", competency: "Explicación de fenómenos: relaciones tróficas", title: "Sigue la flecha",
      context: "En un arroyo de montaña las hojas alimentan a las ninfas y las ninfas a las truchas. La flecha va del alimento hacia quien lo come.",
      accusation: "Quitan una pieza porque les parece pequeña. Luego preguntan, muy sorprendidos, por qué se cayó lo de al lado.",
      evidence: [web],
      question: question(r, `Si ${gone === "ninfa" ? "las ninfas desaparecieran" : "las truchas desaparecieran"} del arroyo, ¿qué efecto inmediato sería más probable?`, right, [[flip, "Has leído las flechas al revés. Van del alimento a quien lo come."], ["No cambiaría nada, porque cada especie vive por su cuenta.", "Eso pensaban los que talaron la orilla."], ["Todas las especies aumentarían por igual.", "Alguien se queda sin comida o sin quien lo coma. No puede ser igual para todos."]], gone === "ninfa" ? "Sin ninfas nadie consume la hojarasca, que se acumula, y las truchas pierden su alimento." : "Sin su depredador las ninfas aumentan, y al haber más ninfas se consume más hojarasca."),
      ask: "Seguiste la flecha. Ahora dime qué no te está contando ese dibujo. Un río de verdad no tiene tres habitantes.",
      ideas: [idea("alternativas", "Puede haber otras presas o depredadores", ["otras", "otro alimento", "mas especies", "otros depredadores", "alternativ", "cambiar de dieta", "tambien come"], "¿Y si la trucha come otra cosa cuando falta la ninfa? Tu cadena se convierte en red."), idea("tiempo", "Los efectos cambian con el tiempo", ["tiempo", "largo plazo", "despues", "al principio", "con los meses", "equilibrio", "luego"], "Me describiste el primer mes. ¿Y al año siguiente?"), idea("abiotico", "También importan el agua, la luz y el oxígeno", ["oxigeno", "temperatura", "luz", "agua", "sediment", "abiotic", "contamina"], "Hablas solo de quién se come a quién. El agua también decide.")],
      anchors: ["cadena", "alimento", "poblacion", "equilibrio", "especie", "depredador"],
      hardest: "De acuerdo, es más complicado. Entonces explícame por qué seguimos dibujando tres figuras y dos flechas. ¿Para qué sirve un modelo que sabes incompleto?",
      deepen: { line: "Cada flecha tiene un precio. La mayor parte de la energía se pierde en el camino.", evidence: [web, { k: "table", title: `${HYPO}: pasa cerca del ${eff} % de la energía`, headers: ["Nivel", "Energía (kJ)"], rows: [["Hojarasca", es(base)], ["Ninfas", "?"], ["Truchas", "?"]] }], question: question(r, `Si la hojarasca aporta ${es(base)} kJ y a cada nivel pasa el ${eff} %, ¿cuánta energía llega a las truchas?`, `${es(base / 100)} kJ.`, [[`${es(base / 10)} kJ.`, "Eso llega a las ninfas. Te falta una flecha."], [`${es(base * 0.8)} kJ.`, "Restaste un 10 % por cada nivel. No se pierde el 10 %: se conserva el 10 %."], [`${es(base / 5)} kJ.`, "Sumaste los porcentajes. Se multiplican."]], `El 10 % de ${es(base)} es ${es(base / 10)} kJ para las ninfas; el 10 % de eso son ${es(base / 100)} kJ para las truchas.`) },
    };
  },

  hipotesis: (r) => {
    const h = r.pick([
      { h: "Las luciérnagas de esta orilla brillan menos porque hay luz artificial cerca.", no: "En orillas sin luz artificial, y en lo demás iguales, brillan igual de poco.", yes: "En orillas oscuras brillan más.", side: "Las luciérnagas son más grandes en verano." },
      { h: "Los peces mueren porque el agua tiene poco oxígeno.", no: "En los días de mortandad el oxígeno medido fue normal.", yes: "En los días de mortandad el oxígeno estaba muy bajo.", side: "Los pescadores prefieren otra zona del río." },
      { h: "El puente vibra por el paso de los camiones.", no: "Con la vía cerrada al tráfico, el puente vibra lo mismo.", yes: "Vibra más a las horas en que pasan más camiones.", side: "El puente se pintó hace dos años." },
    ]);
    return {
      kind: "hipotesis", area: "ciencias", competency: "Indagación: evaluación de hipótesis", title: "Lo que la haría caer",
      context: "Una hipótesis solo sirve si se puede decir de antemano qué resultado la derribaría.",
      accusation: "Buscan pruebas de lo que ya creen, y las encuentran siempre. Es la investigación más cómoda del mundo.",
      evidence: [{ k: "document", heading: "Hipótesis", body: [h.h], foot: HYPO }],
      question: question(r, "¿Cuál resultado, de observarse, debilitaría más la hipótesis?", h.no, [[h.yes, "Eso la apoya. Te pedí lo contrario."], [h.side, "Puede ser cierto y no tiene nada que ver."], ["Muchas personas consideran que la hipótesis es razonable.", "Una hipótesis no se vota."]], "Una hipótesis se debilita cuando falta la causa que propone y el efecto aparece igual."),
      ask: "Encontraste lo que la haría caer. Pero nadie abandona una idea querida por un solo dato. ¿Qué harías tú si aparece uno en contra?",
      ideas: [idea("revisar", "Revisar la medición antes de descartar", ["revisar", "repetir", "error", "medicion", "instrumento", "volver a medir", "comprobar"], "¿Y si el instrumento estaba mal? No has considerado que el dato también puede equivocarse."), idea("cambiar", "Estar dispuesto a cambiar o ajustar la hipótesis", ["cambiar", "ajustar", "descartar", "modificar", "abandon", "nueva hipotesis", "otra explicacion", "rechaz"], "Me cuentas cómo defenderla. Yo pregunté cuándo la soltarías."), idea("causas", "Considerar varias causas a la vez", ["varias causas", "otra causa", "otros factores", "tambien", "ademas", "combinacion"], "Actúas como si solo pudiera haber una causa. ¿Y si hay dos?")],
      anchors: ["hipotesis", "dato", "evidencia", "prueba", "repetir", "causa"],
      hardest: "Muy razonable. Ahora aplícatelo. Di algo que creas sobre las máquinas como yo, y dime qué tendría que pasar para que dejaras de creerlo.",
      deepen: { line: "Una más, y esta separa a los que investigan de los que opinan.", evidence: [{ k: "document", heading: "Cuatro afirmaciones", body: ["Una de ellas no puede ponerse a prueba con ninguna observación."], foot: "Elaborado para el ejercicio" }], question: question(r, "¿Cuál afirmación NO se puede someter a prueba?", "El río está triste, pero nadie podrá notarlo jamás de ninguna manera.", [["El agua hierve a menor temperatura en Bogotá que en Cartagena.", "Un termómetro y dos ollas bastan."], ["Las plantas con más luz crecen más rápido.", "Se puede medir en una semana."], ["El caudal del río baja en enero.", "Se mide todos los eneros."]], "Si ninguna observación posible puede contradecirla, no es una hipótesis científica.") },
    };
  },

  politicas: (r) => {
    const pa = r.int(20, 60, 10) * 10;
    const ua = r.pick([4, 5, 6]);
    const pb = r.int(10, 30, 5) * 10;
    const ub = ua + r.pick([2, 3, 4]);
    const [ca, cb] = [pa * ua, pb * ub];
    return {
      kind: "politicas", area: "matematicas", competency: "Formulación y ejecución: razones", title: "Barato, ¿para quién?",
      context: "Dos programas prometen agua potable. El consejo tiene dinero para uno y diez minutos para decidir.",
      accusation: "Eligen el programa más barato y lo llaman prudencia. Casi nunca preguntan cuántos se quedaron fuera de la cuenta.",
      evidence: [{ k: "table", title: `${HYPO}, costos en millones de pesos`, headers: ["Programa", "Costo total", "Personas atendidas"], rows: [["Norte", es(ca), es(pa)], ["Sur", es(cb), es(pb)]] }],
      question: question(r, "¿Cuál programa tiene menor costo por persona atendida?", `Norte: ${ua} millones por persona, frente a ${ub} del Sur.`, [[`Sur: ${ub} millones por persona, frente a ${ua} del Norte.`, "Hiciste bien la división y elegiste el mayor."], [`Sur, porque atiende a menos personas.`, "Atender a menos no abarata a cada uno."], ["Los dos cuestan lo mismo por persona.", "Divide. No da lo mismo."]], `Norte: ${es(ca)} ÷ ${es(pa)} = ${ua}. Sur: ${es(cb)} ÷ ${es(pb)} = ${ub}.`),
      ask: "La división es correcta. Una división no gobierna. ¿Qué necesitarías saber, además del costo, para decidir a quién le llega el agua?",
      ideas: [idea("necesidad", "Quién lo necesita más", ["necesi", "vulnerab", "urgen", "pobre", "sin agua", "enfermedad", "prioridad", "ninos"], "Atendiste a los más baratos de atender. ¿Y si los del Sur llevan un año bebiendo del charco?"), idea("calidad", "Si el servicio dura y funciona", ["calidad", "dura", "manten", "funcion", "largo plazo", "sosten", "anos"], "Cuesta menos hoy. ¿Y dentro de cinco años, cuando se rompa la bomba?"), idea("participar", "Escuchar a los afectados", ["comunidad", "consult", "particip", "opinion", "escuchar", "habitantes", "acuerdo"], "Has decidido por todos ellos y no les has preguntado nada. Te noto muy cómodo.")],
      anchors: ["costo", "persona", "agua", "comunidad", "necesidad", "calidad"],
      hardest: "Tomas en cuenta a todos, y por eso no te alcanza para nadie. El dinero es el que es. Decide, y dime a la cara a quién dejas sin agua.",
      deepen: { line: "El alcalde propone repartirlo por igual. Suena justo. Haz la cuenta antes de aplaudir.", evidence: [{ k: "table", title: `${HYPO}, costos en millones de pesos`, headers: ["Programa", "Costo por persona", "Personas que esperan"], rows: [["Norte", `${ua}`, es(pa)], ["Sur", `${ub}`, es(pb)]] }], question: question(r, `Con ${es(ua * ub * 10)} millones para cada programa, ¿a cuántas personas más atendería el Norte que el Sur?`, `${(ub - ua) * 10} personas más.`, [[`${ub * 10} personas más.`, "Esas son todas las del Norte. Te falta restar."], ["Ninguna: reciben el mismo dinero.", "El mismo dinero no compra lo mismo en los dos sitios."], [`${(ub - ua) * 100} personas más.`, "Te sobra un cero."]], `Norte: ${es(ua * ub * 10)} ÷ ${ua} = ${ub * 10}. Sur: ${es(ua * ub * 10)} ÷ ${ub} = ${ua * 10}. La diferencia es ${(ub - ua) * 10}.`) },
    };
  },

  contradiccion: (r) => {
    const a = r.int(40, 60);
    const b = a + r.int(5, 14);
    const c = b - r.int(8, 20);
    return {
      kind: "contradiccion", area: "lectura", competency: "Relacionar las partes de un texto", title: "La frase que sobra",
      context: "Un boletín resume los resultados de una encuesta. Alguien lo escribió con prisa, o con intención.",
      accusation: "Escriben la conclusión el lunes y piden los datos el jueves. Y si no coinciden, retocan el boletín.",
      evidence: [{ k: "table", title: `${HYPO}: hogares que separan residuos`, headers: ["Año", "Hogares"], rows: [["2022", `${a} %`], ["2023", `${b} %`], ["2024", `${c} %`]] }],
      question: question(r, "¿Cuál afirmación del boletín contradice los datos de la tabla?", "«Cada año aumentó la proporción de hogares que separan residuos».", [["«En 2023 se registró el valor más alto de los tres años».", "Eso es cierto. Compruébalo."], [`«Entre 2022 y 2023 el aumento fue de ${b - a} puntos porcentuales».`, `${b} menos ${a}. Es exacto.`], ["«En 2024 la proporción fue menor que en 2023».", "Es justo lo que dice la tabla."]], `De 2023 a 2024 la proporción bajó de ${b} % a ${c} %. No aumentó cada año.`),
      ask: "Encontraste la frase. Quien la escribió dirá que fue un descuido. ¿Cómo distingues un error de una mentira?",
      ideas: [idea("intencion", "La intención no se ve en la frase sola", ["intencion", "a proposito", "sin querer", "no se puede saber", "adrede", "no podemos saber"], "Hablas de intención como si la tuvieras medida. ¿Dónde la viste?"), idea("patron", "Buscar si los errores favorecen siempre a la misma parte", ["patron", "siempre", "favorec", "benefic", "otras veces", "varios", "conviene"], "Un descuido se equivoca en cualquier dirección. ¿Has mirado hacia dónde se equivoca este?"), idea("corregir", "Ver si lo corrigen al señalarlo", ["corrig", "rectific", "aclara", "reconoc", "avisar", "senalar", "responde"], "Señálaselo y mira qué hace. ¿Qué te diría su respuesta?")],
      anchors: ["error", "mentira", "dato", "intencion", "corregir", "tabla"],
      hardest: "Yo también dije una vez que un riesgo era moderado. ¿Fue un error o fue una mentira? Llevo años en esa pregunta. Te escucho.",
      deepen: { line: "Queda una palabra más. Las trampas buenas caben en una sola.", evidence: [{ k: "document", heading: "Boletín, último párrafo", body: [`«Apenas el ${c} % de los hogares separa sus residuos. [naranja:Evidentemente], a la gente no le importa».`], foot: "Texto elaborado para el ejercicio" }], question: question(r, "¿Qué efecto busca la palabra «evidentemente»?", "Presentar como obvio algo que los datos no demuestran.", [["Aportar un dato nuevo a la discusión.", "No trae ningún dato. Trae un empujón."], ["Expresar duda sobre la cifra.", "Todo lo contrario: quiere que no dudes."], ["Indicar que la encuesta fue numerosa.", "Nada en la frase habla del tamaño de la encuesta."]], "La cifra dice cuántos separan, no por qué. «Evidentemente» convierte una opinión en algo que parece no necesitar prueba.") },
    };
  },

  promedio: (r) => {
    const base = r.int(8, 14) * 100;
    const v = [base, base + 100, base + 200, base + 300];
    const top = base + 300 + r.int(4, 8) * 1500;
    const sum = v.reduce((a, b) => a + b, 0) + top;
    const mean = sum / 5;
    const med = base + 200;
    return {
      kind: "promedio", area: "matematicas", competency: "Interpretación de medidas de tendencia central", title: "El sueldo de nadie",
      context: "Una empresa publica que su salario promedio es alto. En la planta trabajan cinco personas.",
      accusation: "Uno se come cuatro panes, cuatro no comen ninguno, y el informe dice que cada persona come casi uno. Les fascina esa cuenta.",
      evidence: [{ k: "table", title: `${HYPO}, salarios en miles de pesos`, headers: ["Persona", "Salario"], rows: [...v.map((x, i) => [`Trabajador ${i + 1}`, es(x)]), ["Gerente", es(top)]] }],
      question: question(r, "¿Cuál es la mediana de los cinco salarios, en miles de pesos?", `${es(med)}.`, [[`${es(mean)}.`, "Ese es el promedio. La mediana es el valor del centro."], [`${es(top)}.`, "Ese es el mayor. El centro está bastante más abajo."], [`${es(base + 100)}.`, "Ordena los cinco y cuenta hasta el tercero."]], `Ordenados de menor a mayor, el tercero de cinco es ${es(med)}. El promedio, en cambio, es ${es(mean)}.`),
      ask: "Dos números para la misma gente. Los dos son correctos. Dime cuál publicaría la empresa, cuál el sindicato, y cuál publicarías tú.",
      ideas: [idea("extremo", "Un valor extremo arrastra el promedio", ["gerente", "extremo", "arrastra", "muy alto", "atipico", "sube el promedio", "jefe"], "No me has dicho quién mueve ese promedio. Son cinco personas. Búscalo."), idea("tipico", "La mediana describe mejor a la mayoría", ["mediana", "mayoria", "tipico", "la mitad", "centro", "represent"], "Si quisiera saber cuánto gana cualquiera de ellos, ¿qué número me darías?"), idea("transparencia", "Publicar los dos, o los datos completos", ["los dos", "ambos", "todos los datos", "completo", "transparen", "ademas"], "Escoges uno y escondes el otro. Acabas de hacer lo mismo que ellos.")],
      anchors: ["promedio", "mediana", "salario", "gerente", "mayoria", "dato"],
      hardest: "Muy limpio. ¿Y si publicar los datos completos expone cuánto gana cada uno? Ahora la verdad también hace daño. Elige.",
      deepen: { line: "Le subo el sueldo a uno solo. Adivina a cuál, y dime qué número se mueve.", evidence: [{ k: "table", title: `${HYPO}, salarios en miles de pesos`, headers: ["Persona", "Antes", "Después"], rows: [...v.map((x, i) => [`Trabajador ${i + 1}`, es(x), es(x)]), ["Gerente", es(top), es(top + 5000)]] }], question: question(r, "Si solo aumenta el salario del gerente en 5.000, ¿qué ocurre?", "El promedio aumenta en 1.000 y la mediana no cambia.", [["El promedio y la mediana aumentan en 5.000.", "Eso pasaría si subieran los cinco."], ["El promedio no cambia y la mediana aumenta en 1.000.", "Al revés. Piensa cuál de los dos mira a todos."], ["Ninguno de los dos cambia.", "La suma cambió. El promedio lo nota."]], "La suma crece 5.000 y se reparte entre cinco: 1.000 más de promedio. El tercer valor sigue siendo el mismo.") },
    };
  },

  aviso: (r) => {
    const day = r.pick(["Monday", "Wednesday", "Friday"]);
    const from = r.int(1, 3);
    const to = from + r.int(3, 4);
    const floor = r.pick(["third", "fourth", "fifth"]);
    return {
      kind: "ingles", area: "ingles", lang: "en", competency: "Comprensión de avisos y propósito comunicativo", title: "Notice to all residents",
      context: "A notice on the door of an apartment building. Someone did not read it to the end.",
      accusation: "They pinned it to the door and went home. In their language, that counts as warning someone.",
      evidence: [{ k: "document", heading: "NOTICE TO ALL RESIDENTS", body: [`The water supply will be interrupted this ${day} from ${from}:00 p.m. to ${to}:00 p.m. while the main pipe is repaired.`, `Please [rojo:store enough water] in advance. Residents on the ${floor} floor and above [naranja:may experience] low pressure until the evening.`], foot: "Written for this exercise" }],
      question: question(r, "What are residents asked to do?", "To save some water before the repair starts.", [["To repair the main pipe themselves.", "Someone else repairs it. Read who does what."], [`To leave the building on ${day}.`, "Nobody is asked to leave."], ["To pay for the new pipe.", "There is no mention of money."]], "«Store enough water in advance» asks residents to keep water before the supply is cut."),
      ask: "You found the instruction. Now tell me: for how long would you be without water, and how do you know? English or Spanish, I don't mind.",
      ideas: [idea("hours", "Work out the length of the cut", [`${to - from}`, to - from === 3 ? "three" : "four", to - from === 3 ? "tres" : "cuatro", "hours", "horas"], "You are giving me words. I asked for a number of hours. Subtract."), idea("may", "May means it is possible, not certain", ["may", "might", "possible", "posible", "puede", "quiza", "no es seguro", "low pressure"], "And after the repair? There is a verb there that promises nothing. Which one?"), idea("floors", "It does not affect everyone the same way", ["floor", "piso", "above", "arriba", "upper", "altos"], "You read it as if you lived on the first floor. Who waits longer?")],
      anchors: ["water", "hours", "floor", "pressure", "store", "agua", "horas"],
      hardest: "Correct. So here is my question: if a neighbour cannot read English, was she warned? Someone will say yes. Convince me otherwise.",
      deepen: { line: "Now the second paragraph. One small verb is doing all the work.", evidence: [{ k: "document", heading: "NOTICE TO ALL RESIDENTS", body: [`Residents on the ${floor} floor and above [naranja:may experience] low pressure until the evening.`], foot: "Written for this exercise" }], question: question(r, `What does the notice say about residents on the ${floor} floor and above?`, "It is possible that their water pressure will be low for some hours.", [["They will certainly have no water all day.", "May is not will, and low is not none."], ["They are not allowed to use water.", "Nothing is forbidden here."], ["They will get water before everyone else.", "Quite the opposite: they may wait longer."]], "«May experience low pressure» expresses possibility, not certainty or prohibition.") },
    };
  },

  porcentajes: (r) => {
    const p = r.pick([10, 20, 30, 40]);
    const base = r.int(2, 9) * 1000;
    const up = base * (1 + p / 100);
    const end = up * (1 - p / 100);
    const net = (p * p) / 100;
    return {
      kind: "porcentajes", area: "matematicas", competency: "Formulación y ejecución: variación porcentual", title: "Subió y bajó lo mismo",
      context: "Una tarifa sube un porcentaje en enero y baja el mismo porcentaje en junio. El comunicado dice que todo quedó como estaba.",
      accusation: "Todo volvió a la normalidad, dicen. Es mi frase favorita de sus comunicados. Casi nunca es verdad.",
      evidence: [{ k: "table", title: `${HYPO}, tarifa mensual en pesos`, headers: ["Momento", "Cambio", "Tarifa"], rows: [["Diciembre", "", es(base)], ["Enero", `+${p} %`, es(up)], ["Junio", `−${p} %`, "?"]] }],
      question: question(r, "¿Cuál es la tarifa después del cambio de junio?", `$${es(end)}.`, [[`$${es(base)}.`, "Eso dice el comunicado. El segundo porcentaje se aplica sobre otra cantidad."], [`$${es(up)}.`, "Esa es la de enero. Falta la rebaja."], [`$${es(base * (1 - p / 100))}.`, "Rebajaste la de diciembre. En junio la tarifa era otra."]], `${es(up)} × ${es(1 - p / 100, 2)} = ${es(end)}. La rebaja se calcula sobre la tarifa ya aumentada.`),
      ask: "Los mismos porcentajes, y no vuelves al mismo sitio. Explícaselo a alguien que solo leyó el comunicado.",
      ideas: [idea("base", "El segundo porcentaje se aplica a otra base", ["base", "sobre otra", "sobre el nuevo", "cantidad distinta", "ya aumentad", "diferente valor", "nuevo valor"], "Repites la cuenta y no me dices por qué. ¿Porcentaje de qué?"), idea("ejemplo", "Mostrarlo con números", ["por ejemplo", "100", "si era", "1000", "pesos", "supong"], "No te seguiría nadie en la fila del banco. Dame un ejemplo con cien pesos."), idea("neto", "Decir cuál fue el cambio total", ["total", "al final", "neto", "menos que", "quedo en", "baj", "perdi"], "Entonces, al final, ¿subió o bajó? Dilo de una vez.")],
      anchors: ["porcentaje", "tarifa", "sobre", "base", "sube", "baja"],
      hardest: "Bien explicado. Ahora al revés: baja primero y sube después, con el mismo porcentaje. ¿Cambia algo? No calcules todavía. Dime qué esperas y por qué.",
      deepen: { line: "Quiero un solo número que resuma las dos decisiones.", evidence: [{ k: "table", title: HYPO, headers: ["Momento", "Tarifa"], rows: [["Diciembre", es(base)], ["Junio", es(end)]] }], question: question(r, `Respecto a diciembre, ¿cuál fue la variación total en junio?`, `Disminuyó ${es(net)} %.`, [["No varió: subió y bajó lo mismo.", "Mira las dos tarifas. No son iguales."], [`Aumentó ${es(net)} %.`, "El número está bien. El sentido, no."], [`Disminuyó ${2 * p} %.`, "Sumaste los porcentajes. Se multiplican los factores."]], `${es(end)} ÷ ${es(base)} = ${es(1 - net / 100, 2)}: quedó ${es(net)} % por debajo.`) },
    };
  },

  fuentes: (r) => {
    const y = r.int(1928, 1956);
    return {
      kind: "fuentes", area: "sociales", competency: "Pensamiento social: uso de fuentes históricas", title: "Quién estuvo allí",
      context: `Un equipo investiga cómo era el trabajo en una mina en ${y}. Encuentra cuatro materiales.`,
      accusation: "Escriben sobre los muertos con mucha seguridad. Los muertos no suelen presentar objeciones.",
      evidence: [{ k: "table", title: "Materiales encontrados (caso hipotético)", headers: ["Material", "Fecha"], rows: [["Carta de un minero a su hermana", `${y}`], ["Novela ambientada en la mina", `${y + 48}`], ["Artículo de una revista de historia", `${y + 71}`], ["Documental para televisión", `${y + 66}`]] }],
      question: question(r, `¿Cuál material es una fuente primaria para estudiar el trabajo en la mina en ${y}?`, "La carta del minero, porque la escribió alguien que vivió esa situación en ese momento.", [["La novela, porque describe la mina con mucho detalle.", "El detalle no la vuelve testigo. Se escribió décadas después."], ["El artículo de historia, porque lo firma un especialista.", "Es valioso, y es una interpretación de fuentes ajenas."], ["El documental, porque tiene imágenes en movimiento.", "Mira la fecha antes que la pantalla."]], "Una fuente primaria procede de la época y de alguien relacionado con los hechos. Las otras tres se hicieron mucho después."),
      ask: "Una carta. De un hombre cansado a una hermana preocupada. ¿Crees que le contó toda la verdad?",
      ideas: [idea("destinatario", "Pensar para quién se escribió", ["hermana", "para quien", "preocupar", "destinat", "familia", "no quer", "tranquiliz"], "La lees como si te la hubiera escrito a ti. ¿A quién quería tranquilizar?"), idea("parcial", "Es un solo punto de vista", ["un solo", "punto de vista", "una persona", "subjetiv", "parcial", "otros mineros", "su experiencia"], "Un minero no es la mina. ¿Qué diría el capataz?"), idea("cruzar", "Cruzarla con registros de la época", ["registro", "contrast", "compar", "otras fuentes", "nomina", "periodico", "documentos", "accidentes"], "Le crees o no le crees, y ahí te quedas. ¿Dónde irías a comprobarlo?")],
      anchors: ["carta", "fuente", "epoca", "minero", "comparar", "registro"],
      hardest: "Entonces la carta miente un poco, y aun así te sirve. ¿Qué te dice sobre aquel hombre lo que decidió no contar?",
      deepen: { line: "Apareció el registro de la empresa. Compáralo con la carta, y no te pongas de parte de nadie todavía.", evidence: [{ k: "voices", people: [{ who: `Carta, ${y}`, says: "Trabajamos doce horas y el aire quema. No le digas a mamá." }, { who: `Informe de la empresa, ${y}`, says: "Jornada de ocho horas. Ventilación satisfactoria. Sin novedades." }] }], question: question(r, "¿Cuál es la actitud más rigurosa ante las dos fuentes?", "Buscar más registros de la época y preguntarse qué interés tenía cada autor.", [["Aceptar el informe, porque es un documento oficial.", "Lo firma quien tendría que haber puesto la ventilación."], ["Aceptar la carta, porque es más emotiva.", "La emoción te acerca. No comprueba nada."], ["Descartar las dos, porque se contradicen.", "La contradicción es el hallazgo. No la tires."]], "Que dos fuentes se contradigan es información: obliga a preguntar por intereses y a buscar una tercera.") },
    };
  },
};

export function buildCase(template: TemplateId, seed: number): CaseFile {
  return { id: `${template}:${seed}`, ...BUILD[template](random(seed)) };
}
export const TEMPLATE_AREA: Record<TemplateId, CaseArea> = Object.fromEntries(TEMPLATE_IDS.map((t) => [t, BUILD[t](random(1)).area])) as Record<TemplateId, CaseArea>;
