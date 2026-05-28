"use client";

import { useState, useEffect, useMemo } from "react";
import TeacherForm from "./TeacherForm";
import DeleteTeacherDialog from "./DeleteTeacherDialog";
import { toggleTeacherActiveAction } from "../actions/teacherActions";
import styles from "../page.module.css";

const EMPLOYMENT_LABEL = {
  full_time: "Full Time",
  part_time: "Part Time",
};

const PAGE_SIZE = 10;

function buildPageNums(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [];
  pages.push(1);
  if (current > 3) pages.push("…");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
    pages.push(i);
  }
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}

export default function TeacherList({ teachers, programs = [] }) {
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ employment_type: "", status: "all", department: "" });
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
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
    return teachers.filter((t) => {
      if (filters.employment_type && t.employment_type !== filters.employment_type) return false;
      if (filters.status === "active" && !t.is_active) return false;
      if (filters.status === "inactive" && t.is_active) return false;
      if (filters.department && !(t.department_tags ?? []).includes(filters.department)) return false;
      if (q) {
        const fullName = `${t.first_name} ${t.middle_name ?? ""} ${t.last_name}`.toLowerCase();
        const empNo = (t.employee_no ?? "").toLowerCase();
        const dept = (t.department_tags ?? []).join(" ").toLowerCase();
        if (!fullName.includes(q) && !empNo.includes(q) && !dept.includes(q)) return false;
      }
      return true;
    });
  }, [teachers, filters, search]);

  // All department codes: DB programs + any orphaned tags in teacher data
  const departments = useMemo(() => {
    const fromPrograms = new Set(programs.map((p) => p.code));
    for (const t of teachers) {
      for (const d of (t.department_tags ?? [])) {
        fromPrograms.add(d);
      }
    }
    return [...fromPrograms].sort();
  }, [programs, teachers]);

  // Teacher count per department (unfiltered, for chip badges)
  const deptCounts = useMemo(() => {
    const counts = {};
    for (const t of teachers) {
      for (const d of (t.department_tags ?? [])) {
        counts[d] = (counts[d] ?? 0) + 1;
      }
    }
    return counts;
  }, [teachers]);

  const activeCount = teachers.filter((t) => t.is_active).length;
  const hasFilters = search !== "" || filters.employment_type !== "" || filters.status !== "all" || filters.department !== "";

  const totalPages    = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const effectivePage = Math.min(page, totalPages);
  const paged         = filtered.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE);
  const rangeStart    = filtered.length === 0 ? 0 : (effectivePage - 1) * PAGE_SIZE + 1;
  const rangeEnd      = Math.min(effectivePage * PAGE_SIZE, filtered.length);

  async function handleToggleActive(teacher) {
    setPending(teacher.id);
    const result = await toggleTeacherActiveAction(teacher.id, !teacher.is_active);
    setPending(null);
    const displayName = `${teacher.last_name}, ${teacher.first_name}`;
    if (result.success) {
      setToast({
        message: `${displayName} ${!teacher.is_active ? "activated" : "deactivated"}.`,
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
          <h1 className={styles.pageTitle}>Teachers</h1>
          <p className={styles.pageSubtitle}>
            Manage faculty records, employment type, load limits, and department tags.
          </p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{teachers.length} total</span>
            <span className={styles.metaPill}>{activeCount} active</span>
          </div>
        </div>
        <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
          + Add Teacher
        </button>
      </section>

      {/* Filter bar */}
      <div className={styles.filterBar}>
        {/* Row 1: Search */}
        <div className={styles.filterSearchWrap}>
          <SearchIcon />
          <input
            className={styles.filterSearch}
            type="text"
            placeholder="Search by name, employee no., department…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          {search && (
            <button className={styles.filterSearchClear} onClick={() => setSearch("")} aria-label="Clear search">
              <ClearIcon />
            </button>
          )}
        </div>

        <div className={styles.filterDivider} />

        {/* Row 2: Chip filters */}
        <div className={styles.filterChipRows}>
          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Type</span>
            <div className={styles.filterChips}>
              {[
                { value: "",          label: "All" },
                { value: "full_time", label: "Full Time" },
                { value: "part_time", label: "Part Time" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`${styles.filterChip} ${filters.employment_type === opt.value ? styles.filterChipActive : ""}`}
                  onClick={() => { setFilters((f) => ({ ...f, employment_type: opt.value })); setPage(1); }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.filterChipSep} aria-hidden="true" />

          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Dept</span>
            <div className={styles.filterChips}>
              <button
                type="button"
                className={`${styles.filterChip} ${filters.department === "" ? styles.filterChipActive : ""}`}
                onClick={() => { setFilters((f) => ({ ...f, department: "" })); setPage(1); }}
              >
                All
              </button>
              {departments.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`${styles.filterChip} ${filters.department === d ? styles.filterChipActive : ""}`}
                  onClick={() => { setFilters((f) => ({ ...f, department: d })); setPage(1); }}
                >
                  {d}
                  {deptCounts[d] ? (
                    <span className={`${styles.deptChipCount} ${filters.department === d ? styles.deptChipCountActive : ""}`}>
                      {deptCounts[d]}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.filterChipSep} aria-hidden="true" />

          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Status</span>
            <div className={styles.filterChips}>
              {[
                { value: "all",      label: "All" },
                { value: "active",   label: "Active" },
                { value: "inactive", label: "Inactive" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`${styles.filterChip} ${filters.status === opt.value ? styles.filterChipActive : ""}`}
                  onClick={() => { setFilters((f) => ({ ...f, status: opt.value })); setPage(1); }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {hasFilters && (
            <button
              type="button"
              className={styles.filterClearAll}
              onClick={() => { setSearch(""); setFilters({ employment_type: "", status: "all", department: "" }); setPage(1); }}
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Table or empty state */}
      {filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <UserIcon />
          </span>
          <h2 className={styles.emptyTitle}>
            {teachers.length === 0 ? "No teachers yet" : "No teachers match your filters"}
          </h2>
          <p className={styles.emptyBody}>
            {teachers.length === 0
              ? "Add faculty members to assign them to class offerings and schedules."
              : "Try adjusting your filters to see more teachers."}
          </p>
          {teachers.length === 0 && (
            <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
              Add First Teacher
            </button>
          )}
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Employee No.</th>
                <th>Employment</th>
                <th>Max Days</th>
                <th>Max Units</th>
                <th>Departments</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((teacher) => {
                const displayName = `${teacher.last_name}, ${teacher.first_name}${teacher.middle_name ? " " + teacher.middle_name.charAt(0) + "." : ""}`;
                return (
                  <tr key={teacher.id}>
                    <td>
                      <span className={styles.teacherName}>{displayName}</span>
                    </td>

                    <td>
                      {teacher.employee_no ? (
                        <span className={styles.employeeNo}>{teacher.employee_no}</span>
                      ) : (
                        <span className={styles.dashCell}>—</span>
                      )}
                    </td>

                    <td>
                      <span
                        className={`${styles.badge} ${
                          teacher.employment_type === "full_time"
                            ? styles.badgeFullTime
                            : styles.badgePartTime
                        }`}
                      >
                        {EMPLOYMENT_LABEL[teacher.employment_type] ?? teacher.employment_type}
                      </span>
                    </td>

                    <td>
                      <span>{teacher.max_teaching_days}</span>
                    </td>

                    <td>
                      <span>{teacher.max_load_units}</span>
                    </td>

                    <td>
                      {(teacher.department_tags ?? []).length > 0 ? (
                        <span className={styles.deptTagsCell}>
                          {teacher.department_tags.map((d) => (
                            <button
                              key={d}
                              type="button"
                              className={`${styles.deptBadge} ${filters.department === d ? styles.deptBadgeActive : ""}`}
                              onClick={() => { setFilters((f) => ({ ...f, department: d })); setPage(1); }}
                              title={`Filter by ${d}`}
                            >
                              {d}
                            </button>
                          ))}
                        </span>
                      ) : (
                        <span className={styles.dashCell}>—</span>
                      )}
                    </td>

                    <td>
                      <span
                        className={`${styles.badge} ${
                          teacher.is_active ? styles.badgeActive : styles.badgeInactive
                        }`}
                      >
                        {teacher.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td>
                      <div className={styles.rowActions}>
                        <button
                          className={`${styles.iconBtn} ${styles.iconBtnEdit}`}
                          onClick={() => setEditTarget(teacher)}
                          disabled={pending === teacher.id}
                          title="Edit teacher"
                        >
                          <EditIcon />
                        </button>
                        <button
                          className={`${styles.iconBtn} ${
                            teacher.is_active
                              ? styles.iconBtnDeactivate
                              : styles.iconBtnActivate
                          }`}
                          onClick={() => handleToggleActive(teacher)}
                          disabled={pending === teacher.id}
                          title={teacher.is_active ? "Deactivate" : "Activate"}
                        >
                          {teacher.is_active ? <EyeOffIcon /> : <EyeIcon />}
                        </button>
                        <button
                          className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                          onClick={() => setDeleteTarget(teacher)}
                          disabled={pending === teacher.id}
                          title="Delete teacher"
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

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>
            Showing {rangeStart}–{rangeEnd} of {filtered.length} teachers
          </span>
          <div className={styles.paginationControls}>
            <button
              className={styles.pageBtn}
              onClick={() => setPage(Math.max(1, effectivePage - 1))}
              disabled={effectivePage === 1}
              aria-label="Previous page"
            >
              <ChevronLeftIcon />
            </button>

            {buildPageNums(effectivePage, totalPages).map((item, i) =>
              item === "…" ? (
                <span key={`ellipsis-${i}`} className={styles.pageEllipsis}>…</span>
              ) : (
                <button
                  key={item}
                  className={`${styles.pageBtn} ${item === effectivePage ? styles.pageBtnActive : ""}`}
                  onClick={() => setPage(item)}
                >
                  {item}
                </button>
              )
            )}

            <button
              className={styles.pageBtn}
              onClick={() => setPage(Math.min(totalPages, effectivePage + 1))}
              disabled={effectivePage === totalPages}
              aria-label="Next page"
            >
              <ChevronRightIcon />
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit form modal */}
      {(showCreate || editTarget) && (
        <TeacherForm
          teacher={editTarget ?? null}
          programs={programs}
          onCancel={closeForm}
          onSuccess={() => {
            closeForm();
            setToast({
              message: editTarget ? "Teacher updated." : "Teacher created.",
              type: "success",
            });
          }}
          onError={(msg) => {
            setToast({ message: msg || "Action failed.", type: "error" });
          }}
        />
      )}

      {/* Delete dialog */}
      {deleteTarget && (
        <DeleteTeacherDialog
          teacher={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onSuccess={() => {
            setDeleteTarget(null);
            setToast({ message: "Teacher deleted.", type: "success" });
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

function UserIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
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

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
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

function ChevronLeftIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}
