"use client";

import { useState, useEffect } from "react";
import { SEMESTER_LABEL, formatTermDate } from "../utils/termUtils";
import { activateTermAction, lockTermAction, unlockTermAction } from "../actions/termActions";
import TermForm from "./TermForm";
import DeleteTermDialog from "./DeleteTermDialog";
import CarryOverDialog from "./CarryOverDialog";
import styles from "../page.module.css";

export default function TermList({ terms }) {
  const [toast, setToast] = useState(null);
  const [confirm, setConfirm] = useState(null); // { type: 'activate'|'lock', termId }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [carryOverTarget, setCarryOverTarget] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [pending, setPending] = useState(null);

  const activeTerm = terms.find((term) => term.is_active);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  async function handleConfirmAction() {
    if (!confirm) return;
    const { type, termId } = confirm;
    setConfirm(null);
    setPending(termId);
    try {
      const result =
        type === "activate"
          ? await activateTermAction(termId)
          : await lockTermAction(termId);
      if (result.success) {
        setToast({
          message: type === "activate" ? "Term activated." : "Term locked.",
          type: "success",
        });
      } else {
        setToast({ message: result.message || "Action failed.", type: "error" });
      }
    } finally {
      setPending(null);
    }
  }

  async function handleUnlock(termId) {
    setPending(termId);
    const result = await unlockTermAction(termId);
    setPending(null);
    if (result.success) {
      setToast({ message: "Term unlocked.", type: "success" });
    } else {
      setToast({ message: result.message || "Failed to unlock.", type: "error" });
    }
  }

  const CONFIRM_COPY = {
    activate: {
      title: "Activate this term?",
      body: "All other terms will be deactivated immediately.",
      btn: "Activate",
    },
    lock: {
      title: "Lock this term?",
      body: "Grading will be closed for teachers.",
      btn: "Lock",
    },
  };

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
          {toast.message}
        </div>
      )}

      <section className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Term Governance</span>
          <h1 className={styles.pageTitle}>Academic Terms</h1>
          <p className={styles.pageSubtitle}>
            Control active and locked terms for enrollment, scheduling, and grading.
          </p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{terms.length} total terms</span>
            <span className={styles.metaPill}>
              {activeTerm
                ? `Active: ${activeTerm.school_year} ${activeTerm.is_summer ? "Summer Term" : SEMESTER_LABEL[activeTerm.semester]}`
                : "No active term"}
            </span>
          </div>
        </div>

        <button className={styles.btnPrimary} onClick={() => setShowCreate(true)}>
          {terms.length === 0 ? "Create First Term" : "+ Add Term"}
        </button>
      </section>

      {terms.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <CalendarIcon />
          </span>
          <h2 className={styles.emptyTitle}>No academic terms yet</h2>
          <p className={styles.emptyBody}>
            Create a term to unlock scheduling, enrollment, and grading workflows.
          </p>
        </div>
      ) : (
        <div className={styles.termsList}>
          {terms.map((term) => (
            <div
              key={term.id}
              className={`${styles.termCard} ${term.is_active ? styles.isActive : ""} ${
                term.is_locked ? styles.isLocked : ""
              }`}
            >
              <div className={styles.termLeft}>
                <span className={styles.termIcon}>
                  <CalendarIcon />
                </span>
                <div className={styles.termBody}>
                  <span className={styles.termTitle}>
                    {term.school_year} — {term.is_summer ? "Summer Term" : SEMESTER_LABEL[term.semester]}
                  </span>
                  <span className={styles.termDates}>
                    {formatTermDate(term.start_date)} – {formatTermDate(term.end_date)}
                  </span>
                </div>
              </div>

              <div className={styles.termRight}>
                <div className={styles.termBadges}>
                  {term.is_summer && (
                    <span className={`${styles.badge} ${styles.badgeSummer}`}>Summer</span>
                  )}
                  {term.is_active && (
                    <span className={`${styles.badge} ${styles.badgeActive}`}>Active</span>
                  )}
                  {term.is_locked && (
                    <span className={`${styles.badge} ${styles.badgeLocked}`}>Locked</span>
                  )}
                  {!term.is_active && !term.is_locked && (
                    <span className={`${styles.badge} ${styles.badgeInactive}`}>Inactive</span>
                  )}
                </div>

                <div className={styles.termActions}>
                  <button
                    className={styles.iconBtnEdit}
                    disabled={pending === term.id}
                    onClick={() => setEditTarget(term)}
                    title="Edit term"
                  >
                    <EditIcon />
                  </button>
                  <button
                    className={styles.iconBtnCopy}
                    disabled={
                      pending === term.id ||
                      !terms.some(
                        (t) =>
                          t.id !== term.id &&
                          t.semester === term.semester &&
                          Boolean(t.is_summer) === Boolean(term.is_summer)
                      )
                    }
                    onClick={() => setCarryOverTarget(term)}
                    title="Carry over data from another term"
                  >
                    <CopyIcon />
                  </button>
                  {!term.is_active && (
                    <button
                      className={styles.iconBtnActivate}
                      disabled={pending === term.id}
                      onClick={() => setConfirm({ type: "activate", termId: term.id })}
                      title="Activate term"
                    >
                      <PowerIcon />
                    </button>
                  )}
                  {term.is_active && !term.is_locked && (
                    <button
                      className={styles.iconBtnLock}
                      disabled={pending === term.id}
                      onClick={() => setConfirm({ type: "lock", termId: term.id })}
                      title="Lock term"
                    >
                      <UnlockIcon />
                    </button>
                  )}
                  {term.is_active && term.is_locked && (
                    <button
                      className={styles.iconBtnUnlock}
                      disabled={pending === term.id}
                      onClick={() => handleUnlock(term.id)}
                      title="Unlock term"
                    >
                      <LockIcon />
                    </button>
                  )}
                  <button
                    className={styles.iconBtnDelete}
                    disabled={pending === term.id}
                    onClick={() => setDeleteTarget(term)}
                    title="Delete term"
                  >
                    <TrashIcon />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {confirm && (
        <div className={styles.dialogOverlay}>
          <div className={styles.dialog}>
            <h3 className={styles.dialogTitle}>{CONFIRM_COPY[confirm.type].title}</h3>
            <p className={styles.dialogBody}>{CONFIRM_COPY[confirm.type].body}</p>
            <div className={styles.dialogActions}>
              <button className={styles.btnCancel} onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button className={styles.btnConfirm} onClick={handleConfirmAction}>
                {CONFIRM_COPY[confirm.type].btn}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <DeleteTermDialog
          term={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onSuccess={() => {
            setDeleteTarget(null);
            setToast({ message: "Term deleted.", type: "success" });
          }}
          onError={(msg) => {
            setDeleteTarget(null);
            setToast({ message: msg || "Failed to delete.", type: "error" });
          }}
        />
      )}

      {showCreate && (
        <TermForm
          onCancel={() => setShowCreate(false)}
          onSuccess={() => {
            setShowCreate(false);
            setToast({ message: "Academic term created.", type: "success" });
          }}
          onError={(msg) => {
            setToast({ message: msg || "Failed to create term.", type: "error" });
          }}
        />
      )}

      {editTarget && (
        <TermForm
          mode="edit"
          term={editTarget}
          onCancel={() => setEditTarget(null)}
          onSuccess={() => {
            setEditTarget(null);
            setToast({ message: "Academic term updated.", type: "success" });
          }}
          onError={(msg) => {
            setToast({ message: msg || "Failed to update term.", type: "error" });
          }}
        />
      )}

      {carryOverTarget && (
        <CarryOverDialog
          targetTerm={carryOverTarget}
          allTerms={terms}
          onCancel={() => setCarryOverTarget(null)}
          onSuccess={(msg) => {
            setCarryOverTarget(null);
            setToast({ message: msg, type: "success" });
          }}
          onError={(msg) => {
            setCarryOverTarget(null);
            setToast({ message: msg || "Carry-over failed.", type: "error" });
          }}
        />
      )}
    </>
  );
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function PowerIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
      <line x1="12" y1="2" x2="12" y2="12" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function UnlockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 9.9-1" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}
