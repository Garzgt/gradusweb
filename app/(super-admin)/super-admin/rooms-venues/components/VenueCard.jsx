"use client";

import { getVenueTypeLabel } from "../utils/venueUtils";
import styles from "../page.module.css";

export default function VenueCard({ venue, pending, onEdit, onDelete, onToggleActive }) {
  return (
    <div className={styles.venueCard}>
      <div className={styles.venueCardBody}>
        {/* Icon */}
        <span className={styles.venueIconBox}>
          <VenueTypeIcon type={venue.venue_type} />
        </span>

        {/* Identity */}
        <div className={styles.venueInfo}>
          <p className={styles.venueName}>{venue.name}</p>
          <p className={styles.venueTypeLabel}>
            {getVenueTypeLabel(venue.venue_type)}
            {venue.venue_subtype ? ` · ${venue.venue_subtype}` : ""}
          </p>
          {venue.capacity != null && (
            <p className={styles.venueCapacity}>
              <CapacityIcon />
              {venue.capacity} seats
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className={styles.venueCardFooter}>
        <button
          className={`${styles.statusBadge} ${
            venue.is_active ? styles.statusBadgeActive : styles.statusBadgeInactive
          }`}
          onClick={() => onToggleActive(venue)}
          disabled={pending}
          title={venue.is_active ? "Click to deactivate" : "Click to activate"}
        >
          <span className={styles.statusDot} />
          {venue.is_active ? "Active" : "Inactive"}
        </button>

        <div className={styles.venueActions}>
          <button
            className={styles.iconActionBtn}
            onClick={() => onEdit(venue)}
            disabled={pending}
            title="Edit venue"
          >
            <EditIcon />
          </button>
          <button
            className={`${styles.iconActionBtn} ${styles.iconActionBtnDanger}`}
            onClick={() => onDelete(venue)}
            disabled={pending}
            title="Delete venue"
          >
            <TrashIcon />
          </button>
        </div>
      </div>
    </div>
  );
}

function VenueTypeIcon({ type }) {
  if (type === "lab") return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 3h6M9 3v7L5.5 16A2 2 0 0 0 7 19h10a2 2 0 0 0 1.5-3L15 10V3" />
      <line x1="9" y1="13" x2="15" y2="13" />
    </svg>
  );
  if (type === "open_area") return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
  if (type === "off_campus") return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      <path d="M9 21V9" />
    </svg>
  );
}

function CapacityIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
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
