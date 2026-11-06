"use client";

import { useEffect, useRef, useState } from "react";
import styles from "../page.module.css";
import { getDepartmentLogoSrc } from "../utils/versionUtils";

export default function VersionForm({
  mode,
  version,
  programs,
  terms,
  onCancel,
  onSubmit,
  submitting,
  formatSemesterLabel,
}) {
  const isEdit = mode === "edit";
  const formRef = useRef(null);

  const [fields, setFields] = useState(() => ({
    program_id: isEdit ? (version?.program_id ?? "") : (programs?.[0]?.id ?? ""),
    name: isEdit ? (version?.name ?? "") : "",
    effective_from_term_id: isEdit ? (version?.effective_from_term_id ?? "") : "",
    is_active: isEdit ? Boolean(version?.is_active) : true,
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    if (isEdit && version) {
      setFields({
        program_id: version.program_id,
        name: version.name,
        effective_from_term_id: version.effective_from_term_id ?? "",
        is_active: Boolean(version.is_active),
      });
    } else {
      setFields({
        program_id: programs?.[0]?.id ?? "",
        name: "",
        effective_from_term_id: "",
        is_active: true,
      });
    }
    setErrors({});
    setFormError("");
    setLogoError(false);
  }, [mode, version, programs, isEdit]);

  function setField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError("");
    if (key === "program_id") setLogoError(false);
  }

  function validate() {
    const nextErrors = {};
    if (!fields.program_id) nextErrors.program_id = "Program is required.";
    if (!String(fields.name ?? "").trim()) nextErrors.name = "Version name is required.";
    return nextErrors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) { setErrors(nextErrors); return; }

    const result = await onSubmit({
      program_id: fields.program_id,
      name: String(fields.name ?? "").trim(),
      effective_from_term_id: fields.effective_from_term_id || null,
      is_active: Boolean(fields.is_active),
    });

    if (!result?.success) {
      setFormError(result?.message || "Unable to save curriculum version.");
    }
  }

  const selectedProgram = (programs ?? []).find((p) => p.id === fields.program_id);
  const logoSrc = !logoError ? getDepartmentLogoSrc(selectedProgram?.code, selectedProgram?.logo_url) : null;
  const avatarLabel = selectedProgram?.code?.slice(0, 3) || "VER";
  const headerName = selectedProgram?.name || (isEdit ? "Version" : "New Version");

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanelV2}>

        {/* ── Header ── */}
        <div className={styles.formHeaderV2}>
          <div className={styles.formHeaderLeft}>
            <div className={styles.formAvatarLg}>
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt="logo"
                  className={styles.formAvatarImg}
                  onError={() => setLogoError(true)}
                />
              ) : (
                avatarLabel
              )}
            </div>
            <div>
              <p className={styles.formHeaderName}>{headerName}</p>
              <p className={styles.formHeaderSub}>
                {isEdit ? "Edit curriculum version" : "New curriculum version"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.formCloseBtn}
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className={styles.formBodyV2}>

          {/* ── Section: Version Details ── */}
          <div className={styles.formSectionV2}>
            <div className={styles.formSectionHeadV2}>
              <span className={styles.formSectionIconV2}><FileIcon /></span>
              <span>Version Details</span>
            </div>

            <div className={styles.formField} style={{ marginBottom: 12 }}>
              <label className={styles.formLabel}>
                Program <span className={styles.req}>*</span>
              </label>
              <select
                className={`${styles.inputV2} ${errors.program_id ? styles.inputError : ""}`}
                value={fields.program_id}
                onChange={(e) => setField("program_id", e.target.value)}
                disabled={submitting || (programs ?? []).length === 0}
              >
                {(programs ?? []).length === 0 && (
                  <option value="">No programs available</option>
                )}
                {(programs ?? []).map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.code} — {program.name}
                  </option>
                ))}
              </select>
              {errors.program_id && <span className={styles.fieldError}>{errors.program_id}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.formLabel}>
                Version Name <span className={styles.req}>*</span>
              </label>
              <input
                className={`${styles.inputV2} ${errors.name ? styles.inputError : ""}`}
                type="text"
                value={fields.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="e.g. Curriculum 2026"
                disabled={submitting}
                autoComplete="off"
              />
              {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
            </div>
          </div>

          {/* ── Section: Term & Status ── */}
          <div className={styles.formSectionV2}>
            <div className={styles.formSectionHeadV2}>
              <span className={styles.formSectionIconV2}><CalendarIcon /></span>
              <span>Term &amp; Status</span>
            </div>

            <div className={styles.formField} style={{ marginBottom: 12 }}>
              <label className={styles.formLabel}>
                Activation Term <span className={styles.opt}>optional</span>
              </label>
              <select
                className={styles.inputV2}
                value={fields.effective_from_term_id}
                onChange={(e) => setField("effective_from_term_id", e.target.value)}
                disabled={submitting}
              >
                <option value="">Start immediately (no linked term)</option>
                {(terms ?? []).map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.school_year} — {term.is_summer ? "Summer Term" : formatSemesterLabel(term.semester)}
                    {term.is_active ? " (Active)" : ""}
                  </option>
                ))}
              </select>
              <p className={styles.inlineHelp}>
                Leave blank if the version should be available right away.
              </p>
            </div>

            <div className={styles.statusRow}>
              <div>
                <p className={styles.statusLabel}>Active</p>
                <p className={styles.statusSub}>Version included in scheduling and subject sets</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={fields.is_active}
                className={`${styles.toggleSwitch} ${fields.is_active ? styles.toggleOn : styles.toggleOff}`}
                onClick={() => setField("is_active", !fields.is_active)}
                disabled={submitting}
              >
                <span className={styles.toggleThumb} />
              </button>
            </div>
          </div>

          {formError && (
            <div className={styles.formErrorBanner}>{formError}</div>
          )}

        </form>

        {/* ── Footer ── */}
        <div className={styles.formFooterV2}>
          <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button
            className={styles.btnSubmitV2}
            disabled={submitting}
            onClick={() => formRef.current?.requestSubmit()}
          >
            {submitting
              ? (isEdit ? "Saving…" : "Creating…")
              : (isEdit ? "Save Changes" : "Create Version")}
          </button>
        </div>

      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="M9 12h6" />
      <path d="M9 16h6" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}
