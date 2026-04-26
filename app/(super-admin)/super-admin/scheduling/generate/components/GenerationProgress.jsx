"use client";
import { useState, useEffect } from "react";
import styles from "../page.module.css";

export default function GenerationProgress({ job }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const base = job.started_at ? new Date(job.started_at).getTime() : Date.now();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - base) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [job.started_at]);

  const isPending = job.status === "pending";
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const elapsedStr = minutes > 0
    ? `${minutes}m ${String(seconds).padStart(2, "0")}s`
    : `${seconds}s`;

  return (
    <div className={styles.progressWrap}>
      <div className={`${styles.progressSpinnerRing} ${isPending ? styles.progressSpinnerRingPending : ""}`} />

      <span className={`${styles.progressStatusBadge} ${isPending ? styles.progressStatusBadgePending : ""}`}>
        {isPending ? "Queued" : "Running"}
      </span>

      <p className={styles.progressTitle}>
        {isPending ? "Waiting to start…" : "Generating schedule…"}
      </p>

      {!isPending && (
        <p className={styles.progressElapsed}>Running for {elapsedStr}</p>
      )}

      <div className={styles.progressDots}>
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
