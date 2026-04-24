"use client";

import { useState } from "react";
import { deleteSectionAction } from "../actions/sectionActions";
import styles from "../page.module.css";

export default function DeleteSectionDialog({ section, onCancel, onSuccess, onError }) {
  const [confirmCode, setConfirmCode] = useState("");
  const [pending, setPending] = useState(false);

  const canSubmit = confirmCode === section.section_code && !pending;

  async function handleDelete() {
    setPending(true);
    const result = await deleteSectionAction(section.id);
    setPending(false);
    if (result.success) {
      onSuccess();
    } else {
      onError(result.message);
    }
  }

  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialogWide}>
        <div className={styles.dialogDangerHeader}>
          <span className={styles.dialogDangerIcon}>
            <TrashIcon />
          </span>
          <div>
            <h3 className={styles.dialogTitle}>Delete section?</h3>
            <p className={styles.dialogSectionCode}>{section.section_code}</p>
          </div>
        </div>

        <p className={styles.dialogBodyWarning}>
          This will permanently delete this section. Deletion will fail if students are
          enrolled or if schedule entries are linked to this section.
        </p>

        <div className={styles.formField}>
          <label className={styles.formLabel}>
            Type <strong>{section.section_code}</strong> to confirm
          </label>
          <input
            className={`${styles.input} ${
              confirmCode.length > 0 && confirmCode !== section.section_code
                ? styles.inputError
                : ""
            }`}
            type="text"
            placeholder={section.section_code}
            value={confirmCode}
            onChange={(e) => setConfirmCode(e.target.value)}
            disabled={pending}
            autoComplete="off"
          />
        </div>

        <div className={styles.dialogActions} style={{ marginTop: "20px" }}>
          <button className={styles.btnCancel} onClick={onCancel} disabled={pending}>
            Cancel
          </button>
          <button
            className={styles.btnConfirmDanger}
            onClick={handleDelete}
            disabled={!canSubmit}
          >
            {pending ? "Deleting…" : "Delete section"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}
