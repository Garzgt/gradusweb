"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useRef, useState } from "react";
import styles from "../page.module.css";
import PrerequisiteSelector from "./PrerequisiteSelector";
import SubjectColorPicker from "./SubjectColorPicker";
import {
  formatDeliveryPatternLabel,
  formatSemesterLabel,
  formatUnits,
  SEMESTER_OPTIONS,
  SUBJECT_TYPE_OPTIONS,
  SUBJECT_TYPE_PRESETS,
  VENUE_TYPE_OPTIONS,
  YEAR_LEVEL_OPTIONS,
  getDeliveryPatternOptionsForSubjectType,
  getVenueSubtypeOptionsForType,
  getVenueTypeByValue,
  normalizeHexColor,
} from "../utils/subjectUtils";

const STEP = {
  FOUNDATION: 1,
  PROFILE: 2,
};

const STEP_ONE_FIELDS = new Set([
  "curriculum_version_id",
  "subject_code",
  "title",
  "year_level",
  "semester",
  "subject_type",
]);

const FIELD_IDS = {
  curriculum_version_id: "subject-form-curriculum-version",
  subject_code: "subject-form-subject-code",
  title: "subject-form-title",
  year_level: "subject-form-year-level",
  semester: "subject-form-semester",
  subject_type: "subject-form-subject-type",
  delivery_pattern: "subject-form-delivery-pattern",
  lec_units: "subject-form-lec-units",
  lab_units: "subject-form-lab-units",
  credit_units: "subject-form-credit-units",
  required_venue_type: "subject-form-required-venue-type",
  required_venue_subtype: "subject-form-required-venue-subtype",
  color_hex: "subject-form-color",
};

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

function normalizeUpperText(value) {
  return String(value ?? "").trim().toUpperCase();
}

function isBsitText(value) {
  return normalizeUpperText(value).includes("BSIT");
}

function isBsitSelectionContext({ program, version }) {
  const programCode = program?.code ?? version?.program?.code;
  const programName = program?.name ?? version?.program?.name;
  const versionName = version?.name;

  return [programCode, programName, versionName].some((item) => isBsitText(item));
}

