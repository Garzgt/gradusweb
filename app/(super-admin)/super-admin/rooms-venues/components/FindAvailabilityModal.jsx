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

// 23:30 is MAX_DAY_END_TIME (lib/schedulingHours.js) — the hard app-wide
// ceiling on Manage's own display window, which every real booking is
// bounded by regardless of generation's own (possibly smaller) ceiling, so
// hardcoding it here avoids an extra query + loading state just to narrow a
// range that can never actually extend past this anyway. The floor used to
// be 07:00 (SCHEDULE_START's default), which left a known gap for any
// booking earlier than that — lowered to 06:00 on request to cover that
// case; the query itself has no floor of its own, this only widens what the
// picker lets you choose. Default selected values (start "07:00", end
// "09:00" below) are unchanged — only the earliest you CAN pick moved.
const FLOOR_MINS = 6 * 60;
const CEIL_MINS  = 23.5 * 60;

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

// toMins only reads the first two colon-separated parts, so it treats
// "07:00" and "07:00:00" identically — schedule_entries' start_time/end_time
// come back from the DB as "HH:MM:SS", while the picker's rangeStart/rangeEnd
// are plain "HH:MM". Comparing those two shapes as raw strings is broken
// exactly at a boundary where a class starts right at rangeStart: "07:00" <
// "07:00:00" lexically (a prefix string sorts before a longer string sharing
// it), even though they're the same moment — that produced a bogus
// near-zero-length "free" window at the very start of the range instead of
// correctly treating it as no gap at all. Converting everything to minutes
// first removes the format mismatch entirely.
function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function minsToTimeStr(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// The gaps left over inside [rangeStart, rangeEnd] once every conflict is
// carved out — conflicts are already sorted by startTime (venueService.js),
// so one pass across them is enough. Each conflict is clipped to the
// requested range first, since a real class can start before/end after it
// (e.g. a 6:30-9:00 class against a 7:00-11:00 query only actually eats
// 7:00-9:00 of the window). A room with zero conflicts never calls this —
// the whole range is free by definition — and a room with conflicts but no
// resulting gaps here is genuinely fully busy for the whole range, not
// partial.
function computeFreeWindows(conflicts, rangeStart, rangeEnd) {
  const rangeStartMins = toMins(rangeStart);
  const rangeEndMins   = toMins(rangeEnd);
  const windows = [];
  let cursor = rangeStartMins;
  for (const c of conflicts) {
    const cStart = Math.max(rangeStartMins, toMins(c.startTime));
    const cEnd   = Math.min(rangeEndMins,   toMins(c.endTime));
    if (cStart > cursor) windows.push({ start: minsToTimeStr(cursor), end: minsToTimeStr(cStart) });
    if (cEnd > cursor) cursor = cEnd;
  }
  if (cursor < rangeEndMins) windows.push({ start: minsToTimeStr(cursor), end: minsToTimeStr(rangeEndMins) });
  return windows;
}

// "available" / "partial" / "busy" — available/busy keep the server's own
// isAvailable (zero vs. some conflicts); "partial" is the new middle case,
// some conflicts but still real free time left inside the requested range.
function venueStatus(venue, start, end) {
  if (venue.isAvailable) return "available";
  const freeWindows = computeFreeWindows(venue.conflicts, start, end);
  return freeWindows.length > 0 ? "partial" : "busy";
}
const STATUS_RANK = { available: 0, partial: 1, busy: 2 };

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

  // Available, then Partially Available, then Busy — alphabetical within
  // each tier. Status/free windows depend on the query range, not just the
  // raw venue data, so they're computed here rather than carried on the
  // fetched venue object itself.
  const grouped = useMemo(() => {
    if (!visibleVenues) return [];
    return AVAILABILITY_VENUE_TYPE_OPTIONS.map((opt) => ({
      ...opt,
      rows: visibleVenues
        .filter((v) => v.venue_type === opt.value)
        .map((v) => ({
          ...v,
          status: venueStatus(v, start, end),
          freeWindows: v.isAvailable ? [] : computeFreeWindows(v.conflicts, start, end),
        }))
        .sort((a, b) =>
          STATUS_RANK[a.status] !== STATUS_RANK[b.status]
            ? STATUS_RANK[a.status] - STATUS_RANK[b.status]
            : a.name.localeCompare(b.name)
        ),
    })).filter((g) => g.rows.length > 0);
  }, [visibleVenues, start, end]);

  const totalCount     = visibleVenues?.length ?? 0;
  const availableCount = visibleVenues?.filter((v) => v.isAvailable).length ?? 0;
  const partialCount   = visibleVenues?.filter((v) => !v.isAvailable && computeFreeWindows(v.conflicts, start, end).length > 0).length ?? 0;
  const busyCount      = totalCount - availableCount - partialCount;
  const availablePct   = totalCount > 0 ? Math.round((availableCount / totalCount) * 100) : 0;
  const partialPct     = totalCount > 0 ? Math.round((partialCount / totalCount) * 100) : 0;
  const busyPct        = totalCount > 0 ? Math.round((busyCount / totalCount) * 100) : 0;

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
                      <strong>{availableCount}</strong> fully free
                      {partialCount > 0 && <>, <strong>{partialCount}</strong> partially free</>}
                      {" "}of {totalCount} rooms
                      {" — "}{DAYS.find((d) => d.value === day)?.label} {fmt12(start)}–{fmt12(end)}
                    </span>
                    <span className={styles.faSummaryBarTrack}>
                      <span className={styles.faSummaryBarFill} style={{ width: `${availablePct}%` }} />
                      <span className={styles.faSummaryBarFillPartial} style={{ width: `${partialPct}%` }} />
                      <span className={styles.faSummaryBarFillBusy} style={{ width: `${busyPct}%` }} />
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

const STATUS_CARD_CLASS = { available: "faCardAvailable", partial: "faCardPartial", busy: "faCardBusy" };
const STATUS_BADGE_CLASS = { available: "faStatusAvail", partial: "faStatusPartial", busy: "faStatusBusy" };
const STATUS_LABEL = { available: "Available", partial: "Partially Available", busy: "Busy" };

function VenueResultCard({ venue }) {
  return (
    <div className={`${styles.faCard} ${styles[STATUS_CARD_CLASS[venue.status]]}`}>
      <div className={styles.faCardHead}>
        <div className={styles.faCardHeadText}>
          <p className={styles.faCardName}>{venue.name}</p>
          <div className={styles.faCardMeta}>
            <VenueTypeTag venueType={venue.venue_type} />
            {venue.venue_subtype && <span className={styles.faCardSubtype}>{venue.venue_subtype}</span>}
          </div>
        </div>
        <span className={styles[STATUS_BADGE_CLASS[venue.status]]}>{STATUS_LABEL[venue.status]}</span>
      </div>

      {/* Free windows shown first (the actionable part — this is what you
          can actually book), conflicts after, for both partial and fully
          busy rooms (a fully busy room's conflicts already span the whole
          range, so there's nothing to add there — freeWindows is just
          empty and this section is skipped). */}
      {venue.freeWindows.length > 0 && (
        <div className={styles.faFreeList}>
          {venue.freeWindows.map((w, i) => (
            <span key={i} className={styles.faFreeChip}>
              Free {fmt12(w.start)}–{fmt12(w.end)}
            </span>
          ))}
        </div>
      )}

      {venue.conflicts.length > 0 && (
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
