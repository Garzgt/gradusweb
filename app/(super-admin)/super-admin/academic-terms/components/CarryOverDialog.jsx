"use client";

import { useState } from "react";
import { SEMESTER_LABEL } from "../utils/termUtils";
import { carryOverTermAction } from "../actions/termActions";
import styles from "../page.module.css";

function termLabel(t) {
  return t.is_summer ? "Summer Term" : SEMESTER_LABEL[t.semester];
}

export default function CarryOverDialog({ targetTerm, allTerms, onCancel, onSuccess, onError }) {
  const [sourceTermId, setSourceTermId] = useState("");
  const [copyAvailability, setCopyAvailability] = useState(true);
  const [copyAssignments, setCopyAssignments] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const otherTerms = allTerms.filter(
    (t) =>
      t.id !== targetTerm.id &&
      t.semester === targetTerm.semester &&
      Boolean(t.is_summer) === Boolean(targetTerm.is_summer)
  );
  const canSubmit = sourceTermId && (copyAvailability || copyAssignments) && !submitting;

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const result = await carryOverTermAction({
        sourceTermId,
        targetTermId: targetTerm.id,
        availability: copyAvailability,
        assignments: copyAssignments,
      });
      if (result.success) {
        const { availability = 0, assignments = 0 } = result.results ?? {};
        onSuccess(
          `Carried over ${availability} availability slot(s) and ${assignments} subject assignment(s).`
        );
      } else {
        onError(result.message || "Carry-over failed.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <h3 className={styles.formTitle}>Carry Over Data</h3>
        <p className={styles.dialogBody}>
          Copy teacher data into{" "}
          <strong>
            {targetTerm.school_year} — {termLabel(targetTerm)}
          </strong>
          . Only {termLabel(targetTerm)} terms are listed as sources.
          Existing records will not be overwritten.
        </p>

        <div className={styles.formField} style={{ marginBottom: 16 }}>
          <label className={styles.formLabel}>Copy from term</label>
          <select
            className={styles.input}
            value={sourceTermId}
            onChange={(e) => setSourceTermId(e.target.value)}
          >
            <option value="">
              {otherTerms.length === 0 ? "No matching terms available" : "Select a term..."}
            </option>
            {otherTerms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.school_year} — {termLabel(t)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.carryOverOptions}>
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={copyAvailability}
              onChange={(e) => setCopyAvailability(e.target.checked)}
            />
            <div>
              <div className={styles.checkboxLabel}>Teacher Availability</div>
              <div className={styles.checkboxDesc}>Day and time slots for each teacher</div>
            </div>
          </label>
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={copyAssignments}
              onChange={(e) => setCopyAssignments(e.target.checked)}
            />
            <div>
              <div className={styles.checkboxLabel}>Subject Assignments</div>
              <div className={styles.checkboxDesc}>Which subjects each teacher is assigned to teach</div>
            </div>
          </label>
        </div>

        <div className={styles.formActions}>
          <button className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button className={styles.btnSubmit} onClick={handleSubmit} disabled={!canSubmit}>
            {submitting ? "Copying..." : "Carry Over"}
          </button>
        </div>
      </div>
    </div>
  );
}
