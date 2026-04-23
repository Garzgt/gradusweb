import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div className={styles.page}>
      <div className={`${styles.shimmer} ${styles.hero}`} />

      <div className={styles.grid}>
        {[1, 2, 3, 4].map((card) => (
          <div key={card} className={`${styles.shimmer} ${styles.card}`} />
        ))}
      </div>
    </div>
  );
}
