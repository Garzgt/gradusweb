"use client";
import { useState } from "react";
import styles from "../page.module.css";

const VENUE_TYPES = [
  { value: "lecture",   label: "Lecture Rooms" },
  { value: "lab",       label: "Laboratory Rooms" },
  { value: "open_area", label: "Open Areas" },
];

function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}

function PrintIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>
    </svg>
  );
}

function Spinner() {
  return <span className={styles.spinner} />;
}

async function triggerDownload(url, fallbackName) {
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => "Unknown error");
    throw new Error(text || `HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  const cd = res.headers.get("content-disposition") ?? "";
  const m  = cd.match(/filename="([^"]+)"/);
  a.download = m?.[1] ?? fallbackName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objUrl);
}

export default function ExportOptions({ programs, activeTerm }) {
  const termId    = activeTerm?.id ?? "";
  const semLabel  = activeTerm
    ? `${activeTerm.semester === 1 ? "1st" : "2nd"} Semester — A.Y. ${activeTerm.school_year}`
    : "No active term";

  const [secProgram,  setSecProgram]  = useState("");
  const [tchProgram,  setTchProgram]  = useState("");
  const [venueType,   setVenueType]   = useState("");
  const [busy, setBusy] = useState({});

  function setOne(key, val) { setBusy(b => ({ ...b, [key]: val })); }

  async function downloadExcel(type, params, busyKey) {
    setOne(busyKey, true);
    try {
      const qs = new URLSearchParams(params).toString();
      await triggerDownload(`/api/super-admin/reports/${type}?${qs}`, `${type}-schedule.xlsx`);
    } catch (err) {
      alert(`Export failed: ${err.message}`);
    } finally {
      setOne(busyKey, false);
    }
  }

  function openPreview(type, params) {
    const qs = new URLSearchParams(params).toString();
    window.open(`/api/super-admin/reports/${type}/preview?${qs}`, "_blank");
  }

  const noTerm = !termId;

  return (
    <div className={styles.exportGrid}>

      {/* ── Section Schedule ── */}
      <div className={styles.exportCard}>
        <div className={styles.exportCardHead}>
          <div className={styles.exportCardIcon} data-color="blue">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>
            </svg>
          </div>
          <div>
            <h3 className={styles.exportCardTitle}>Section Schedule</h3>
            <p className={styles.exportCardDesc}>Timetables per section, grouped by department</p>
          </div>
        </div>

        <div className={styles.exportField}>
          <label className={styles.exportLabel}>Department</label>
          <select
            className={styles.exportSelect}
            value={secProgram}
            onChange={e => setSecProgram(e.target.value)}
          >
            <option value="">Select department…</option>
            {programs.map(p => (
              <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
            ))}
          </select>
        </div>

        <div className={styles.exportActions}>
          <button
            className={styles.btnExcel}
            disabled={!secProgram || noTerm || busy.secXl}
            onClick={() => downloadExcel("section", { programId: secProgram, termId }, "secXl")}
          >
            {busy.secXl ? <Spinner /> : <DownloadIcon />}
            Excel
          </button>
          <button
            className={styles.btnPdf}
            disabled={!secProgram || noTerm}
            onClick={() => openPreview("section", { programId: secProgram, termId })}
          >
            <PrintIcon />
            PDF Preview
          </button>
        </div>
      </div>

      {/* ── Teacher Schedule ── */}
      <div className={styles.exportCard}>
        <div className={styles.exportCardHead}>
          <div className={styles.exportCardIcon} data-color="blue">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
            </svg>
          </div>
          <div>
            <h3 className={styles.exportCardTitle}>Teacher Schedule</h3>
            <p className={styles.exportCardDesc}>Individual timetables per teacher, per department</p>
          </div>
        </div>

        <div className={styles.exportField}>
          <label className={styles.exportLabel}>Department</label>
          <select
            className={styles.exportSelect}
            value={tchProgram}
            onChange={e => setTchProgram(e.target.value)}
          >
            <option value="">Select department…</option>
            {programs.map(p => (
              <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
            ))}
          </select>
        </div>

        <div className={styles.exportActions}>
          <button
            className={styles.btnExcel}
            disabled={!tchProgram || noTerm || busy.tchXl}
            onClick={() => downloadExcel("teacher", { programId: tchProgram, termId }, "tchXl")}
          >
            {busy.tchXl ? <Spinner /> : <DownloadIcon />}
            Excel
          </button>
          <button
            className={styles.btnPdf}
            disabled={!tchProgram || noTerm}
            onClick={() => openPreview("teacher", { programId: tchProgram, termId })}
          >
            <PrintIcon />
            PDF Preview
          </button>
        </div>
      </div>

      {/* ── Room & Venue Schedule ── */}
      <div className={styles.exportCard}>
        <div className={styles.exportCardHead}>
          <div className={styles.exportCardIcon} data-color="blue">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <div>
            <h3 className={styles.exportCardTitle}>Room &amp; Venue Schedule</h3>
            <p className={styles.exportCardDesc}>Utilization timetables by venue type</p>
          </div>
        </div>

        <div className={styles.exportField}>
          <label className={styles.exportLabel}>Venue Type</label>
          <select
            className={styles.exportSelect}
            value={venueType}
            onChange={e => setVenueType(e.target.value)}
          >
            <option value="">Select venue…</option>
            {VENUE_TYPES.map(vt => (
              <option key={vt.value} value={vt.value}>{vt.label}</option>
            ))}
          </select>
        </div>

        <div className={styles.exportActions}>
          <button
            className={styles.btnExcel}
            disabled={!venueType || noTerm || busy.venXl}
            onClick={() => downloadExcel("venue", { venueType, termId }, "venXl")}
          >
            {busy.venXl ? <Spinner /> : <DownloadIcon />}
            Excel
          </button>
          <button
            className={styles.btnPdf}
            disabled={!venueType || noTerm}
            onClick={() => openPreview("venue", { venueType, termId })}
          >
            <PrintIcon />
            PDF Preview
          </button>
        </div>
      </div>

    </div>
  );
}
