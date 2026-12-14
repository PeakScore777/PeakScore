const SAMPLE_REVIEWS = [
  { name: "Sofía R.", quote: "Tener los temas organizados me ayuda a saber por dónde empezar." },
  { name: "Mateo G.", quote: "Me gusta poder dedicar ratos cortos a practicar." },
  { name: "Valentina C.", quote: "La idea de estudiar por áreas se siente más clara." },
  { name: "Santiago M.", quote: "Un espacio para reunir mis ejercicios sería muy útil." },
  { name: "Isabella P.", quote: "Poder revisar mis avances me motiva a continuar." },
  { name: "Samuel T.", quote: "Me gustaría practicar sin sentir que todo es una carrera." },
  { name: "Mariana L.", quote: "Los simulacros pueden ayudarme a conocer el formato del examen." },
  { name: "Nicolás V.", quote: "Me gusta que el estudio tenga objetivos concretos." },
  { name: "Luciana B.", quote: "Quiero reforzar los temas que todavía me cuestan." },
  { name: "Daniela F.", quote: "Una rutina flexible encaja mejor con mis horarios." },
  { name: "Sebastián A.", quote: "Me parece útil tener distintas formas de aprender." },
  { name: "Gabriela H.", quote: "Tener claridad sobre mis prioridades hace la diferencia." },
  { name: "Emmanuel D.", quote: "Me gusta avanzar paso a paso y a mi ritmo." },
  { name: "Camila O.", quote: "Practicar con preguntas variadas puede ser una buena guía." },
  { name: "Juan P.", quote: "Quiero que estudiar sea parte de mi día, no una carga." },
  { name: "Antonella S.", quote: "Me interesa encontrar recursos para cada materia." },
  { name: "David N.", quote: "Poder elegir un área de enfoque me parece práctico." },
  { name: "Juliana E.", quote: "Una preparación organizada ayuda a aprovechar el tiempo." },
  { name: "Alejandro R.", quote: "Me gusta la idea de medir mi progreso con ejercicios." },
  { name: "Manuela G.", quote: "Quiero llegar al examen con más tranquilidad." },
  { name: "Tomás C.", quote: "Me sirve tener una meta que pueda revisar." },
  { name: "Salomé M.", quote: "Los contenidos por tema facilitan organizar el repaso." },
  { name: "Felipe P.", quote: "Me gustaría compartir una rutina de estudio en familia." },
  { name: "Sara T.", quote: "Acompañar el proceso de mi hijo sería más sencillo así." },
  { name: "Andrés L.", quote: "Quiero identificar qué áreas necesitan más atención." },
  { name: "Laura V.", quote: "Tener actividades listas puede ahorrar tiempo de preparación." },
  { name: "Martín B.", quote: "Me interesa adaptar los ejercicios al grupo." },
  { name: "Paula F.", quote: "Una vista del progreso ayudaría a orientar las clases." },
  { name: "Jerónimo A.", quote: "Quiero proponer prácticas distintas para mis estudiantes." },
  { name: "Elena H.", quote: "Me gusta la idea de organizar el trabajo por competencias." },
  { name: "Thiago D.", quote: "Estudiar diez minutos también puede ser un buen comienzo." },
  { name: "Renata O.", quote: "Prefiero los objetivos claros y alcanzables." },
  { name: "Miguel P.", quote: "Quiero practicar más antes de presentar el examen." },
  { name: "Victoria S.", quote: "Tener un punto de partida definido resulta útil." },
  { name: "Simón N.", quote: "Me interesa descubrir qué método de repaso funciona mejor." },
  { name: "Emilia E.", quote: "Poder volver a los temas difíciles es importante." },
  { name: "Gabriel R.", quote: "Me gustaría llevar un registro de mis sesiones." },
  { name: "Abril G.", quote: "La constancia se construye con pequeños hábitos." },
  { name: "Joaquín C.", quote: "Quiero organizar el estudio sin saturar mi agenda." },
  { name: "Catalina M.", quote: "Me llama la atención practicar con preguntas tipo examen." },
  { name: "Esteban P.", quote: "Tener una lista de prioridades me ayudaría bastante." },
  { name: "Mía T.", quote: "Quiero que cada sesión tenga un propósito." },
  { name: "Benjamín L.", quote: "Me gustaría repasar una materia diferente cada día." },
  { name: "Antonia V.", quote: "Un calendario de estudio puede ayudarme a mantener el ritmo." },
  { name: "Lucas B.", quote: "Quiero entender mejor cómo se plantean las preguntas." },
  { name: "Florencia F.", quote: "Me interesa evaluar qué tanto recuerdo cada tema." },
  { name: "Agustín A.", quote: "Separar los temas grandes en partes pequeñas ayuda." },
  { name: "Zoe H.", quote: "Me gusta tener opciones para estudiar de distintas maneras." },
  { name: "Bruno D.", quote: "Quiero estudiar con más orden y menos improvisación." },
  { name: "Clara O.", quote: "Poder revisar mis respuestas sería muy práctico." },
  { name: "Dylan P.", quote: "Me interesa preparar a mi grupo con actividades variadas." },
  { name: "Amanda S.", quote: "Una herramienta para detectar dudas sería útil en clase." },
  { name: "Ángel N.", quote: "Quiero que mis estudiantes practiquen con más frecuencia." },
  { name: "Regina E.", quote: "Tener una visión general del grupo facilita planear." },
  { name: "Máximo R.", quote: "Me gustaría dedicar más tiempo a explicar los temas difíciles." },
  { name: "Luna G.", quote: "Organizar simulacros por área puede mejorar la planificación." },
  { name: "Ian C.", quote: "Quiero preparar actividades que acompañen cada competencia." },
  { name: "Aitana M.", quote: "Me interesa que cada estudiante tenga objetivos claros." },
  { name: "Gael P.", quote: "Me gustaría combinar teoría, práctica y repaso." },
  { name: "Carolina T.", quote: "Quiero mantener una rutina que sí pueda cumplir." },
  { name: "Pablo L.", quote: "Me ayuda tener metas pequeñas para cada semana." },
  { name: "Olivia V.", quote: "Me gustaría estudiar con materiales reunidos en un solo lugar." },
  { name: "Kevin B.", quote: "Practicar con frecuencia puede darme más confianza." },
  { name: "Natalia F.", quote: "Quiero dedicar más atención a Lectura Crítica." },
  { name: "Cristóbal A.", quote: "Me interesa fortalecer mis bases de Matemáticas." },
  { name: "Alicia H.", quote: "Me gustaría repasar Ciencias Naturales con ejercicios." },
  { name: "Diego D.", quote: "Quiero organizar mejor mi preparación para Saber 11." },
  { name: "Eva O.", quote: "Me parece importante conocer mis puntos fuertes y débiles." },
  { name: "Axel P.", quote: "Poder elegir qué practicar primero me da claridad." },
  { name: "Amalia S.", quote: "Quiero que el repaso se adapte a mis tiempos." },
  { name: "Rafael N.", quote: "Me interesa probar diferentes tipos de preguntas." },
  { name: "Vera E.", quote: "Un plan sencillo puede ayudar a mantener la constancia." },
  { name: "Lorenzo R.", quote: "Me gustaría estudiar sin perder de vista mi objetivo." },
  { name: "Danna G.", quote: "Quiero que las sesiones sean concretas y útiles." },
  { name: "Iker C.", quote: "Me parece práctico tener un seguimiento de los temas." },
  { name: "Lía M.", quote: "Poder avanzar a mi propio ritmo es importante." },
  { name: "Matías P.", quote: "Quiero prepararme con tiempo y sin afanes." },
  { name: "Noa T.", quote: "Me interesa repasar los conceptos que suelen confundirme." },
  { name: "Emiliano L.", quote: "Tener recordatorios de mis objetivos puede ser motivador." },
  { name: "Ariadna V.", quote: "Me gustaría dedicar un momento fijo al estudio." },
  { name: "José B.", quote: "Quiero practicar antes de cada simulacro." },
  { name: "Miranda F.", quote: "Me parece útil comparar mis resultados a lo largo del tiempo." },
  { name: "Álvaro A.", quote: "Me gustaría tener una guía para ordenar mis repasos." },
  { name: "Celeste H.", quote: "Quiero reconocer qué temas ya domino." },
  { name: "Adrián D.", quote: "Me interesa reforzar lo que todavía no comprendo." },
  { name: "Elisa O.", quote: "Una práctica breve al día se siente posible." },
  { name: "Marco P.", quote: "Quiero mejorar mi organización para estudiar." },
  { name: "Bianca S.", quote: "Me gustaría tener ejercicios para después de cada clase." },
  { name: "Álex N.", quote: "Me interesa preparar mejor las evaluaciones de mi grupo." },
  { name: "Mónica E.", quote: "Quiero identificar dudas comunes entre mis estudiantes." },
  { name: "Eric R.", quote: "Una secuencia de actividades puede facilitar la enseñanza." },
  { name: "Irene G.", quote: "Me gustaría hacer seguimiento sin complicar la planeación." },
  { name: "Hugo C.", quote: "Quiero que mis estudiantes participen más en la práctica." },
  { name: "Pilar M.", quote: "Me interesa variar los ejercicios durante la semana." },
  { name: "Nerea P.", quote: "Tener objetivos por competencia puede orientar la clase." },
  { name: "Franco T.", quote: "Quiero dedicar tiempo a revisar los errores." },
  { name: "Carla L.", quote: "Me parece útil convertir los temas en pequeñas metas." },
  { name: "Emilio V.", quote: "Me gustaría tener una forma clara de empezar." },
  { name: "Alma B.", quote: "Quiero estudiar con calma y con un plan." },
  { name: "Julián F.", quote: "Me interesa construir hábitos que pueda sostener." },
  { name: "Inés A.", quote: "Poder elegir mi prioridad hace que el plan sea personal." },
  { name: "León H.", quote: "Me gustaría distribuir mejor el tiempo entre materias." },
  { name: "Maite D.", quote: "Quiero hacer del repaso una costumbre." },
  { name: "Nicolle O.", quote: "Me parece valioso aprender a mi propio ritmo." },
  { name: "Mario P.", quote: "Quiero que la preparación sea más ordenada." },
  { name: "Cecilia S.", quote: "Me interesa alternar práctica y explicación." },
  { name: "Fabián N.", quote: "Me gustaría revisar mi avance de forma periódica." },
  { name: "Rocío E.", quote: "Quiero mantener la motivación durante la preparación." },
  { name: "Damián R.", quote: "Me parece útil tener una meta visible." },
  { name: "Ayla G.", quote: "Quiero llegar mejor preparado a cada simulacro." }
] as const;

