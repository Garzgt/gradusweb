"use client";
import { useState, useEffect } from "react";
import SignatoryForm from "./SignatoryForm";
import { deleteSignatoryAction, moveSignatoryAction } from "../actions/signatoryActions";
import styles from "../page.module.css";

export default function SignatoryManagerModal({ signatories, onClose }) {
  const [editTarget, setEditTarget] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pending, setPending] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  async function handleMove(id, direction) {
    setPending(id);
    const result = await moveSignatoryAction(id, direction);
    setPending(null);
    if (!result.success) setToast({ message: result.message || "Failed to reorder.", type: "error" });
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setPending(deleteTarget.id);
    const result = await deleteSignatoryAction(deleteTarget.id);
    setPending(null);
    setDeleteTarget(null);
    if (result.success) setToast({ message: "Signatory removed.", type: "success" });
    else setToast({ message: result.message || "Failed to delete.", type: "error" });
  }

  function closeFormWithMessage(message) {
    setEditTarget(null);
    setShowAddForm(false);
    setToast({ message, type: "success" });
  }

  function closeFormWithError(message) {
    setToast({ message: message || "Something went wrong.", type: "error" });
  }

  return (
    <div className={styles.pickerOverlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.pickerModal}>
        <div className={styles.pickerHeader}>
          <div className={styles.pickerHeaderLeft}>
            <div className={styles.pickerIcon}><SignatureIcon /></div>
            <div>
              <p className={styles.pickerTitle}>Manage Signatories</p>
              <p className={styles.pickerSub}>Shown at the bottom of every exported schedule, top to bottom</p>
            </div>
          </div>
          <button type="button" className={styles.pickerClose} onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className={styles.pickerBody}>
          {signatories.length === 0 ? (
            <div className={styles.pickerPrompt}>
              <span className={styles.pickerPromptIcon}><SignatureIcon /></span>
              <p className={styles.pickerPromptText}>
                No signatories configured — exports will show blank signature lines until you add some.
              </p>
            </div>
          ) : (
            <div className={styles.sigList}>
              {signatories.map((s, idx) => {
                const titleLines = (s.title ?? "").split("\n").filter(Boolean);
                const isPending = pending === s.id;
                return (
                  <div key={s.id} className={styles.sigRow}>
                    <div className={styles.sigRowReorder}>
                      <button
                        type="button"
                        className={styles.sigReorderBtn}
                        onClick={() => handleMove(s.id, "up")}
                        disabled={idx === 0 || isPending}
                        aria-label="Move up"
                      >
                        <ChevronUpIcon />
                      </button>
                      <button
                        type="button"
                        className={styles.sigReorderBtn}
                        onClick={() => handleMove(s.id, "down")}
                        disabled={idx === signatories.length - 1 || isPending}
                        aria-label="Move down"
                      >
                        <ChevronDownIcon />
                      </button>
                    </div>

                    <span className={styles.sigThumb}>
                      {s.signature_url ? (
                        <img src={s.signature_url} alt="" className={styles.sigThumbImg} />
                      ) : (
                        <SignatureIcon />
                      )}
                    </span>

                    <div className={styles.sigRowInfo}>
                      <span className={styles.sigRowLabel}>{s.label}</span>
                      <span className={styles.sigRowName}>{s.name}</span>
                      {titleLines.length > 0 && (
                        <span className={styles.sigRowTitleText}>
                          {titleLines[0]}
                          {titleLines.length > 1 && ` +${titleLines.length - 1} more line${titleLines.length > 2 ? "s" : ""}`}
                        </span>
                      )}
                    </div>

                    <div className={styles.sigRowActions}>
                      <button
                        type="button"
                        className={styles.iconActionBtn}
                        onClick={() => setEditTarget(s)}
                        disabled={isPending}
                        title="Edit signatory"
                      >
                        <EditIcon />
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconActionBtn} ${styles.iconActionBtnDanger}`}
                        onClick={() => setDeleteTarget(s)}
                        disabled={isPending}
                        title="Delete signatory"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={styles.pickerFooter}>
          <span className={styles.pickerFooterCount}>
            {signatories.length} signator{signatories.length === 1 ? "y" : "ies"}
          </span>
          <div className={styles.pickerFooterActions}>
            <button type="button" className={styles.pickerCancelBtn} onClick={onClose}>Close</button>
            <button type="button" className={styles.pickerApplyBtn} onClick={() => setShowAddForm(true)}>
              + Add Signatory
            </button>
          </div>
        </div>
      </div>

      {(showAddForm || editTarget) && (
        <SignatoryForm
          signatory={editTarget}
          onCancel={() => { setShowAddForm(false); setEditTarget(null); }}
          onSuccess={closeFormWithMessage}
          onError={closeFormWithError}
        />
      )}

      {deleteTarget && (
        <div className={styles.pickerOverlay} onClick={(e) => e.target === e.currentTarget && setDeleteTarget(null)}>
          <div className={styles.sigDeleteDialog}>
            <p className={styles.sigDeleteTitle}>Remove this signatory?</p>
            <p className={styles.sigDeleteBody}>
              <strong>{deleteTarget.name}</strong> ({deleteTarget.label}) will no longer appear on exported schedules.
            </p>
            <div className={styles.sigDeleteActions}>
              <button type="button" className={styles.pickerCancelBtn} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className={styles.sigDeleteConfirmBtn} onClick={handleDelete}>
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`${styles.toast} ${toast.type === "success" ? styles.toastSuccess : styles.toastError}`} role="status" aria-live="polite">
          <span className={styles.toastMessage}>{toast.message}</span>
        </div>
      )}
    </div>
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

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function ChevronUpIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="18 15 12 9 6 15" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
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
