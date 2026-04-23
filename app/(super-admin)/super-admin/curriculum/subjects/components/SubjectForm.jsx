"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "../page.module.css";
import PrerequisiteSelector from "./PrerequisiteSelector";
import SubjectColorPicker from "./SubjectColorPicker";
import {
  DELIVERY_PATTERN_OPTIONS,
  SEMESTER_OPTIONS,
  SUBJECT_TYPE_OPTIONS,
  SUBJECT_TYPE_PRESETS,
  VENUE_TYPE_OPTIONS,
  YEAR_LEVEL_OPTIONS,
  normalizeHexColor,
} from "../utils/subjectUtils";

function getDefaultVersionId(versions) {
  const activeVersion = (versions ?? []).find((item) => item.is_active);
  return activeVersion?.id ?? versions?.[0]?.id ?? "";
}

function getInitialFields({ mode, subject, versions }) {
  if (mode === "edit" && subject) {
    return {
      curriculum_version_id: subject.curriculum_version_id,
      subject_code: subject.subject_code,
      title: subject.title,
      year_level: String(subject.year_level),
      semester: String(subject.semester),
      subject_type: subject.subject_type,
      delivery_pattern: subject.delivery_pattern,
      lec_units: String(subject.lec_units),
      lab_units: String(subject.lab_units),
      credit_units: String(subject.credit_units),
      required_venue_type: subject.required_venue_type ?? "",
      required_venue_subtype: subject.required_venue_subtype ?? "",
      color_hex: normalizeHexColor(subject.color_hex),
      is_active: Boolean(subject.is_active),
      prerequisite_ids: (subject.prerequisites ?? []).map((item) => item.id),
    };
  }

  return {
    curriculum_version_id: getDefaultVersionId(versions),
    subject_code: "",
    title: "",
    year_level: "1",
    semester: "1",
    subject_type: "lecture_lab",
    delivery_pattern: "split_lec_lab",
    lec_units: "2",
    lab_units: "1",
    credit_units: "3",
    required_venue_type: "",
    required_venue_subtype: "",
    color_hex: "#3B82F6",
    is_active: true,
    prerequisite_ids: [],
  };
}

