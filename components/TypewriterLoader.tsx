import styles from "./TypewriterLoader.module.css";

export default function TypewriterLoader() {
  return (
    <span className={styles.container} aria-hidden="true">
      <span className={styles.typewriter}>
        <span className={styles.slide}>
          <i />
        </span>
        <span className={styles.paper} />
        <span className={styles.keyboard} />
      </span>
    </span>
  );
}
