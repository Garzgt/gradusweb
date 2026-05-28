"use client";

import { useState, useMemo, useEffect } from "react";
import styles from "../page.module.css";

const YEAR_LEVELS = [1, 2, 3, 4];
const SOURCE_LABEL = {
  self_registered: "Self-Registered",
  classlist_import: "Classlist",
  manual_add: "Manual",
};
const SOURCE_BADGE = {
  self_registered: styles.badgeSelfReg,
  classlist_import: styles.badgeClasslist,
  manual_add: styles.badgeManual,
};
const PAGE_SIZE = 10;

function buildPageNums(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  if (current > 3) pages.push("…");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}

function getInitials(first, last) {
  return `${(first ?? "")[0] ?? ""}${(last ?? "")[0] ?? ""}`.toUpperCase() || "?";
}

// ── Main list component ────────────────────────────────────────────────────
export default function StudentAccountList({ initialStudents, programs = [] }) {
  const [students, setStudents] = useState(initialStudents);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ program: "", year_level: "", account: "all" });
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const programCodes = useMemo(() => {
    const codes = new Set(programs.map((p) => p.code));
    for (const s of students) if (s.program_code) codes.add(s.program_code);
    return [...codes].sort();
  }, [programs, students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filters.program && s.program_code !== filters.program) return false;
      if (filters.year_level && s.current_year_level !== Number(filters.year_level)) return false;
      if (filters.account === "linked" && !s.user_id) return false;
      if (filters.account === "no_account" && s.user_id) return false;
      if (q) {
        const fullName = `${s.first_name} ${s.middle_name ?? ""} ${s.last_name}`.toLowerCase();
        const studNo = (s.student_number ?? "").toLowerCase();
        const email = (s.email ?? "").toLowerCase();
        if (!fullName.includes(q) && !studNo.includes(q) && !email.includes(q)) return false;
      }
      return true;
    });
  }, [students, filters, search]);

  const linkedCount = students.filter((s) => s.user_id).length;
  const hasFilters = search !== "" || filters.program !== "" || filters.year_level !== "" || filters.account !== "all";
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const effectivePage = Math.min(page, totalPages);
  const paged = filtered.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : (effectivePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(effectivePage * PAGE_SIZE, filtered.length);

  async function handleToggle(student) {
    setPending(student.id);
    const res = await fetch("/api/super-admin/user-role-management/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", student_id: student.id, is_active: !student.is_active }),
    });
    const data = await res.json();
    setPending(null);
    if (data.ok) {
      const next = !student.is_active;
      setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, is_active: next, account_active: s.user_id ? next : null } : s));
      setToast({ message: `${student.last_name}, ${student.first_name} ${next ? "activated" : "deactivated"}.`, type: "success" });
    } else {
      setToast({ message: data.error || "Action failed.", type: "error" });
    }
  }

  async function handleDelete(student) {
    setPending(student.id);
    const res = await fetch("/api/super-admin/user-role-management/students", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: student.id }),
    });
    const data = await res.json();
    setPending(null);
    setDeleteTarget(null);
    if (data.ok) {
      setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, user_id: null, account_active: null } : s));
      setToast({ message: `Account for ${student.last_name}, ${student.first_name} deleted.`, type: "success" });
    } else {
      setToast({ message: data.error || "Failed to delete account.", type: "error" });
    }
  }

  return (
    <>
      {/* Toast */}
      {toast && (
        <div className={`${styles.toast} ${toast.type === "success" ? styles.toastSuccess : styles.toastError}`} role="status" aria-live="polite">
          <span className={`${styles.toastIconWrap} ${toast.type === "success" ? styles.toastIconWrapSuccess : styles.toastIconWrapError}`}>
            {toast.type === "success" ? <ToastCheckIcon /> : <ToastAlertIcon />}
          </span>
          <span className={styles.toastMessage}>{toast.message}</span>
          <button className={styles.toastClose} onClick={() => setToast(null)} aria-label="Dismiss"><ToastCloseIcon /></button>
        </div>
      )}

      {/* Header */}
      <section className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>User Management</span>
          <h1 className={styles.pageTitle}>Student Accounts</h1>
          <p className={styles.pageSubtitle}>View all student records. Students register by signing in with their PSU Google account.</p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{students.length} total</span>
            <span className={styles.metaPill}>{linkedCount} registered</span>
            <span className={styles.metaPill}>{students.length - linkedCount} not yet registered</span>
          </div>
        </div>
      </section>

      {/* Filter bar */}
      <div className={styles.filterBar}>
        <div className={styles.filterSearchWrap}>
          <SearchIcon />
          <input className={styles.filterSearch} type="text" placeholder="Search by name, student no., email…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          {search && <button className={styles.filterSearchClear} onClick={() => setSearch("")} aria-label="Clear search"><ClearIcon /></button>}
        </div>
        <div className={styles.filterDivider} />
        <div className={styles.filterChipRows}>
          {/* Account filter */}
          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Account</span>
            <div className={styles.filterChips}>
              {[{ value: "all", label: "All" }, { value: "linked", label: "Registered" }, { value: "no_account", label: "Not Yet" }].map((opt) => (
                <button key={opt.value} type="button" className={`${styles.filterChip} ${filters.account === opt.value ? styles.filterChipActive : ""}`} onClick={() => { setFilters((f) => ({ ...f, account: opt.value })); setPage(1); }}>{opt.label}</button>
              ))}
            </div>
          </div>
          <div className={styles.filterChipSep} aria-hidden="true" />
          {/* Program filter */}
          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Program</span>
            <div className={styles.filterChips}>
              <button type="button" className={`${styles.filterChip} ${filters.program === "" ? styles.filterChipActive : ""}`} onClick={() => { setFilters((f) => ({ ...f, program: "" })); setPage(1); }}>All</button>
              {programCodes.map((p) => (
                <button key={p} type="button" className={`${styles.filterChip} ${filters.program === p ? styles.filterChipActive : ""}`} onClick={() => { setFilters((f) => ({ ...f, program: p })); setPage(1); }}>{p}</button>
              ))}
            </div>
          </div>
          <div className={styles.filterChipSep} aria-hidden="true" />
          {/* Year Level filter */}
          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Year</span>
            <div className={styles.filterChips}>
              <button type="button" className={`${styles.filterChip} ${filters.year_level === "" ? styles.filterChipActive : ""}`} onClick={() => { setFilters((f) => ({ ...f, year_level: "" })); setPage(1); }}>All</button>
              {YEAR_LEVELS.map((y) => (
                <button key={y} type="button" className={`${styles.filterChip} ${filters.year_level === y ? styles.filterChipActive : ""}`} onClick={() => { setFilters((f) => ({ ...f, year_level: y })); setPage(1); }}>Year {y}</button>
              ))}
            </div>
          </div>
          {hasFilters && (
            <button type="button" className={styles.filterClearAll} onClick={() => { setSearch(""); setFilters({ program: "", year_level: "", account: "all" }); setPage(1); }}>Clear all</button>
          )}
        </div>
      </div>

      {/* Table or empty */}
      {filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}><UserIcon /></span>
          <h2 className={styles.emptyTitle}>{students.length === 0 ? "No students yet" : "No students match your filters"}</h2>
          <p className={styles.emptyBody}>{students.length === 0 ? "Students will appear here once they sign in or are imported via classlist." : "Try adjusting your filters."}</p>
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Student No.</th>
                <th>Email</th>
                <th>Program</th>
                <th>Year</th>
                <th>Source</th>
                <th>Account</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((student) => {
                const displayName = `${student.last_name}, ${student.first_name}${student.middle_name ? " " + student.middle_name.charAt(0) + "." : ""}`;
                const isPending = pending === student.id;
                return (
                  <tr key={student.id}>
                    <td><span className={styles.teacherName}>{displayName}</span></td>
                    <td>{student.student_number ? <span className={styles.employeeNo}>{student.student_number}</span> : <span className={styles.dashCell}>—</span>}</td>
                    <td>{student.email ? <span className={styles.emailCell}>{student.email}</span> : <span className={styles.dashCell}>—</span>}</td>
                    <td>
                      {student.program_code
                        ? <span className={`${styles.badge} ${styles.badgeProgram}`}>{student.program_code}</span>
                        : <span className={styles.dashCell}>—</span>}
                    </td>
                    <td>
                      {student.current_year_level
                        ? <span className={styles.yearCell}>Year {student.current_year_level}</span>
                        : <span className={styles.dashCell}>—</span>}
                    </td>
                    <td>
                      <span className={`${styles.badge} ${SOURCE_BADGE[student.import_source] ?? ""}`}>
                        {SOURCE_LABEL[student.import_source] ?? student.import_source}
                      </span>
                    </td>
                    <td>
                      {student.user_id
                        ? <span className={`${styles.badge} ${styles.badgeLinked}`}><LinkIcon size={10} />Registered</span>
                        : <span className={`${styles.badge} ${styles.badgeNoAccount}`}>Not Yet</span>}
                    </td>
                    <td>
                      <span className={`${styles.badge} ${student.is_active ? styles.badgeActive : styles.badgeInactive}`}>
                        {student.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button
                          className={`${styles.iconBtn} ${student.is_active ? styles.iconBtnDeactivate : styles.iconBtnActivate}`}
                          onClick={() => handleToggle(student)}
                          disabled={isPending}
                          title={student.is_active ? "Deactivate" : "Activate"}
                        >
                          {student.is_active ? <UserXIcon /> : <UserCheckIcon />}
                        </button>
                        {student.user_id && (
                          <button
                            className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                            onClick={() => setDeleteTarget(student)}
                            disabled={isPending}
                            title="Delete account"
                          >
                            <TrashIcon />
                          </button>
                        )}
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
          <span className={styles.paginationInfo}>Showing {rangeStart}–{rangeEnd} of {filtered.length} students</span>
          <div className={styles.paginationControls}>
            <button className={styles.pageBtn} onClick={() => setPage(Math.max(1, effectivePage - 1))} disabled={effectivePage === 1} aria-label="Previous page"><ChevronLeftIcon /></button>
            {buildPageNums(effectivePage, totalPages).map((item, i) =>
              item === "…"
                ? <span key={`e-${i}`} className={styles.pageEllipsis}>…</span>
                : <button key={item} className={`${styles.pageBtn} ${item === effectivePage ? styles.pageBtnActive : ""}`} onClick={() => setPage(item)}>{item}</button>
            )}
            <button className={styles.pageBtn} onClick={() => setPage(Math.min(totalPages, effectivePage + 1))} disabled={effectivePage === totalPages} aria-label="Next page"><ChevronRightIcon /></button>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className={styles.formOverlay}>
          <div className={styles.deleteDialog}>
            <div className={styles.deleteDialogHeader}>
              <span className={styles.deleteDialogIcon}><TrashIcon /></span>
              <div>
                <p className={styles.deleteDialogTitle}>Delete Account</p>
                <p className={styles.deleteDialogName}>{deleteTarget.last_name}, {deleteTarget.first_name}</p>
              </div>
            </div>
            <p className={styles.deleteDialogBody}>
              This will permanently remove the Google login account and revoke access to the mobile app. The student record will be kept. The student can re-register by signing in with Google again.
            </p>
            <div className={styles.deleteDialogActions}>
              <button className={styles.btnCancel} onClick={() => setDeleteTarget(null)} disabled={pending === deleteTarget.id}>Cancel</button>
              <button className={styles.btnDanger} onClick={() => handleDelete(deleteTarget)} disabled={pending === deleteTarget.id}>
                {pending === deleteTarget.id ? "Deleting…" : "Delete Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Icons ──────────────────────────────────────────────────────────────────
function UserIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>; }
function UserCheckIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>; }
function UserXIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="17" y1="8" x2="23" y2="14" /><line x1="23" y1="8" x2="17" y2="14" /></svg>; }
function TrashIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>; }
function LinkIcon({ size = 14 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>; }
function SearchIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>; }
function ClearIcon() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function ToastCheckIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>; }
function ToastAlertIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>; }
function ToastCloseIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function ChevronLeftIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>; }
function ChevronRightIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>; }
