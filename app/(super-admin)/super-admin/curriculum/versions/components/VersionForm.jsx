"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import Image from "next/image";
import { useEffect, useState } from "react";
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
  const [fields, setFields] = useState({
    program_id: "",
    name: "",
    effective_from_term_id: "",
    is_active: true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [logoLoadError, setLogoLoadError] = useState(false);

  useEffect(() => {
    if (mode === "edit" && version) {
      setFields({
        program_id: version.program_id,
        name: version.name,
        effective_from_term_id: version.effective_from_term_id ?? "",
        is_active: Boolean(version.is_active),
      });
      setErrors({});
      setFormError("");
      setLogoLoadError(false);
      return;
    }

    setFields({
      program_id: programs?.[0]?.id ?? "",
      name: "",
      effective_from_term_id: "",
      is_active: true,
    });
    setErrors({});
    setFormError("");
    setLogoLoadError(false);
  }, [mode, version, programs]);

  function setField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError("");

    if (key === "program_id") {
      setLogoLoadError(false);
    }
  }

  function validate() {
    const nextErrors = {};

    if (!fields.program_id) {
      nextErrors.program_id = "Department is required.";
    }

    if (!String(fields.name ?? "").trim()) {
      nextErrors.name = "Version name is required.";
    }

    return nextErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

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

  const isCreate = mode === "create";
  const selectedProgram = (programs ?? []).find((item) => item.id === fields.program_id);
  const selectedProgramLogo = getDepartmentLogoSrc(selectedProgram?.code);

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <h2 className={styles.formTitle}>
          {isCreate ? "Create Curriculum Version" : "Update Curriculum Version"}
        </h2>

        <form className={styles.formBody} onSubmit={handleSubmit} noValidate>
          <div className={styles.formField}>
            <label className={styles.formLabel}>Department</label>
            <select
              className={`${styles.input} ${errors.program_id ? styles.inputError : ""}`}
              value={fields.program_id}
              onChange={(event) => setField("program_id", event.target.value)}
              disabled={submitting || (programs ?? []).length === 0}
            >
              {(programs ?? []).map((program) => (
                <option key={program.id} value={program.id}>
                  {program.code} - {program.name}
                </option>
              ))}
            </select>
            {errors.program_id && <span className={styles.fieldError}>{errors.program_id}</span>}

            {selectedProgram && (
              <div className={styles.departmentPreview}>
                <span className={styles.departmentLogoWrap}>
                  {selectedProgramLogo && !logoLoadError ? (
                    <Image
                      src={selectedProgramLogo}
                      alt={`${selectedProgram.name} logo`}
                      width={44}
                      height={44}
                      className={styles.departmentLogo}
                      onError={() => setLogoLoadError(true)}
                    />
                  ) : (
                    <span className={styles.departmentLogoFallback} aria-hidden="true">
                      {selectedProgram.code}
                    </span>
                  )}
                </span>

                <div className={styles.departmentPreviewBody}>
                  <span className={styles.departmentPreviewCode}>{selectedProgram.code}</span>
                  <span className={styles.departmentPreviewName}>{selectedProgram.name}</span>
                </div>
              </div>
            )}
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Version Name</label>
            <input
              className={`${styles.input} ${errors.name ? styles.inputError : ""}`}
              type="text"
              value={fields.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="e.g. Curriculum 2026"
              disabled={submitting}
              autoComplete="off"
            />
            {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Activation Term (Optional)</label>
            <select
              className={styles.input}
              value={fields.effective_from_term_id}
              onChange={(event) => setField("effective_from_term_id", event.target.value)}
              disabled={submitting}
            >
              <option value="">Start immediately (no linked term)</option>
              {(terms ?? []).map((term) => (
                <option key={term.id} value={term.id}>
                  {term.school_year} - {formatSemesterLabel(term.semester)}
                  {term.is_active ? " (Active)" : ""}
                </option>
              ))}
            </select>
            <span className={styles.formHint}>
              Leave this blank if the version should be available right away. You can link a
              specific academic term later.
            </span>
          </div>

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={fields.is_active}
              onChange={(event) => setField("is_active", event.target.checked)}
              disabled={submitting}
            />
            <span>Set version as active</span>
          </label>

          {formError && <span className={styles.fieldError}>{formError}</span>}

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
                ? "Saving..."
                : isCreate
                  ? "Create Version"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

