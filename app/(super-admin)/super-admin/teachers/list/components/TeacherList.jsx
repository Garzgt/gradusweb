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

export default function TeacherList({ teachers }) {
  const [toast, setToast] = useState(null);
  const [filters, setFilters] = useState({ employment_type: "", status: "all" });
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
    return teachers.filter((t) => {
      if (filters.employment_type && t.employment_type !== filters.employment_type) return false;
      if (filters.status === "active" && !t.is_active) return false;
      if (filters.status === "inactive" && t.is_active) return false;
      return true;
    });
  }, [teachers, filters]);

  const activeCount = teachers.filter((t) => t.is_active).length;
  const hasFilters = filters.employment_type !== "" || filters.status !== "all";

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
        <select
          className={styles.filterSelect}
          value={filters.employment_type}
          onChange={(e) => setFilters((f) => ({ ...f, employment_type: e.target.value }))}
        >
          <option value="">All Types</option>
          <option value="full_time">Full Time</option>
          <option value="part_time">Part Time</option>
        </select>

        <select
          className={styles.filterSelect}
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        {hasFilters && (
          <button
            className={styles.filterClear}
            onClick={() => setFilters({ employment_type: "", status: "all" })}
          >
            Clear filters
          </button>
        )}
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
              {filtered.map((teacher) => {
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
                      {teacher.department_tags && teacher.department_tags.length > 0 ? (
                        <span style={{ fontSize: "0.8rem", color: "#6b7d94" }}>
                          {teacher.department_tags.join(", ")}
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

      {/* Create / Edit form modal */}
      {(showCreate || editTarget) && (
        <TeacherForm
          teacher={editTarget ?? null}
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
