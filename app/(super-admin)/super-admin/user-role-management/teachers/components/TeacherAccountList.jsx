"use client";

import { useState, useMemo, useEffect } from "react";
import styles from "../page.module.css";

const EMPLOYMENT_LABEL = { full_time: "Full Time", part_time: "Part Time" };
const PAGE_SIZE = 10;
const EMAIL_REGEX = /^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$/i;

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

// ── Link Form (existing teacher, email only) ───────────────────────────────
function LinkForm({ teacher, onCancel, onSuccess, onError }) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reactivateOffer, setReactivateOffer] = useState(null);
  const displayName = `${teacher.last_name}, ${teacher.first_name}`;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim()) { setEmailError("Email is required."); return; }
    if (!EMAIL_REGEX.test(email.trim())) { setEmailError("Must be @pampangastateu.edu.ph or @gmail.com."); return; }
    setEmailError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/super-admin/user-role-management/teachers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "link", teacher_id: teacher.id, email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.conflict === "reactivatable") {
          setReactivateOffer({ userId: data.existing_user_id, name: data.existing_name });
          return;
        }
        onError(data.error || "Failed to link account.");
        return;
      }
      onSuccess(teacher.id, data.user_id, data.email, data.emailSent);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReactivate() {
    setSubmitting(true);
    try {
      const res = await fetch("/api/super-admin/user-role-management/teachers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reactivate", teacher_id: teacher.id, user_id: reactivateOffer.userId }),
      });
      const data = await res.json();
      if (!res.ok) { onError(data.error || "Failed to reactivate account."); return; }
      onSuccess(teacher.id, data.user_id, data.email, data.emailSent);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.linkPanel}>
        <div className={styles.linkPanelHeader}>
          <div className={styles.linkPanelAvatar}>{getInitials(teacher.first_name, teacher.last_name)}</div>
          <div>
            <p className={styles.linkPanelName}>{displayName}</p>
            <p className={styles.linkPanelSub}>Link a login account</p>
          </div>
          <button type="button" className={styles.formCloseBtn} onClick={onCancel} disabled={submitting} aria-label="Close" style={{ marginLeft: "auto" }}>
            <CloseIcon />
          </button>
        </div>

        {reactivateOffer ? (
          <div style={{ padding: "20px 22px" }}>
            <div className={styles.infoBox} style={{ marginBottom: 16 }}>
              <InfoIcon />
              <span>
                This email belongs to a previously deleted teacher account (<strong>{reactivateOffer.name}</strong>).
                Reactivate it and link it to <strong>{displayName}</strong>? A new set-your-password link will be sent.
              </span>
            </div>
            <div className={styles.formFooterV2} style={{ padding: "16px 0 0" }}>
              <button type="button" className={styles.btnCancel} onClick={() => setReactivateOffer(null)} disabled={submitting}>Back</button>
              <button type="button" className={styles.btnSubmitV2} onClick={handleReactivate} disabled={submitting}>
                {submitting ? "Reactivating…" : "Reactivate & Link"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ padding: "20px 22px 0" }}>
            <div className={styles.infoBox} style={{ marginBottom: 16 }}>
              <InfoIcon />
              <span>A set-your-password link (valid 72 hrs) will be emailed to this address. The teacher uses it to sign in to the desktop app.</span>
            </div>
            <div className={styles.formField}>
              <label className={styles.formLabel}>Email Address <span className={styles.req}>*</span></label>
              <input
                className={`${styles.inputV2} ${emailError ? styles.inputError : ""}`}
                type="email"
                placeholder="teacher@pampangastateu.edu.ph"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
                disabled={submitting}
                autoFocus
              />
              {emailError && <span className={styles.fieldError}>{emailError}</span>}
            </div>
            <div className={styles.formFooterV2} style={{ padding: "16px 0 0" }}>
              <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>Cancel</button>
              <button type="submit" className={styles.btnSubmitV2} disabled={submitting}>
                {submitting ? "Linking…" : "Link Account & Send Link"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ── Change Email Form (already-linked teacher) ──────────────────────────────
function ChangeEmailForm({ teacher, onCancel, onSuccess, onError }) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const displayName = `${teacher.last_name}, ${teacher.first_name}`;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim()) { setEmailError("Email is required."); return; }
    if (!EMAIL_REGEX.test(email.trim())) { setEmailError("Must be @pampangastateu.edu.ph or @gmail.com."); return; }
    setEmailError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/super-admin/user-role-management/teachers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change_email", teacher_id: teacher.id, email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) { onError(data.error || "Failed to change email."); return; }
      onSuccess(teacher.id, data.email);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.linkPanel}>
        <div className={styles.linkPanelHeader}>
          <div className={styles.linkPanelAvatar}>{getInitials(teacher.first_name, teacher.last_name)}</div>
          <div>
            <p className={styles.linkPanelName}>{displayName}</p>
            <p className={styles.linkPanelSub}>Change login email</p>
          </div>
          <button type="button" className={styles.formCloseBtn} onClick={onCancel} disabled={submitting} aria-label="Close" style={{ marginLeft: "auto" }}>
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ padding: "20px 22px 0" }}>
          <div className={styles.infoBox} style={{ marginBottom: 16 }}>
            <InfoIcon />
            <span>Current email: <strong>{teacher.email}</strong>. This updates the sign-in email immediately — no confirmation step.</span>
          </div>
          <div className={styles.formField}>
            <label className={styles.formLabel}>New Email Address <span className={styles.req}>*</span></label>
            <input
              className={`${styles.inputV2} ${emailError ? styles.inputError : ""}`}
              type="email"
              placeholder="teacher@pampangastateu.edu.ph"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
              disabled={submitting}
              autoFocus
            />
            {emailError && <span className={styles.fieldError}>{emailError}</span>}
          </div>
          <div className={styles.formFooterV2} style={{ padding: "16px 0 0" }}>
            <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>Cancel</button>
            <button type="submit" className={styles.btnSubmitV2} disabled={submitting}>
              {submitting ? "Saving…" : "Change Email"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main list component ────────────────────────────────────────────────────
export default function TeacherAccountList({ initialTeachers, programs = [] }) {
  const [teachers, setTeachers] = useState(initialTeachers);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ employment_type: "", department: "", account: "all" });
  const [page, setPage] = useState(1);
  const [linkTarget, setLinkTarget] = useState(null);
  const [emailChangeTarget, setEmailChangeTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (filters.employment_type && t.employment_type !== filters.employment_type) return false;
      if (filters.department && !(t.department_tags ?? []).includes(filters.department)) return false;
      if (filters.account === "linked" && !t.user_id) return false;
      if (filters.account === "no_account" && t.user_id) return false;
      if (q) {
        const fullName = `${t.first_name} ${t.middle_name ?? ""} ${t.last_name}`.toLowerCase();
        const empNo = (t.employee_no ?? "").toLowerCase();
        const email = (t.email ?? "").toLowerCase();
        if (!fullName.includes(q) && !empNo.includes(q) && !email.includes(q)) return false;
      }
      return true;
    });
  }, [teachers, filters, search]);

  const departments = useMemo(() => {
    const codes = new Set(programs.map((p) => p.code));
    for (const t of teachers) for (const d of (t.department_tags ?? [])) codes.add(d);
    return [...codes].sort();
  }, [programs, teachers]);

  const linkedCount = teachers.filter((t) => t.user_id).length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const effectivePage = Math.min(page, totalPages);
  const paged = filtered.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : (effectivePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(effectivePage * PAGE_SIZE, filtered.length);

  async function handleToggle(teacher) {
    setPending(teacher.id);
    const res = await fetch("/api/super-admin/user-role-management/teachers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", teacher_id: teacher.id, is_active: !teacher.is_active }),
    });
    const data = await res.json();
    setPending(null);
    if (data.ok) {
      const next = !teacher.is_active;
      setTeachers((prev) => prev.map((t) => t.id === teacher.id ? { ...t, is_active: next, account_active: t.user_id ? next : null } : t));
      setToast({ message: `${teacher.last_name}, ${teacher.first_name} ${next ? "activated" : "deactivated"}.`, type: "success" });
    } else {
      setToast({ message: data.error || "Action failed.", type: "error" });
    }
  }

  async function handleDelete(teacher) {
    setPending(teacher.id);
    const res = await fetch("/api/super-admin/user-role-management/teachers", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teacher_id: teacher.id }),
    });
    const data = await res.json();
    setPending(null);
    setDeleteTarget(null);
    if (data.ok) {
      setTeachers((prev) => prev.map((t) => t.id === teacher.id ? { ...t, user_id: null, email: null, account_active: null } : t));
      setToast({ message: `Account for ${teacher.last_name}, ${teacher.first_name} deleted.`, type: "success" });
    } else {
      setToast({ message: data.error || "Failed to delete account.", type: "error" });
    }
  }

  function handleLinkSuccess(teacherId, userId, email, emailSent) {
    setTeachers((prev) => prev.map((t) => t.id === teacherId ? { ...t, user_id: userId, email, account_active: true } : t));
    setLinkTarget(null);
    setToast({ message: `Account linked${emailSent ? " — setup link sent." : " (email failed — check Brevo config)."}`, type: emailSent ? "success" : "error" });
  }

  function handleFormError(msg) {
    setLinkTarget(null);
    setToast({ message: msg || "Action failed.", type: "error" });
  }

  function handleEmailChangeSuccess(teacherId, email) {
    setTeachers((prev) => prev.map((t) => t.id === teacherId ? { ...t, email } : t));
    setEmailChangeTarget(null);
    setToast({ message: "Email updated.", type: "success" });
  }

  function handleEmailChangeError(msg) {
    setEmailChangeTarget(null);
    setToast({ message: msg || "Failed to change email.", type: "error" });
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
          <h1 className={styles.pageTitle}>Teacher Accounts</h1>
          <p className={styles.pageSubtitle}>Link login accounts to teachers. Add teachers first in the Teacher List, then link an account here.</p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{teachers.length} total</span>
            <span className={styles.metaPill}>{linkedCount} with account</span>
            <span className={styles.metaPill}>{teachers.length - linkedCount} no account</span>
          </div>
        </div>
      </section>

      {/* Filter bar */}
      <div className={styles.filterBar}>
        <div className={styles.filterRow}>
          <div className={styles.filterSearchWrap}>
            <SearchIcon />
            <input className={styles.filterSearch} type="text" placeholder="Search by name, employee no., email…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            {search && <button className={styles.filterSearchClear} onClick={() => setSearch("")} aria-label="Clear search"><ClearIcon /></button>}
          </div>

          <div className={`${styles.filterSelectWrap} ${filters.account !== "all" ? styles.filterSelectActive : ""}`}>
            <select className={styles.filterSelect} value={filters.account} onChange={(e) => { setFilters((f) => ({ ...f, account: e.target.value })); setPage(1); }} aria-label="Filter by account status">
              <option value="all">Account</option>
              <option value="linked">Linked</option>
              <option value="no_account">No Account</option>
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

          <div className={`${styles.filterSelectWrap} ${styles.filterSelectMed} ${filters.employment_type !== "" ? styles.filterSelectActive : ""}`}>
            <select className={styles.filterSelect} value={filters.employment_type} onChange={(e) => { setFilters((f) => ({ ...f, employment_type: e.target.value })); setPage(1); }} aria-label="Filter by employment type">
              <option value="">Type</option>
              <option value="full_time">Full Time</option>
              <option value="part_time">Part Time</option>
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

          <div className={`${styles.filterSelectWrap} ${filters.department !== "" ? styles.filterSelectActive : ""}`}>
            <select className={styles.filterSelect} value={filters.department} onChange={(e) => { setFilters((f) => ({ ...f, department: e.target.value })); setPage(1); }} aria-label="Filter by department">
              <option value="">Department</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>
        </div>
      </div>

      {/* Table or empty */}
      {filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}><UserIcon /></span>
          <h2 className={styles.emptyTitle}>{teachers.length === 0 ? "No teachers yet" : "No teachers match your filters"}</h2>
          <p className={styles.emptyBody}>{teachers.length === 0 ? "Add teachers in the Teacher List first, then link accounts here." : "Try adjusting your filters."}</p>
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Employee No.</th>
                <th>Email</th>
                <th>Employment</th>
                <th>Departments</th>
                <th>Login</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((teacher) => {
                const displayName = `${teacher.last_name}, ${teacher.first_name}${teacher.middle_name ? " " + teacher.middle_name.charAt(0) + "." : ""}`;
                const isPending = pending === teacher.id;
                return (
                  <tr key={teacher.id}>
                    <td><span className={styles.teacherName}>{displayName}</span></td>
                    <td>{teacher.employee_no ? <span className={styles.employeeNo}>{teacher.employee_no}</span> : <span className={styles.dashCell}>—</span>}</td>
                    <td>{teacher.email ? <span className={styles.emailCell}>{teacher.email}</span> : <span className={styles.dashCell}>—</span>}</td>
                    <td>
                      <span className={`${styles.badge} ${teacher.employment_type === "full_time" ? styles.badgeFullTime : styles.badgePartTime}`}>
                        {EMPLOYMENT_LABEL[teacher.employment_type] ?? teacher.employment_type}
                      </span>
                    </td>
                    <td>
                      {(teacher.department_tags ?? []).length > 0 ? (
                        <span className={styles.deptTagsCell}>
                          {teacher.department_tags.map((d) => (
                            <button key={d} type="button" className={`${styles.deptBadge} ${filters.department === d ? styles.deptBadgeActive : ""}`} onClick={() => { setFilters((f) => ({ ...f, department: d })); setPage(1); }} title={`Filter by ${d}`}>{d}</button>
                          ))}
                        </span>
                      ) : <span className={styles.dashCell}>—</span>}
                    </td>
                    <td>
                      {teacher.user_id
                        ? <span className={`${styles.badge} ${styles.badgeLinked}`}><LinkIcon size={10} />Linked</span>
                        : <span className={`${styles.badge} ${styles.badgeNoAccount}`}>No Account</span>
                      }
                    </td>
                    <td>
                      <span className={`${styles.badge} ${teacher.is_active ? styles.badgeActive : styles.badgeInactive}`}>
                        {teacher.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        {!teacher.user_id ? (
                          <button className={`${styles.iconBtn} ${styles.iconBtnLink}`} onClick={() => setLinkTarget(teacher)} disabled={isPending} title="Link login account">
                            <PersonAddIcon />
                          </button>
                        ) : (
                          <>
                            <button
                              className={`${styles.iconBtn} ${styles.iconBtnLink}`}
                              onClick={() => setEmailChangeTarget(teacher)}
                              disabled={isPending}
                              title="Change login email"
                            >
                              <EditIcon />
                            </button>
                            <button
                              className={`${styles.iconBtn} ${teacher.is_active ? styles.iconBtnDeactivate : styles.iconBtnActivate}`}
                              onClick={() => handleToggle(teacher)}
                              disabled={isPending}
                              title={teacher.is_active ? "Deactivate account" : "Activate account"}
                            >
                              {teacher.is_active ? <UserXIcon /> : <UserCheckIcon />}
                            </button>
                            <button
                              className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                              onClick={() => setDeleteTarget(teacher)}
                              disabled={isPending}
                              title="Delete account"
                            >
                              <TrashIcon />
                            </button>
                          </>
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
          <span className={styles.paginationInfo}>Showing {rangeStart}–{rangeEnd} of {filtered.length} teachers</span>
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

      {/* Modals */}
      {linkTarget && <LinkForm teacher={linkTarget} onCancel={() => setLinkTarget(null)} onSuccess={handleLinkSuccess} onError={handleFormError} />}
      {emailChangeTarget && <ChangeEmailForm teacher={emailChangeTarget} onCancel={() => setEmailChangeTarget(null)} onSuccess={handleEmailChangeSuccess} onError={handleEmailChangeError} />}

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
              This will permanently remove the login account and revoke access to the desktop app. The teacher record will be kept for scheduling purposes.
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
function ChevronDownIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>; }
function CloseIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function UserIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>; }
function InfoIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="8" /><line x1="12" y1="12" x2="12" y2="16" /></svg>; }
function LinkIcon({ size = 14 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>; }
function EditIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z" /></svg>; }
function PersonAddIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></svg>; }
function UserCheckIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>; }
function UserXIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="17" y1="8" x2="23" y2="14" /><line x1="23" y1="8" x2="17" y2="14" /></svg>; }
function TrashIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>; }
function SearchIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>; }
function ClearIcon() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function ToastCheckIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>; }
function ToastAlertIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>; }
function ToastCloseIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function ChevronLeftIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>; }
function ChevronRightIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>; }
