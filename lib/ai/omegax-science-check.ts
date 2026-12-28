/**
 * Deterministic guard for well-known Saber 11 misconceptions. It runs on the
 * text OmegaX is about to say or write, never calls a model, and only catches
 * claims that are wrong for sure. The positive facts are in SCIENCE_FACTS,
 * which the prompt carries too, so the model is taught and checked by the
 * same list.
 */
const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const OMEGAX_SCIENCE_FACTS = [
  "Interfase (G1, S, G2): parte del ciclo celular, NO de la mitosis; en S se duplica el ADN.",
  "Mitosis: profase (cromosomas se condensan, se forma el huso), metafase (alineación en la placa metafásica), anafase (se separan las cromátidas hermanas), telofase (núcleos se reorganizan, cromosomas se descondensan).",
  "Citocinesis: división del citoplasma; es distinta de la división del núcleo. Animales: anillo contráctil y surco; vegetales: placa celular.",
  "Mitosis: dos células hijas genéticamente idénticas; en la anafase de la mitosis NO se separan homólogos (eso es la anafase I de la meiosis).",
  "Ciclo celular = interfase (G1, S, G2) + división: mitosis (reparte el núcleo: profase, metafase, anafase, telofase) y citocinesis (reparte el citoplasma). Las dos células hijas existen cuando termina la citocinesis.",
  "La citocinesis completa la separación del citoplasma y puede empezar durante la anafase tardía o la telofase, es decir, se solapa con el final de la mitosis.",
  "Ciclo celular = interfase + fase M; mitosis = división del núcleo (dos núcleos hijos con los cromosomas duplicados repartidos); citocinesis = separación del citoplasma. No son todas 'fases de la mitosis'.",
  "Envoltura nuclear: completa en la profase inicial; se fragmenta al final de la profase (prometafase), lo que deja a los microtúbulos del huso alcanzar los cromosomas y unirse a los cinetocoros.",
  "Cada cromosoma duplicado tiene dos cromátidas hermanas unidas por el centrómero; los cinetocoros son los puntos donde se unen las fibras del huso; en la anafase cada cromátida pasa a ser un cromosoma hijo.",
] as const;

const RULES: Array<{ test: RegExp; fix: string }> = [
  { test: /constitucion de 1886[^.]{0,40}(?:creo|establecio|consagro|incluyo)[^.]{0,20}tutela/, fix: "La tutela la creó la Constitución de 1991" },
  { test: /(?:arterias?|toda arteria)[^.]{0,20}siempre[^.]{0,20}(?:oxigenada|oxigeno)/, fix: "La arteria pulmonar lleva sangre pobre en oxígeno" },
  { test: /\bel nucleo (?:fabrica|sintetiza) (?:las )?proteinas/, fix: "Las proteínas se fabrican en los ribosomas" },
  { test: /(?:oxidarse|oxidacion) (?:es|consiste en) ganar electrones|(?:reducirse|reduccion) (?:es|consiste en) perder electrones/, fix: "Oxidarse es perder electrones; reducirse, ganarlos" },
  { test: /accion y (?:la )?reaccion se (?:anulan|cancelan)/, fix: "Actúan en cuerpos distintos: no se anulan" },
  { test: /la energia se (?:recicla|reutiliza) en (?:el|los) ecosistema/, fix: "La materia se recicla; la energía fluye y se disipa" },
  { test: /interfase[^.]{0,40}\b(?:primera|segunda|tercera|cuarta|una de las)\b[^.]{0,30}fases? de la mitosis|(?:cuatro|4) fases de la mitosis[^.]{0,40}interfase|mitosis (?:tiene|consta de|se divide en) (?:cinco|5) fases/, fix: "La interfase no es fase de la mitosis" },
  { test: /(?:en la )?anafase[^.]{0,60}se separan (?:los )?cromosomas homologos|(?:en la )?anafase[^.]{0,60}se separan (?:las )?cromatidas hermanas? en la meiosis i\b/, fix: "En la anafase mitótica se separan cromátidas hermanas" },
  { test: /(?:en la )?metafase[^.]{0,60}(?:se separan|se duplican)\b/, fix: "En la metafase los cromosomas se alinean" },
  { test: /(?:en la )?telofase[^.]{0,60}se condensan (?:los )?cromosomas/, fix: "En la telofase los cromosomas se descondensan" },
  { test: /(?:en la )?profase[^.]{0,60}se duplica (?:el )?adn/, fix: "El ADN se duplica en la fase S de la interfase" },
  { test: /citocinesis (?:es|forma parte d)e? ?(?:una )?(?:la )?(?:division|fase|parte) (?:de(?:l| la)? )?(?:division )?(?:del )?nucleo/, fix: "La citocinesis divide el citoplasma, no el núcleo" },
  { test: /(?:la )?mitosis (?:divide|separa|reparte) (?:todo )?(?:el )?citoplasma|(?:la )?mitosis (?:es|consiste en) (?:la )?(?:division|separacion) del citoplasma/, fix: "La mitosis reparte el núcleo; el citoplasma lo divide la citocinesis" },
  { test: /(?:en la )?anafase[^.]{0,60}(?:se duplican|se duplica) (?:los )?cromosomas|(?:en la )?anafase[^.]{0,40}(?:se )?(?:forma|forman) (?:el )?huso/, fix: "En la anafase las cromátidas ya duplicadas se separan; el ADN se duplicó en S" },
  { test: /(?:los )?cinetocoros?[^.]{0,40}(?:son|es) (?:los )?(?:centrosomas?|centriolos?)/, fix: "El cinetocoro es de los cromosomas, no del centrosoma" },
  { test: /envoltura nuclear[^.]{0,40}desaparece[^.]{0,30}(?:al comenzar|al empezar|al inicio|apenas|en cuanto|nada mas)[^.]{0,30}profase|(?:al comenzar|al empezar|al inicio de|apenas (?:empieza|comienza|arranca|inicia)) (?:la )?profase[^.]{0,50}(?:desaparece|se desintegra|se rompe)[^.]{0,20}(?:la )?(?:envoltura|membrana) nuclear|(?:al comenzar|al empezar|al inicio de|apenas (?:empieza|comienza|arranca|inicia)) (?:la )?profase[^.]{0,50}(?:envoltura|membrana) nuclear[^.]{0,30}(?:desaparece|se desintegra|se rompe)/, fix: "La envoltura nuclear se fragmenta al final de la profase (prometafase), no al empezar" },
  { test: /(?:citocinesis|interfase)[^.]{0,30}(?:es|son) (?:una|otra) (?:de las )?fases? de la mitosis/, fix: "Interfase y citocinesis no son fases de la mitosis" },
  { test: /(?:cromosomas|cromatidas)[^.]{0,60}(?:se rompen|se destruyen)[^.]{0,20}(?:y )?(?:la )?celula (?:muere|se muere)/, fix: "Una segregación errónea produce células con cromosomas de más o de menos, no una muerte segura" },
  { test: /mitocondria[^.]{0,40}(?:hace|realiza|produce) (?:la )?fotosintesis|cloroplasto[^.]{0,40}respiracion celular/, fix: "Orgánulo y proceso confundidos" },
  { test: /(?:la )?mitosis (?:produce|genera|forma) (?:celulas|gametos)[^.]{0,30}(?:diferentes|haploides|con la mitad)/, fix: "La mitosis produce células idénticas diploides" },
];

/** A short reason when the text states a known falsehood, otherwise null. */
export function omegaXScienceError(text: string): string | null {
  const value = plain(text);
  for (const rule of RULES) if (rule.test.test(value)) return rule.fix;
  return null;
}
