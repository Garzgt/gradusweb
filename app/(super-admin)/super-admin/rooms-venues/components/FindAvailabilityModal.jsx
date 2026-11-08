"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useRef, useState } from "react";
import VenueTypeTag from "./VenueTypeTag";
import { getVenueAvailabilityForSlotAction } from "../actions/venueActions";
import { VENUE_TYPE_OPTIONS, getVenueTypeAccent } from "../utils/venueUtils";
import styles from "../page.module.css";

// This feature is for checking physical, on-campus rooms — off-campus
// venues are excluded, both from the type filter and (service-side) from
// the results themselves, so this list only ever needs to match what the
// query can actually return.
const AVAILABILITY_VENUE_TYPE_OPTIONS = VENUE_TYPE_OPTIONS.filter((o) => o.value !== "off_campus");

const DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

// 07:00 is SCHEDULE_START's default (lib/scheduling/timeSlotUtils.js). 20:30
// is MAX_DAY_END_TIME (lib/schedulingHours.js) — the hard app-wide ceiling
// on Manage's own display window, which every real booking is bounded by
// regardless of generation's own (possibly smaller) ceiling. Together these
// are the true outer bound of every possible real booking, so hardcoding
// them here avoids an extra query + loading state just to narrow a range
// that can never actually extend past this anyway. Known gap, not fixed
// here (flagged in the Configurable Generation Start Time plan as
// out-of-scope): if generation_start_time is ever configured earlier than
// 07:00, a booking between the new start and 07:00 won't show up in this
// modal's results.
const FLOOR_MINS = 7 * 60;
const CEIL_MINS  = 20.5 * 60;

