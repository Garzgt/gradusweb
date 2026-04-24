"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "../page.module.css";
import PrerequisiteSelector from "./PrerequisiteSelector";
import SubjectColorPicker from "./SubjectColorPicker";
import {
  formatUnits,
  SEMESTER_OPTIONS,
  SUBJECT_TYPE_OPTIONS,
  SUBJECT_TYPE_PRESETS,
  VENUE_TYPE_OPTIONS,
  YEAR_LEVEL_OPTIONS,
  getDeliveryPatternOptionsForSubjectType,
  getVenueSubtypeOptionsForType,
  normalizeHexColor,
} from "../utils/subjectUtils";

const FORM_TYPE_PRESET_OVERRIDES = {
  pe: {
    lec_units: 2,
    lab_units: 0,
    credit_units: 2,
    delivery_pattern: "single_day",
    required_venue_type: "open_area",
    required_venue_subtype: "PE Area",
  },
  nstp: {
    lec_units: 0,
    lab_units: 0,
    credit_units: 3,
    delivery_pattern: "single_day",
    forceNoVenue: true,
  },
  ojt: {
    delivery_pattern: "single_day",
    required_venue_type: "off_campus",
    required_venue_subtype: "External",
  },
};

const REMOVED_SUBJECT_TYPE_VALUES = new Set(["practicum", "internship", "field_study"]);

const AUTO_UNIT_PRESETS_BY_SUBJECT_TYPE = {
  lecture_only: {
    lec_units: 3,
    lab_units: 0,
  },
  lecture_lab: {
    lec_units: 2,
    lab_units: 1,
  },
};

function getFormTypePreset(subjectType) {
  return FORM_TYPE_PRESET_OVERRIDES[subjectType] ?? SUBJECT_TYPE_PRESETS[subjectType] ?? null;
}

function toUnitInputValue(value) {
  return formatUnits(value);
}

function coerceOptionValue(value, validValues, fallback) {
  const parsed = Number.parseInt(String(value ?? "").trim(), 10);
  if (Number.isFinite(parsed) && validValues.includes(parsed)) {
    return String(parsed);
  }

  return fallback;
}

