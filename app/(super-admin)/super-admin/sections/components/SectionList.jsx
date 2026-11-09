"use client";

import { useState, useEffect, useMemo } from "react";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

function buildPageNums(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [];
  pages.push(1);
  if (current > 3) pages.push("…");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}
import SectionFilterBar from "./SectionFilterBar";
import SectionForm from "./SectionForm";
import DeleteSectionDialog from "./DeleteSectionDialog";
import SectionSubjectPicker from "./SectionSubjectPicker";
import { toggleSectionActiveAction } from "../actions/sectionActions";
import { duplicateSectionRosterAction } from "../actions/sectionRosterActions";
import styles from "../page.module.css";

const SEMESTER_LABEL = { 1: "1st Sem", 2: "2nd Sem" };
const YEAR_LEVEL_LABEL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };
const DAY_SHORT_LABEL = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat" };

export default function SectionList({ sections, programs, terms, curriculumVersions }) {
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    program_id: "",
    year_level: "",
    status: "all",
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [rosterTarget, setRosterTarget] = useState(null);
  const [duplicateTarget, setDuplicateTarget] = useState(null);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const activeTerm = terms.find((t) => t.is_active);

  // Scoped to the active term only (Summer included, via activeTerm.is_summer
  // same as termPill below) — deliberately NOT the search/program/year/status
  // filters further down, so these two header stats stay a stable "how many
  // sections exist for the current term" reference regardless of whatever
  // the admin currently has typed or picked in the filter row.
  const activeTermSections = useMemo(
    () => activeTerm ? sections.filter((s) => s.term_id === activeTerm.id) : sections,
    [sections, activeTerm]
  );

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sections.filter((s) => {
      if (activeTerm && s.term_id !== activeTerm.id) return false;
      if (filters.program_id && s.program_id !== filters.program_id) return false;
      if (filters.year_level && String(s.year_level) !== String(filters.year_level)) return false;
      if (filters.status === "active" && !s.is_active) return false;
      if (filters.status === "inactive" && s.is_active) return false;
      if (q && !s.section_code.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sections, filters, search, activeTerm]);

  const totalCount        = filteredSections.length;
  const totalPages        = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage          = Math.min(page, totalPages);
  const fromIdx           = (safePage - 1) * pageSize;
  const paginatedSections = filteredSections.slice(fromIdx, fromIdx + pageSize);
  const showFrom          = totalCount === 0 ? 0 : fromIdx + 1;
  const showTo            = Math.min(safePage * pageSize, totalCount);

  const activeSectionCount = activeTermSections.filter((s) => s.is_active).length;
  const termPill = activeTerm
    ? `Active: ${activeTerm.school_year} ${activeTerm.is_summer ? "Summer Term" : (SEMESTER_LABEL[activeTerm.semester] ?? "")}`
    : "No active term";

  async function handleToggleActive(section) {
    setPending(section.id);
    const result = await toggleSectionActiveAction(section.id, !section.is_active);
    setPending(null);
    if (result.success) {
      setToast({
        message: `${section.section_code} ${!section.is_active ? "activated" : "deactivated"}.`,
        type: "success",
      });
    } else {
      setToast({ message: result.message || "Action failed.", type: "error" });
    }
  }

  function handleSetFilters(value) {
    setFilters(value);
    setPage(1);
  }

  function handleSetSearch(value) {
    setSearch(value);
    setPage(1);
  }

  function closeForm() {
    setShowCreate(false);
    setEditTarget(null);
    setDuplicateTarget(null);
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
          <h1 className={styles.pageTitle}>Sections</h1>
          <p className={styles.pageSubtitle}>
            Manage class sections per term and program. Monitor blocked class days.
          </p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{activeTermSections.length} total</span>
            <span className={styles.metaPill}>{activeSectionCount} active</span>
            <span className={styles.metaPill}>{termPill}</span>
          </div>
        </div>
        <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
          + Add Section
        </button>
      </section>

      {/* Filter bar */}
      <SectionFilterBar
        search={search}
        setSearch={handleSetSearch}
        filters={filters}
        setFilters={handleSetFilters}
        programs={programs}
      />

      {/* Table or empty state */}
      {filteredSections.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <GridIcon />
          </span>
          <h2 className={styles.emptyTitle}>
            {sections.length === 0 ? "No sections yet" : "No sections match your filters"}
          </h2>
          <p className={styles.emptyBody}>
            {sections.length === 0
              ? "Add sections for each program and year level in the active term."
              : "Try adjusting your filters to see more sections."}
          </p>
          {sections.length === 0 && (
            <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
              Add First Section
            </button>
          )}
        </div>
      ) : (
        <>
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Section Code</th>
                <th>Program</th>
                <th>Term</th>
                <th>Year / Sem</th>
                <th>Blocked Days</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedSections.map((section) => {
                return (
                  <tr key={section.id}>
                    <td>
                      <span className={styles.sectionCode}>{section.section_code}</span>
                    </td>

                    <td>
                      <span className={styles.programTag}>
                        {section.programs?.code ?? "—"}
                      </span>
                    </td>

                    <td>
                      <span className={styles.termCell}>
                        {section.academic_terms
                          ? `${section.academic_terms.school_year} ${
                              section.academic_terms.is_summer
                                ? "Summer Term"
                                : (SEMESTER_LABEL[section.academic_terms.semester] ?? "")
                            }`
                          : "—"}
                      </span>
                    </td>

                    <td>
                      <span className={styles.yearCell}>
                        {YEAR_LEVEL_LABEL[section.year_level] ?? section.year_level}
                        {" Year"}
                      </span>
                      <span className={styles.semCell}>
                        {section.academic_terms?.is_summer
                          ? "Summer"
                          : (SEMESTER_LABEL[section.semester] ?? `Sem ${section.semester}`)}
                      </span>
                    </td>

                    <td>
                      {section.blocked_days?.length > 0 ? (
                        <span className={`${styles.badge} ${styles.badgeSaturday}`}>
                          <BlockIcon />
                          {[...section.blocked_days].sort((a, b) => a - b).map((d) => DAY_SHORT_LABEL[d]).join(", ")}
                        </span>
                      ) : (
                        <span className={styles.dashCell}>—</span>
                      )}
                    </td>

                    <td>
                      <span
                        className={`${styles.badge} ${
                          section.is_active ? styles.badgeActive : styles.badgeInactive
                        }`}
                      >
                        {section.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td>
                      <div className={styles.rowActions}>
                        {section.academic_terms?.is_summer && (
                          <button
                            className={`${styles.iconBtn} ${styles.iconBtnEdit}`}
                            onClick={() => setRosterTarget(section)}
                            disabled={pending === section.id}
                            title="Edit Summer subjects & teachers"
                          >
                            <BookIcon />
                          </button>
                        )}
                        <button
                          className={`${styles.iconBtn} ${styles.iconBtnEdit}`}
                          onClick={() => setEditTarget(section)}
                          disabled={pending === section.id}
                          title="Edit section"
                        >
                          <EditIcon />
                        </button>
                        <button
                          className={`${styles.iconBtn} ${styles.iconBtnEdit}`}
                          onClick={() => setDuplicateTarget(section)}
                          disabled={pending === section.id}
                          title={
                            section.academic_terms?.is_summer
                              ? "Duplicate section (copies subjects & teachers too)"
                              : "Duplicate section"
                          }
                        >
                          <DuplicateIcon />
                        </button>
                        <button
                          className={`${styles.iconBtn} ${
                            section.is_active
                              ? styles.iconBtnDeactivate
                              : styles.iconBtnActivate
                          }`}
                          onClick={() => handleToggleActive(section)}
                          disabled={pending === section.id}
                          title={section.is_active ? "Deactivate" : "Activate"}
                        >
                          {section.is_active ? <EyeOffIcon /> : <EyeIcon />}
                        </button>
                        <button
                          className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                          onClick={() => setDeleteTarget(section)}
                          disabled={pending === section.id}
                          title="Delete section"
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

        <div className={styles.paginationBar}>
          <span className={styles.paginationInfo}>
            Showing {showFrom}–{showTo} of {totalCount} sections
          </span>
          <div className={styles.paginationControls}>
            <label className={styles.pageSizeWrap}>
              <span>Rows</span>
              <select
                className={styles.pageSizeSelect}
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              >
                {PAGE_SIZE_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={styles.paginationBtn}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              aria-label="Previous page"
            >
              <ChevronLeftIcon />
            </button>
            {buildPageNums(safePage, totalPages).map((item, i) =>
              item === "…" ? (
                <span key={`ell-${i}`} className={styles.pageEllipsis}>…</span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`${styles.paginationBtn} ${item === safePage ? styles.paginationBtnActive : ""}`}
                  onClick={() => setPage(item)}
                >
                  {item}
                </button>
              )
            )}
            <button
              type="button"
              className={styles.paginationBtn}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              aria-label="Next page"
            >
              <ChevronRightIcon />
            </button>
          </div>
        </div>
        </>
      )}

      {/* Create / Edit / Duplicate form modal */}
      {(showCreate || editTarget || duplicateTarget) && (
        <SectionForm
          section={editTarget ?? null}
          duplicateFrom={duplicateTarget ?? null}
          programs={programs}
          terms={terms}
          curriculumVersions={curriculumVersions}
          sections={sections}
          defaultProgramId={filters.program_id}
          defaultYearLevel={filters.year_level}
          onCancel={closeForm}
          onSuccess={async (createdSection) => {
            const wasCreate = !editTarget;
            const sourceSection = duplicateTarget;
            closeForm();

            if (wasCreate && createdSection) {
              const term = terms.find((t) => t.id === createdSection.term_id);
              if (sourceSection && term?.is_summer) {
                const rosterResult = await duplicateSectionRosterAction(
                  sourceSection.id, createdSection.id, createdSection.term_id
                );
                setToast(
                  rosterResult.success
                    ? { message: `Section created — subjects copied from ${sourceSection.section_code}.`, type: "success" }
                    : { message: `Section created, but copying subjects failed: ${rosterResult.message || "unknown error"}. Add them manually.`, type: "error" }
                );
              } else {
                setToast({ message: "Section created.", type: "success" });
              }
              if (term?.is_summer) setRosterTarget(createdSection);
            } else {
              setToast({ message: "Section updated.", type: "success" });
            }
          }}
          onError={(msg) => {
            setToast({ message: msg || "Action failed.", type: "error" });
          }}
        />
      )}

      {/* Summer subject/teacher roster picker */}
      {rosterTarget && (
        <SectionSubjectPicker
          section={rosterTarget}
          onClose={() => setRosterTarget(null)}
          onSaved={() => {
            setRosterTarget(null);
            setToast({ message: "Roster saved.", type: "success" });
          }}
        />
      )}

      {/* Delete dialog */}
      {deleteTarget && (
        <DeleteSectionDialog
          section={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onSuccess={() => {
            setDeleteTarget(null);
            setToast({ message: "Section deleted.", type: "success" });
          }}
          onError={(msg) => {
            setDeleteTarget(null);
            setToast({ message: msg || "Failed to delete.", type: "error" });
          }}
        />
      )}
    </>
  );
}

// ── Icons ──────────────────────────────────────────────────────────────────

function ChevronLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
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

function ToastCloseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function DuplicateIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M1 1l22 22" />
    </svg>
  );
}

function BlockIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </svg>
  );
}