function buildHalfHourMarks() {
  const marks = [];
  for (let m = FLOOR_MINS; m <= CEIL_MINS; m += 30) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    marks.push(`${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
  }
  return marks;
}
const ALL_MARKS = buildHalfHourMarks();

function fmt12(t) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export default function FindAvailabilityModal({ termId, onClose }) {
  const [day, setDay]     = useState(1);
  const [start, setStart] = useState("07:00");
  const [end, setEnd]     = useState("09:00");
  const [venueType, setVenueType] = useState(""); // "" = all types — pure client-side filter, no refetch needed
  const [venues, setVenues] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const ref = useRef(null);
  const requestRef = useRef(0);

  const isValid = day != null && !!start && !!end && start < end;

  // No early-return state reset for the !isValid case — the render below
  // gates everything on `isValid` directly instead, so a stale venues/error
  // from a previous valid query is simply never shown rather than needing
  // to be proactively cleared here.
  useEffect(() => {
    if (!isValid) return;
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    getVenueAvailabilityForSlotAction({ termId, dayOfWeek: day, startTime: start, endTime: end })
      .then((result) => {
        if (requestId !== requestRef.current) return; // stale response — a newer query already superseded this one
        if (result.success) setVenues(result.venues);
        else setError(result.message);
      })
      .finally(() => {
        if (requestId === requestRef.current) setLoading(false);
      });
  }, [day, start, end, termId, isValid]);

  // Close on outside click
  useEffect(() => {
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  // Close on Escape
  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const endOptions = useMemo(
    () => (start ? ALL_MARKS.filter((m) => m > start) : ALL_MARKS),
    [start]
  );

  function handleStartChange(nextStart) {
    setStart(nextStart);
    if (end && end <= nextStart) setEnd("");
  }

  // venueType filters the already-fetched list client-side — Day/Time are
  // the only inputs that need a fresh server query, so narrowing by type
  // never refetches.
  const visibleVenues = useMemo(() => {
    if (!venues) return null;
    return venueType ? venues.filter((v) => v.venue_type === venueType) : venues;
  }, [venues, venueType]);

  const grouped = useMemo(() => {
    if (!visibleVenues) return [];
    return AVAILABILITY_VENUE_TYPE_OPTIONS.map((opt) => ({
      ...opt,
      rows: visibleVenues
        .filter((v) => v.venue_type === opt.value)
        .sort((a, b) =>
          a.isAvailable !== b.isAvailable
            ? (a.isAvailable ? -1 : 1)
            : a.name.localeCompare(b.name)
        ),
    })).filter((g) => g.rows.length > 0);
  }, [visibleVenues]);

  const availableCount = visibleVenues?.filter((v) => v.isAvailable).length ?? 0;
  const totalCount = visibleVenues?.length ?? 0;
  const availablePct = totalCount > 0 ? Math.round((availableCount / totalCount) * 100) : 0;

  return (
    <div className={styles.formOverlay}>
      <div className={styles.faPanel} ref={ref} role="dialog" aria-modal="true" aria-label="Find room availability">

        {/* Header — same gradient as the Add/Edit Venue modal (VenueForm.jsx's
            HEADER_GRADIENT), for a consistent color theme across every modal
            on this page rather than a one-off accent for this feature. */}
        <div className={styles.vfHeader} style={{ background: "linear-gradient(135deg, #1c3356 0%, #2a4d7f 100%)" }}>
          <div className={styles.vfHeaderLeft}>
            <div className={styles.vfHeaderIcon}><SearchClockIconLg /></div>
            <div>
              <p className={styles.vfHeaderName}>Find Room Availability</p>
              <p className={styles.vfHeaderSub}>See every free venue for a day and time</p>
            </div>
          </div>
          <button type="button" className={styles.vfCloseBtn} onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className={styles.vfBody}>

          {/* Day picker */}
          <div className={styles.vfSection}>
            <div className={styles.vfSectionHead}>
              <span className={styles.vfSectionIcon}><CalendarIcon /></span>
              Day
            </div>
            <div className={styles.faDayRow}>
              {DAYS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  className={`${styles.faDayChip} ${day === d.value ? styles.faDayChipActive : ""}`}
                  onClick={() => setDay(d.value)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time range */}
          <div className={styles.vfSection}>
            <div className={styles.vfSectionHead}>
              <span className={styles.vfSectionIcon}><ClockIcon /></span>
              Time Range
            </div>
            <div className={styles.faTimeRow}>
              <div className={styles.faTimeSelectWrap}>
                <select
                  className={styles.vfInput}
                  value={start}
                  onChange={(e) => handleStartChange(e.target.value)}
                  aria-label="Start time"
                >
                  {ALL_MARKS.map((t) => (
                    <option key={t} value={t}>{fmt12(t)}</option>
                  ))}
                </select>
              </div>
              <span className={styles.faTimeSep}>to</span>
              <div className={styles.faTimeSelectWrap}>
                <select
                  className={styles.vfInput}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  aria-label="End time"
                >
                  <option value="">End</option>
                  {endOptions.map((t) => (
                    <option key={t} value={t}>{fmt12(t)}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Venue type filter */}
          <div className={styles.vfSection}>
            <div className={styles.vfSectionHead}>
              <span className={styles.vfSectionIcon}><TypeIcon /></span>
              Venue Type
            </div>
            <select
              className={styles.vfInput}
              value={venueType}
              onChange={(e) => setVenueType(e.target.value)}
              aria-label="Filter by venue type"
            >
              <option value="">All Types</option>
              {AVAILABILITY_VENUE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Results */}
          <div className={styles.vfSection} aria-live="polite">
            {!isValid && (
              <div className={styles.faPrompt}>
                <span className={styles.faPromptIcon}><SearchClockIconLg /></span>
                <p>Pick a day and time range to see which rooms are free.</p>
              </div>
            )}

            {isValid && loading && (
              <div className={styles.faPrompt}>
                <div className={styles.faSpinner} />
                <p>Checking venues…</p>
              </div>
            )}

            {isValid && !loading && error && (
              <div className={styles.faPrompt} style={{ color: "#dc2626" }}>
                <p>{error}</p>
              </div>
            )}

            {isValid && !loading && !error && venues && (
              venues.length === 0 ? (
                <div className={styles.faPrompt}>
                  <p>No active venues are configured yet.</p>
                </div>
              ) : totalCount === 0 ? (
                <div className={styles.faPrompt}>
                  <p>No active {AVAILABILITY_VENUE_TYPE_OPTIONS.find((o) => o.value === venueType)?.label.toLowerCase()} venues.</p>
                </div>
              ) : (
                <>
                  <div className={styles.faSummaryBar}>
                    <span>
                      <strong>{availableCount}</strong> of {totalCount} rooms available
                      {" — "}{DAYS.find((d) => d.value === day)?.label} {fmt12(start)}–{fmt12(end)}
                    </span>
                    <span className={styles.faSummaryBarTrack}>
                      <span className={styles.faSummaryBarFill} style={{ width: `${availablePct}%` }} />
                    </span>
                  </div>

                  {grouped.map((group) => (
                    <div key={group.value} className={styles.faGroup}>
                      <div className={styles.faGroupHead}>
                        <span className={styles.faGroupDot} style={{ background: getVenueTypeAccent(group.value) }} />
                        {group.label}
                        <span className={styles.faGroupCount}>{group.rows.length}</span>
                      </div>
                      <div className={styles.faCardGrid}>
                        {group.rows.map((v) => (
                          <VenueResultCard key={v.id} venue={v} />
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              )
            )}
          </div>
        </div>

        <div className={styles.vfFooter}>
          <button type="button" className={styles.btnCancel} onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function VenueResultCard({ venue }) {
  return (
    <div className={`${styles.faCard} ${venue.isAvailable ? styles.faCardAvailable : styles.faCardBusy}`}>
      <div className={styles.faCardHead}>
        <div className={styles.faCardHeadText}>
          <p className={styles.faCardName}>{venue.name}</p>
          <div className={styles.faCardMeta}>
            <VenueTypeTag venueType={venue.venue_type} />
            {venue.venue_subtype && <span className={styles.faCardSubtype}>{venue.venue_subtype}</span>}
          </div>
        </div>
        <span className={venue.isAvailable ? styles.faStatusAvail : styles.faStatusBusy}>
          {venue.isAvailable ? "Available" : "Busy"}
        </span>
      </div>

      {!venue.isAvailable && venue.conflicts.length > 0 && (
        <div className={styles.faConflictList}>
          {venue.conflicts.map((c, i) => (
            <div key={i} className={styles.faConflictRow}>
              <span className={styles.faConflictSubject}>{c.subjectCode}</span>
              <span className={styles.faConflictDetail}>
                {c.sectionCode} · {c.teacherName} · {fmt12(c.startTime)}–{fmt12(c.endTime)}
              </span>
            </div>
          ))}
        </div>
      )}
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
function CalendarIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
function TypeIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18" /><path d="M9 21V9" />
    </svg>
  );
}
function SearchClockIconLg() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
      <polyline points="11 8 11 11 13 12.5" />
    </svg>
  );
}
