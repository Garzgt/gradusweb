import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <div className={`${styles.shimmer} ${styles.titleBlock}`} />
        <div className={`${styles.shimmer} ${styles.addButton}`} />
      </div>
      {[1, 2, 3].map((i) => (
        <div key={i} className={`${styles.shimmer} ${styles.termCard}`} />
      ))}
    </div>
  );
}
