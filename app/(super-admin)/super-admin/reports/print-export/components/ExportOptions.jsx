"use client";
import { useState } from "react";
import SectionPickerModal from "./SectionPickerModal";
import TeacherPickerModal from "./TeacherPickerModal";
import VenuePickerModal from "./VenuePickerModal";
import SignatoryManagerModal from "./SignatoryManagerModal";
import styles from "../page.module.css";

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

function ChevronRightIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 6 15 12 9 18"/>
    </svg>
  );
}

function SignatureIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 17c2-4 4-6 6-4s1 5 3 5 2-6 4-8 3 2 5 2" />
      <path d="M3 21h18" />
    </svg>
  );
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

export default function ExportOptions({ programs, activeTerm, sections = [], teachers = [], venues = [], signatories = [] }) {
  const termId    = activeTerm?.id ?? "";
  const semLabel  = activeTerm
    ? `${activeTerm.is_summer ? "Summer Term" : `${activeTerm.semester === 1 ? "1st" : "2nd"} Semester`} — A.Y. ${activeTerm.school_year}`
    : "No active term";

  const [selectedSectionIds, setSelectedSectionIds] = useState(new Set());
  const [showSectionPicker,  setShowSectionPicker]  = useState(false);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState(new Set());
  const [showTeacherPicker,  setShowTeacherPicker]  = useState(false);
  const [selectedVenueIds,   setSelectedVenueIds]   = useState(new Set());
  const [showVenuePicker,    setShowVenuePicker]    = useState(false);
  const [showSignatoryManager, setShowSignatoryManager] = useState(false);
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
    <>
      <div className={styles.sigBanner}>
        <div className={styles.sigBannerLeft}>
          <span className={styles.sigBannerIcon}><SignatureIcon /></span>
          <div>
            <p className={styles.sigBannerTitle}>Signatories</p>
            <p className={styles.sigBannerSub}>
              {signatories.length > 0
                ? `${signatories.length} ${signatories.length === 1 ? "person" : "people"} shown at the bottom of every export`
                : "None configured — exports will show blank signature lines"}
            </p>
          </div>
        </div>
        <button type="button" className={styles.sigBannerBtn} onClick={() => setShowSignatoryManager(true)}>
          Manage
        </button>
      </div>

      {showSignatoryManager && (
        <SignatoryManagerModal
          signatories={signatories}
          onClose={() => setShowSignatoryManager(false)}
        />
      )}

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
          <label className={styles.exportLabel}>Sections</label>
          <button
            type="button"
            className={styles.exportPickerBtn}
            disabled={noTerm}
            onClick={() => setShowSectionPicker(true)}
          >
            {selectedSectionIds.size > 0
              ? `${selectedSectionIds.size} section${selectedSectionIds.size !== 1 ? "s" : ""} selected`
              : "Select sections…"}
            <ChevronRightIcon />
          </button>
        </div>

        <div className={styles.exportActions}>
          <button
            className={styles.btnExcel}
            disabled={selectedSectionIds.size === 0 || noTerm || busy.secXl}
            onClick={() => downloadExcel("section", { sectionIds: [...selectedSectionIds].join(","), termId }, "secXl")}
          >
            {busy.secXl ? <Spinner /> : <DownloadIcon />}
            Excel
          </button>
          <button
            className={styles.btnPdf}
            disabled={selectedSectionIds.size === 0 || noTerm}
            onClick={() => openPreview("section", { sectionIds: [...selectedSectionIds].join(","), termId })}
          >
            <PrintIcon />
            PDF Preview
          </button>
        </div>
      </div>

      {showSectionPicker && (
        <SectionPickerModal
          sections={sections}
          programs={programs}
          selectedIds={selectedSectionIds}
          onConfirm={(ids) => { setSelectedSectionIds(new Set(ids)); setShowSectionPicker(false); }}
          onCancel={() => setShowSectionPicker(false)}
        />
      )}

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
          <label className={styles.exportLabel}>Teachers</label>
          <button
            type="button"
            className={styles.exportPickerBtn}
            disabled={noTerm}
            onClick={() => setShowTeacherPicker(true)}
          >
            {selectedTeacherIds.size > 0
              ? `${selectedTeacherIds.size} teacher${selectedTeacherIds.size !== 1 ? "s" : ""} selected`
              : "Select teachers…"}
            <ChevronRightIcon />
          </button>
        </div>

        <div className={styles.exportActions}>
          <button
            className={styles.btnExcel}
            disabled={selectedTeacherIds.size === 0 || noTerm || busy.tchXl}
            onClick={() => downloadExcel("teacher", { teacherIds: [...selectedTeacherIds].join(","), termId }, "tchXl")}
          >
            {busy.tchXl ? <Spinner /> : <DownloadIcon />}
            Excel
          </button>
          <button
            className={styles.btnPdf}
            disabled={selectedTeacherIds.size === 0 || noTerm}
            onClick={() => openPreview("teacher", { teacherIds: [...selectedTeacherIds].join(","), termId })}
          >
            <PrintIcon />
            PDF Preview
          </button>
        </div>
      </div>

      {showTeacherPicker && (
        <TeacherPickerModal
          teachers={teachers}
          programs={programs}
          selectedIds={selectedTeacherIds}
          onConfirm={(ids) => { setSelectedTeacherIds(new Set(ids)); setShowTeacherPicker(false); }}
          onCancel={() => setShowTeacherPicker(false)}
        />
      )}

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
          <label className={styles.exportLabel}>Rooms</label>
          <button
            type="button"
            className={styles.exportPickerBtn}
            disabled={noTerm}
            onClick={() => setShowVenuePicker(true)}
          >
            {selectedVenueIds.size > 0
              ? `${selectedVenueIds.size} room${selectedVenueIds.size !== 1 ? "s" : ""} selected`
              : "Select rooms…"}
            <ChevronRightIcon />
          </button>
        </div>

        <div className={styles.exportActions}>
          <button
            className={styles.btnExcel}
            disabled={selectedVenueIds.size === 0 || noTerm || busy.venXl}
            onClick={() => downloadExcel("venue", { venueIds: [...selectedVenueIds].join(","), termId }, "venXl")}
          >
            {busy.venXl ? <Spinner /> : <DownloadIcon />}
            Excel
          </button>
          <button
            className={styles.btnPdf}
            disabled={selectedVenueIds.size === 0 || noTerm}
            onClick={() => openPreview("venue", { venueIds: [...selectedVenueIds].join(","), termId })}
          >
            <PrintIcon />
            PDF Preview
          </button>
        </div>
      </div>

      {showVenuePicker && (
        <VenuePickerModal
          venues={venues}
          selectedIds={selectedVenueIds}
          onConfirm={(ids) => { setSelectedVenueIds(new Set(ids)); setShowVenuePicker(false); }}
          onCancel={() => setShowVenuePicker(false)}
        />
      )}

      </div>
    </>
  );
}
