"use client";

import { useEffect, useState } from "react";
import AddAdminForm from "./AddAdminForm";
import styles from "../page.module.css";

// Only ever rendered when SystemSettingsClient.jsx has already confirmed
// isOwner — but every fetch/mutation below still goes through
// app/api/super-admin/user-role-management/admins/route.js, which
// re-checks ownership server-side regardless, since the client-side hide
// here is not itself a security boundary.
export default function UsersPanel({ currentUserId, onSave }) {
  const [admins, setAdmins]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [showAddForm, setShowAddForm]           = useState(false);
  const [pendingUserId, setPendingUserId]       = useState(null);
  // { user_id, full_name, action: "deactivate" | "reactivate" } | null —
  // the plain "are you sure" step for toggling an existing account.
  const [confirmTarget, setConfirmTarget]       = useState(null);
  // { user_id, full_name, email } | null — separate from confirmTarget
  // since this is permanent (hard delete, not a reversible deactivate) and
  // needs its own, stronger-worded dialog.
  const [deleteTarget, setDeleteTarget]         = useState(null);
  const [deleting, setDeleting]                 = useState(false);

  async function fetchAdmins() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/super-admin/user-role-management/admins");
      const data = await res.json();
      if (!res.ok) { setLoadError(data.error || "Failed to load admin accounts."); return; }
      setAdmins(data.admins ?? []);
    } catch {
      setLoadError("Failed to load admin accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchAdmins(); }, []);

  function handleAddSuccess(admin, emailSent) {
    setAdmins((prev) => [...prev, admin]);
    setShowAddForm(false);
    onSave?.(
      emailSent
        ? `${admin.full_name} was added. A set-password link was emailed to ${admin.email}.`
        : `${admin.full_name} was added, but the email failed to send — they'll need the link resent.`,
      emailSent ? "success" : "error"
    );
  }

  async function handleConfirmToggle() {
    if (!confirmTarget) return;
    const { user_id, action } = confirmTarget;
    setPendingUserId(user_id);
    try {
      const res = await fetch("/api/super-admin/user-role-management/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, user_id }),
      });
      const data = await res.json();
      if (!res.ok) { onSave?.(data.error || "Failed to update account.", "error"); return; }
      setAdmins((prev) => prev.map((a) =>
        a.user_id === user_id ? { ...a, is_active: action === "reactivate" } : a
      ));
      onSave?.(action === "reactivate" ? "Account reactivated." : "Account deactivated.", "success");
    } catch {
      onSave?.("Something went wrong.", "error");
    } finally {
      setPendingUserId(null);
      setConfirmTarget(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/super-admin/user-role-management/admins", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: deleteTarget.user_id }),
      });
      const data = await res.json();
      if (!res.ok) { onSave?.(data.error || "Failed to delete account.", "error"); return; }
      setAdmins((prev) => prev.filter((a) => a.user_id !== deleteTarget.user_id));
      onSave?.(`${deleteTarget.full_name}'s account was permanently deleted.`, "success");
    } catch {
      onSave?.("Something went wrong.", "error");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  return (
    <>
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconBlue}`}>
            <UsersIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>Admin Accounts</p>
            <p className={styles.sectionSubtitle}>Everyone who can sign in as a super admin.</p>
          </div>
          <button
            type="button"
            className={styles.btnSave}
            style={{ marginLeft: "auto" }}
            onClick={() => setShowAddForm(true)}
          >
            + Add User
          </button>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          {loading && <p className={styles.profileHint}>Loading…</p>}
          {loadError && <p className={styles.profileError}>{loadError}</p>}
          {!loading && !loadError && (
            <table className={styles.usersTable}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Added</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.user_id}>
                    <td>
                      {a.full_name}
                      {a.is_owner && <span className={styles.ownerBadge}>★ Owner</span>}
                    </td>
                    <td>{a.email}</td>
                    <td>
                      <span className={`${styles.statusPill} ${a.is_active ? styles.statusActive : styles.statusInactive}`}>
                        {a.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td>{new Date(a.created_at).toLocaleDateString()}</td>
                    <td>
                      {!a.is_owner && a.user_id !== currentUserId && (
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className={a.is_active ? styles.btnDanger : styles.btnSave}
                            disabled={pendingUserId === a.user_id}
                            onClick={() => setConfirmTarget({
                              user_id: a.user_id,
                              full_name: a.full_name,
                              action: a.is_active ? "deactivate" : "reactivate",
                            })}
                          >
                            {pendingUserId === a.user_id ? "…" : a.is_active ? "Deactivate" : "Reactivate"}
                          </button>
                          <button
                            type="button"
                            className={styles.btnCancelV2}
                            disabled={pendingUserId === a.user_id}
                            onClick={() => setDeleteTarget({ user_id: a.user_id, full_name: a.full_name, email: a.email })}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {showAddForm && (
        <AddAdminForm onCancel={() => setShowAddForm(false)} onSuccess={handleAddSuccess} />
      )}

      {confirmTarget && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalPanelNarrow}>
            <p className={styles.modalTitle}>
              {confirmTarget.action === "deactivate" ? "Deactivate this account?" : "Reactivate this account?"}
            </p>
            <p className={styles.modalSub}>
              {confirmTarget.action === "deactivate"
                ? `${confirmTarget.full_name} will immediately lose access to the system.`
                : `${confirmTarget.full_name} will be able to log in again.`}
            </p>
            <div className={styles.modalFooter}>
              <button type="button" className={styles.btnCancelV2} onClick={() => setConfirmTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={confirmTarget.action === "deactivate" ? styles.btnDanger : styles.btnSave}
                onClick={handleConfirmToggle}
              >
                {confirmTarget.action === "deactivate" ? "Deactivate" : "Reactivate"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalPanelNarrow}>
            <div className={styles.modalIconWrap} style={{ background: "#fef2f2", color: "#b91c1c" }}>
              <TrashIcon />
            </div>
            <p className={styles.modalTitle}>Delete {deleteTarget.full_name}&apos;s account?</p>
            <p className={styles.modalSub}>
              This permanently removes the login account for <strong>{deleteTarget.email}</strong> —
              not just a deactivation. This cannot be undone.
            </p>
            <div className={styles.modalFooter}>
              <button type="button" className={styles.btnCancelV2} onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className={styles.btnDanger} onClick={handleConfirmDelete} disabled={deleting}>
                {deleting ? "Deleting…" : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function UsersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}
