"use client";

import { useState } from "react";
import { createVenueAction, updateVenueAction } from "../actions/venueActions";
import {
  VENUE_TYPE_OPTIONS,
  VENUE_SUBTYPE_OPTIONS_BY_TYPE,
  getVenueSubtypeOptions,
} from "../utils/venueUtils";
import styles from "../page.module.css";

/* Per-type config: icon, accent colours */
const TYPE_CONFIG = {
  lecture: {
    label: "Lecture Room",
    gradient: "linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)",
    accent: "#3b82f6",
    light: "#eff6ff",
    border: "#bfdbfe",
    icon: <LectureIcon />,
  },
  lab: {
    label: "Laboratory",
    gradient: "linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)",
    accent: "#7c3aed",
    light: "#f5f3ff",
    border: "#ddd6fe",
    icon: <LabIcon />,
  },
  open_area: {
    label: "Open Area",
    gradient: "linear-gradient(135deg, #15803d 0%, #16a34a 100%)",
    accent: "#16a34a",
    light: "#f0fdf4",
    border: "#bbf7d0",
    icon: <OpenAreaIcon />,
  },
  off_campus: {
    label: "Off Campus",
    gradient: "linear-gradient(135deg, #c2410c 0%, #ea580c 100%)",
    accent: "#ea580c",
    light: "#fff7ed",
    border: "#fed7aa",
    icon: <OffCampusIcon />,
  },
};

const DEFAULT_GRADIENT = "linear-gradient(135deg, #1c3356 0%, #2a4d7f 100%)";