function getInitialFields({ mode, subject, createDefaults, versions }) {
  if (mode === "edit" && subject) {
    const formPreset = getFormTypePreset(subject.subject_type);
    const safeYearLevel = coerceOptionValue(subject.year_level, YEAR_LEVEL_OPTIONS, "1");
    const safeSemester = coerceOptionValue(
      subject.semester,
      SEMESTER_OPTIONS.map((item) => item.value),
      "1"
    );
    const fallbackDeliveryPattern = getDeliveryPatternOptionsForSubjectType(
      subject.subject_type
    )?.[0]?.value;
    const safeDeliveryPattern = getDeliveryPatternOptionsForSubjectType(
      subject.subject_type
    ).some((item) => item.value === subject.delivery_pattern)
      ? subject.delivery_pattern
      : fallbackDeliveryPattern || "split_lec_lab";

    const safeVenueType = VENUE_TYPE_OPTIONS.some((item) => item.value === subject.required_venue_type)
      ? subject.required_venue_type
      : "";
    const effectiveVenueType = formPreset?.forceNoVenue
      ? ""
      : (formPreset?.required_venue_type ?? safeVenueType);
    const venueSubtypeOptions = getVenueSubtypeOptionsForType(effectiveVenueType);
    const safeVenueSubtype = formPreset?.forceNoVenue
      ? ""
      : (formPreset?.required_venue_subtype ??
        (effectiveVenueType
          ? venueSubtypeOptions.some((item) => item.value === subject.required_venue_subtype)
            ? subject.required_venue_subtype
            : venueSubtypeOptions?.[0]?.value || ""
          : ""));

    const hasPresetLecUnits = Number.isFinite(Number(formPreset?.lec_units));
    const hasPresetLabUnits = Number.isFinite(Number(formPreset?.lab_units));
    const hasPresetCreditUnits = Number.isFinite(Number(formPreset?.credit_units));

    return {
      curriculum_version_id: subject.curriculum_version_id,
      subject_code: subject.subject_code,
      title: subject.title,
      year_level: safeYearLevel,
      semester: safeSemester,
      subject_type: subject.subject_type,
      delivery_pattern: formPreset?.delivery_pattern ?? safeDeliveryPattern,
      lec_units: hasPresetLecUnits ? toUnitInputValue(formPreset.lec_units) : String(subject.lec_units),
      lab_units: hasPresetLabUnits ? toUnitInputValue(formPreset.lab_units) : String(subject.lab_units),
      credit_units: hasPresetCreditUnits
        ? toUnitInputValue(formPreset.credit_units)
        : String(subject.credit_units),
      required_venue_type: formPreset?.forceNoVenue ? "" : effectiveVenueType,
      required_venue_subtype: formPreset?.forceNoVenue ? "" : safeVenueSubtype,
      color_hex: normalizeHexColor(subject.color_hex),
      is_active: Boolean(subject.is_active),
      prerequisite_ids: (subject.prerequisites ?? []).map((item) => item.id),
    };
  }

  const safeCurriculumVersionId = String(createDefaults?.curriculum_version_id ?? "").trim();
  const validCurriculumVersionId = (versions ?? []).some((item) => item.id === safeCurriculumVersionId)
    ? safeCurriculumVersionId
    : "";
  const safeYearLevel = coerceOptionValue(createDefaults?.year_level, YEAR_LEVEL_OPTIONS, "");
  const safeSemester = coerceOptionValue(
    createDefaults?.semester,
    SEMESTER_OPTIONS.map((item) => item.value),
    ""
  );

  return {
    curriculum_version_id: validCurriculumVersionId,
    subject_code: "",
    title: "",
    year_level: safeYearLevel,
    semester: safeSemester,
    subject_type: "",
    delivery_pattern: "",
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
  createDefaults,
  programs,
  versions,
  prerequisiteCatalog,
  submitting,
  onCancel,
  onSubmit,
}) {
  const [fields, setFields] = useState(
    getInitialFields({ mode, subject, createDefaults, versions })
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setFields(getInitialFields({ mode, subject, createDefaults, versions }));
    setErrors({});
    setFormError("");
  }, [createDefaults, mode, subject, versions]);

  const selectedVersion = useMemo(() => {
    return (versions ?? []).find((item) => item.id === fields.curriculum_version_id) ?? null;
  }, [versions, fields.curriculum_version_id]);

  const selectedProgram = useMemo(() => {
    if (!selectedVersion) return null;
    return (programs ?? []).find((item) => item.id === selectedVersion.program_id) ?? null;
  }, [programs, selectedVersion]);

  const typePreset = getFormTypePreset(fields.subject_type);
  const isUnitsPresetLocked =
    Number.isFinite(Number(typePreset?.lec_units)) ||
    Number.isFinite(Number(typePreset?.lab_units)) ||
    Number.isFinite(Number(typePreset?.credit_units));
  const isDeliveryPatternPresetLocked = Boolean(typePreset?.delivery_pattern);
  const isNstpSubject = fields.subject_type === "nstp";
  const isOjtSubject = fields.subject_type === "ojt";
  const isVenuePresetLocked = isNstpSubject || isOjtSubject;
  const selectableSubjectTypeOptions = useMemo(() => {
    const visibleOptions = SUBJECT_TYPE_OPTIONS.filter(
      (item) => !REMOVED_SUBJECT_TYPE_VALUES.has(item.value)
    );

    if (!fields.subject_type) {
      return visibleOptions;
    }

    if (visibleOptions.some((item) => item.value === fields.subject_type)) {
      return visibleOptions;
    }

    const legacyOption = SUBJECT_TYPE_OPTIONS.find((item) => item.value === fields.subject_type);
    return legacyOption ? [...visibleOptions, legacyOption] : visibleOptions;
  }, [fields.subject_type]);
  const availableDeliveryPatternOptions = useMemo(() => {
    if (!fields.subject_type) return [];
    return getDeliveryPatternOptionsForSubjectType(fields.subject_type);
  }, [fields.subject_type]);
  const availableVenueSubtypeOptions = useMemo(() => {
    return getVenueSubtypeOptionsForType(fields.required_venue_type);
  }, [fields.required_venue_type]);

  useEffect(() => {
    if (!fields.subject_type) {
      if (!fields.delivery_pattern) return;

      setFields((prev) => ({
        ...prev,
        delivery_pattern: "",
      }));
      return;
    }

    if (
      availableDeliveryPatternOptions.some((item) => item.value === fields.delivery_pattern)
    ) {
      return;
    }

    const activePreset = getFormTypePreset(fields.subject_type);
    if (!activePreset?.delivery_pattern) {
      if (!fields.delivery_pattern) return;

      setFields((prev) => ({
        ...prev,
        delivery_pattern: "",
      }));
      return;
    }

    const nextValue = availableDeliveryPatternOptions?.[0]?.value;
    if (!nextValue) return;

    setFields((prev) => ({
      ...prev,
      delivery_pattern: nextValue,
    }));
  }, [availableDeliveryPatternOptions, fields.delivery_pattern, fields.subject_type]);

  useEffect(() => {
    if (!fields.required_venue_type) {
      if (!fields.required_venue_subtype) return;

      setFields((prev) => ({
        ...prev,
        required_venue_subtype: "",
      }));

      return;
    }

    if (
      availableVenueSubtypeOptions.some((item) => item.value === fields.required_venue_subtype)
    ) {
      return;
    }

    setFields((prev) => ({
      ...prev,
      required_venue_subtype: availableVenueSubtypeOptions?.[0]?.value || "",
    }));
  }, [availableVenueSubtypeOptions, fields.required_venue_subtype, fields.required_venue_type]);

  useEffect(() => {
    const activePreset = getFormTypePreset(fields.subject_type);

    if (activePreset?.credit_units !== undefined) {
      const presetCredit = toUnitInputValue(activePreset.credit_units);
      if (fields.credit_units === presetCredit) return;

      setFields((prev) => ({
        ...prev,
        credit_units: presetCredit,
      }));
      return;
    }

    const lecUnits = Number(fields.lec_units);
    const labUnits = Number(fields.lab_units);
    const computedCredit = (Number.isFinite(lecUnits) ? lecUnits : 0) + (Number.isFinite(labUnits) ? labUnits : 0);
    const computedCreditText = toUnitInputValue(Math.max(0, computedCredit));

    if (fields.credit_units === computedCreditText) return;

    setFields((prev) => ({
      ...prev,
      credit_units: computedCreditText,
    }));
  }, [fields.credit_units, fields.lab_units, fields.lec_units, fields.subject_type]);

  function setField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError("");
  }

  function handleTypeChange(value) {
    if (!value) {
      setFields((prev) => ({
        ...prev,
        subject_type: "",
        delivery_pattern: "",
        required_venue_type: "",
        required_venue_subtype: "",
      }));

      setErrors((prev) => ({
        ...prev,
        subject_type: undefined,
        delivery_pattern: undefined,
      }));
      setFormError("");
      return;
    }

    const preset = getFormTypePreset(value);
    const autoUnitPreset = AUTO_UNIT_PRESETS_BY_SUBJECT_TYPE[value];
    const defaultDeliveryPattern = getDeliveryPatternOptionsForSubjectType(value)?.[0]?.value;

    if (!preset) {
      setFields((prev) => ({
        ...prev,
        subject_type: value,
        delivery_pattern: getDeliveryPatternOptionsForSubjectType(value).some(
          (item) => item.value === prev.delivery_pattern
        )
          ? prev.delivery_pattern
          : "",
        lec_units: autoUnitPreset ? toUnitInputValue(autoUnitPreset.lec_units) : prev.lec_units,
        lab_units: autoUnitPreset ? toUnitInputValue(autoUnitPreset.lab_units) : prev.lab_units,
      }));

      setErrors((prev) => ({
        ...prev,
        subject_type: undefined,
        delivery_pattern: undefined,
        lec_units: undefined,
        lab_units: undefined,
        credit_units: undefined,
      }));
      setFormError("");
      return;
    }

    const hasPresetLecUnits = Number.isFinite(Number(preset?.lec_units));
    const hasPresetLabUnits = Number.isFinite(Number(preset?.lab_units));
    const hasPresetCreditUnits = Number.isFinite(Number(preset?.credit_units));

    setFields((prev) => ({
      ...prev,
      subject_type: value,
      lec_units: hasPresetLecUnits ? toUnitInputValue(preset.lec_units) : prev.lec_units,
      lab_units: hasPresetLabUnits ? toUnitInputValue(preset.lab_units) : prev.lab_units,
      credit_units: hasPresetCreditUnits ? toUnitInputValue(preset.credit_units) : prev.credit_units,
      delivery_pattern: preset.delivery_pattern || defaultDeliveryPattern || prev.delivery_pattern,
      required_venue_type: preset.forceNoVenue
        ? ""
        : (preset.required_venue_type ?? prev.required_venue_type),
      required_venue_subtype: preset.forceNoVenue
        ? ""
        : (preset.required_venue_subtype ?? prev.required_venue_subtype),
    }));

    setErrors((prev) => ({
      ...prev,
      subject_type: undefined,
      lec_units: undefined,
      lab_units: undefined,
      credit_units: undefined,
      delivery_pattern: undefined,
      required_venue_type: undefined,
      required_venue_subtype: undefined,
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

  function handleVenueTypeChange(value) {
    if (isVenuePresetLocked) return;

    const subtypeOptions = getVenueSubtypeOptionsForType(value);

    setFields((prev) => ({
      ...prev,
      required_venue_type: value,
      required_venue_subtype: value ? subtypeOptions?.[0]?.value || "" : "",
    }));

    setErrors((prev) => ({
      ...prev,
      required_venue_type: undefined,
      required_venue_subtype: undefined,
    }));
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
    if (!Number.isFinite(yearLevel) || yearLevel < 1 || yearLevel > 4) {
      nextErrors.year_level = "Year level must be between 1 and 4.";
    }

    const semester = Number.parseInt(fields.semester, 10);
    if (!Number.isFinite(semester) || ![1, 2].includes(semester)) {
      nextErrors.semester = "Semester must be 1 or 2.";
    }

    if (!fields.subject_type) {
      nextErrors.subject_type = "Select a subject type.";
    }

    if (!fields.delivery_pattern) {
      nextErrors.delivery_pattern = "Select a delivery pattern.";
    }

    const allowedDeliveryPatterns = getDeliveryPatternOptionsForSubjectType(fields.subject_type).map(
      (item) => item.value
    );

    if (fields.delivery_pattern && !allowedDeliveryPatterns.includes(fields.delivery_pattern)) {
      nextErrors.delivery_pattern = "Select a delivery pattern allowed for the chosen subject type.";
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

    if (isNstpSubject) {
      if (fields.required_venue_type || fields.required_venue_subtype) {
        nextErrors.required_venue_type = "NSTP uses no venue restriction.";
      }
    } else if (fields.required_venue_type) {
      if (!fields.required_venue_subtype) {
        nextErrors.required_venue_subtype = "Venue subtype is required.";
      } else {
        const isValidSubtype = getVenueSubtypeOptionsForType(fields.required_venue_type).some(
          (item) => item.value === fields.required_venue_subtype
        );

        if (!isValidSubtype) {
          nextErrors.required_venue_subtype = "Choose a valid venue subtype for the selected venue type.";
        }
      }
    } else if (fields.required_venue_subtype) {
      nextErrors.required_venue_subtype = "Select a venue type first.";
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
      required_venue_type: isNstpSubject ? null : (fields.required_venue_type || null),
      required_venue_subtype: isNstpSubject
        ? null
        : (fields.required_venue_type ? fields.required_venue_subtype : null),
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
  const formTitle = isCreate ? "Create Subject" : "Update Subject";
  const formSubtitle = isCreate
    ? "Define a curriculum subject with schedule-ready constraints."
    : "Update curriculum metadata while keeping schedule constraints intact.";

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel} role="dialog" aria-modal="true" aria-labelledby="subject-form-title">
        <div className={styles.formHeader}>
          <div className={styles.formHeaderCopy}>
            <span className={styles.formEyebrow}>Curriculum Governance</span>
            <h2 id="subject-form-title" className={styles.formTitle}>{formTitle}</h2>
            <p className={styles.formSubtitle}>{formSubtitle}</p>
          </div>

          <button
            type="button"
            className={styles.formCloseBtn}
            onClick={onCancel}
            disabled={submitting}
          >
            Close
          </button>
        </div>

        <form className={styles.formBody} onSubmit={handleSubmit} noValidate>
          <section className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Academic Placement</h3>

            <div className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.filterLabel}>Department</label>
                <input
                  className={`${styles.input} ${styles.inputReadonly}`}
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
                  <option value="">Please Select Curriculum</option>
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
                  <option value="">Please Select Year Level</option>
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
                  <option value="">Please Select Semester</option>
                  {SEMESTER_OPTIONS.map((semester) => (
                    <option key={semester.value} value={semester.value}>
                      {semester.label}
                    </option>
                  ))}
                </select>
                {errors.semester && <span className={styles.fieldError}>{errors.semester}</span>}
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
          </section>

          <section className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Schedule Profile</h3>

            <div className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.filterLabel}>Subject Type</label>
                <select
                  className={`${styles.input} ${errors.subject_type ? styles.inputError : ""}`}
                  value={fields.subject_type}
                  onChange={(event) => handleTypeChange(event.target.value)}
                  disabled={submitting}
                >
                  <option value="">Select Subject Type</option>
                  {selectableSubjectTypeOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {errors.subject_type && <span className={styles.fieldError}>{errors.subject_type}</span>}
              </div>

              <div className={styles.formField}>
                <label className={styles.filterLabel}>Delivery Pattern</label>
                <select
                  className={`${styles.input} ${errors.delivery_pattern ? styles.inputError : ""}`}
                  value={fields.delivery_pattern}
                  onChange={(event) => setField("delivery_pattern", event.target.value)}
                  disabled={submitting || isDeliveryPatternPresetLocked || !fields.subject_type}
                >
                  <option value="">Select Delivery Pattern</option>
                  {availableDeliveryPatternOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {isDeliveryPatternPresetLocked && (
                  <span className={styles.helperText}>
                    Automatically set by selected subject type.
                  </span>
                )}
                {errors.delivery_pattern && (
                  <span className={styles.fieldError}>{errors.delivery_pattern}</span>
                )}
              </div>

              <div className={`${styles.formSpan2} ${styles.formUnitsRow}`}>
                <div className={styles.formField}>
                  <label className={styles.filterLabel}>Lecture Units</label>
                  <input
                    className={`${styles.input} ${errors.lec_units ? styles.inputError : ""}`}
                    type="number"
                    min="0"
                    step="0.5"
                    value={fields.lec_units}
                    onChange={(event) => setField("lec_units", event.target.value)}
                    disabled={submitting || isUnitsPresetLocked}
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
                    disabled={submitting || isUnitsPresetLocked}
                  />
                  {errors.lab_units && <span className={styles.fieldError}>{errors.lab_units}</span>}
                </div>

                <div className={styles.formField}>
                  <label className={styles.filterLabel}>Credit Units</label>
                  <input
                    className={`${styles.input} ${styles.inputReadonly} ${
                      errors.credit_units ? styles.inputError : ""
                    }`}
                    type="text"
                    value={fields.credit_units}
                    readOnly
                    disabled
                  />
                  {errors.credit_units && <span className={styles.fieldError}>{errors.credit_units}</span>}
                </div>
              </div>
            </div>
          </section>

          <section className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Venue and Visual</h3>

            <div className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.filterLabel}>Required Venue Type</label>
                <select
                  className={`${styles.input} ${errors.required_venue_type ? styles.inputError : ""}`}
                  value={fields.required_venue_type}
                  onChange={(event) => handleVenueTypeChange(event.target.value)}
                  disabled={submitting || isVenuePresetLocked}
                >
                  <option value="">Select Venue Type</option>
                  {VENUE_TYPE_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {errors.required_venue_type && (
                  <span className={styles.fieldError}>{errors.required_venue_type}</span>
                )}
                {isNstpSubject && (
                  <span className={styles.helperText}>NSTP always uses no venue restriction.</span>
                )}
                {isOjtSubject && (
                  <span className={styles.helperText}>OJT uses Off Campus venue type.</span>
                )}
              </div>

              <div className={styles.formField}>
                <label className={styles.filterLabel}>Venue Subtype</label>
                <select
                  className={`${styles.input} ${errors.required_venue_subtype ? styles.inputError : ""}`}
                  value={fields.required_venue_subtype}
                  onChange={(event) => setField("required_venue_subtype", event.target.value)}
                  disabled={submitting || isVenuePresetLocked || !fields.required_venue_type}
                >
                  {isNstpSubject && <option value="">No venue subtype</option>}

                  {!isNstpSubject && !isOjtSubject && !fields.required_venue_type && (
                    <option value="">Select venue type first</option>
                  )}

                  {!isNstpSubject && !isOjtSubject && fields.required_venue_type && (
                    <option value="">Select Venue Subtype</option>
                  )}

                  {availableVenueSubtypeOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {errors.required_venue_subtype && (
                  <span className={styles.fieldError}>{errors.required_venue_subtype}</span>
                )}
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
            </div>
          </section>

          <section className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Prerequisites</h3>

            <div className={styles.formField}>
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
          </section>

          {formError && <div className={styles.formErrorBanner}>{formError}</div>}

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

