"use client";

import { useState } from "react";
import { createVenueAction, updateVenueAction } from "../actions/venueActions";
import {
  VENUE_TYPE_OPTIONS,
  VENUE_SUBTYPE_OPTIONS_BY_TYPE,
  getVenueSubtypeOptions,
} from "../utils/venueUtils";
import styles from "../page.module.css";

export default function VenueForm({ venue, onCancel, onSuccess, onError }) {
  const isEdit = !!venue;

  const [fields, setFields] = useState({
    name: venue?.name ?? "",
    venue_type: venue?.venue_type ?? "",
    venue_subtype: venue?.venue_subtype ?? "",
    capacity: venue?.capacity ?? "",
    is_active: venue?.is_active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const subtypeOptions = getVenueSubtypeOptions(fields.venue_type);

  function handleVenueTypeChange(value) {
    const subtypes = VENUE_SUBTYPE_OPTIONS_BY_TYPE[value] ?? [];
    setFields((prev) => ({
      ...prev,
      venue_type: value,
      venue_subtype: value ? (subtypes[0]?.value ?? "") : "",
    }));
    setErrors((e) => ({ ...e, venue_type: undefined, venue_subtype: undefined }));
  }

  function set(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate() {
    const errs = {};
    if (!fields.name.trim()) errs.name = "Venue name is required.";
    else if (fields.name.trim().length > 120) errs.name = "Max 120 characters.";
    if (!fields.venue_type) errs.venue_type = "Venue type is required.";
    if (fields.venue_type && !fields.venue_subtype) errs.venue_subtype = "Subtype is required.";
    if (fields.capacity !== "" && fields.capacity !== null) {
      const cap = Number(fields.capacity);
      if (isNaN(cap) || cap < 1) errs.capacity = "Capacity must be at least 1.";
      else if (cap > 9999) errs.capacity = "Capacity cannot exceed 9999.";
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
    const payload = {
      name: fields.name.trim(),
      venue_type: fields.venue_type,
      venue_subtype: fields.venue_subtype || null,
      capacity: fields.capacity !== "" ? Number(fields.capacity) : null,
      is_active: fields.is_active,
    };

    const result = isEdit
      ? await updateVenueAction(venue.id, payload)
      : await createVenueAction(payload);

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
        <h2 className={styles.formTitle}>{isEdit ? "Edit Venue" : "Add Venue"}</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.formSection}>
            <p className={styles.formSectionTitle}>Venue Identity</p>
            <div className={styles.formGrid}>
              {/* Name */}
              <div className={styles.formFieldFull}>
                <label className={styles.formLabel}>Venue Name</label>
                <input
                  className={`${styles.input} ${errors.name ? styles.inputError : ""}`}
                  type="text"
                  placeholder="e.g. Room 101, Computer Lab A"
                  value={fields.name}
                  onChange={(e) => set("name", e.target.value)}
                  disabled={submitting}
                />
                {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
              </div>

              {/* Venue Type */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>Venue Type</label>
                <select
                  className={`${styles.input} ${errors.venue_type ? styles.inputError : ""}`}
                  value={fields.venue_type}
                  onChange={(e) => handleVenueTypeChange(e.target.value)}
                  disabled={submitting}
                >
                  <option value="">Select type</option>
                  {VENUE_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {errors.venue_type && (
                  <span className={styles.fieldError}>{errors.venue_type}</span>
                )}
              </div>

              {/* Venue Subtype */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>Venue Subtype</label>
                <select
                  className={`${styles.input} ${errors.venue_subtype ? styles.inputError : ""}`}
                  value={fields.venue_subtype}
                  onChange={(e) => set("venue_subtype", e.target.value)}
                  disabled={submitting || !fields.venue_type}
                >
                  <option value="">
                    {fields.venue_type ? "Select subtype" : "Select type first"}
                  </option>
                  {subtypeOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {errors.venue_subtype && (
                  <span className={styles.fieldError}>{errors.venue_subtype}</span>
                )}
                {fields.venue_type && subtypeOptions.length > 0 && (
                  <span className={styles.helperText}>Auto-selected based on venue type.</span>
                )}
              </div>
            </div>
          </div>

          <div className={styles.formSection}>
            <p className={styles.formSectionTitle}>Details</p>
            <div className={styles.formGrid}>
              {/* Capacity */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>Capacity (optional)</label>
                <input
                  className={`${styles.input} ${errors.capacity ? styles.inputError : ""}`}
                  type="number"
                  min="1"
                  max="9999"
                  placeholder="e.g. 40"
                  value={fields.capacity}
                  onChange={(e) => set("capacity", e.target.value)}
                  disabled={submitting}
                />
                {errors.capacity && (
                  <span className={styles.fieldError}>{errors.capacity}</span>
                )}
              </div>

              {/* Status */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>Status</label>
                <label className={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={fields.is_active}
                    onChange={(e) => set("is_active", e.target.checked)}
                    disabled={submitting}
                  />
                  Active venue
                </label>
              </div>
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
                ? isEdit ? "Saving…" : "Creating…"
                : isEdit ? "Save Changes" : "Add Venue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
