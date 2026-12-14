import styles from "./TypewriterLoader.module.css";

export default function TypewriterLoader() {
  return (
    <div className={styles.container} aria-hidden="true">
      <div className={styles.typewriter}>
        <div className={styles.slide}>
          <i />
        </div>
        <div className={styles.paper} />
        <div className={styles.keyboard} />
      </div>
    </div>
  );
}
