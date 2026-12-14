const PEAKSCORE_FEATURES = [
  {
    "title": "Simulacros Saber 11",
    "description": "Practica con sesiones tipo examen y gana familiaridad con sus preguntas."
  },
  {
    "title": "Banco de preguntas",
    "description": "Explora ejercicios por asignatura y vuelve a los temas que quieres reforzar."
  },
  {
    "title": "Las cinco áreas",
    "description": "Trabaja Matemáticas, Lectura Crítica, Sociales, Ciencias Naturales e Inglés."
  },
  {
    "title": "Tutor OmegaX",
    "description": "Aclara dudas y profundiza en los temas mientras estudias."
  },
  {
    "title": "Minijuegos educativos",
    "description": "Refuerza conceptos con retos que le dan variedad a tu práctica."
  },
  {
    "title": "Seguimiento del progreso",
    "description": "Revisa tu avance y reconoce qué áreas merecen más atención."
  },
  {
    "title": "Materiales de estudio",
    "description": "Ten tus recursos organizados para volver a ellos cuando los necesites."
  },
  {
    "title": "Practica a tu ritmo",
    "description": "Combina sesiones cortas de estudio con ejercicios y repasos."
  }
] as const;

import styles from "./SignupExampleReviews.module.css";

export default function SignupExampleReviews() {
  return (
    <section aria-label="Funciones de PeakScore">
      <div className={styles.viewport}>
        <div className={styles.track}>
          <div className={styles.group}>
            {PEAKSCORE_FEATURES.map((feature) => (
              <article className={styles.card} key={feature.title}>
                <h3 className={styles.title}>{feature.title}</h3>
                <p className={styles.description}>{feature.description}</p>
              </article>
            ))}
          </div>
          <div className={styles.group} aria-hidden="true">
            {PEAKSCORE_FEATURES.map((feature) => (
              <article className={styles.card} key={"duplicate-" + feature.title}>
                <h3 className={styles.title}>{feature.title}</h3>
                <p className={styles.description}>{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