export default function SignupExampleReviews() {
  return (
    <section className="space-y-3" aria-label="Opiniones de ejemplo">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-[15px] font-extrabold text-white">Lo que inspira a seguir aprendiendo</h2>
        <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-zinc-500">Opiniones de ejemplo · nombres ficticios</span>
      </div>
      <p className="text-[11px] leading-4 text-zinc-500">
        Comentarios ilustrativos creados para mostrar este carrusel; no son reseñas de usuarios reales.
      </p>
      <div className="signupReviewsViewport">
        <div className="signupReviewsTrack">
          <div className="signupReviewsGroup">
            {SAMPLE_REVIEWS.map((review, index) => (
              <article className="signupReviewCard" key={review.name + index}>
                <span className="signupReviewMark" aria-hidden="true">“</span>
                <p className="signupReviewQuote">{review.quote}</p>
                <p className="signupReviewName">{review.name}</p>
              </article>
            ))}
          </div>
          <div className="signupReviewsGroup" aria-hidden="true">
            {SAMPLE_REVIEWS.map((review, index) => (
              <article className="signupReviewCard" key={review.name + "-duplicate-" + index}>
                <span className="signupReviewMark">“</span>
                <p className="signupReviewQuote">{review.quote}</p>
                <p className="signupReviewName">{review.name}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
