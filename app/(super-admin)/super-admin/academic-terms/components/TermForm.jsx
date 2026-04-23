"use client";

import { useState } from "react";
import { createTermAction } from "../actions/termActions";
import styles from "../page.module.css";

const SEMESTER_OPTIONS = [
  { value: 1, label: "1st Semester" },
  { value: 2, label: "2nd Semester" },
];

export default function TermForm({ onCancel, onSuccess, onError }) {
  const [fields, setFields] = useState({
    school_year: "",
    semester: "",
    start_date: "",
    end_date: "",
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function set(key, value) {
    setFields((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate() {
    const errs = {};

    const yearPattern = /^\d{4}-\d{4}$/;
    if (!fields.school_year.trim()) {
      errs.school_year = "School year is required.";
    } else if (!yearPattern.test(fields.school_year.trim())) {
      errs.school_year = "Format must be YYYY-YYYY.";
    } else {
      const [y1, y2] = fields.school_year.split("-").map(Number);
      if (y2 !== y1 + 1) errs.school_year = "Second year must be first year + 1.";
    }

    if (!fields.semester) errs.semester = "Semester is required.";

    if (!fields.start_date) errs.start_date = "Start date is required.";
    if (!fields.end_date) errs.end_date = "End date is required.";

    if (fields.start_date && fields.end_date && fields.end_date <= fields.start_date) {
      errs.end_date = "End date must be after start date.";
    }

    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    const result = await createTermAction({
      school_year: fields.school_year.trim(),
      semester: Number(fields.semester),
      start_date: fields.start_date,
      end_date: fields.end_date,
    });
    setSubmitting(false);

    if (result.success) {
      onSuccess();
    } else {
      onError(result.message);
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <h2 className={styles.formTitle}>Create Academic Term</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <label className={styles.formLabel}>School Year</label>
              <input
                className={`${styles.input} ${errors.school_year ? styles.inputError : ""}`}
                type="text"
                placeholder="e.g. 2024-2025"
                value={fields.school_year}
                onChange={(e) => set("school_year", e.target.value)}
                disabled={submitting}
              />
              {errors.school_year && (
                <span className={styles.fieldError}>{errors.school_year}</span>
              )}
            </div>

            <div className={styles.formFieldFull}>
              <label className={styles.formLabel}>Semester</label>
              <select
                className={`${styles.input} ${errors.semester ? styles.inputError : ""}`}
                value={fields.semester}
                onChange={(e) => set("semester", e.target.value)}
                disabled={submitting}
              >
                <option value="">Select semester</option>
                {SEMESTER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {errors.semester && (
                <span className={styles.fieldError}>{errors.semester}</span>
              )}
            </div>

            <div className={styles.formField}>
              <label className={styles.formLabel}>Start Date</label>
              <input
                className={`${styles.input} ${errors.start_date ? styles.inputError : ""}`}
                type="date"
                value={fields.start_date}
                onChange={(e) => set("start_date", e.target.value)}
                disabled={submitting}
              />
              {errors.start_date && (
                <span className={styles.fieldError}>{errors.start_date}</span>
              )}
            </div>

            <div className={styles.formField}>
              <label className={styles.formLabel}>End Date</label>
              <input
                className={`${styles.input} ${errors.end_date ? styles.inputError : ""}`}
                type="date"
                value={fields.end_date}
                onChange={(e) => set("end_date", e.target.value)}
                disabled={submitting}
              />
              {errors.end_date && (
                <span className={styles.fieldError}>{errors.end_date}</span>
              )}
            </div>
          </div>

          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.btnCancel}
              onClick={onCancel}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className={styles.btnSubmit} disabled={submitting}>
              {submitting ? "Creating…" : "Create Term"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
