"use client";

import { useState } from "react";
import { createTeacherAction, updateTeacherAction } from "../actions/teacherActions";
import styles from "../page.module.css";

function getInitials(first, last) {
  const f = (first ?? "").trim();
  const l = (last ?? "").trim();
  if (!f && !l) return "?";
  return `${f[0] ?? ""}${l[0] ?? ""}`.toUpperCase();
}

export default function TeacherForm({ teacher, programs = [], onCancel, onSuccess, onError }) {
  const isEdit = !!teacher;

  const [fields, setFields] = useState({
    employee_no:      teacher?.employee_no ?? "",
    first_name:       teacher?.first_name ?? "",
    middle_name:      teacher?.middle_name ?? "",
    last_name:        teacher?.last_name ?? "",
    employment_type:  teacher?.employment_type ?? "full_time",
    position:         teacher?.position ?? "",
    designation:      teacher?.designation ?? "",
    appointment_status: teacher?.appointment_status ?? "",
    max_teaching_days: teacher?.max_teaching_days ?? 6,
    max_load_units:   teacher?.max_load_units ?? 24,
    max_teaching_hours: teacher?.max_teaching_hours ?? null,
    department:       teacher?.department_tags?.[0] ?? "",
    is_active:        teacher?.is_active ?? true,
  });
  const [errors, setErrors]     = useState({});
  const [submitting, setSubmitting] = useState(false);

  function set(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((e)    => ({ ...e, [key]: undefined }));
  }

  function stepDays(delta) {
    const next = Math.min(6, Math.max(1, Number(fields.max_teaching_days) + delta));
    set("max_teaching_days", next);
  }

  function stepUnits(delta) {
    const next = Math.min(99, Math.max(1, Number(fields.max_load_units) + delta));
    set("max_load_units", next);
  }

  function validate() {
    const errs = {};
    if (!fields.first_name.trim()) errs.first_name = "First name is required.";
    else if (fields.first_name.trim().length > 80) errs.first_name = "Max 80 characters.";
    if (!fields.last_name.trim()) errs.last_name = "Last name is required.";
    else if (fields.last_name.trim().length > 80) errs.last_name = "Max 80 characters.";
    if (fields.employee_no && fields.employee_no.trim().length > 40)
      errs.employee_no = "Max 40 characters.";
    if (fields.position && fields.position.trim().length > 80)
      errs.position = "Max 80 characters.";
    if (fields.designation && fields.designation.trim().length > 80)
      errs.designation = "Max 80 characters.";
    if (fields.appointment_status && fields.appointment_status.trim().length > 80)
      errs.appointment_status = "Max 80 characters.";
    const days = Number(fields.max_teaching_days);
    if (isNaN(days) || days < 1 || days > 6)
      errs.max_teaching_days = "Must be 1–6.";
    const units = Number(fields.max_load_units);
    if (isNaN(units) || units < 1 || units > 99)
      errs.max_load_units = "Must be 1–99.";
    if (fields.max_teaching_hours !== null && fields.max_teaching_hours !== "") {
      const hrs = Number(fields.max_teaching_hours);
      if (isNaN(hrs) || hrs <= 0 || hrs > 80)
        errs.max_teaching_hours = "Must be 1–80, or blank to use the default.";
    }
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    const payload = {
      first_name:        fields.first_name.trim(),
      middle_name:       fields.middle_name.trim() || null,
      last_name:         fields.last_name.trim(),
      employee_no:       fields.employee_no.trim() || null,
      employment_type:   fields.employment_type,
      position:          fields.position.trim() || null,
      designation:       fields.designation.trim() || null,
      appointment_status: fields.appointment_status.trim() || null,
      max_teaching_days: Number(fields.max_teaching_days),
      max_load_units:    Number(fields.max_load_units),
      max_teaching_hours: fields.max_teaching_hours === null || fields.max_teaching_hours === ""
        ? null
        : Number(fields.max_teaching_hours),
      department_tags:   fields.department ? [fields.department] : [],
      is_active:         fields.is_active,
    };

    const result = isEdit
      ? await updateTeacherAction(teacher.id, payload)
      : await createTeacherAction(payload);

    setSubmitting(false);
    if (result.success) onSuccess();
    else onError(result.message);
  }

  const initials = getInitials(fields.first_name, fields.last_name);
  const fullName = [fields.first_name, fields.middle_name, fields.last_name]
    .filter(Boolean).join(" ") || (isEdit ? "Teacher" : "New Teacher");

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanelV2}>

        {/* ── Modal header ── */}
        <div className={styles.formHeaderV2}>
          <div className={styles.formHeaderLeft}>
            <div className={styles.formAvatarLg}>{initials}</div>
            <div>
              <p className={styles.formHeaderName}>{fullName}</p>
              <p className={styles.formHeaderSub}>
                {isEdit ? "Edit teacher record" : "New faculty member"}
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

        <form onSubmit={handleSubmit} noValidate className={styles.formBodyV2}>

          {/* ── Section: Identity ── */}
          <div className={styles.formSectionV2}>
            <div className={styles.formSectionHeadV2}>
              <span className={styles.formSectionIconV2}><UserIcon /></span>
              <span>Personal Information</span>
            </div>

            <div className={styles.formGridV2}>
              <div className={styles.formField}>
                <label className={styles.formLabel}>First Name <span className={styles.req}>*</span></label>
                <input
                  className={`${styles.inputV2} ${errors.first_name ? styles.inputError : ""}`}
                  type="text"
                  placeholder="Juan"
                  value={fields.first_name}
                  onChange={(e) => set("first_name", e.target.value)}
                  disabled={submitting}
                />
                {errors.first_name && <span className={styles.fieldError}>{errors.first_name}</span>}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>Last Name <span className={styles.req}>*</span></label>
                <input
                  className={`${styles.inputV2} ${errors.last_name ? styles.inputError : ""}`}
                  type="text"
                  placeholder="dela Cruz"
                  value={fields.last_name}
                  onChange={(e) => set("last_name", e.target.value)}
                  disabled={submitting}
                />
                {errors.last_name && <span className={styles.fieldError}>{errors.last_name}</span>}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>Middle Name <span className={styles.opt}>optional</span></label>
                <input
                  className={styles.inputV2}
                  type="text"
                  placeholder="Santos"
                  value={fields.middle_name}
                  onChange={(e) => set("middle_name", e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>Employee No. <span className={styles.opt}>optional</span></label>
                <input
                  className={`${styles.inputV2} ${errors.employee_no ? styles.inputError : ""}`}
                  type="text"
                  placeholder="EMP-0001"
                  value={fields.employee_no}
                  onChange={(e) => set("employee_no", e.target.value)}
                  disabled={submitting}
                />
                {errors.employee_no && <span className={styles.fieldError}>{errors.employee_no}</span>}
              </div>
            </div>
          </div>

          {/* ── Section: Employment ── */}
          <div className={styles.formSectionV2}>
            <div className={styles.formSectionHeadV2}>
              <span className={styles.formSectionIconV2}><BriefcaseIcon /></span>
              <span>Employment Details</span>
            </div>

            {/* Employment type pills */}
            <div className={styles.formField} style={{ marginBottom: 14 }}>
              <label className={styles.formLabel}>Employment Type</label>
              <div className={styles.empTypePills}>
                {[
                  { value: "full_time", label: "Full Time", icon: <FullTimeIcon /> },
                  { value: "part_time", label: "Part Time", icon: <PartTimeIcon /> },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`${styles.empPill} ${fields.employment_type === opt.value ? styles.empPillActive : ""}`}
                    onClick={() => set("employment_type", opt.value)}
                    disabled={submitting}
                  >
                    <span className={styles.empPillIcon}>{opt.icon}</span>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Department */}
            <div className={styles.formField} style={{ marginBottom: 14 }}>
              <label className={styles.formLabel}>Department <span className={styles.opt}>optional</span></label>
              <select
                className={styles.inputV2}
                value={fields.department}
                onChange={(e) => set("department", e.target.value)}
                disabled={submitting}
              >
                <option value="">— No department —</option>
                {programs.map((p) => (
                  <option key={p.code} value={p.code}>{p.code} — {p.name}</option>
                ))}
              </select>
            </div>

            {/* Position / Designation / Appointment Status */}
            <div className={styles.formGridV2} style={{ gridTemplateColumns: "1fr 1fr 1fr", marginBottom: 14 }}>
              <div className={styles.formField}>
                <label className={styles.formLabel}>Position <span className={styles.opt}>optional</span></label>
                <input
                  className={`${styles.inputV2} ${errors.position ? styles.inputError : ""}`}
                  type="text"
                  placeholder="Instructor I"
                  value={fields.position}
                  onChange={(e) => set("position", e.target.value)}
                  disabled={submitting}
                />
                {errors.position && <span className={styles.fieldError}>{errors.position}</span>}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>Designation <span className={styles.opt}>optional</span></label>
                <input
                  className={`${styles.inputV2} ${errors.designation ? styles.inputError : ""}`}
                  type="text"
                  placeholder="e.g. Program Chair"
                  value={fields.designation}
                  onChange={(e) => set("designation", e.target.value)}
                  disabled={submitting}
                />
                {errors.designation && <span className={styles.fieldError}>{errors.designation}</span>}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>Appointment Status <span className={styles.opt}>optional</span></label>
                <input
                  className={`${styles.inputV2} ${errors.appointment_status ? styles.inputError : ""}`}
                  type="text"
                  placeholder="Contract of Service"
                  value={fields.appointment_status}
                  onChange={(e) => set("appointment_status", e.target.value)}
                  disabled={submitting}
                />
                {errors.appointment_status && <span className={styles.fieldError}>{errors.appointment_status}</span>}
              </div>
            </div>

            {/* Max days + units — stepper row */}
            <div className={styles.stepperRow}>
              <div className={styles.stepperCard}>
                <p className={styles.stepperLabel}>Max Teaching Days</p>
                <div className={styles.stepperControls}>
                  <button type="button" className={styles.stepperBtn} onClick={() => stepDays(-1)} disabled={submitting || fields.max_teaching_days <= 1}>−</button>
                  <span className={styles.stepperValue}>{fields.max_teaching_days}</span>
                  <button type="button" className={styles.stepperBtn} onClick={() => stepDays(1)}  disabled={submitting || fields.max_teaching_days >= 6}>+</button>
                </div>
                <p className={styles.stepperHint}>days / week (1–6)</p>
                {errors.max_teaching_days && <span className={styles.fieldError}>{errors.max_teaching_days}</span>}
              </div>

              <div className={styles.stepperCard}>
                <p className={styles.stepperLabel}>Max Load Units</p>
                <div className={styles.stepperControls}>
                  <button type="button" className={styles.stepperBtn} onClick={() => stepUnits(-1)} disabled={submitting || fields.max_load_units <= 1}>−</button>
                  <span className={styles.stepperValue}>{fields.max_load_units}</span>
                  <button type="button" className={styles.stepperBtn} onClick={() => stepUnits(1)}  disabled={submitting || fields.max_load_units >= 99}>+</button>
                </div>
                <p className={styles.stepperHint}>units per term (1–99)</p>
                {errors.max_load_units && <span className={styles.fieldError}>{errors.max_load_units}</span>}
              </div>
            </div>

            {/* Max teaching hours — optional per-teacher override */}
            <div className={styles.formField} style={{ marginTop: 14 }}>
              <label className={styles.formLabel}>
                Max Teaching Hours / Week <span className={styles.opt}>optional override</span>
              </label>
              <input
                className={`${styles.inputV2} ${errors.max_teaching_hours ? styles.inputError : ""}`}
                type="number"
                min={1}
                max={80}
                placeholder={`Default: ${fields.employment_type === "full_time" ? 34 : 18} hrs/week`}
                value={fields.max_teaching_hours ?? ""}
                onChange={(e) =>
                  set("max_teaching_hours", e.target.value === "" ? null : Number(e.target.value))
                }
                disabled={submitting}
              />
              {errors.max_teaching_hours && (
                <span className={styles.fieldError}>{errors.max_teaching_hours}</span>
              )}
            </div>
          </div>

          {/* ── Status toggle ── */}
          <div className={styles.statusRow}>
            <div>
              <p className={styles.statusLabel}>Active</p>
              <p className={styles.statusSub}>Teacher appears in scheduling and assignments</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={fields.is_active}
              className={`${styles.toggleSwitch} ${fields.is_active ? styles.toggleOn : styles.toggleOff}`}
              onClick={() => set("is_active", !fields.is_active)}
              disabled={submitting}
            >
              <span className={styles.toggleThumb} />
            </button>
          </div>

          {/* ── Footer ── */}
          <div className={styles.formFooterV2}>
            <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={styles.btnSubmitV2} disabled={submitting}>
              {submitting
                ? (isEdit ? "Saving…" : "Creating…")
                : (isEdit ? "Save Changes" : "Add Teacher")}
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
function UserIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
    </svg>
  );
}
function BriefcaseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
    </svg>
  );
}
function FullTimeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
function PartTimeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2v10l4 4" /><path d="M3.05 11a9 9 0 1 0 .5-4" />
    </svg>
  );
}
