"use client";

import { useState } from "react";
import { createSectionAction, updateSectionAction } from "../actions/sectionActions";
import styles from "../page.module.css";

const SEMESTER_OPTIONS = [
  { value: 1, label: "1st Semester" },
  { value: 2, label: "2nd Semester" },
];

const YEAR_LEVEL_OPTIONS = [
  { value: 1, label: "1st Year" },
  { value: 2, label: "2nd Year" },
  { value: 3, label: "3rd Year" },
  { value: 4, label: "4th Year" },
];

const TERM_SEM_LABEL = { 1: "1st Sem", 2: "2nd Sem" };
const VALID_YEAR_LEVELS = [1, 2, 3, 4];
const VALID_SEMESTERS = [1, 2];

export default function SectionForm({
  section,
  programs,
  terms,
  curriculumVersions,
  onCancel,
  onSuccess,
  onError,
}) {
  const isEdit = !!section;

  const [fields, setFields] = useState({
    term_id: section?.term_id ?? "",
    program_id: section?.program_id ?? "",
    curriculum_version_id: section?.curriculum_version_id ?? "",
    section_code: section?.section_code ?? "",
    year_level: section?.year_level ?? "",
    semester: section?.semester ?? "",
    capacity: section?.capacity ?? 40,
    saturday_blocked: section?.saturday_blocked ?? false,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const filteredVersions = fields.program_id
    ? curriculumVersions.filter((cv) => cv.program_id === fields.program_id)
    : [];

  function set(key, value) {
    setFields((f) => {
      const next = { ...f, [key]: value };
      if (key === "program_id") {
        next.curriculum_version_id = "";
      }
      if (key === "year_level" && (value === 1 || value === "1")) {
        next.saturday_blocked = true;
      }
      return next;
    });
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate() {
    const errs = {};
    if (!fields.term_id) errs.term_id = "Term is required.";
    if (!fields.program_id) errs.program_id = "Program is required.";
    if (!fields.curriculum_version_id)
      errs.curriculum_version_id = "Curriculum version is required.";
    if (!fields.section_code.trim()) errs.section_code = "Section code is required.";
    else if (fields.section_code.trim().length > 50) errs.section_code = "Max 50 characters.";
    if (!fields.year_level) {
      errs.year_level = "Year level is required.";
    } else if (!VALID_YEAR_LEVELS.includes(Number(fields.year_level))) {
      errs.year_level = "Year level must be between 1 and 4.";
    }

    if (!fields.semester) {
      errs.semester = "Semester is required.";
    } else if (!VALID_SEMESTERS.includes(Number(fields.semester))) {
      errs.semester = "Semester must be 1 or 2.";
    }
    const cap = Number(fields.capacity);
    if (!fields.capacity || isNaN(cap) || cap < 1) errs.capacity = "Capacity must be at least 1.";
    else if (cap > 200) errs.capacity = "Capacity cannot exceed 200.";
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
    const payload = {
      term_id: fields.term_id,
      program_id: fields.program_id,
      curriculum_version_id: fields.curriculum_version_id,
      section_code: fields.section_code.trim().toUpperCase(),
      year_level: Number(fields.year_level),
      semester: Number(fields.semester),
      capacity: Number(fields.capacity),
      saturday_blocked: fields.saturday_blocked,
    };

    const result = isEdit
      ? await updateSectionAction(section.id, payload)
      : await createSectionAction(payload);

    setSubmitting(false);

    if (result.success) {
      onSuccess();
    } else {
      onError(result.message);
    }
  }

  const isYear1 = fields.year_level === 1 || fields.year_level === "1";

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <h2 className={styles.formTitle}>{isEdit ? "Edit Section" : "Create Section"}</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.formGrid}>
            {/* Academic Term */}
            <div className={styles.formFieldFull}>
              <label className={styles.formLabel}>Academic Term</label>
              <select
                className={`${styles.input} ${errors.term_id ? styles.inputError : ""}`}
                value={fields.term_id}
                onChange={(e) => set("term_id", e.target.value)}
                disabled={submitting || isEdit}
              >
                <option value="">Select term</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.school_year} — {TERM_SEM_LABEL[t.semester] ?? `Sem ${t.semester}`}
                    {t.is_active ? " (Active)" : ""}
                  </option>
                ))}
              </select>
              {errors.term_id && <span className={styles.fieldError}>{errors.term_id}</span>}
            </div>

            {/* Program */}
            <div className={styles.formField}>
              <label className={styles.formLabel}>Program</label>
              <select
                className={`${styles.input} ${errors.program_id ? styles.inputError : ""}`}
                value={fields.program_id}
                onChange={(e) => set("program_id", e.target.value)}
                disabled={submitting}
              >
                <option value="">Select program</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
              {errors.program_id && (
                <span className={styles.fieldError}>{errors.program_id}</span>
              )}
            </div>

            {/* Curriculum Version */}
            <div className={styles.formField}>
              <label className={styles.formLabel}>Curriculum Version</label>
              <select
                className={`${styles.input} ${
                  errors.curriculum_version_id ? styles.inputError : ""
                }`}
                value={fields.curriculum_version_id}
                onChange={(e) => set("curriculum_version_id", e.target.value)}
                disabled={submitting || !fields.program_id}
              >
                <option value="">
                  {fields.program_id ? "Select version" : "Select program first"}
                </option>
                {filteredVersions.map((cv) => (
                  <option key={cv.id} value={cv.id}>
                    {cv.name}
                  </option>
                ))}
              </select>
              {errors.curriculum_version_id && (
                <span className={styles.fieldError}>{errors.curriculum_version_id}</span>
              )}
            </div>

            {/* Section Code */}
            <div className={styles.formField}>
              <label className={styles.formLabel}>Section Code</label>
              <input
                className={`${styles.input} ${errors.section_code ? styles.inputError : ""}`}
                type="text"
                placeholder="e.g. BSIT-1A"
                value={fields.section_code}
                onChange={(e) => set("section_code", e.target.value)}
                disabled={submitting}
              />
              {errors.section_code && (
                <span className={styles.fieldError}>{errors.section_code}</span>
              )}
            </div>

            {/* Year Level */}
            <div className={styles.formField}>
              <label className={styles.formLabel}>Year Level</label>
              <select
                className={`${styles.input} ${errors.year_level ? styles.inputError : ""}`}
                value={fields.year_level}
                onChange={(e) => set("year_level", e.target.value)}
                disabled={submitting}
              >
                <option value="">Select year level</option>
                {YEAR_LEVEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {errors.year_level && (
                <span className={styles.fieldError}>{errors.year_level}</span>
              )}
            </div>

            {/* Semester */}
            <div className={styles.formField}>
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

            {/* Capacity */}
            <div className={styles.formField}>
              <label className={styles.formLabel}>Capacity</label>
              <input
                className={`${styles.input} ${errors.capacity ? styles.inputError : ""}`}
                type="number"
                min="1"
                max="200"
                placeholder="40"
                value={fields.capacity}
                onChange={(e) => set("capacity", e.target.value)}
                disabled={submitting}
              />
              {errors.capacity && (
                <span className={styles.fieldError}>{errors.capacity}</span>
              )}
            </div>

            {/* Saturday Blocking */}
            <div className={styles.formFieldFull}>
              <label className={styles.formLabel}>Saturday Blocking</label>
              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={fields.saturday_blocked}
                  onChange={(e) => set("saturday_blocked", e.target.checked)}
                  disabled={submitting}
                />
                <span className={styles.checkboxLabel}>
                  Block Saturday scheduling for this section
                </span>
              </label>
              {isYear1 && (
                <p className={styles.infoNote}>
                  Year 1 sections require Saturday blocking per scheduling policy.
                </p>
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
              {submitting
                ? isEdit
                  ? "Saving…"
                  : "Creating…"
                : isEdit
                ? "Save Changes"
                : "Create Section"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
