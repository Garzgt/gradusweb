"use client";
import { useState, useEffect } from "react";
import styles from "../page.module.css";
import ScheduleTable from "./ScheduleTable";
import VenueUsageTable from "./VenueUsageTable";
import { getEntriesForVenue } from "../actions/reportActions";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

function termSemLabel(t) {
  if (!t) return "—";
  return t.is_summer ? "Summer Term" : (SEMESTER_LABEL[t.semester] ?? `Sem ${t.semester ?? "—"}`);
}

function ChevronDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

const VENUE_TYPE_OPTIONS = [
  { value: "lecture",   label: "Lecture Room" },
  { value: "lab",       label: "Laboratory" },
  { value: "open_area", label: "Open Area" },
];

function venueTypeBadgeClass(type) {
  if (type === "lab")       return styles.venueTypeLab;
  if (type === "open_area") return styles.venueTypeOpen;
  return styles.venueTypeLecture;
}

function venueTypeLabel(type) {
  return VENUE_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type ?? "—";
}

function VenueInfoBar({ venue, entries, activeTerm }) {
  const conflictCount = entries.filter((e) => e.conflict_flag).length;
  const totalMins     = entries.reduce((acc, e) => acc + (e.duration_minutes ?? 0), 0);
  const totalHours    = (totalMins / 60).toFixed(1);

  return (
    <div className={styles.venueInfoBar}>
      <div className={styles.venueInfoLeft}>
        <span className={styles.venueNameBadge}>{venue.name}</span>
        <div className={styles.venueMeta}>
          <p className={styles.venueMetaTitle}>
            <span className={`${styles.venueTypeBadge} ${venueTypeBadgeClass(venue.venue_type)}`}>
              {venueTypeLabel(venue.venue_type)}
            </span>
            {venue.venue_subtype && (
              <span style={{ marginLeft: 6, fontSize: "0.78rem", color: "#6b7d94" }}>
                · {venue.venue_subtype.replace(/_/g, " ")}
              </span>
            )}
          </p>
          <p className={styles.venueMetaSub}>
            {activeTerm?.school_year ?? "—"} · {termSemLabel(activeTerm)}
          </p>
        </div>
      </div>
      <div className={styles.venueInfoStats}>
        <div className={styles.venueStat}>
          <span className={styles.venueStatValue}>{entries.length}</span>
          <span className={styles.venueStatLabel}>Scheduled</span>
        </div>
        <div className={styles.venueStat}>
          <span className={`${styles.venueStatValue} ${conflictCount > 0 ? styles.venueStatValueConflict : ""}`}>
            {conflictCount}
          </span>
          <span className={styles.venueStatLabel}>Conflicts</span>
        </div>
        <div className={styles.venueStat}>
          <span className={styles.venueStatValue}>{totalHours}h</span>
          <span className={styles.venueStatLabel}>Weekly Hrs</span>
        </div>
      </div>
    </div>
  );
}

export default function VenueScheduleReport({ activeTerm, venues, totalEntries, dayEndTime, dayStartTime, gridHourlyView }) {
  const [selectedType,    setSelectedType]    = useState("");
  const [selectedVenueId, setSelectedVenueId] = useState("");
  const [entries,         setEntries]         = useState([]);
  const [isFetching,      setIsFetching]      = useState(false);
  const [fetchError,      setFetchError]      = useState(null);

  const filteredVenues = selectedType
    ? venues.filter((v) => v.venue_type === selectedType)
    : venues;

  const selectedVenue = venues.find((v) => v.id === selectedVenueId) ?? null;

  function handleTypeChange(type) {
    setSelectedType(type);
    setSelectedVenueId("");
    setEntries([]);
    setFetchError(null);
  }

  function handleVenueChange(id) {
    setSelectedVenueId(id);
    setEntries([]);
    setFetchError(null);
    if (!id) return;
    setIsFetching(true);
  }

  useEffect(() => {
    if (!selectedVenueId || !activeTerm?.id) return;
    const venueId = selectedVenueId;
    const termId  = activeTerm.id;

    getEntriesForVenue(venueId, termId)
      .then((data) => {
        if (selectedVenueId === venueId) {
          setEntries(data);
          setIsFetching(false);
        }
      })
      .catch((err) => {
        if (selectedVenueId === venueId) {
          setFetchError(err.message ?? "Failed to load schedule.");
          setIsFetching(false);
        }
      });
  }, [selectedVenueId, activeTerm?.id]);

  return (
    <div className={styles.page}>

      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Reports</span>
          <h1 className={styles.pageTitle}>Room / Venue Schedules</h1>
          <p className={styles.pageSubtitle}>
            View the generated timetable for any room or venue in the active term.
          </p>
          <div className={styles.metaRow}>
            {activeTerm ? (
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                {activeTerm.school_year} · {termSemLabel(activeTerm)}
              </span>
            ) : (
              <span className={styles.metaPill}>No active term</span>
            )}
            <span className={styles.metaPill}>{venues.length} venues</span>
            <span className={styles.metaPill}>{totalEntries} entries</span>
          </div>
        </div>
      </div>

      {/* Filter bar: type dropdown + venue dropdown */}
      <div className={styles.filterBar}>
        <div className={styles.filterRow}>

          <div className={`${styles.filterSelectWrap} ${styles.filterSelectMed} ${selectedType !== "" ? styles.filterSelectActive : ""}`}>
            <select
              className={styles.filterSelect}
              value={selectedType}
              onChange={(e) => handleTypeChange(e.target.value)}
              aria-label="Filter by venue type"
            >
              <option value="">Type</option>
              {VENUE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

          <div className={`${styles.filterSelectWrap} ${styles.filterSelectWide} ${selectedVenueId !== "" ? styles.filterSelectActive : ""}`}>
            <select
              className={styles.filterSelect}
              value={selectedVenueId}
              onChange={(e) => handleVenueChange(e.target.value)}
              disabled={filteredVenues.length === 0}
              aria-label="Select venue"
            >
              <option value="">
                {filteredVenues.length === 0 && selectedType
                  ? "No venues for this type"
                  : "— Select a venue —"}
              </option>
              {filteredVenues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

        </div>
      </div>

      {/* Content area */}
      {!selectedVenueId ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconBlue}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>Select a venue to view its timetable</p>
          <p className={styles.emptySub}>
            Filter by room type, then pick a venue from the dropdown to load its schedule.
          </p>
        </div>
      ) : isFetching ? (
        <div className={styles.emptyCard}>
          <div className={styles.loadingWrap}>
            <div className={styles.loadingSpinner} />
            Loading timetable…
          </div>
        </div>
      ) : fetchError ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>Failed to load timetable</p>
          <p className={styles.emptySub}>{fetchError}</p>
        </div>
      ) : (
        <>
          <VenueInfoBar
            venue={selectedVenue}
            entries={entries}
            activeTerm={activeTerm}
          />

          {entries.length === 0 ? (
            <div className={styles.emptyCard}>
              <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </div>
              <p className={styles.emptyTitle}>No schedule entries for this venue</p>
              <p className={styles.emptySub}>
                No timetable rows were assigned to this venue in the active term.
              </p>
            </div>
          ) : (
            <div className={styles.tableCard}>
              <ScheduleTable entries={entries} dayEndTime={dayEndTime} dayStartTime={dayStartTime} gridHourlyView={gridHourlyView} />
            </div>
          )}

          <VenueUsageTable entries={entries} />
        </>
      )}

    </div>
  );
}