export default function SubjectForm({
  mode,
  subject,
  programs,
  versions,
  prerequisiteCatalog,
  submitting,
  onCancel,
  onSubmit,
}) {
  const [fields, setFields] = useState(getInitialFields({ mode, subject, versions }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setFields(getInitialFields({ mode, subject, versions }));
    setErrors({});
    setFormError("");
  }, [mode, subject, versions]);

  const selectedVersion = useMemo(() => {
    return (versions ?? []).find((item) => item.id === fields.curriculum_version_id) ?? null;
  }, [versions, fields.curriculum_version_id]);

  const selectedProgram = useMemo(() => {
    if (!selectedVersion) return null;
    return (programs ?? []).find((item) => item.id === selectedVersion.program_id) ?? null;
  }, [programs, selectedVersion]);

  const typePreset = SUBJECT_TYPE_PRESETS[fields.subject_type] ?? null;
  const isTypePresetLocked = Boolean(typePreset);

  function setField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError("");
  }

  function handleTypeChange(value) {
    const preset = SUBJECT_TYPE_PRESETS[value];

    if (!preset) {
      setField("subject_type", value);
      return;
    }

    setFields((prev) => ({
      ...prev,
      subject_type: value,
      lec_units: String(preset.lec_units),
      lab_units: String(preset.lab_units),
      credit_units: String(preset.credit_units),
      delivery_pattern: preset.delivery_pattern,
    }));

    setErrors((prev) => ({
      ...prev,
      subject_type: undefined,
      lec_units: undefined,
      lab_units: undefined,
      credit_units: undefined,
      delivery_pattern: undefined,
    }));
  }

  function handleVersionChange(value) {
    setFields((prev) => {
      const allowedPrerequisiteIds = new Set(
        (prerequisiteCatalog ?? [])
          .filter((item) => item.curriculum_version_id === value)
          .map((item) => item.id)
      );

      const filteredPrerequisites = (prev.prerequisite_ids ?? []).filter((id) =>
        allowedPrerequisiteIds.has(id)
      );

      return {
        ...prev,
        curriculum_version_id: value,
        prerequisite_ids: filteredPrerequisites,
      };
    });

    setErrors((prev) => ({ ...prev, curriculum_version_id: undefined }));
    setFormError("");
  }

  function validate() {
    const nextErrors = {};

    if (!fields.curriculum_version_id) {
      nextErrors.curriculum_version_id = "Curriculum version is required.";
    }

    if (!String(fields.subject_code ?? "").trim()) {
      nextErrors.subject_code = "Subject code is required.";
    }

    if (!String(fields.title ?? "").trim()) {
      nextErrors.title = "Subject title is required.";
    }

    const yearLevel = Number.parseInt(fields.year_level, 10);
    if (!Number.isFinite(yearLevel) || yearLevel < 1 || yearLevel > 6) {
      nextErrors.year_level = "Year level must be between 1 and 6.";
    }

    const semester = Number.parseInt(fields.semester, 10);
    if (!Number.isFinite(semester) || ![1, 2, 3].includes(semester)) {
      nextErrors.semester = "Semester must be 1, 2, or 3.";
    }

    const lecUnits = Number(fields.lec_units);
    const labUnits = Number(fields.lab_units);
    const creditUnits = Number(fields.credit_units);

    if (!Number.isFinite(lecUnits) || lecUnits < 0) {
      nextErrors.lec_units = "Lecture units must be 0 or higher.";
    }

    if (!Number.isFinite(labUnits) || labUnits < 0) {
      nextErrors.lab_units = "Lab units must be 0 or higher.";
    }

    if (!Number.isFinite(creditUnits) || creditUnits <= 0) {
      nextErrors.credit_units = "Credit units must be greater than 0.";
    }

    const colorHex = normalizeHexColor(fields.color_hex);
    if (!/^#[0-9A-Fa-f]{6}$/.test(colorHex)) {
      nextErrors.color_hex = "Color must be a valid hex code like #3B82F6.";
    }

    return nextErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = {
      curriculum_version_id: fields.curriculum_version_id,
      subject_code: fields.subject_code,
      title: fields.title,
      year_level: Number.parseInt(fields.year_level, 10),
      semester: Number.parseInt(fields.semester, 10),
      subject_type: fields.subject_type,
      delivery_pattern: fields.delivery_pattern,
      lec_units: Number(fields.lec_units),
      lab_units: Number(fields.lab_units),
      credit_units: Number(fields.credit_units),
      required_venue_type: fields.required_venue_type || null,
      required_venue_subtype: fields.required_venue_subtype,
      color_hex: normalizeHexColor(fields.color_hex),
      is_active: Boolean(fields.is_active),
      prerequisite_ids: fields.prerequisite_ids,
    };

    const result = await onSubmit(payload);

    if (!result?.success) {
      setFormError(result?.message || "Failed to save subject.");
    }
  }

  const isCreate = mode === "create";

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <h2 className={styles.formTitle}>{isCreate ? "Create Subject" : "Update Subject"}</h2>

        <form className={styles.formBody} onSubmit={handleSubmit} noValidate>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <label className={styles.filterLabel}>Department</label>
              <input
                className={styles.input}
                value={selectedProgram ? `${selectedProgram.code} - ${selectedProgram.name}` : "No department"}
                disabled
              />
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Curriculum Version</label>
              <select
                className={`${styles.input} ${errors.curriculum_version_id ? styles.inputError : ""}`}
                value={fields.curriculum_version_id}
                onChange={(event) => handleVersionChange(event.target.value)}
                disabled={submitting || (versions ?? []).length === 0}
              >
                {(versions ?? []).map((version) => {
                  const program = (programs ?? []).find((item) => item.id === version.program_id);

                  return (
                    <option key={version.id} value={version.id}>
                      {(program?.code ?? "N/A")} - {version.name}
                    </option>
                  );
                })}
              </select>
              {errors.curriculum_version_id && (
                <span className={styles.fieldError}>{errors.curriculum_version_id}</span>
              )}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Subject Code</label>
              <input
                className={`${styles.input} ${errors.subject_code ? styles.inputError : ""}`}
                value={fields.subject_code}
                onChange={(event) => setField("subject_code", event.target.value.toUpperCase())}
                disabled={submitting}
                maxLength={32}
              />
              {errors.subject_code && <span className={styles.fieldError}>{errors.subject_code}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Subject Title</label>
              <input
                className={`${styles.input} ${errors.title ? styles.inputError : ""}`}
                value={fields.title}
                onChange={(event) => setField("title", event.target.value)}
                disabled={submitting}
              />
              {errors.title && <span className={styles.fieldError}>{errors.title}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Year Level</label>
              <select
                className={`${styles.input} ${errors.year_level ? styles.inputError : ""}`}
                value={fields.year_level}
                onChange={(event) => setField("year_level", event.target.value)}
                disabled={submitting}
              >
                {YEAR_LEVEL_OPTIONS.map((yearLevel) => (
                  <option key={yearLevel} value={yearLevel}>
                    Year {yearLevel}
                  </option>
                ))}
              </select>
              {errors.year_level && <span className={styles.fieldError}>{errors.year_level}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Semester</label>
              <select
                className={`${styles.input} ${errors.semester ? styles.inputError : ""}`}
                value={fields.semester}
                onChange={(event) => setField("semester", event.target.value)}
                disabled={submitting}
              >
                {SEMESTER_OPTIONS.map((semester) => (
                  <option key={semester.value} value={semester.value}>
                    {semester.label}
                  </option>
                ))}
              </select>
              {errors.semester && <span className={styles.fieldError}>{errors.semester}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Subject Type</label>
              <select
                className={styles.input}
                value={fields.subject_type}
                onChange={(event) => handleTypeChange(event.target.value)}
                disabled={submitting}
              >
                {SUBJECT_TYPE_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Delivery Pattern</label>
              <select
                className={`${styles.input} ${errors.delivery_pattern ? styles.inputError : ""}`}
                value={fields.delivery_pattern}
                onChange={(event) => setField("delivery_pattern", event.target.value)}
                disabled={submitting || isTypePresetLocked}
              >
                {DELIVERY_PATTERN_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              {isTypePresetLocked && (
                <span className={styles.helperText}>Automatically enforced by selected subject type.</span>
              )}
              {errors.delivery_pattern && (
                <span className={styles.fieldError}>{errors.delivery_pattern}</span>
              )}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Lecture Units</label>
              <input
                className={`${styles.input} ${errors.lec_units ? styles.inputError : ""}`}
                type="number"
                min="0"
                step="0.5"
                value={fields.lec_units}
                onChange={(event) => setField("lec_units", event.target.value)}
                disabled={submitting || isTypePresetLocked}
              />
              {errors.lec_units && <span className={styles.fieldError}>{errors.lec_units}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Lab Units</label>
              <input
                className={`${styles.input} ${errors.lab_units ? styles.inputError : ""}`}
                type="number"
                min="0"
                step="0.5"
                value={fields.lab_units}
                onChange={(event) => setField("lab_units", event.target.value)}
                disabled={submitting || isTypePresetLocked}
              />
              {errors.lab_units && <span className={styles.fieldError}>{errors.lab_units}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Credit Units</label>
              <input
                className={`${styles.input} ${errors.credit_units ? styles.inputError : ""}`}
                type="number"
                min="0"
                step="0.5"
                value={fields.credit_units}
                onChange={(event) => setField("credit_units", event.target.value)}
                disabled={submitting || isTypePresetLocked}
              />
              {errors.credit_units && <span className={styles.fieldError}>{errors.credit_units}</span>}
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Required Venue Type</label>
              <select
                className={styles.input}
                value={fields.required_venue_type}
                onChange={(event) => setField("required_venue_type", event.target.value)}
                disabled={submitting}
              >
                <option value="">No venue restriction</option>
                {VENUE_TYPE_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.formField}>
              <label className={styles.filterLabel}>Venue Subtype (Optional)</label>
              <input
                className={styles.input}
                value={fields.required_venue_subtype}
                onChange={(event) => setField("required_venue_subtype", event.target.value)}
                disabled={submitting}
                placeholder="e.g. Computer Lab"
              />
            </div>

            <div className={`${styles.formField} ${styles.formSpan2}`}>
              <label className={styles.filterLabel}>Subject Color</label>
              <SubjectColorPicker
                value={fields.color_hex}
                onChange={(value) => setField("color_hex", value)}
                disabled={submitting}
              />
              {errors.color_hex && <span className={styles.fieldError}>{errors.color_hex}</span>}
            </div>

            <div className={`${styles.formField} ${styles.formSpan2}`}>
              <label className={styles.filterLabel}>Prerequisites (Optional)</label>
              <PrerequisiteSelector
                options={prerequisiteCatalog}
                selectedIds={fields.prerequisite_ids}
                curriculumVersionId={fields.curriculum_version_id}
                excludedSubjectId={subject?.id}
                onChange={(nextIds) => setField("prerequisite_ids", nextIds)}
                disabled={submitting}
              />
            </div>

            <label className={`${styles.checkboxRow} ${styles.formSpan2}`}>
              <input
                type="checkbox"
                checked={fields.is_active}
                onChange={(event) => setField("is_active", event.target.checked)}
                disabled={submitting}
              />
              <span>Set subject as active</span>
            </label>
          </div>

          {formError && <div className={styles.fieldError}>{formError}</div>}

          <div className={styles.formActions}>
            <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={styles.btnSubmit} disabled={submitting}>
              {submitting
                ? "Saving..."
                : isCreate
                  ? "Create Subject"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

