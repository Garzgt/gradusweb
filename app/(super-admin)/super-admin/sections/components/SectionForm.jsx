"use client";

import { useState } from "react";
import { createSectionAction, updateSectionAction } from "../actions/sectionActions";
import styles from "../page.module.css";

const YEAR_LEVEL_OPTIONS = [
  { value: 1, label: "1st" },
  { value: 2, label: "2nd" },
  { value: 3, label: "3rd" },
  { value: 4, label: "4th" },
];

const SEMESTER_OPTIONS = [
  { value: 1, label: "1st Sem" },
  { value: 2, label: "2nd Sem" },
];

const TERM_SEM_LABEL = { 1: "1st Sem", 2: "2nd Sem" };
const VALID_YEAR_LEVELS = [1, 2, 3, 4];
const VALID_SEMESTERS   = [1, 2];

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
    term_id:               section?.term_id               ?? terms.find((t) => t.is_active)?.id ?? "",
    program_id:            section?.program_id            ?? "",
    curriculum_version_id: section?.curriculum_version_id ?? "",
    section_code:          section?.section_code          ?? "",
    year_level:            section?.year_level            ?? "",
    semester:              section?.semester              ?? "",
    capacity:              section?.capacity              ?? 40,
    saturday_blocked:      section?.saturday_blocked      ?? false,
  });
  const [errors, setErrors]         = useState({});
  const [submitting, setSubmitting] = useState(false);

  const filteredVersions = fields.program_id
    ? curriculumVersions.filter((cv) => cv.program_id === fields.program_id)
    : [];

  function set(key, value) {
    setFields((f) => {
      const next = { ...f, [key]: value };
      if (key === "program_id") next.curriculum_version_id = "";
      if (key === "year_level" && (value === 1 || value === "1")) next.saturday_blocked = true;
      return next;
    });
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function stepCapacity(delta) {
    const next = Math.min(200, Math.max(1, Number(fields.capacity) + delta));
    set("capacity", next);
  }

  function validate() {
    const errs = {};
    if (!fields.term_id)               errs.term_id = "Term is required.";
    if (!fields.program_id)            errs.program_id = "Program is required.";
    if (!fields.curriculum_version_id) errs.curriculum_version_id = "Curriculum version is required.";
    if (!fields.section_code.trim())   errs.section_code = "Section code is required.";
    else if (fields.section_code.trim().length > 50) errs.section_code = "Max 50 characters.";
    if (!fields.year_level)
      errs.year_level = "Year level is required.";
    else if (!VALID_YEAR_LEVELS.includes(Number(fields.year_level)))
      errs.year_level = "Must be 1–4.";
    if (!fields.semester)
      errs.semester = "Semester is required.";
    else if (!VALID_SEMESTERS.includes(Number(fields.semester)))
      errs.semester = "Must be 1 or 2.";
    const cap = Number(fields.capacity);
    if (!fields.capacity || isNaN(cap) || cap < 1) errs.capacity = "At least 1.";
    else if (cap > 200) errs.capacity = "Max 200.";
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    const payload = {
      term_id:               fields.term_id,
      program_id:            fields.program_id,
      curriculum_version_id: fields.curriculum_version_id,
      section_code:          fields.section_code.trim().toUpperCase(),
      year_level:            Number(fields.year_level),
      semester:              Number(fields.semester),
      capacity:              Number(fields.capacity),
      saturday_blocked:      fields.saturday_blocked,
    };

    const result = isEdit
      ? await updateSectionAction(section.id, payload)
      : await createSectionAction(payload);

    setSubmitting(false);
    if (result.success) onSuccess();
    else onError(result.message);
  }

  const isYear1        = Number(fields.year_level) === 1;
  const codePreview    = fields.section_code.trim().toUpperCase() || "—";
  const selectedProgram = programs.find((p) => p.id === fields.program_id);
  const selectedTerm    = terms.find((t) => t.id === fields.term_id);

  return (
    <div className={styles.formOverlay}>
      <div className={styles.sfPanel}>

        {/* ── Header ── */}
        <div className={styles.sfHeader}>
          <div className={styles.sfHeaderLeft}>
            <div className={styles.sfHeaderIcon}>
              <GridIcon />
            </div>
            <div>
              <div className={styles.sfHeaderMeta}>
                {selectedProgram
                  ? <span className={styles.sfHeaderBadge}>{selectedProgram.code}</span>
                  : <span className={styles.sfHeaderBadgeDim}>Program</span>}
                {selectedTerm && (
                  <span className={styles.sfHeaderTerm}>
                    {selectedTerm.school_year} · {TERM_SEM_LABEL[selectedTerm.semester]}
                  </span>
                )}
              </div>
              <p className={styles.sfHeaderCode}>{codePreview}</p>
              <p className={styles.sfHeaderSub}>
                {isEdit ? "Edit section record" : "New section"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.sfCloseBtn}
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className={styles.sfBody}>

          {/* ── Academic Context ── */}
          <div className={styles.sfSection}>
            <div className={styles.sfSectionHead}>
              <span className={styles.sfSectionIcon}><CalendarIcon /></span>
              Academic Context
            </div>

            <div className={styles.formField} style={{ marginBottom: 12 }}>
              <label className={styles.formLabel}>
                Academic Term <span className={styles.sfReq}>*</span>
              </label>
              <select
                className={`${styles.sfInput} ${errors.term_id ? styles.inputError : ""} ${isEdit ? styles.sfInputLocked : ""}`}
                value={fields.term_id}
                onChange={(e) => set("term_id", e.target.value)}
                disabled={submitting || isEdit}
              >
                <option value="">Select term…</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.school_year} — {TERM_SEM_LABEL[t.semester] ?? `Sem ${t.semester}`}
                    {t.is_active ? "  ✦ Active" : ""}
                  </option>
                ))}
              </select>
              {isEdit && (
                <span className={styles.sfLockedNote}>
                  <LockIcon /> Term cannot be changed after creation.
                </span>
              )}
              {errors.term_id && <span className={styles.fieldError}>{errors.term_id}</span>}
            </div>

            <div className={styles.sfGrid2}>
              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  Program <span className={styles.sfReq}>*</span>
                </label>
                <select
                  className={`${styles.sfInput} ${errors.program_id ? styles.inputError : ""}`}
                  value={fields.program_id}
                  onChange={(e) => set("program_id", e.target.value)}
                  disabled={submitting}
                >
                  <option value="">Select program…</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                  ))}
                </select>
                {errors.program_id && <span className={styles.fieldError}>{errors.program_id}</span>}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  Curriculum Version <span className={styles.sfReq}>*</span>
                </label>
                <select
                  className={`${styles.sfInput} ${errors.curriculum_version_id ? styles.inputError : ""}`}
                  value={fields.curriculum_version_id}
                  onChange={(e) => set("curriculum_version_id", e.target.value)}
                  disabled={submitting || !fields.program_id}
                >
                  <option value="">
                    {fields.program_id ? "Select version…" : "Select program first"}
                  </option>
                  {filteredVersions.map((cv) => (
                    <option key={cv.id} value={cv.id}>{cv.name}</option>
                  ))}
                </select>
                {errors.curriculum_version_id && (
                  <span className={styles.fieldError}>{errors.curriculum_version_id}</span>
                )}
              </div>
            </div>
          </div>

          {/* ── Section Identity ── */}
          <div className={styles.sfSection}>
            <div className={styles.sfSectionHead}>
              <span className={styles.sfSectionIcon}><TagIcon /></span>
              Section Identity
            </div>

            <div className={styles.formField} style={{ marginBottom: 12 }}>
              <label className={styles.formLabel}>
                Section Code <span className={styles.sfReq}>*</span>
              </label>
              <input
                className={`${styles.sfInput} ${styles.sfInputMono} ${errors.section_code ? styles.inputError : ""}`}
                type="text"
                placeholder="e.g. BSIT-1A"
                value={fields.section_code}
                onChange={(e) => set("section_code", e.target.value)}
                disabled={submitting}
              />
              {errors.section_code && <span className={styles.fieldError}>{errors.section_code}</span>}
            </div>

            <div className={styles.sfGrid2}>
              {/* Year Level pills */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  Year Level <span className={styles.sfReq}>*</span>
                </label>
                <div className={styles.sfPillRow}>
                  {YEAR_LEVEL_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      className={`${styles.sfPill} ${Number(fields.year_level) === o.value ? styles.sfPillActive : ""}`}
                      onClick={() => set("year_level", o.value)}
                      disabled={submitting}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                {errors.year_level && <span className={styles.fieldError}>{errors.year_level}</span>}
              </div>

              {/* Semester pills */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  Semester <span className={styles.sfReq}>*</span>
                </label>
                <div className={styles.sfPillRow}>
                  {SEMESTER_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      className={`${styles.sfPill} ${Number(fields.semester) === o.value ? styles.sfPillActive : ""}`}
                      onClick={() => set("semester", o.value)}
                      disabled={submitting}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                {errors.semester && <span className={styles.fieldError}>{errors.semester}</span>}
              </div>
            </div>
          </div>

          {/* ── Settings ── */}
          <div className={styles.sfSection}>
            <div className={styles.sfSectionHead}>
              <span className={styles.sfSectionIcon}><SettingsIcon /></span>
              Settings
            </div>

            {/* Capacity stepper */}
            <div className={styles.sfCapacityRow}>
              <div>
                <p className={styles.sfCapacityLabel}>Student Capacity</p>
                <p className={styles.sfCapacitySub}>Max students allowed in this section (1–200)</p>
                {errors.capacity && <span className={styles.fieldError}>{errors.capacity}</span>}
              </div>
              <div className={styles.sfStepperControls}>
                <button
                  type="button"
                  className={styles.sfStepperBtn}
                  onClick={() => stepCapacity(-5)}
                  disabled={submitting || fields.capacity <= 1}
                >−5</button>
                <button
                  type="button"
                  className={styles.sfStepperBtn}
                  onClick={() => stepCapacity(-1)}
                  disabled={submitting || fields.capacity <= 1}
                >−</button>
                <span className={styles.sfStepperValue}>{fields.capacity}</span>
                <button
                  type="button"
                  className={styles.sfStepperBtn}
                  onClick={() => stepCapacity(1)}
                  disabled={submitting || fields.capacity >= 200}
                >+</button>
                <button
                  type="button"
                  className={styles.sfStepperBtn}
                  onClick={() => stepCapacity(5)}
                  disabled={submitting || fields.capacity >= 200}
                >+5</button>
              </div>
            </div>

            {/* Saturday block toggle */}
            <div className={styles.sfToggleRow}>
              <div>
                <p className={styles.sfToggleLabel}>
                  Block Saturday Scheduling
                  {isYear1 && <span className={styles.sfAutoTag}>Auto</span>}
                </p>
                <p className={styles.sfToggleSub}>
                  {isYear1
                    ? "Required for 1st year sections per scheduling policy."
                    : "Prevent this section from being scheduled on Saturdays."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={fields.saturday_blocked}
                className={`${styles.sfToggle} ${fields.saturday_blocked ? styles.sfToggleOn : styles.sfToggleOff}`}
                onClick={() => !isYear1 && set("saturday_blocked", !fields.saturday_blocked)}
                disabled={submitting || isYear1}
              >
                <span className={styles.sfToggleThumb} />
              </button>
            </div>
          </div>

          {/* ── Footer ── */}
          <div className={styles.sfFooter}>
            <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={styles.sfBtnSubmit} disabled={submitting}>
              {submitting
                ? (isEdit ? "Saving…" : "Creating…")
                : (isEdit ? "Save Changes" : "Create Section")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Icons ── */
function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
function GridIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}
function TagIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}
function SettingsIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: "inline", marginRight: 3 }}>
      <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}
