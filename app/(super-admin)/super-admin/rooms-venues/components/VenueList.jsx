"use client";

import { useState, useEffect, useMemo } from "react";
import VenueTypeTag from "./VenueTypeTag";
import VenueForm from "./VenueForm";
import DeleteVenueDialog from "./DeleteVenueDialog";
import FindAvailabilityModal from "./FindAvailabilityModal";
import { toggleVenueActiveAction } from "../actions/venueActions";
import { VENUE_TYPE_OPTIONS } from "../utils/venueUtils";
import styles from "../page.module.css";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

export default function VenueList({ venues, programs, activeTerm }) {
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ venue_type: "", status: "all" });
  const [showCreate, setShowCreate] = useState(false);
  const [showAvailability, setShowAvailability] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return venues.filter((v) => {
      if (filters.venue_type && v.venue_type !== filters.venue_type) return false;
      if (filters.status === "active" && !v.is_active) return false;
      if (filters.status === "inactive" && v.is_active) return false;
      if (q && !v.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [venues, filters, search]);

  const activeCount = venues.filter((v) => v.is_active).length;
  const hasFilters = search !== "" || filters.venue_type !== "" || filters.status !== "all";

  async function handleToggleActive(venue) {
    setPending(venue.id);
    const result = await toggleVenueActiveAction(venue.id, !venue.is_active);
    setPending(null);
    if (result.success) {
      setToast({
        message: `${venue.name} ${!venue.is_active ? "activated" : "deactivated"}.`,
        type: "success",
      });
    } else {
      setToast({ message: result.message || "Action failed.", type: "error" });
    }
  }

  function closeForm() {
    setShowCreate(false);
    setEditTarget(null);
  }

  return (
    <>
      {toast && (
        <div
          className={`${styles.toast} ${
            toast.type === "success" ? styles.toastSuccess : styles.toastError
          }`}
          role="status"
          aria-live="polite"
        >
          <span className={`${styles.toastIconWrap} ${
            toast.type === "success" ? styles.toastIconWrapSuccess : styles.toastIconWrapError
          }`}>
            {toast.type === "success" ? <ToastCheckIcon /> : <ToastAlertIcon />}
          </span>
          <span className={styles.toastMessage}>{toast.message}</span>
          <button className={styles.toastClose} onClick={() => setToast(null)} aria-label="Dismiss">
            <ToastCloseIcon />
          </button>
        </div>
      )}

      {/* Page header */}
      <section className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Master Data</span>
          <h1 className={styles.pageTitle}>Rooms &amp; Venues</h1>
          <p className={styles.pageSubtitle}>
            Manage classrooms, laboratories, open areas, and off-campus venues for scheduling.
          </p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{venues.length} total</span>
            <span className={styles.metaPill}>{activeCount} active</span>
            {activeTerm ? (
              <span className={styles.metaPill}>
                Allowed Programs apply to: AY {activeTerm.school_year} &middot; {activeTerm.is_summer ? "Summer Term" : (SEMESTER_LABEL[activeTerm.semester] ?? `Semester ${activeTerm.semester}`)}
              </span>
            ) : (
              <span className={styles.metaPill}>No active term — Allowed Programs can&apos;t be saved</span>
            )}
          </div>
        </div>
        <div className={styles.pageHeaderActions}>
          <button
            className={styles.btnSecondary}
            onClick={() => setShowAvailability(true)}
            disabled={!activeTerm}
            title={!activeTerm ? "No active term — availability can't be checked." : undefined}
          >
            <SearchClockIcon /> Find Availability
          </button>
          <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
            + Add Venue
          </button>
        </div>
      </section>

      {/* Filter bar */}
      <div className={styles.filterBar}>
        <div className={styles.filterRow}>
          {/* Search */}
          <div className={styles.filterSearchWrap}>
            <SearchIcon />
            <input
              className={styles.filterSearch}
              type="text"
              placeholder="Search by venue name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className={styles.filterSearchClear}
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <ClearIcon />
              </button>
            )}
          </div>

          {/* Type */}
          <div className={`${styles.filterSelectWrap} ${styles.filterSelectMed} ${filters.venue_type !== "" ? styles.filterSelectActive : ""}`}>
            <select
              className={styles.filterSelect}
              value={filters.venue_type}
              onChange={(e) => setFilters((f) => ({ ...f, venue_type: e.target.value }))}
              aria-label="Filter by type"
            >
              <option value="">Type</option>
              {VENUE_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

          {/* Status */}
          <div className={`${styles.filterSelectWrap} ${filters.status !== "all" ? styles.filterSelectActive : ""}`}>
            <select
              className={styles.filterSelect}
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              aria-label="Filter by status"
            >
              <option value="all">Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>
        </div>
      </div>

      {/* Grid or empty state */}
      {filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <BuildingIcon />
          </span>
          <h2 className={styles.emptyTitle}>
            {venues.length === 0 ? "No venues yet" : "No venues match your filters"}
          </h2>
          <p className={styles.emptyBody}>
            {venues.length === 0
              ? "Add classrooms, labs, and other spaces available for scheduling."
              : "Try adjusting your filters to see more venues."}
          </p>
          {venues.length === 0 && (
            <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
              Add First Venue
            </button>
          )}
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Venue</th>
                <th>Venue Type</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((venue) => {
                const isPending = pending === venue.id;
                return (
                  <tr key={venue.id}>
                    <td>
                      <span className={styles.venueNameCell}>{venue.name}</span>
                    </td>
                    <td>
                      <VenueTypeTag venueType={venue.venue_type} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`${styles.statusBadge} ${
                          venue.is_active ? styles.statusBadgeActive : styles.statusBadgeInactive
                        }`}
                        onClick={() => handleToggleActive(venue)}
                        disabled={isPending}
                        title={venue.is_active ? "Click to deactivate" : "Click to activate"}
                      >
                        <span className={styles.statusDot} />
                        {venue.is_active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className={styles.venueActions}>
                        <button
                          className={styles.iconActionBtn}
                          onClick={() => setEditTarget(venue)}
                          disabled={isPending}
                          title="Edit venue"
                        >
                          <EditIcon />
                        </button>
                        <button
                          className={`${styles.iconActionBtn} ${styles.iconActionBtnDanger}`}
                          onClick={() => setDeleteTarget(venue)}
                          disabled={isPending}
                          title="Delete venue"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit form */}
      {(showCreate || editTarget) && (
        <VenueForm
          venue={editTarget ?? null}
          programs={programs}
          termId={activeTerm?.id ?? null}
          onCancel={closeForm}
          onSuccess={() => {
            closeForm();
            setToast({
              message: editTarget ? "Venue updated." : "Venue created.",
              type: "success",
            });
          }}
          onError={(msg) => setToast({ message: msg || "Action failed.", type: "error" })}
        />
      )}

      {/* Delete dialog */}
      {deleteTarget && (
        <DeleteVenueDialog
          venue={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onSuccess={() => {
            setDeleteTarget(null);
            setToast({ message: "Venue deleted.", type: "success" });
          }}
          onError={(msg) => {
            setDeleteTarget(null);
            setToast({ message: msg || "Failed to delete.", type: "error" });
          }}
        />
      )}

      {/* Find Room Availability */}
      {showAvailability && (
        <FindAvailabilityModal
          termId={activeTerm?.id ?? null}
          onClose={() => setShowAvailability(false)}
        />
      )}
    </>
  );
}

function SearchClockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
      <polyline points="11 8 11 11 13 12.5" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      <path d="M9 21V9" />
    </svg>
  );
}

function ToastCheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ToastAlertIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function ToastCloseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
