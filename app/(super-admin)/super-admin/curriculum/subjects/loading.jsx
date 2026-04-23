import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div className={styles.page}>
      <div className={`${styles.shimmer} ${styles.hero}`} />
      <div className={`${styles.shimmer} ${styles.filter}`} />

      <div className={styles.grid}>
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className={`${styles.shimmer} ${styles.card}`} />
        ))}
      </div>

      <div className={`${styles.shimmer} ${styles.footer}`} />
    </div>
  );
}