function getAutoVenuePresetForSubjectType(subjectType, isBsitContext) {
  if (subjectType === "lecture_only") {
    return {
      required_venue_type: "lecture",
      required_venue_subtype: "General",
    };
  }

  if (subjectType === "lecture_lab" && isBsitContext) {
    return {
      required_venue_type: "lab",
      required_venue_subtype: "Computer Lab",
    };
  }

  return null;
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

function toRgba(colorHex, alpha) {
  const normalized = String(colorHex ?? "").trim();
  const matched = normalized.match(/^#?([0-9a-fA-F]{6})$/);

  if (!matched) {
    return `rgba(59, 130, 246, ${alpha})`;
  }

  const hex = matched[1];
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function getSubjectCodeBadgeStyle(colorHex) {
  return {
    backgroundColor: toRgba(colorHex, 0.24),
    borderColor: toRgba(colorHex, 0.36),
  };
}

function getFieldStep(fieldName) {
  return STEP_ONE_FIELDS.has(fieldName) ? STEP.FOUNDATION : STEP.PROFILE;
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

function applySubjectTypeDefaults(prev, value, options = {}) {
  const { isBsitContext = false, applyAutoVenue = false } = options;

  if (!value) {
    return {
      ...prev,
      subject_type: "",
      delivery_pattern: "",
      required_venue_type: "",
      required_venue_subtype: "",
    };
  }

  const preset = getFormTypePreset(value);
  const autoVenuePreset = applyAutoVenue
    ? getAutoVenuePresetForSubjectType(value, isBsitContext)
    : null;
  const autoUnitPreset = AUTO_UNIT_PRESETS_BY_SUBJECT_TYPE[value];
  const allowedDeliveryPatternOptions = getDeliveryPatternOptionsForSubjectType(value);
  const defaultDeliveryPattern = allowedDeliveryPatternOptions?.[0]?.value || "";

  if (!preset) {
    return {
      ...prev,
      subject_type: value,
      delivery_pattern: allowedDeliveryPatternOptions.some(
        (item) => item.value === prev.delivery_pattern
      )
        ? prev.delivery_pattern
        : defaultDeliveryPattern,
      lec_units: autoUnitPreset ? toUnitInputValue(autoUnitPreset.lec_units) : prev.lec_units,
      lab_units: autoUnitPreset ? toUnitInputValue(autoUnitPreset.lab_units) : prev.lab_units,
      required_venue_type: autoVenuePreset?.required_venue_type ?? prev.required_venue_type,
      required_venue_subtype: autoVenuePreset?.required_venue_subtype ?? prev.required_venue_subtype,
    };
  }

  const hasPresetLecUnits = Number.isFinite(Number(preset?.lec_units));
  const hasPresetLabUnits = Number.isFinite(Number(preset?.lab_units));
  const hasPresetCreditUnits = Number.isFinite(Number(preset?.credit_units));

  return {
    ...prev,
    subject_type: value,
    lec_units: hasPresetLecUnits ? toUnitInputValue(preset.lec_units) : prev.lec_units,
    lab_units: hasPresetLabUnits ? toUnitInputValue(preset.lab_units) : prev.lab_units,
    credit_units: hasPresetCreditUnits ? toUnitInputValue(preset.credit_units) : prev.credit_units,
    delivery_pattern: preset.delivery_pattern || defaultDeliveryPattern || prev.delivery_pattern,
    required_venue_type: preset.forceNoVenue
      ? ""
      : (preset.required_venue_type ?? autoVenuePreset?.required_venue_type ?? prev.required_venue_type),
    required_venue_subtype: preset.forceNoVenue
      ? ""
      : (preset.required_venue_subtype ?? autoVenuePreset?.required_venue_subtype ?? prev.required_venue_subtype),
  };
}

function getStepOneValidationErrors(fields) {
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

  return nextErrors;
}

function getPreviewUnitSummary(fields) {
  const lecUnits = Number(fields?.lec_units ?? 0);
  const labUnits = Number(fields?.lab_units ?? 0);
  const creditUnitsText = formatUnits(fields?.credit_units ?? 0);

  const lecText = formatUnits(lecUnits);
  const labText = formatUnits(labUnits);

  if (lecUnits > 0 && labUnits > 0) {
    return `${lecText} Lec + ${labText} Lab = ${creditUnitsText} units`;
  }

  if (lecUnits > 0) {
    return `${lecText} Lec = ${creditUnitsText} units`;
  }

  if (labUnits > 0) {
    return `${labText} Lab = ${creditUnitsText} units`;
  }

  return `${creditUnitsText} units`;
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
  onCheckSubjectCode,
  onSubmit,
}) {
  const [fields, setFields] = useState(
    getInitialFields({ mode, subject, createDefaults, versions })
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [currentStep, setCurrentStep] = useState(STEP.FOUNDATION);
  const [errorSummaryKeys, setErrorSummaryKeys] = useState([]);
  const [codeCheck, setCodeCheck] = useState({
    status: "idle",
    available: null,
    normalizedSubjectCode: "",
    message: "",
  });
  const [submitIntent, setSubmitIntent] = useState("save");

  const submitIntentRef = useRef("save");
  const submitArmedRef = useRef(false);

  function setSubmitIntentMode(intent) {
    submitIntentRef.current = intent;
    setSubmitIntent(intent);
  }

  function armSubmit(intent) {
    submitArmedRef.current = true;
    setSubmitIntentMode(intent);
  }

  useEffect(() => {
    setFields(getInitialFields({ mode, subject, createDefaults, versions }));
    setErrors({});
    setFormError("");
    setCurrentStep(STEP.FOUNDATION);
    setErrorSummaryKeys([]);
    setCodeCheck({
      status: "idle",
      available: null,
      normalizedSubjectCode: "",
      message: "",
    });
    submitArmedRef.current = false;
    setSubmitIntentMode("save");
  }, [createDefaults, mode, subject, versions]);

  const selectedVersion = useMemo(() => {
    return (versions ?? []).find((item) => item.id === fields.curriculum_version_id) ?? null;
  }, [versions, fields.curriculum_version_id]);

  const selectedProgram = useMemo(() => {
    if (!selectedVersion) return null;
    return (programs ?? []).find((item) => item.id === selectedVersion.program_id) ?? null;
  }, [programs, selectedVersion]);

  const isBsitContext = useMemo(() => {
    return isBsitSelectionContext({ program: selectedProgram, version: selectedVersion });
  }, [selectedProgram, selectedVersion]);

  const typePreset = getFormTypePreset(fields.subject_type);
  const isUnitsPresetLocked =
    Number.isFinite(Number(typePreset?.lec_units)) ||
    Number.isFinite(Number(typePreset?.lab_units)) ||
    Number.isFinite(Number(typePreset?.credit_units));
  const isDeliveryPatternPresetLocked = Boolean(typePreset?.delivery_pattern);
  const isNstpSubject = fields.subject_type === "nstp";
  const isOjtSubject = fields.subject_type === "ojt";
  const isVenuePresetLocked = isNstpSubject || isOjtSubject;
  const shouldAutoApplyVenueByType = mode === "create";
  const isLectureOnlyAutoVenueRule = shouldAutoApplyVenueByType && fields.subject_type === "lecture_only";
  const isBsitLectureLabAutoVenueRule =
    shouldAutoApplyVenueByType && fields.subject_type === "lecture_lab" && isBsitContext;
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
      const fallbackValue = availableDeliveryPatternOptions?.[0]?.value || "";
      if (fields.delivery_pattern === fallbackValue) return;

      setFields((prev) => ({
        ...prev,
        delivery_pattern: fallbackValue,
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

  useEffect(() => {
    const codeText = String(fields.subject_code ?? "").trim();

    if (!fields.curriculum_version_id || !codeText) {
      setCodeCheck({
        status: "idle",
        available: null,
        normalizedSubjectCode: "",
        message: "",
      });
      return undefined;
    }

    let isMounted = true;

    setCodeCheck((prev) => ({
      ...prev,
      status: "checking",
      message: "Checking subject code availability...",
    }));

    const timeoutId = window.setTimeout(async () => {
      if (typeof onCheckSubjectCode !== "function") {
        if (!isMounted) return;
        setCodeCheck({
          status: "error",
          available: null,
          normalizedSubjectCode: "",
          message: "Code check service is unavailable.",
        });
        return;
      }

      const result = await onCheckSubjectCode({
        curriculumVersionId: fields.curriculum_version_id,
        subjectCode: codeText,
        excludeSubjectId: subject?.id || "",
      });

      if (!isMounted) return;

      if (!result?.success) {
        setCodeCheck({
          status: "error",
          available: null,
          normalizedSubjectCode: "",
          message: result?.message || "Unable to validate subject code right now.",
        });
        return;
      }

      setCodeCheck({
        status: result.available ? "available" : "taken",
        available: Boolean(result.available),
        normalizedSubjectCode: result.normalizedSubjectCode || codeText.toUpperCase(),
        message: result.available
          ? "Subject code is available."
          : "Subject code already exists in this curriculum version.",
      });
    }, 340);

    return () => {
      isMounted = false;
      window.clearTimeout(timeoutId);
    };
  }, [fields.curriculum_version_id, fields.subject_code, onCheckSubjectCode, subject?.id]);

  function focusField(fieldName) {
    if (typeof document === "undefined") return;

    const fieldId = FIELD_IDS[fieldName];
    if (!fieldId) return;

    const element = document.getElementById(fieldId);
    if (!element) return;

    element.focus();
    element.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function applyValidationErrors(nextErrors, forcedStep) {
    setErrors(nextErrors);
    const keys = Object.keys(nextErrors);
    setErrorSummaryKeys(keys);

    if (keys.length === 0) return false;

    const firstField = keys[0];
    const destinationStep = forcedStep || getFieldStep(firstField);
    setCurrentStep(destinationStep);

    window.setTimeout(() => {
      focusField(firstField);
    }, 30);

    return true;
  }

  function setField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setErrorSummaryKeys((prev) => prev.filter((item) => item !== key));
    setFormError("");

    if (key === "subject_code" || key === "curriculum_version_id") {
      setCodeCheck((prev) => ({
        ...prev,
        status: "idle",
        available: null,
        normalizedSubjectCode: "",
        message: "",
      }));
    }
  }

  function handleTypeChange(value) {
    setFields((prev) =>
      applySubjectTypeDefaults(prev, value, {
        isBsitContext,
        applyAutoVenue: shouldAutoApplyVenueByType,
      })
    );

    setErrors((prev) => ({
      ...prev,
      subject_type: undefined,
      delivery_pattern: undefined,
      lec_units: undefined,
      lab_units: undefined,
      credit_units: undefined,
      required_venue_type: undefined,
      required_venue_subtype: undefined,
    }));

    setErrorSummaryKeys((prev) =>
      prev.filter(
        (field) =>
          ![
            "subject_type",
            "delivery_pattern",
            "lec_units",
            "lab_units",
            "credit_units",
            "required_venue_type",
            "required_venue_subtype",
          ].includes(field)
      )
    );

    setFormError("");
  }

  function handleVersionChange(value) {
    const nextSelectedVersion = (versions ?? []).find((item) => item.id === value) ?? null;
    const nextSelectedProgram = nextSelectedVersion
      ? ((programs ?? []).find((item) => item.id === nextSelectedVersion.program_id) ??
        nextSelectedVersion.program ??
        null)
      : null;
    const nextIsBsitContext = isBsitSelectionContext({
      program: nextSelectedProgram,
      version: nextSelectedVersion,
    });

    setFields((prev) => {
      const allowedPrerequisiteIds = new Set(
        (prerequisiteCatalog ?? [])
          .filter((item) => item.curriculum_version_id === value)
          .map((item) => item.id)
      );

      const filteredPrerequisites = (prev.prerequisite_ids ?? []).filter((id) =>
        allowedPrerequisiteIds.has(id)
      );

      const baseNextFields = {
        ...prev,
        curriculum_version_id: value,
        prerequisite_ids: filteredPrerequisites,
      };

      if (!shouldAutoApplyVenueByType || !prev.subject_type) {
        return baseNextFields;
      }

      const autoVenuePreset = getAutoVenuePresetForSubjectType(prev.subject_type, nextIsBsitContext);
      if (!autoVenuePreset) {
        return baseNextFields;
      }

      return {
        ...baseNextFields,
        required_venue_type: autoVenuePreset.required_venue_type,
        required_venue_subtype: autoVenuePreset.required_venue_subtype,
      };
    });

    setErrors((prev) => ({ ...prev, curriculum_version_id: undefined, subject_code: undefined }));
    setErrorSummaryKeys((prev) =>
      prev.filter((field) => field !== "curriculum_version_id" && field !== "subject_code")
    );
    setFormError("");
    setCodeCheck((prev) => ({
      ...prev,
      status: "idle",
      available: null,
      normalizedSubjectCode: "",
      message: "",
    }));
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
    setErrorSummaryKeys((prev) =>
      prev.filter((field) => field !== "required_venue_type" && field !== "required_venue_subtype")
    );
    setFormError("");
  }

  function validateAllFields() {
    const nextErrors = {
      ...getStepOneValidationErrors(fields),
    };

    if (String(fields.subject_code ?? "").trim()) {
      if (codeCheck.status === "checking") {
        nextErrors.subject_code = "Please wait while subject code availability is being checked.";
      } else if (codeCheck.status === "taken") {
        nextErrors.subject_code = "Subject code already exists in this curriculum version.";
      } else if (codeCheck.status === "error") {
        nextErrors.subject_code = "Unable to validate subject code right now. Please retry.";
      }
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

  function handleGoToStepTwo() {
    submitArmedRef.current = false;

    const stepOneErrors = getStepOneValidationErrors(fields);

    if (String(fields.subject_code ?? "").trim()) {
      if (codeCheck.status === "checking") {
        stepOneErrors.subject_code = "Please wait while subject code availability is being checked.";
      } else if (codeCheck.status === "taken") {
        stepOneErrors.subject_code = "Subject code already exists in this curriculum version.";
      } else if (codeCheck.status === "error") {
        stepOneErrors.subject_code = "Unable to validate subject code right now. Please retry.";
      }
    }

    if (applyValidationErrors(stepOneErrors, STEP.FOUNDATION)) {
      return;
    }

    setCurrentStep(STEP.PROFILE);
    setErrorSummaryKeys([]);
  }

  function resetForCreateAnother() {
    const preservedDefaults = {
      curriculum_version_id: fields.curriculum_version_id,
      year_level: fields.year_level,
      semester: fields.semester,
    };

    const preservedSubjectType = fields.subject_type;
    const baseFields = getInitialFields({
      mode: "create",
      subject: null,
      createDefaults: preservedDefaults,
      versions,
    });

    const resetVersion = (versions ?? []).find((item) => item.id === baseFields.curriculum_version_id) ?? null;
    const resetProgram = resetVersion
      ? ((programs ?? []).find((item) => item.id === resetVersion.program_id) ??
        resetVersion.program ??
        null)
      : null;
    const isResetBsitContext = isBsitSelectionContext({
      program: resetProgram,
      version: resetVersion,
    });

    const nextFields = preservedSubjectType
      ? applySubjectTypeDefaults(baseFields, preservedSubjectType, {
        isBsitContext: isResetBsitContext,
        applyAutoVenue: true,
      })
      : baseFields;

    setFields(nextFields);
    setErrors({});
    setFormError("");
    setErrorSummaryKeys([]);
    setCurrentStep(STEP.FOUNDATION);
    setCodeCheck({
      status: "idle",
      available: null,
      normalizedSubjectCode: "",
      message: "",
    });
    submitArmedRef.current = false;
    setSubmitIntentMode("save");

    window.setTimeout(() => {
      focusField("subject_code");
    }, 30);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (currentStep === STEP.FOUNDATION) {
      submitArmedRef.current = false;
      handleGoToStepTwo();
      return;
    }

    // Prevent accidental save from implicit form submissions (e.g. Enter key).
    if (!submitArmedRef.current) {
      return;
    }

    submitArmedRef.current = false;

    const validationErrors = validateAllFields();
    if (applyValidationErrors(validationErrors)) {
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

    const shouldKeepOpen = mode === "create" && submitIntentRef.current === "save_add_another";
    const result = await onSubmit(payload, { keepOpenAfterSuccess: shouldKeepOpen });

    if (!result?.success) {
      setFormError(result?.message || "Failed to save subject.");
      return;
    }

    if (shouldKeepOpen) {
      resetForCreateAnother();
    }
  }

  const isCreate = mode === "create";
  const isStepOne = currentStep === STEP.FOUNDATION;
  const formTitle = isCreate ? "Create Subject" : "Update Subject";
  const formSubtitle = isCreate
    ? "Define a curriculum subject with schedule-ready constraints."
    : "Update curriculum metadata while keeping schedule constraints intact.";

  const previewColor = normalizeHexColor(fields.color_hex);
  const previewCode = String(fields.subject_code ?? "").trim() || "SUBJ 000";
  const previewTitle = String(fields.title ?? "").trim() || "Subject title preview";
  const previewProgramLabel = selectedProgram ? `${selectedProgram.code} • ${selectedProgram.name}` : "Department";
  const previewVersionLabel = selectedVersion?.name || "Curriculum version";
  const previewYear = fields.year_level ? `Year ${fields.year_level}` : "Year ?";
  const previewSemester = fields.semester ? formatSemesterLabel(fields.semester) : "Semester ?";
  const previewDelivery = fields.delivery_pattern
    ? formatDeliveryPatternLabel(fields.delivery_pattern, fields.subject_type)
    : "Delivery pattern pending";

  const venueTypeLabel = getVenueTypeByValue(fields.required_venue_type)?.label || "";
  const previewVenue = fields.required_venue_type
    ? `${venueTypeLabel}${fields.required_venue_subtype ? ` / ${fields.required_venue_subtype}` : ""}`
    : "No venue restriction";

  const showCodeStatus = Boolean(fields.curriculum_version_id && String(fields.subject_code ?? "").trim());
  const codeStatusClass =
    codeCheck.status === "available"
      ? styles.codeStatusAvailable
      : codeCheck.status === "taken"
        ? styles.codeStatusTaken
        : codeCheck.status === "checking"
          ? styles.codeStatusChecking
          : codeCheck.status === "error"
            ? styles.codeStatusError
            : "";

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
            aria-label="Close"
          >
            <FormXIcon />
          </button>
        </div>

        <form className={styles.formBody} onSubmit={handleSubmit} noValidate>
          <div className={styles.formStepper}>
            <button
              type="button"
              className={`${styles.formStepBtn} ${
                isStepOne ? styles.formStepBtnActive : styles.formStepBtnDone
              }`}
              onClick={() => setCurrentStep(STEP.FOUNDATION)}
            >
              <span className={`${styles.formStepIndex} ${
                isStepOne ? styles.formStepIndexActive : styles.formStepIndexDone
              }`}>
                {isStepOne ? "1" : <FormStepCheckIcon />}
              </span>
              <div className={styles.formStepText}>
                <span className={styles.formStepLabel}>Academic &amp; Core</span>
                <span className={styles.formStepSub}>Version, code, type, placement</span>
              </div>
            </button>

            <button
              type="button"
              className={`${styles.formStepBtn} ${
                !isStepOne ? styles.formStepBtnActive : ""
              }`}
              onClick={() => {
                if (isStepOne) {
                  handleGoToStepTwo();
                  return;
                }

                setCurrentStep(STEP.PROFILE);
              }}
            >
              <span className={`${styles.formStepIndex} ${
                !isStepOne ? styles.formStepIndexActive : ""
              }`}>
                2
              </span>
              <div className={styles.formStepText}>
                <span className={styles.formStepLabel}>Schedule &amp; Prerequisites</span>
                <span className={styles.formStepSub}>Units, delivery, venue, prereqs</span>
              </div>
            </button>
          </div>

          {errorSummaryKeys.length > 0 && (
            <div className={styles.formErrorSummary} role="alert" aria-live="polite">
              <p className={styles.formErrorSummaryTitle}>Please fix the following:</p>
              <ul className={styles.formErrorList}>
                {errorSummaryKeys.map((fieldKey) => (
                  <li key={fieldKey}>
                    <button
                      type="button"
                      className={styles.formErrorLink}
                      onClick={() => {
                        setCurrentStep(getFieldStep(fieldKey));
                        focusField(fieldKey);
                      }}
                    >
                      {errors[fieldKey]}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {formError && <div className={styles.formErrorBanner}>{formError}</div>}

          <div className={styles.formWorkArea}>
            <div className={styles.formMainColumn}>
              {isStepOne ? (
                <>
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
                          id={FIELD_IDS.curriculum_version_id}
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
                          id={FIELD_IDS.subject_code}
                          className={`${styles.input} ${errors.subject_code ? styles.inputError : ""}`}
                          value={fields.subject_code}
                          onChange={(event) => setField("subject_code", event.target.value.toUpperCase())}
                          disabled={submitting}
                          maxLength={32}
                        />
                        {errors.subject_code && <span className={styles.fieldError}>{errors.subject_code}</span>}
                        {showCodeStatus && (
                          <span className={`${styles.codeStatus} ${codeStatusClass}`}>
                            {codeCheck.message}
                          </span>
                        )}
                      </div>

                      <div className={styles.formField}>
                        <label className={styles.filterLabel}>Subject Title</label>
                        <input
                          id={FIELD_IDS.title}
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
                          id={FIELD_IDS.year_level}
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
                          id={FIELD_IDS.semester}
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
                    <h3 className={styles.formSectionTitle}>Core Profile</h3>

                    <div className={styles.formGrid}>
                      <div className={styles.formField}>
                        <label className={styles.filterLabel}>Subject Type</label>
                        <select
                          id={FIELD_IDS.subject_type}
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
                        <label className={styles.filterLabel}>Subject Color</label>
                        <div id={FIELD_IDS.color_hex}>
                          <SubjectColorPicker
                            value={fields.color_hex}
                            onChange={(value) => setField("color_hex", value)}
                            disabled={submitting}
                          />
                        </div>
                        {errors.color_hex && <span className={styles.fieldError}>{errors.color_hex}</span>}
                      </div>
                    </div>
                  </section>
                </>
              ) : (
                <>
                  <section className={styles.formSection}>
                    <h3 className={styles.formSectionTitle}>Schedule Profile</h3>

                    <div className={styles.formGrid}>
                      <div className={styles.formField}>
                        <label className={styles.filterLabel}>Delivery Pattern</label>
                        <select
                          id={FIELD_IDS.delivery_pattern}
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
                            id={FIELD_IDS.lec_units}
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
                            id={FIELD_IDS.lab_units}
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
                            id={FIELD_IDS.credit_units}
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
                    <h3 className={styles.formSectionTitle}>Venue Constraints</h3>

                    <div className={styles.formGrid}>
                      <div className={styles.formField}>
                        <label className={styles.filterLabel}>Required Venue Type</label>
                        <select
                          id={FIELD_IDS.required_venue_type}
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
                        {isLectureOnlyAutoVenueRule && (
                          <span className={styles.helperText}>
                            Lecture Only defaults to Lecture Room / General.
                          </span>
                        )}
                        {isBsitLectureLabAutoVenueRule && (
                          <span className={styles.helperText}>
                            BSIT Lecture + Lab defaults to Laboratory / Computer Lab.
                          </span>
                        )}
                      </div>

                      <div className={styles.formField}>
                        <label className={styles.filterLabel}>Venue Subtype</label>
                        <select
                          id={FIELD_IDS.required_venue_subtype}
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
                        onClearSelected={() => setField("prerequisite_ids", [])}
                        disabled={submitting}
                      />
                    </div>
                  </section>
                </>
              )}
            </div>

            <aside className={styles.formPreviewPane}>
              <h3 className={styles.formPreviewTitle}>
                <span className={styles.formPreviewLiveDot} aria-hidden="true" />
                Live Preview
              </h3>
              <article className={styles.formPreviewCard} style={{ "--subject-accent": previewColor }}>
                <div className={styles.formPreviewTopRow}>
                  <span
                    className={styles.formPreviewCodeBadge}
                    style={getSubjectCodeBadgeStyle(previewColor)}
                  >
                    {previewCode}
                  </span>
                  <span
                    className={`${styles.statusBadge} ${
                      fields.is_active ? styles.statusActive : styles.statusInactive
                    }`}
                  >
                    {fields.is_active ? "Active" : "Archived"}
                  </span>
                </div>

                <p className={styles.formPreviewSubjectTitle}>{previewTitle}</p>
                <p className={styles.formPreviewSubtitle}>{previewProgramLabel}</p>
                <p className={styles.formPreviewSubtitle}>{previewVersionLabel}</p>

                <div className={styles.chipRow}>
                  <span className={styles.chip}>{previewYear} • {previewSemester}</span>
                  <span className={styles.chip}>{getPreviewUnitSummary(fields)}</span>
                  <span className={`${styles.chip} ${styles.chipMuted}`}>{previewDelivery}</span>
                  <span className={`${styles.chip} ${styles.chipVenue}`}>{previewVenue}</span>
                </div>
              </article>
            </aside>
          </div>

          <div className={styles.formActions}>
            {isStepOne ? (
              <>
                <button
                  type="button"
                  className={styles.btnCancel}
                  onClick={onCancel}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.btnSubmit}
                  onClick={handleGoToStepTwo}
                  disabled={submitting}
                >
                  Next: Schedule and Prerequisites
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.btnCancel}
                  onClick={() => setCurrentStep(STEP.FOUNDATION)}
                  disabled={submitting}
                >
                  Back
                </button>

                {isCreate && (
                  <button
                    type="submit"
                    className={styles.btnSubmitAlt}
                    onClick={() => {
                      armSubmit("save_add_another");
                    }}
                    disabled={submitting}
                  >
                    {submitting && submitIntent === "save_add_another"
                      ? "Saving..."
                      : "Save and Add Another"}
                  </button>
                )}

                <button
                  type="submit"
                  className={styles.btnSubmit}
                  onClick={() => {
                    armSubmit("save");
                  }}
                  disabled={submitting}
                >
                  {submitting && submitIntent === "save"
                    ? "Saving..."
                    : isCreate
                      ? "Save Subject"
                      : "Save Changes"}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function FormXIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function FormStepCheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
