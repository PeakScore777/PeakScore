const SAMPLE_REVIEWS = [
  { name: "Sofía R.", quote: "Me pasa que abro los apuntes y no sé qué tema escoger. Tenerlos separados por áreas me ayudaría bastante." },
  { name: "Mateo G.", quote: "Yo estudio mejor cuando tengo algo concreto que terminar, aunque sea una actividad corta." },
  { name: "Valentina C.", quote: "Hay temas que entiendo en clase y a los dos días ya se me olvidaron. Necesito practicar más." },
  { name: "Santiago M.", quote: "Me gustaría saber en qué estoy fallando, no solo ver una nota al final." },
  { name: "Isabella P.", quote: "Cuando hago simulacros me quedo pegado leyendo las preguntas. Quiero acostumbrarme al formato." },
  { name: "Samuel T.", quote: "Entre el colegio y otras cosas a veces dejo el estudio para última hora. Necesito organizarme." },
  { name: "Mariana L.", quote: "Me sirve más estudiar un poquito todos los días que sentarme tres horas el domingo." },
  { name: "Nicolás V.", quote: "Quiero reforzar matemáticas, sobre todo los ejercicios donde toca interpretar el enunciado." },
  { name: "Luciana B.", quote: "En lectura entiendo el texto, pero termino dudando entre dos respuestas." },
  { name: "Daniela F.", quote: "Me gustaría tener preguntas parecidas a las del examen para practicar sin tanta presión." },
  { name: "Sebastián A.", quote: "A veces no sé si estoy mejorando o si solo estoy repitiendo lo que ya me sé." },
  { name: "Gabriela H.", quote: "Si puedo ver qué temas me faltan, me queda más fácil decidir qué repasar primero." },
  { name: "Emmanuel D.", quote: "Me cuesta mantener la rutina cuando no tengo una meta pequeña para esa semana." },
  { name: "Camila O.", quote: "Quiero llegar al simulacro sabiendo qué voy a practicar y cuánto tiempo tengo." },
  { name: "Juan P.", quote: "Me gustan los recursos que explican el tema y después me dejan intentarlo por mi cuenta." },
  { name: "Antonella S.", quote: "Hay materias que me gustan y otras que voy aplazando. Justo esas son las que debo trabajar." },
  { name: "David N.", quote: "Como mamá, a veces quiero ayudar, pero no sé qué tema está viendo ni cómo acompañarlo." },
  { name: "Juliana E.", quote: "Mi hijo se bloquea cuando ve muchas preguntas juntas. Empezar por partes puede servirle." },
  { name: "Alejandro R.", quote: "Me gustaría acompañar su proceso sin estar preguntándole cada rato si ya estudió." },
  { name: "Manuela G.", quote: "Lo que más necesito es entender qué está trabajando y cómo puedo apoyarlo en casa." },
  { name: "Tomás C.", quote: "En casa tenemos horarios distintos. Un plan que se pueda acomodar sería más realista." },
  { name: "Salomé M.", quote: "Quiero que mi hijo practique, pero también que tenga tiempo para descansar y hacer otras cosas." },
  { name: "Felipe P.", quote: "Me parece importante que no todo sea sacar un puntaje, sino entender dónde necesita apoyo." },
  { name: "Sara T.", quote: "A veces estudia bastante y aun así siente que no avanza. Revisar los errores puede ayudar." },
  { name: "Andrés L.", quote: "Me gustaría que pudiera repetir los ejercicios que le cuestan sin empezar todo desde cero." },
  { name: "Laura V.", quote: "Como docente, preparar actividades distintas para cada grupo toma tiempo. Tenerlas organizadas ayudaría." },
  { name: "Martín B.", quote: "En un mismo salón hay estudiantes que van a ritmos muy diferentes. Eso siempre es un reto." },
  { name: "Paula F.", quote: "Me interesa identificar qué competencias están más flojas antes de preparar el siguiente simulacro." },
  { name: "Jerónimo A.", quote: "Quiero que la práctica no se quede solo en responder preguntas, sino que también sirva para revisar por qué." },
  { name: "Elena H.", quote: "Hay grupos que necesitan reforzar lectura y otros interpretación de datos. Me gustaría separar ese trabajo." },
  { name: "Thiago D.", quote: "Me funciona planear por objetivos pequeños y revisar al final de la semana qué quedó pendiente." },
  { name: "Renata O.", quote: "Cuando un estudiante se equivoca, a veces lo importante es entender cómo llegó a esa respuesta." },
  { name: "Miguel P.", quote: "Quiero tener una forma sencilla de organizar materiales por tema y volver a ellos cuando los necesite." },
  { name: "Victoria S.", quote: "Me gustaría que los estudiantes puedan practicar por su cuenta y llegar a clase con preguntas." },
  { name: "Simón N.", quote: "No siempre tengo tiempo de armar un simulacro desde cero. Poder preparar uno por área sería práctico." },
  { name: "Emilia E.", quote: "Lo que más cuesta es sostener el ritmo después de las primeras semanas. Ahí es donde se necesita orden." },
  { name: "Gabriel R.", quote: "Me cuesta concentrarme si tengo veinte temas abiertos. Prefiero saber cuál sigue." },
  { name: "Abril G.", quote: "Yo soy de estudiar con ejemplos. Leer teoría sin practicar no me funciona mucho." },
  { name: "Joaquín C.", quote: "Quiero repasar ciencias porque hay conceptos que mezclo cuando las preguntas son largas." },
  { name: "Catalina M.", quote: "En inglés entiendo algunas cosas, pero cuando las opciones se parecen me confundo." },
  { name: "Esteban P.", quote: "Me gustaría practicar con tiempo, pero primero entender bien cómo resolver cada tipo de pregunta." },
  { name: "Mía T.", quote: "Hay días en los que solo puedo estudiar quince minutos. Igual quisiera que ese rato cuente." },
  { name: "Benjamín L.", quote: "Mi problema no es empezar, es volver al día siguiente. Necesito algo que me ayude a ser constante." },
  { name: "Antonia V.", quote: "Quiero organizar las materias durante la semana para no dejar siempre la misma para el final." },
  { name: "Lucas B.", quote: "Me gusta revisar las respuestas después de practicar. Ahí es cuando noto qué no entendí." },
  { name: "Florencia F.", quote: "Me vendría bien tener un lugar donde guardar los temas que quiero volver a estudiar." },
  { name: "Agustín A.", quote: "Estoy retomando la preparación y se siente raro empezar otra vez. Ir paso a paso me parece mejor." },
  { name: "Zoe H.", quote: "No tengo claro qué carrera elegir todavía, pero sí quiero mejorar mi preparación." },
  { name: "Bruno D.", quote: "Me gustaría estudiar sin sentir que tengo que hacerlo todo en una sola tarde." },
  { name: "Clara O.", quote: "Cuando una explicación es muy larga me desconecto. Prefiero ejemplos y luego ejercicios." },
  { name: "Dylan P.", quote: "Quiero acostumbrarme a leer las preguntas con calma y no responder por salir rápido." },
  { name: "Amanda S.", quote: "Me pasa que cambio respuestas por inseguridad. Practicar más puede ayudarme a confiar en mi razonamiento." },
  { name: "Ángel N.", quote: "En los simulacros pierdo tiempo en preguntas que no entiendo. Quiero aprender a administrar mejor el tiempo." },
  { name: "Regina E.", quote: "Sería útil separar lo que ya domino de lo que todavía tengo que repasar." },
  { name: "Máximo R.", quote: "Me gustaría tener una pequeña meta por sesión, así no estudio sin saber cuándo parar." },
  { name: "Luna G.", quote: "Para mi grupo sería bueno combinar preguntas individuales con actividades para discutir en clase." },
  { name: "Ian C.", quote: "Quiero revisar resultados por competencia y no quedarme solamente con el puntaje total." },
  { name: "Aitana M.", quote: "Hay estudiantes que no preguntan cuando tienen dudas. Las actividades de práctica pueden mostrar dónde se atascan." },
  { name: "Gael P.", quote: "Me gustaría preparar refuerzos cortos después de cada evaluación, según los errores más comunes." },
  { name: "Carolina T.", quote: "Una lista de temas pendientes me ayudaría a no improvisar tanto antes de los simulacros." },
  { name: "Pablo L.", quote: "Quiero que mis estudiantes entiendan por qué una opción es correcta y las otras no." },
  { name: "Olivia V.", quote: "Me cuesta encontrar tiempo para revisar todos los resultados de manera individual." },
  { name: "Kevin B.", quote: "Como papá, no quiero presionarla con el resultado. Quiero ayudarle a tener un plan que pueda cumplir." },
  { name: "Natalia F.", quote: "Mi hijo se motiva cuando ve que termina algo. Las metas cortas le pueden funcionar." },
  { name: "Cristóbal A.", quote: "Me gustaría saber qué materia está trabajando esta semana para poder preguntarle cómo le fue." },
  { name: "Alicia H.", quote: "En ocasiones quiere estudiar, pero no sabe qué abrir primero. Tener una guía sería útil." },
  { name: "Diego D.", quote: "Quiero apoyarlo sin hacerle las tareas. Que pueda practicar de forma independiente es importante." },
  { name: "Eva O.", quote: "Me interesa que tenga más confianza antes de presentar el examen, no que memorice todo a la carrera." },
  { name: "Axel P.", quote: "Tenemos poco tiempo entre semana. Una rutina corta y clara sería más fácil de mantener." },
  { name: "Amalia S.", quote: "Me gustaría que pudiera volver a los ejercicios que falló y entenderlos con calma." },
  { name: "Rafael N.", quote: "A veces las explicaciones de los temas no conectan con las preguntas del examen. Quiero practicar esa parte." },
  { name: "Vera E.", quote: "Quiero trabajar lectura crítica porque me cuesta identificar qué está preguntando el texto." },
  { name: "Lorenzo R.", quote: "En matemáticas sé hacer operaciones, pero los problemas escritos me cuestan más." },
  { name: "Danna G.", quote: "Me gustaría tener ejercicios de ciencias que mezclen conceptos y situaciones, no solo definiciones." },
  { name: "Iker C.", quote: "Cuando estudio con un objetivo claro me distraigo menos." },
  { name: "Lía M.", quote: "Quiero probar una rutina que no sea demasiado exigente desde el primer día." },
  { name: "Matías P.", quote: "Me ayuda mucho escribir los errores que cometo y revisarlos después." },
  { name: "Noa T.", quote: "Hay temas que tengo pendientes desde el año pasado. Necesito retomarlos sin afanarme." },
  { name: "Emiliano L.", quote: "Quiero hacer un simulacro completo cuando ya tenga más práctica por áreas." },
  { name: "Ariadna V.", quote: "Me cuesta decidir cuánto tiempo dedicarle a cada materia. Una referencia puede ayudar." },
  { name: "José B.", quote: "Me gustaría alternar días de práctica con días de repaso para no cansarme de lo mismo." },
  { name: "Miranda F.", quote: "Si una pregunta me sale mal, quiero saber qué concepto debería revisar." },
  { name: "Álvaro A.", quote: "Quiero organizar mejor mis apuntes y no tener todo regado entre cuadernos y archivos." },
  { name: "Celeste H.", quote: "Me gusta la idea de avanzar por temas, porque así puedo notar qué voy terminando." },
  { name: "Adrián D.", quote: "Me gustaría que estudiar desde el celular también fuera cómodo cuando no estoy en casa." },
  { name: "Elisa O.", quote: "Hay semanas en las que tengo más tiempo y otras en las que casi nada. Necesito flexibilidad." },
  { name: "Marco P.", quote: "Quiero practicar más preguntas de interpretación, que son las que más me hacen dudar." },
  { name: "Bianca S.", quote: "Me parece útil tener un registro para no repetir siempre los mismos ejercicios." },
  { name: "Álex N.", quote: "Como profesor, quiero detectar las dudas comunes y dedicarles un espacio en la siguiente clase." },
  { name: "Mónica E.", quote: "Me interesa que el grupo llegue al simulacro con práctica, no solo con teoría vista." },
  { name: "Eric R.", quote: "Quiero organizar las actividades por dificultad para que todos puedan comenzar y avanzar." },
  { name: "Irene G.", quote: "Me serviría tener una idea rápida de qué temas necesita reforzar cada estudiante." },
  { name: "Hugo C.", quote: "Hay estudiantes que saben el tema, pero se precipitan al responder. Practicar con calma importa." },
  { name: "Pilar M.", quote: "Me gustaría proponer ejercicios para hacer en clase y otros para dejar de repaso." },
  { name: "Nerea P.", quote: "Quiero tener claro qué vamos a trabajar antes de cada sesión con el grupo." },
  { name: "Franco T.", quote: "Me cuesta mantener todos los materiales actualizados. Tenerlos reunidos ayudaría." },
  { name: "Carla L.", quote: "Me gusta revisar el procedimiento, porque dos estudiantes pueden llegar al mismo error por razones distintas." },
  { name: "Emilio V.", quote: "Quiero preparar mejor a quienes presentan Saber 11 por segunda vez, sin asumir que todos necesitan lo mismo." },
  { name: "Alma B.", quote: "En casa intentamos hacer un horario, pero se nos olvida revisarlo. Algo sencillo sería mejor." },
  { name: "Julián F.", quote: "Mi hija aprende mucho cuando puede practicar después de una explicación corta." },
  { name: "Inés A.", quote: "Me gustaría que pudiera estudiar a su ritmo y que nosotros sepamos cómo acompañarla." },
  { name: "León H.", quote: "No quiero que el estudio se vuelva una discusión diaria. Un plan realista puede ayudar a todos." },
  { name: "Maite D.", quote: "Quiero que mi hijo identifique sus propios avances y también lo que le falta trabajar." },
  { name: "Nicolle O.", quote: "Me gustaría que las prácticas fueran variadas, porque hacer siempre lo mismo termina aburriendo." },
  { name: "Mario P.", quote: "Me sirve tener un lugar al que volver cuando olvido un procedimiento." },
  { name: "Cecilia S.", quote: "Quiero prepararme con tiempo, sin dejar todo para el último mes." },
  { name: "Fabián N.", quote: "Me gustaría medir mi avance con ejercicios, pero también entender los resultados." },
  { name: "Rocío E.", quote: "Cuando termino una sesión corta siento que puedo volver mañana. Eso me funciona mejor." },
  { name: "Damián R.", quote: "Necesito recuperar el hábito de estudiar. Hace rato no tengo una rutina fija." },
  { name: "Ayla G.", quote: "Quiero tener las cosas ordenadas para sentarme a estudiar y empezar de una vez." }
] as const;

import styles from "./SignupExampleReviews.module.css";

export default function SignupExampleReviews() {
  return (
    <section className="space-y-2" aria-label="Comentarios de muestra">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-extrabold text-white">Opiniones</h2>
        <span className="text-[9px] font-medium text-zinc-500">Contenido de muestra</span>
      </div>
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
    </section>
  );
}