export default function VenueForm({ venue, onCancel, onSuccess, onError }) {
  const isEdit = !!venue;

  const [fields, setFields] = useState({
    name:         venue?.name         ?? "",
    venue_type:   venue?.venue_type   ?? "",
    venue_subtype: venue?.venue_subtype ?? "",
    capacity:     venue?.capacity     ?? "",
    is_active:    venue?.is_active    ?? true,
  });
  const [errors, setErrors]         = useState({});
  const [submitting, setSubmitting] = useState(false);

  const subtypeOptions = getVenueSubtypeOptions(fields.venue_type);
  const typeConf       = TYPE_CONFIG[fields.venue_type] ?? null;

  function handleTypeChange(value) {
    const subtypes = VENUE_SUBTYPE_OPTIONS_BY_TYPE[value] ?? [];
    setFields((prev) => ({
      ...prev,
      venue_type:    value,
      venue_subtype: subtypes[0]?.value ?? "",
    }));
    setErrors((e) => ({ ...e, venue_type: undefined, venue_subtype: undefined }));
  }

  function set(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((e)    => ({ ...e, [key]: undefined }));
  }

  function stepCapacity(delta) {
    const current = fields.capacity === "" ? 0 : Number(fields.capacity);
    const next = Math.min(9999, Math.max(1, current + delta));
    set("capacity", next);
  }

  function validate() {
    const errs = {};
    if (!fields.name.trim())     errs.name = "Venue name is required.";
    else if (fields.name.trim().length > 120) errs.name = "Max 120 characters.";
    if (!fields.venue_type)      errs.venue_type = "Venue type is required.";
    if (fields.venue_type && !fields.venue_subtype) errs.venue_subtype = "Subtype is required.";
    if (fields.capacity !== "" && fields.capacity !== null) {
      const cap = Number(fields.capacity);
      if (isNaN(cap) || cap < 1)   errs.capacity = "Capacity must be at least 1.";
      else if (cap > 9999)          errs.capacity = "Capacity cannot exceed 9999.";
    }
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    const payload = {
      name:          fields.name.trim(),
      venue_type:    fields.venue_type,
      venue_subtype: fields.venue_subtype || null,
      capacity:      fields.capacity !== "" ? Number(fields.capacity) : null,
      is_active:     fields.is_active,
    };

    const result = isEdit
      ? await updateVenueAction(venue.id, payload)
      : await createVenueAction(payload);

    setSubmitting(false);
    if (result.success) onSuccess();
    else onError(result.message);
  }

  const headerGradient = typeConf?.gradient ?? DEFAULT_GRADIENT;
  const namePreview    = fields.name.trim() || (isEdit ? "Venue" : "New Venue");

  return (
    <div className={styles.formOverlay}>
      <div className={styles.vfPanel}>

        {/* ── Header ── */}
        <div className={styles.vfHeader} style={{ background: headerGradient }}>
          <div className={styles.vfHeaderLeft}>
            <div className={styles.vfHeaderIcon}>
              {typeConf ? typeConf.icon : <BuildingIconLg />}
            </div>
            <div>
              <p className={styles.vfHeaderName}>{namePreview}</p>
              <p className={styles.vfHeaderSub}>
                {typeConf
                  ? typeConf.label
                  : isEdit ? "Edit venue" : "New venue — select a type below"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.vfCloseBtn}
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className={styles.vfBody}>

          {/* ── Venue Type cards ── */}
          <div className={styles.vfSection}>
            <div className={styles.vfSectionHead}>
              <span className={styles.vfSectionIcon}><TypeIcon /></span>
              Venue Type <span className={styles.vfReq}>*</span>
            </div>

            <div className={styles.vfTypeGrid}>
              {VENUE_TYPE_OPTIONS.map((opt) => {
                const conf    = TYPE_CONFIG[opt.value];
                const active  = fields.venue_type === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`${styles.vfTypeCard} ${active ? styles.vfTypeCardActive : ""}`}
                    style={active ? {
                      borderColor: conf.accent,
                      background:  conf.light,
                    } : {}}
                    onClick={() => handleTypeChange(opt.value)}
                    disabled={submitting}
                  >
                    <span
                      className={styles.vfTypeCardIcon}
                      style={active ? { background: conf.accent, color: "#fff", borderColor: conf.accent } : {}}
                    >
                      {conf.icon}
                    </span>
                    <span className={styles.vfTypeCardLabel}
                      style={active ? { color: conf.accent } : {}}
                    >
                      {opt.label}
                    </span>
                    {active && (
                      <span className={styles.vfTypeCardCheck}
                        style={{ color: conf.accent }}
                      >
                        <CheckIcon />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {errors.venue_type && <span className={styles.vfFieldError}>{errors.venue_type}</span>}
          </div>

          {/* ── Subtype pills ── */}
          {fields.venue_type && subtypeOptions.length > 0 && (
            <div className={styles.vfSection}>
              <div className={styles.vfSectionHead}>
                <span className={styles.vfSectionIcon}><SubtypeIcon /></span>
                Subtype <span className={styles.vfReq}>*</span>
              </div>
              <div className={styles.vfPillRow}>
                {subtypeOptions.map((opt) => {
                  const active = fields.venue_subtype === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`${styles.vfPill} ${active ? styles.vfPillActive : ""}`}
                      style={active && typeConf ? {
                        borderColor: typeConf.accent,
                        background:  typeConf.light,
                        color:       typeConf.accent,
                      } : {}}
                      onClick={() => set("venue_subtype", opt.value)}
                      disabled={submitting}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {errors.venue_subtype && <span className={styles.vfFieldError}>{errors.venue_subtype}</span>}
            </div>
          )}

          {/* ── Venue details ── */}
          <div className={styles.vfSection}>
            <div className={styles.vfSectionHead}>
              <span className={styles.vfSectionIcon}><InfoIcon /></span>
              Venue Details
            </div>

            {/* Name */}
            <div className={styles.vfField} style={{ marginBottom: 12 }}>
              <label className={styles.vfLabel}>
                Venue Name <span className={styles.vfReq}>*</span>
              </label>
              <input
                className={`${styles.vfInput} ${errors.name ? styles.vfInputError : ""}`}
                type="text"
                placeholder="e.g. Room 101, Computer Lab A"
                value={fields.name}
                onChange={(e) => set("name", e.target.value)}
                disabled={submitting}
              />
              {errors.name && <span className={styles.vfFieldError}>{errors.name}</span>}
            </div>

            {/* Capacity stepper */}
            <div className={styles.vfCapacityCard}>
              <div>
                <p className={styles.vfCapacityLabel}>Capacity <span className={styles.vfOpt}>optional</span></p>
                <p className={styles.vfCapacitySub}>Maximum number of students (1–9999)</p>
                {errors.capacity && <span className={styles.vfFieldError}>{errors.capacity}</span>}
              </div>
              <div className={styles.vfStepperControls}>
                <button type="button" className={styles.vfStepperBtn}
                  onClick={() => stepCapacity(-10)} disabled={submitting || !fields.capacity || fields.capacity <= 1}>
                  −10
                </button>
                <button type="button" className={styles.vfStepperBtn}
                  onClick={() => stepCapacity(-1)}  disabled={submitting || !fields.capacity || fields.capacity <= 1}>
                  −
                </button>
                <input
                  className={styles.vfStepperInput}
                  type="number"
                  min="1"
                  max="9999"
                  placeholder="—"
                  value={fields.capacity}
                  onChange={(e) => set("capacity", e.target.value)}
                  disabled={submitting}
                />
                <button type="button" className={styles.vfStepperBtn}
                  onClick={() => stepCapacity(1)}  disabled={submitting || fields.capacity >= 9999}>
                  +
                </button>
                <button type="button" className={styles.vfStepperBtn}
                  onClick={() => stepCapacity(10)} disabled={submitting || fields.capacity >= 9999}>
                  +10
                </button>
              </div>
            </div>
          </div>

          {/* ── Status toggle ── */}
          <div className={styles.vfToggleRow}>
            <div>
              <p className={styles.vfToggleLabel}>Active</p>
              <p className={styles.vfToggleSub}>Venue appears in scheduling and room assignments</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={fields.is_active}
              className={`${styles.vfToggle} ${fields.is_active ? styles.vfToggleOn : styles.vfToggleOff}`}
              onClick={() => set("is_active", !fields.is_active)}
              disabled={submitting}
            >
              <span className={styles.vfToggleThumb} />
            </button>
          </div>

          {/* ── Footer ── */}
          <div className={styles.vfFooter}>
            <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className={styles.vfBtnSubmit}
              style={typeConf ? { background: typeConf.gradient } : {}}
              disabled={submitting}
            >
              {submitting
                ? (isEdit ? "Saving…" : "Adding…")
                : (isEdit ? "Save Changes" : "Add Venue")}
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
function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
function BuildingIconLg() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18" /><path d="M9 21V9" />
    </svg>
  );
}
function TypeIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}
function SubtypeIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}
function InfoIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}
function LectureIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}
function LabIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 3h6v6l3 9H6L9 9V3z" /><line x1="9" y1="3" x2="15" y2="3" />
    </svg>
  );
}
function OpenAreaIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}
function OffCampusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="10" r="3" /><path d="M12 2a8 8 0 0 1 8 8c0 5.25-8 13-8 13S4 15.25 4 10a8 8 0 0 1 8-8z" />
    </svg>
  );
}
