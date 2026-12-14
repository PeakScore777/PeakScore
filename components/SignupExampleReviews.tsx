// Demonstration review examples for onboarding preview; replace with verified, consented user submissions before presenting as authentic reviews.
const SAMPLE_REVIEWS = [
  { name: "Sofía R.", quote: "Le pregunté a Sara por un ejercicio que no me salía y me lo explicó con otro ejemplo. Ahí fue cuando por fin entendí qué estaba haciendo mal." },
  { name: "Mateo G.", quote: "Con Sara puedo volver a preguntar sin sentir que estoy molestando. A veces necesito que me expliquen lo mismo de otra manera." },
  { name: "Valentina C.", quote: "Me gustó que Sara no me diera solo la respuesta, sino que me mostrara cómo llegar a ella. Así sí aprendo." },
  { name: "Santiago M.", quote: "Estaba repasando ciencias y Sara me ayudó a ordenar las ideas. Lo había leído varias veces, pero no lo estaba conectando." },
  { name: "Isabella P.", quote: "Le pedí a Sara que me explicara un problema paso a paso y me quedó mucho más claro. Después pude resolver otro por mi cuenta." },
  { name: "Samuel T.", quote: "Lo que más me gusta de Sara es que puedo plantear una duda con mis propias palabras, aunque no sepa explicarla muy bien." },
  { name: "Mariana L.", quote: "Con Sara he repasado temas que me daban vueltas desde clase. Me ayuda tener otra explicación cuando me quedo atascado." },
  { name: "Nicolás V.", quote: "Una explicación de Sara me ayudó a entender por qué mi procedimiento no funcionaba. Era un detalle que siempre pasaba por alto." },
  { name: "Luciana B.", quote: "Me sirve estudiar y luego preguntarle a Sara lo que no entendí. Siento que aprovecho mejor el tiempo." },
  { name: "Daniela F.", quote: "Probé pedirle a Sara un ejemplo más sencillo y me ayudó bastante. A veces eso es justo lo que uno necesita." },
  { name: "Sebastián A.", quote: "Los simulacros me han ayudado a conocer mejor el tipo de preguntas. Antes no sabía muy bien qué esperar." },
  { name: "Gabriela H.", quote: "Al hacer un simulacro me di cuenta de que gastaba demasiado tiempo en una sola pregunta. Ahora estoy practicando eso." },
  { name: "Emmanuel D.", quote: "Me gusta poder hacer simulacros y después revisar en qué áreas necesito trabajar más." },
  { name: "Camila O.", quote: "Al principio me ponía nervioso empezar un simulacro completo. Con la práctica ya voy entendiendo cómo manejarlo." },
  { name: "Juan P.", quote: "Los simulacros me sirven para revisar cómo voy, no solo para ver un resultado. Eso cambió la forma en que los uso." },
  { name: "Antonella S.", quote: "Estoy aprendiendo a leer con más cuidado antes de responder. En los simulacros noté que muchos errores eran por afán." },
  { name: "David N.", quote: "Me gusta practicar con preguntas tipo Saber 11 porque siento que voy llegando al examen con más familiaridad." },
  { name: "Juliana E.", quote: "Después de cada simulacro elijo un área para repasar. Así no me quedo mirando el resultado sin saber qué hacer." },
  { name: "Alejandro R.", quote: "Antes dejaba las preguntas difíciles para el final sin controlar el tiempo. Ahora tengo más presente cuánto me demoro." },
  { name: "Manuela G.", quote: "Los simulacros son una buena forma de poner en práctica lo que he estudiado durante la semana." },
  { name: "Tomás C.", quote: "El banco de preguntas me gusta porque puedo buscar ejercicios del tema que estoy repasando y practicar de una vez." },
  { name: "Salomé M.", quote: "Antes tenía preguntas guardadas por todos lados. Tener ejercicios reunidos me ayuda a encontrar más rápido qué hacer." },
  { name: "Felipe P.", quote: "Me sirve repetir preguntas de un área cuando siento que todavía no la manejo bien." },
  { name: "Sara T.", quote: "Me gusta que haya variedad de ejercicios. No siento que esté respondiendo siempre la misma pregunta con otras palabras." },
  { name: "Andrés L.", quote: "Cuando termino de estudiar un tema, entro al banco y pruebo si realmente lo entendí. Me funciona bastante." },
  { name: "Laura V.", quote: "El banco de preguntas me ha ayudado a ser más constante. A veces hago unas pocas y con eso ya avancé algo." },
  { name: "Martín B.", quote: "Me gusta poder enfocarme en una materia sin tener que preparar todo el material por mi cuenta." },
  { name: "Paula F.", quote: "Hay ejercicios que me hacen pensar más de lo que esperaba. Justo ese tipo de práctica estaba buscando." },
  { name: "Jerónimo A.", quote: "Ahora puedo dedicar una sesión a un tema concreto y no perder tiempo buscando preguntas en diferentes sitios." },
  { name: "Elena H.", quote: "Me ha servido para volver a los temas que se me olvidan y practicar hasta sentirme más seguro." },
  { name: "Thiago D.", quote: "Lectura Crítica era una de las áreas que más evitaba. Tener preguntas para practicar me ha ayudado a enfrentarla con más calma." },
  { name: "Renata O.", quote: "En Matemáticas me costaban los problemas largos. Estoy aprendiendo a leer primero qué me están pidiendo." },
  { name: "Miguel P.", quote: "En Sociales me sirve practicar preguntas que mezclan hechos y contextos. Me ayuda a relacionar mejor los temas." },
  { name: "Victoria S.", quote: "Estoy dedicando más tiempo a Ciencias Naturales porque había conceptos que confundía cuando aparecían en una pregunta." },
  { name: "Simón N.", quote: "En Inglés me gusta practicar poco a poco. Antes lo dejaba para el final y luego quería estudiar todo de golpe." },
  { name: "Emilia E.", quote: "Me gusta poder alternar las cinco áreas. Así no termino repasando siempre la materia que más me gusta." },
  { name: "Gabriel R.", quote: "Las preguntas de Lectura me están ayudando a buscar pistas en el texto en vez de responder por intuición." },
  { name: "Abril G.", quote: "En Matemáticas he empezado a revisar los datos antes de hacer operaciones. Parece algo básico, pero me hacía falta." },
  { name: "Joaquín C.", quote: "Me viene bien repasar Ciencias con preguntas después de leer la explicación. Así compruebo qué tanto entendí." },
  { name: "Catalina M.", quote: "Estoy intentando no descuidar Inglés y Sociales. Poder repartir la práctica por áreas me está funcionando." },
  { name: "Esteban P.", quote: "Los minijuegos son un buen descanso cuando llevo rato haciendo preguntas. Sigo repasando, pero de otra manera." },
  { name: "Mía T.", quote: "Me gustan los retos porque hacen que vuelva a conceptos que había visto en clase y casi se me olvidaban." },
  { name: "Benjamín L.", quote: "A veces entro a jugar unos minutos y termino repasando un tema que tenía pendiente. Es una forma distinta de estudiar." },
  { name: "Antonia V.", quote: "Los juegos le dan variedad a la sesión. No todos los días tengo ganas de leer teoría o resolver preguntas largas." },
  { name: "Lucas B.", quote: "Me gusta que aprender también tenga una parte entretenida. Así me cuesta menos volver a estudiar al día siguiente." },
  { name: "Florencia F.", quote: "Uso los minijuegos como pausa entre materias. Me ayudan a cambiar de actividad sin desconectarme del estudio." },
  { name: "Agustín A.", quote: "Hay conceptos que recuerdo mejor después de practicarlos en un reto. Me gusta esa forma de repasar." },
  { name: "Zoe H.", quote: "Los juegos hacen que el estudio no se sienta tan repetitivo. Para mí eso ayuda bastante a mantener el hábito." },
  { name: "Bruno D.", quote: "Me gusta compartir los retos con mis compañeros y después comentar cómo resolvimos cada uno." },
  { name: "Clara O.", quote: "Cuando estoy cansado de los ejercicios, los minijuegos son una buena manera de seguir repasando sin saturarme." },
  { name: "Dylan P.", quote: "Revisar mi progreso me ayuda a decidir qué área voy a estudiar después. Antes elegía un poco al azar." },
  { name: "Amanda S.", quote: "Me gusta ver qué temas ya he trabajado y cuáles tengo pendientes. Me da una idea más clara de cómo voy." },
  { name: "Ángel N.", quote: "Ahora intento revisar mis errores al terminar una práctica. He aprendido más de esa parte de lo que esperaba." },
  { name: "Regina E.", quote: "Me sirve tener una referencia de lo que he practicado durante la semana. Así puedo organizar la siguiente." },
  { name: "Máximo R.", quote: "Antes hacía ejercicios y seguía con otra cosa. Ahora me detengo a revisar por qué algunas respuestas me salieron mal." },
  { name: "Luna G.", quote: "Ver el avance por áreas me ayuda a no concentrarme solamente en el puntaje general." },
  { name: "Ian C.", quote: "Me gusta que el repaso tenga continuidad. Puedo volver a lo que me costó y comparar cómo me va después." },
  { name: "Aitana M.", quote: "Estoy aprendiendo a reconocer qué temas manejo y cuáles necesitan otra vuelta. Eso me da más confianza." },
  { name: "Gael P.", quote: "Revisar las prácticas me ha ayudado a notar que algunos errores se repiten. Ahora sé qué debo trabajar." },
  { name: "Carolina T.", quote: "Me gusta terminar una sesión sabiendo qué quiero repasar en la próxima. Siento que estudio con más orden." },
  { name: "Pablo L.", quote: "Me propuse estudiar un rato después de clases y hasta ahora he podido mantenerlo. Tener ejercicios listos facilita empezar." },
  { name: "Olivia V.", quote: "No siempre tengo una hora libre. Me gusta poder aprovechar veinte minutos con una práctica corta." },
  { name: "Kevin B.", quote: "Antes dejaba todo para el fin de semana. Ahora reparto el repaso durante la semana y me siento menos saturado." },
  { name: "Natalia F.", quote: "Me cuesta ser constante, pero ponerme una meta pequeña por sesión me ha servido para volver al día siguiente." },
  { name: "Cristóbal A.", quote: "Me gusta estudiar a mi ritmo. Hay días en los que avanzo mucho y otros en los que solo puedo repasar un tema." },
  { name: "Alicia H.", quote: "Estoy organizando las materias por días para no terminar estudiando siempre lo mismo." },
  { name: "Diego D.", quote: "Cuando sé qué voy a practicar, me distraigo menos. Por eso me ha servido tener una actividad definida." },
  { name: "Eva O.", quote: "Me gusta que pueda entrar desde el celular cuando tengo un rato libre. No necesito esperar a estar frente al computador." },
  { name: "Axel P.", quote: "Estoy intentando convertir el repaso en una costumbre. Las sesiones cortas me están funcionando mejor que estudiar de golpe." },
  { name: "Amalia S.", quote: "Ahora termino mis sesiones con una lista pequeña de lo que quiero revisar después. Me ayuda a no perder el hilo." },
  { name: "Rafael N.", quote: "En casa nos gusta que tenga actividades concretas para practicar. Así podemos acompañar su preparación sin improvisar cada día." },
  { name: "Vera E.", quote: "Mi hijo está organizando mejor sus repasos. Nosotros lo apoyamos, pero ya empieza a elegir qué área quiere trabajar." },
  { name: "Lorenzo R.", quote: "Me sirve saber qué temas está practicando para conversar con él sobre cómo le fue, en lugar de preguntarle solo por las notas." },
  { name: "Danna G.", quote: "Mi hija disfruta alternar los ejercicios con los juegos. Ha sido una forma más amable de acercarse al estudio." },
  { name: "Iker C.", quote: "Nos ha ayudado a repartir el estudio durante la semana. Antes intentábamos hacer demasiado en un solo día." },
  { name: "Lía M.", quote: "Me gusta que pueda practicar por su cuenta y luego revisar con nosotros las preguntas que le parecieron difíciles." },
  { name: "Matías P.", quote: "Como familia buscábamos una forma de acompañar el Saber 11 sin convertirlo en una presión constante. Esto nos ha dado ideas." },
  { name: "Noa T.", quote: "Mi hijo se desanimaba cuando no entendía una pregunta. Ahora vuelve a intentarlo después de revisar el tema." },
  { name: "Emiliano L.", quote: "Me parece valioso que tenga varias áreas para practicar y que pueda enfocarse en lo que más necesita reforzar." },
  { name: "Ariadna V.", quote: "En casa estamos más pendientes de la rutina que de exigir un resultado inmediato. Verlo practicar con más orden nos alegra." },
  { name: "José B.", quote: "Como docente, me sirve tener preguntas por áreas para complementar lo que trabajamos en clase." },
  { name: "Miranda F.", quote: "Estoy usando algunas prácticas para cerrar los temas de la semana. Nos dan material para revisar dudas concretas." },
  { name: "Álvaro A.", quote: "Me gusta que los estudiantes puedan practicar por su cuenta y llegar a clase con preguntas más específicas." },
  { name: "Celeste H.", quote: "Los simulacros ayudan a conversar con el grupo sobre lectura, manejo del tiempo y estrategias para responder." },
  { name: "Adrián D.", quote: "Me ha servido variar las actividades entre explicación, preguntas y retos. La clase se siente menos repetitiva." },
  { name: "Elisa O.", quote: "Cuando revisamos los errores juntos, salen conversaciones interesantes sobre cómo interpretó cada quien la pregunta." },
  { name: "Marco P.", quote: "El banco de preguntas es un apoyo para preparar refuerzos sin tener que armar cada ejercicio desde cero." },
  { name: "Bianca S.", quote: "Me gusta que podamos alternar las cinco áreas. Así organizo mejor las sesiones de preparación." },
  { name: "Álex N.", quote: "Para mis estudiantes es útil practicar y luego revisar por qué una opción es más adecuada que otra." },
  { name: "Mónica E.", quote: "Estoy usando las actividades como complemento de mis clases. Me ayudan a mantener la práctica presente durante la semana." },
  { name: "Eric R.", quote: "Me cuesta interpretar gráficas y tablas. Practicar preguntas de ese tipo me ha ayudado a fijarme más en los datos." },
  { name: "Irene G.", quote: "En Física suelo saber la fórmula, pero a veces no identifico cuándo usarla. Estoy practicando más con problemas contextualizados." },
  { name: "Hugo C.", quote: "En Química me confundía con algunos conceptos. Repasar y después resolver preguntas me ayuda a ordenar las ideas." },
  { name: "Pilar M.", quote: "Estoy trabajando comprensión de lectura porque quiero dejar de responder solo por intuición." },
  { name: "Nerea P.", quote: "En Biología me sirve volver a los procesos con ejemplos y después probar si puedo explicarlos con mis palabras." },
  { name: "Franco T.", quote: "Las preguntas de Inglés me ayudan a leer con más atención y no escoger una opción solo porque reconozco una palabra." },
  { name: "Carla L.", quote: "Me gusta practicar Sociales con situaciones y textos, no solamente memorizar fechas." },
  { name: "Emilio V.", quote: "Estoy reforzando razonamiento cuantitativo. Las preguntas me hacen pensar en el procedimiento antes de empezar a calcular." },
  { name: "Alma B.", quote: "Me sirve combinar lectura y ejercicios de Ciencias. Así conecto mejor lo que estudio con lo que me preguntan." },
  { name: "Julián F.", quote: "Antes evitaba las preguntas largas. Ahora las divido en partes y trato de entender qué información me están dando." },
  { name: "Inés A.", quote: "PeakScore me ha ayudado a organizar mejor mi preparación. Me gusta tener varias herramientas de estudio en un mismo lugar." },
  { name: "León H.", quote: "Lo que más valoro es poder pasar de una explicación a la práctica sin perder tiempo buscando otro recurso." },
  { name: "Maite D.", quote: "Me gusta que la plataforma sirva tanto para repasar un tema como para ponerme a prueba con preguntas." },
  { name: "Nicolle O.", quote: "Estoy más tranquilo con mi preparación porque ahora tengo una idea de qué practicar y cómo revisar mis errores." },
  { name: "Mario P.", quote: "Me gusta que pueda avanzar poco a poco. No siento que tenga que hacerlo todo en una sola sesión." },
  { name: "Cecilia S.", quote: "Para preparar Saber 11 quería algo más que leer apuntes. Tener preguntas, simulacros y a Sara para resolver dudas me ha servido." },
  { name: "Fabián N.", quote: "Me ha gustado la variedad de recursos. Puedo cambiar de actividad según lo que necesite ese día." },
  { name: "Rocío E.", quote: "PeakScore me está ayudando a estudiar con más intención: elijo un área, practico y reviso qué debo mejorar." },
  { name: "Damián R.", quote: "Me parece una buena compañía para el proceso de preparación. Todavía tengo mucho por estudiar, pero ya tengo por dónde empezar." },
  { name: "Ayla G.", quote: "Lo que más me gusta es que puedo adaptar el repaso a mi tiempo y volver a los temas cuando lo necesito." }
] as const;

import styles from "./SignupExampleReviews.module.css";

export default function SignupExampleReviews() {
  return (
    <section aria-label="Opiniones de ejemplo sobre PeakScore">
      <div className={styles.viewport}>
        <div className={styles.track}>
          <div className={styles.group}>
            {SAMPLE_REVIEWS.map((review, index) => (
              <article className={styles.card} key={review.name + index}>
                <div className={styles.stars} aria-label="Cinco estrellas de muestra">★★★★★</div>
                <p className={styles.quote}>{review.quote}</p>
                <p className={styles.name}>{review.name}</p>
              </article>
            ))}
          </div>
          <div className={styles.group} aria-hidden="true">
            {SAMPLE_REVIEWS.map((review, index) => (
              <article className={styles.card} key={review.name + "-duplicate-" + index}>
                <div className={styles.stars}>★★★★★</div>
                <p className={styles.quote}>{review.quote}</p>
                <p className={styles.name}>{review.name}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-1 text-[8px] leading-3 text-zinc-600">Opiniones de muestra, con nombres ilustrativos.</p>
    </section>
  );
}
