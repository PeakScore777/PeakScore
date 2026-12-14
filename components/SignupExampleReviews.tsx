const SAMPLE_REVIEWS = [
  { name: "Sofía R.", quote: "Abro los apuntes y a veces no sé ni por dónde empezar. Tener los temas separados me vendría de maravilla." },
  { name: "Mateo G.", quote: "Yo necesito practicar para que se me queden las cosas. Leer una vez y ya, conmigo no funciona." },
  { name: "Valentina C.", quote: "Me pasa mucho con lectura: entiendo el texto, pero al mirar las opciones empiezo a dudar." },
  { name: "Santiago M.", quote: "En matemáticas me enredo cuando el ejercicio viene escrito en un párrafo larguísimo." },
  { name: "Isabella P.", quote: "Quince minutos parecen poco, pero algo se adelanta cuando uno sabe qué va a hacer." },
  { name: "Samuel T.", quote: "Quiero dejar de estudiar solo cuando se acerca el examen. Después vienen los afanes." },
  { name: "Mariana L.", quote: "Me cuesta saber si una respuesta está mal por no entender el tema o por leer rápido." },
  { name: "Nicolás V.", quote: "Hay temas que en clase parecen fáciles y en una pregunta cambian por completo." },
  { name: "Luciana B.", quote: "Cuando hago un simulacro me quedo demasiado tiempo en las preguntas que no entiendo." },
  { name: "Daniela F.", quote: "Me gustaría tener más ejercicios para practicar justo lo que me salió mal." },
  { name: "Sebastián A.", quote: "La verdad, me distraigo fácil si no tengo una tarea concreta. Una meta pequeña me ayuda." },
  { name: "Gabriela H.", quote: "Me sirve mucho más que me expliquen con un ejemplo y luego me dejen intentarlo." },
  { name: "Emmanuel D.", quote: "Estoy intentando organizar las materias por días porque siempre termino dejando inglés para después." },
  { name: "Camila O.", quote: "Lo que más me cuesta es interpretar lo que pregunta el ejercicio, no tanto hacer las cuentas." },
  { name: "Juan P.", quote: "A veces estudio bastante y al final no sé qué avancé. Quiero llevar mejor ese control." },
  { name: "Antonella S.", quote: "Hay preguntas donde dos opciones parecen correctas. Quiero aprender a distinguir esos detalles." },
  { name: "David N.", quote: "Me gustaría llegar al simulacro con menos nervios y con más práctica encima." },
  { name: "Juliana E.", quote: "No tengo una rutina perfecta, pero sí quiero empezar por algo que pueda cumplir." },
  { name: "Alejandro R.", quote: "En casa queremos apoyar el estudio, pero a veces no sabemos qué tema toca reforzar." },
  { name: "Manuela G.", quote: "Nos cuesta encontrar un horario que funcione entre tareas, actividades y descanso." },
  { name: "Tomás C.", quote: "Cuando hay muchos temas pendientes, mi hijo no sabe cuál escoger primero. Una guía le ayudaría." },
  { name: "Salomé M.", quote: "Prefiero acompañar el proceso sin estar encima preguntando cada diez minutos si ya estudió." },
  { name: "Felipe P.", quote: "Me gustaría poder revisar qué está trabajando y conversar con él sobre eso." },
  { name: "Sara T.", quote: "Hay días en que tiene poco tiempo. Una actividad corta sería mejor que dejar el estudio para otro día." },
  { name: "Andrés L.", quote: "Lo importante es que entienda los temas, no que se aprenda las respuestas de memoria." },
  { name: "Laura V.", quote: "En las reuniones del colegio vemos resultados, pero luego cuesta saber qué hacer con ellos." },
  { name: "Martín B.", quote: "En un mismo grupo hay estudiantes que necesitan explicaciones muy distintas. Organizar eso toma tiempo." },
  { name: "Paula F.", quote: "Me gustaría preparar prácticas por competencia y no tener que armar todo desde cero cada vez." },
  { name: "Jerónimo A.", quote: "Cuando revisamos una respuesta, entender por qué se equivocó suele ser más útil que solo marcarla mal." },
  { name: "Elena H.", quote: "Necesito ver qué temas se repiten como dificultad en el grupo para planear el siguiente refuerzo." },
  { name: "Thiago D.", quote: "Hay estudiantes que conocen el contenido, pero se aceleran al responder. También hay que trabajar eso." },
  { name: "Renata O.", quote: "Me funciona dividir la preparación en objetivos semanales. Así es más fácil revisar qué quedó pendiente." },
  { name: "Miguel P.", quote: "Quisiera que la práctica no fuera siempre una lista de preguntas; variar las actividades ayuda." },
  { name: "Victoria S.", quote: "En lectura crítica nos falta trabajar cómo justificar una respuesta con lo que dice el texto." },
  { name: "Simón N.", quote: "En ciencias se confunden conceptos que por separado sí conocen. Hace falta conectarlos." },
  { name: "Emilia E.", quote: "Los problemas de matemáticas con mucho texto suelen ser los que más tiempo nos quitan." },
  { name: "Gabriel R.", quote: "Estoy retomando el estudio después de un tiempo y prefiero ir paso a paso." },
  { name: "Abril G.", quote: "No sé todavía qué carrera quiero, pero sí tengo claro que quiero prepararme mejor." },
  { name: "Joaquín C.", quote: "Me gustaría estudiar sin tener que pasar toda la tarde frente a los apuntes." },
  { name: "Catalina M.", quote: "Si una explicación se alarga demasiado, pierdo el hilo. Los ejemplos me ayudan a aterrizarla." },
  { name: "Esteban P.", quote: "Quiero aprender a manejar mejor el tiempo porque siempre llego corriendo al final del simulacro." },
  { name: "Mía T.", quote: "Me pasa que cambio una respuesta que estaba bien por puro nervio." },
  { name: "Benjamín L.", quote: "Cuando reviso los errores entiendo qué debo repasar. Ojalá hiciera esa revisión más seguido." },
  { name: "Antonia V.", quote: "No quiero llenar el día de tareas. Prefiero una rutina corta que sí pueda mantener." },
  { name: "Lucas B.", quote: "Hay materias que evito porque siento que voy atrasado. Justamente por eso necesito retomarlas." },
  { name: "Florencia F.", quote: "Me gustaría separar lo que ya manejo de lo que todavía me hace falta practicar." },
  { name: "Agustín A.", quote: "En inglés puedo leer algunas cosas, pero las preguntas con opciones parecidas me cuestan." },
  { name: "Zoe H.", quote: "Me pierdo cuando el texto tiene muchas ideas. Necesito practicar cómo encontrar la idea principal." },
  { name: "Bruno D.", quote: "Quiero trabajar más interpretación de gráficas. A veces entiendo los datos, pero no qué me piden concluir." },
  { name: "Clara O.", quote: "Los simulacros sirven, pero también necesito revisar con calma las preguntas que fallé." },
  { name: "Dylan P.", quote: "Me ayuda estudiar con un propósito claro: hoy repaso esto y mañana sigo con lo otro." },
  { name: "Amanda S.", quote: "Me cuesta volver a estudiar al día siguiente. Tener una lista corta de pendientes puede funcionar." },
  { name: "Ángel N.", quote: "En el grupo algunos terminan rápido y otros necesitan más tiempo. Quiero planear actividades para ambos ritmos." },
  { name: "Regina E.", quote: "Sería útil identificar qué errores son de concepto y cuáles vienen de leer la pregunta a la carrera." },
  { name: "Máximo R.", quote: "Me gustaría preparar un refuerzo después de cada evaluación, no esperar hasta el próximo periodo." },
  { name: "Luna G.", quote: "Quiero que mis estudiantes puedan explicar por qué escogieron una opción, incluso cuando se equivocan." },
  { name: "Ian C.", quote: "Organizar los materiales por tema me ahorraría tiempo al preparar las clases." },
  { name: "Aitana M.", quote: "Me interesa que los simulacros sirvan para tomar decisiones sobre qué enseñar después." },
  { name: "Gael P.", quote: "En casa hacemos horarios, pero no siempre los cumplimos. Necesitamos algo más realista." },
  { name: "Carolina T.", quote: "Mi hijo se desanima cuando ve muchos ejercicios juntos. Empezar con pocos puede ayudarle a tomar confianza." },
  { name: "Pablo L.", quote: "No quiero que estudiar se convierta en una pelea diaria. Buscamos una rutina que no lo agobie." },
  { name: "Olivia V.", quote: "Me gustaría saber qué tema está repasando esta semana para poder acompañarlo mejor." },
  { name: "Kevin B.", quote: "Cuando puede revisar sus errores por su cuenta, se siente más responsable de su proceso." },
  { name: "Natalia F.", quote: "Una preparación ordenada nos ayudaría a no dejar todo para las últimas semanas." },
  { name: "Cristóbal A.", quote: "Me interesa que practique, pero también que entienda qué está haciendo y por qué." },
  { name: "Alicia H.", quote: "Con tareas y otras actividades, entre semana queda poco tiempo. Hay que aprovecharlo bien." },
  { name: "Diego D.", quote: "Quiero reforzar comprensión de lectura porque a veces responde por intuición y no por evidencia." },
  { name: "Eva O.", quote: "En química mezclo algunas fórmulas cuando el problema cambia la forma de preguntar." },
  { name: "Axel P.", quote: "Me cuesta recordar fechas y procesos de sociales. Necesito repasarlos de forma más activa." },
  { name: "Amalia S.", quote: "En física entiendo la explicación, pero me cuesta reconocer qué fórmula usar en cada situación." },
  { name: "Rafael N.", quote: "Me gustaría practicar inglés un poco cada día, aunque sea con ejercicios cortos." },
  { name: "Vera E.", quote: "Cuando no entiendo una pregunta, me quedo dándole vueltas. Quiero aprender cuándo avanzar y volver después." },
  { name: "Lorenzo R.", quote: "Me gustaría tener un lugar donde guardar los temas que siempre se me olvidan." },
  { name: "Danna G.", quote: "Mi objetivo ahora es recuperar el hábito. El puntaje vendrá después, con práctica." },
  { name: "Iker C.", quote: "Hay semanas en las que puedo estudiar más y otras en las que no. Necesito poder ajustar el ritmo." },
  { name: "Lía M.", quote: "Me funciona alternar una explicación corta con varias preguntas del mismo tema." },
  { name: "Matías P.", quote: "Quiero hacer un simulacro completo cuando tenga más seguridad en cada área." },
  { name: "Noa T.", quote: "Me gustaría revisar mis resultados sin quedarme solamente con el número final." },
  { name: "Emiliano L.", quote: "Cuando una pregunta me sale mal, necesito saber qué parte del tema debería mirar otra vez." },
  { name: "Ariadna V.", quote: "Estoy buscando una forma de repartir el estudio para no dejar todas las materias para el domingo." },
  { name: "José B.", quote: "Me sirve tachar una tarea cuando la termino. Ver el avance me anima a seguir." },
  { name: "Miranda F.", quote: "En el salón aparecen dudas parecidas, pero no siempre las detectamos a tiempo." },
  { name: "Álvaro A.", quote: "Me gustaría tener actividades distintas para estudiantes que van empezando y para quienes ya dominan el tema." },
  { name: "Celeste H.", quote: "Preparar un refuerzo después de ver los resultados sería mucho más útil que repetir la misma guía." },
  { name: "Adrián D.", quote: "Quiero que mis estudiantes practiquen cómo justificar una respuesta, no solo escoger una letra." },
  { name: "Elisa O.", quote: "Lo difícil es mantener los materiales al día y encontrar rápido el ejercicio que necesito." },
  { name: "Marco P.", quote: "Me gustaría organizar las prácticas por tema para retomarlas cuando aparezca una dificultad." },
  { name: "Bianca S.", quote: "En algunas clases el problema no es el contenido, sino entender qué pide la pregunta." },
  { name: "Álex N.", quote: "Me interesa que cada estudiante tenga una meta alcanzable y sepa cuál es el siguiente paso." },
  { name: "Mónica E.", quote: "En casa intentamos estudiar juntos, pero a veces termino explicando de más. Quiero que gane autonomía." },
  { name: "Eric R.", quote: "No siempre sé cómo ayudar cuando mi hija dice que no entiende un tema. Tener una referencia sería útil." },
  { name: "Irene G.", quote: "Me gustaría que pudiera practicar a su ritmo y luego contarme qué fue lo más difícil." },
  { name: "Hugo C.", quote: "Cuando ve que termina una actividad, se anima a hacer otra. Las metas pequeñas le funcionan." },
  { name: "Pilar M.", quote: "Quiero acompañar sin comparar sus resultados con los de otros. Cada proceso lleva su tiempo." },
  { name: "Nerea P.", quote: "Nos hace falta una rutina que tenga en cuenta el colegio y también los momentos de descanso." },
  { name: "Franco T.", quote: "Me gustaría que repasara con preguntas y no solamente volviendo a leer el cuaderno." },
  { name: "Carla L.", quote: "Estoy preparando Saber 11 por segunda vez y quiero entender mejor en qué debo concentrarme." },
  { name: "Emilio V.", quote: "Esta vez quiero organizarme desde el principio, no esperar a que falte un mes." },
  { name: "Alma B.", quote: "Me cuestan sobre todo las preguntas que mezclan varios temas. Necesito acostumbrarme a ese formato." },
  { name: "Julián F.", quote: "Quiero estudiar con calma y medir el avance por lo que voy entendiendo." },
  { name: "Inés A.", quote: "Me pasa que guardo muchos recursos y luego no vuelvo a ellos. Necesito ordenarlos mejor." },
  { name: "León H.", quote: "Si hoy solo tengo veinte minutos, quisiera saber qué puedo aprovechar en ese rato." },
  { name: "Maite D.", quote: "Quiero dejar de saltar de una materia a otra sin terminar ninguna." },
  { name: "Nicolle O.", quote: "Los ejercicios que explican el error me sirven más que ver únicamente la respuesta correcta." },
  { name: "Mario P.", quote: "En sociales me cuesta conectar los hechos con sus causas. Quiero practicar ese tipo de preguntas." },
  { name: "Cecilia S.", quote: "Me gustaría trabajar razonamiento cuantitativo, especialmente cuando hay tablas y porcentajes." },
  { name: "Fabián N.", quote: "Quiero reforzar biología porque algunos procesos se me mezclan cuando aparecen en un contexto nuevo." },
  { name: "Rocío E.", quote: "En clase entiendo, pero cuando estudio solo no siempre sé si lo estoy haciendo bien." },
  { name: "Damián R.", quote: "Me gustaría tener una secuencia clara: repasar, practicar y después revisar qué falló." },
  { name: "Ayla G.", quote: "Mi grupo necesita más práctica de lectura, pero también ejercicios para argumentar las respuestas." }
] as const;

import styles from "./SignupExampleReviews.module.css";

export default function SignupExampleReviews() {
  return (
    <section className="space-y-1" aria-label="Comentarios ilustrativos de perfiles ficticios">
      <div className={styles.viewport}>
        <div className={styles.track}>
          <div className={styles.group}>
            {SAMPLE_REVIEWS.map((review, index) => (
              <article className={styles.card} key={review.name + index}>
                <span className={styles.mark} aria-hidden="true">“</span>
                <p className={styles.quote}>{review.quote}</p>
                <p className={styles.name}>{review.name}</p>
              </article>
            ))}
          </div>
          <div className={styles.group} aria-hidden="true">
            {SAMPLE_REVIEWS.map((review, index) => (
              <article className={styles.card} key={review.name + "-duplicate-" + index}>
                <span className={styles.mark}>“</span>
                <p className={styles.quote}>{review.quote}</p>
                <p className={styles.name}>{review.name}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
      <p className="text-[9px] leading-3 text-zinc-600">Comentarios ilustrativos con nombres ficticios; no son testimonios reales.</p>
    </section>
  );
}
