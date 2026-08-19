"use client";
import { useEffect, useRef, useState } from "react";
import styles from "../page.module.css";

const VENUE_TYPE_LABELS = {
  lecture: "Lecture",
  lab: "Lab",
  open_area: "Open Area",
  off_campus: "Off Campus",
};

// Mirrors the default venue_type a subject needs, matching the same
// subject_type -> venue_type mapping the scheduling engine uses
// (lib/scheduling/venueMapper.js#getVenueRequirements) — kept as a simple
// local approximation here since this is only used to sort/hint the picker,
// not to enforce anything. The engine re-checks the real match at
// generation time regardless of what's picked here.
function inferRequiredVenueType(subject) {
  if (subject?.required_venue_type) return subject.required_venue_type;
  switch (subject?.subject_type) {
    case "pe": return "open_area";
    case "lecture_lab": return null; // could be lecture (lecture half) or lab (lab half) — show both
    case "ojt": return "off_campus";
    default: return "lecture";
  }
}

// An open_area venue with the Lecture Fallback toggle on (e.g. Conference
// Hall) is dual-purpose — usable for PE (matches open_area directly) and,
// via lecture_fallback_enabled, as a substitute lecture room too, per the
// same mechanism venueMapper.js checks at generation time. Treated as a
// completely normal match in both cases — no mismatch, no special badge.
function isCompatibleVenue(venue, requiredType) {
  if (!requiredType) return true;
  if (venue.venue_type === requiredType) return true;
  return requiredType === "lecture" && venue.venue_type === "open_area" && !!venue.lecture_fallback_enabled;
}

export default function PreferredRoomPopover({ state, venues, onSelect, onClear, onClose }) {
  const [query, setQuery] = useState("");
  const ref = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!state) return;
    setQuery("");
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [state?.assignmentId]);

  useEffect(() => {
    if (!state) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [state, onClose]);

  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!state) return null;

  const { rect, subject, currentVenueId } = state;
  const top = Math.min(rect.bottom + 6, window.innerHeight - 340);
  const left = Math.min(rect.left, window.innerWidth - 280);

  const requiredType = inferRequiredVenueType(subject);
  const q = query.trim().toLowerCase();

  const matching = venues.filter((v) => isCompatibleVenue(v, requiredType));
  const other = venues.filter((v) => !isCompatibleVenue(v, requiredType));
  const ordered = [...matching, ...other];

  const filtered = ordered.filter(
    (v) =>
      !q ||
      v.name.toLowerCase().includes(q) ||
      (v.venue_type ?? "").toLowerCase().includes(q)
  );

  return (
    <div ref={ref} className={styles.venuePop} style={{ top, left, position: "fixed" }}>
      <div className={styles.venuePopHeader}>
        <p className={styles.venuePopTitle}>Preferred Room</p>
        <p className={styles.venuePopSub}>
          {subject?.subject_code ?? "—"} · tried first, falls back automatically if busy
        </p>
      </div>

      <input
        ref={inputRef}
        className={styles.venuePopSearch}
        placeholder="Search room…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className={styles.venuePopList}>
        {currentVenueId && (
          <button type="button" className={styles.venuePopClearBtn} onClick={onClear}>
            Clear preference
          </button>
        )}

        {filtered.length === 0 && (
          <div className={styles.venuePopEmpty}>No rooms match &ldquo;{query}&rdquo;</div>
        )}

        {filtered.map((venue) => {
          const isCurrent = venue.id === currentVenueId;
          const isTypeMismatch = !isCompatibleVenue(venue, requiredType);
          return (
            <button
              key={venue.id}
              type="button"
              className={`${styles.venuePopItem} ${isCurrent ? styles.venuePopItemActive : ""}`}
              onClick={() => onSelect(venue)}
              title={isTypeMismatch ? "This room type doesn't match the subject — the preference won't apply during generation" : undefined}
            >
              <div>
                <div className={styles.venuePopItemName}>{venue.name}</div>
                <div className={styles.venuePopItemType}>
                  {VENUE_TYPE_LABELS[venue.venue_type] ?? venue.venue_type ?? "—"}
                  {venue.venue_subtype ? ` · ${venue.venue_subtype}` : ""}
                </div>
              </div>
              {isCurrent ? (
                <span className={`${styles.venuePopItemBadge} ${styles.venuePopItemBadgeCurrent}`}>Current</span>
              ) : isTypeMismatch ? (
                <span className={`${styles.venuePopItemBadge} ${styles.venuePopItemBadgeBusy}`}>Type mismatch</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
