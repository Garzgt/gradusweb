"use client";
import { useEffect, useRef, useState } from "react";
import { getAvailableVenues } from "../actions/manageActions";
import styles from "../page.module.css";

const VENUE_TYPE_LABELS = {
  lecture:   "Lecture",
  lab:       "Lab",
  open_area: "Open Area",
  other:     "Other",
};

export default function VenueEditPopover({ state, termId, onSelect, onClose }) {
  const [venues,  setVenues]  = useState([]);
  const [query,   setQuery]   = useState("");
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const ref       = useRef(null);
  const inputRef  = useRef(null);

  // Load venues when popover opens
  useEffect(() => {
    if (!state) return;
    setQuery("");
    setError(null);
    setLoading(true);
    getAvailableVenues({
      termId,
      dayOfWeek:       state.entry.day_of_week,
      startTime:       state.entry.start_time,
      endTime:         state.entry.end_time,
      excludeEntryId:  state.entry.id,
      subjectType:     state.entry.subjects?.subject_type ?? "",
      sessionType:     state.entry.session_type ?? "",
      deliveryPattern: state.entry.subjects?.delivery_pattern ?? "",
      requiredVenueSubtype: state.entry.subjects?.required_venue_subtype ?? null,
      programCode:     state.programCode ?? "",
    })
      .then(data => {
        // Sort: available first, then current, then unavailable; alphabetical within group
        const current = state.entry.venue_id;
        const sorted  = [...data].sort((a, b) => {
          if (a.id === current) return -1;
          if (b.id === current) return 1;
          if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
        setVenues(sorted);
      })
      .catch(e => setError(e.message ?? "Failed to load venues"))
      .finally(() => setLoading(false));
    // Focus search input
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [state?.entry?.id]);

  // Close on outside click
  useEffect(() => {
    if (!state) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [state, onClose]);

  // Close on Escape
  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!state) return null;

  // Position popover near the button rect
  const { rect } = state;
  const top  = Math.min(rect.bottom + 6, window.innerHeight - 320);
  const left = Math.min(rect.left, window.innerWidth - 270);

  const filtered = venues.filter(v =>
    v.name.toLowerCase().includes(query.toLowerCase()) ||
    (v.venue_type ?? "").toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      ref={ref}
      className={styles.venuePop}
      style={{ top, left, position: "fixed" }}
    >
      {/* Header */}
      <div className={styles.venuePopHeader}>
        <p className={styles.venuePopTitle}>Change Venue</p>
        <p className={styles.venuePopSub}>
          {state.entry.subjects?.subject_code ?? "—"} · {state.entry.start_time}–{state.entry.end_time}
          {state.entry.session_type ? ` · ${state.entry.session_type.charAt(0).toUpperCase() + state.entry.session_type.slice(1)}` : ""}
        </p>
      </div>

      {/* Search */}
      <input
        ref={inputRef}
        className={styles.venuePopSearch}
        placeholder="Search venue…"
        value={query}
        onChange={e => setQuery(e.target.value)}
      />

      {/* List */}
      <div className={styles.venuePopList}>
        {loading && (
          <div className={styles.venuePopLoading}>
            <div className={styles.loadingSpinner} style={{ margin: "0 auto 8px" }} />
            Loading venues…
          </div>
        )}
        {error && (
          <div className={styles.venuePopEmpty} style={{ color: "#dc2626" }}>{error}</div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className={styles.venuePopEmpty}>No venues match "{query}"</div>
        )}
        {!loading && !error && filtered.map(venue => {
          const isCurrent  = venue.id === state.entry.venue_id;
          const isDisabled = !isCurrent && !venue.isAvailable;
          return (
            <button
              key={venue.id}
              type="button"
              className={`${styles.venuePopItem} ${isCurrent ? styles.venuePopItemActive : ""} ${isDisabled ? styles.venuePopItemDisabled : ""}`}
              onClick={() => !isDisabled && onSelect(state.entry, venue)}
              disabled={isDisabled}
              title={isDisabled ? "Room is already booked at this time slot" : undefined}
            >
              <div>
                <div className={styles.venuePopItemName}>{venue.name}</div>
                <div className={styles.venuePopItemType}>
                  {VENUE_TYPE_LABELS[venue.venue_type] ?? venue.venue_type ?? "—"}
                  {venue.capacity ? ` · Cap ${venue.capacity}` : ""}
                </div>
              </div>
              <span className={`${styles.venuePopItemBadge} ${
                isCurrent         ? styles.venuePopItemBadgeCurrent :
                venue.isAvailable ? styles.venuePopItemBadgeAvail :
                                    styles.venuePopItemBadgeBusy
              }`}>
                {isCurrent ? "Current" : venue.isAvailable ? "Free" : "Busy"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
