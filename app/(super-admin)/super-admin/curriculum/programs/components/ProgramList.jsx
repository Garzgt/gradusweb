"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { getDepartmentLogoSrc, sortProgramsByCatalog } from "../utils/programCatalog";
import {
  createProgramAction,
  updateProgramAction,
  deleteProgramAction,
} from "../actions/programActions";
import ProgramForm from "./ProgramForm";
import DeleteProgramDialog from "./DeleteProgramDialog";
import styles from "../page.module.css";

function ProgramLogo({ logoUrl, code, name }) {
  const src = logoUrl || getDepartmentLogoSrc(code);
  const [imgError, setImgError] = useState(false);

  if (!src || imgError) {
    return (
      <span className={styles.departmentLogoFallback}>
        <ProgramIcon />
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt={`${name} logo`}
      width={96}
      height={96}
      className={styles.departmentLogo}
      onError={() => setImgError(true)}
    />
  );
}

export default function ProgramList({ initialPrograms, initialLoadError }) {
  const router = useRouter();
  const [programs, setPrograms] = useState(() => sortProgramsByCatalog(initialPrograms ?? []));
  const [toast, setToast] = useState(null);
  const [formMode, setFormMode] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPrograms(sortProgramsByCatalog(initialPrograms ?? []));
  }, [initialPrograms]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function formatTimestamp(value) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  async function handleFormSubmit(payload) {
    setSubmitting(true);
    try {
      const result =
        formMode === "create"
          ? await createProgramAction(payload)
          : await updateProgramAction(editTarget.id, payload);

      if (result.success) {
        setFormMode(null);
        setEditTarget(null);
        setToast({
          message: formMode === "create" ? "Program added." : "Program updated.",
          type: "success",
        });
        router.refresh();
      }

      return result;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const result = await deleteProgramAction(deleteTarget.id);
      setDeleteTarget(null);
      if (result.success) {
        setToast({ message: "Program deleted.", type: "success" });
        router.refresh();
      } else {
        setToast({ message: result.message || "Failed to delete program.", type: "error" });
      }
    } finally {
      setSubmitting(false);
    }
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
          {toast.message}
        </div>
      )}

      {initialLoadError && (
        <div className={`${styles.notice} ${styles.noticeError}`}>{initialLoadError}</div>
      )}

      <section className={styles.heroCard}>
        <div className={styles.heroLeft}>
          <span className={styles.heroLabel}>Curriculum Governance</span>
          <h1 className={styles.heroTitle}>Programs</h1>
          <p className={styles.heroBody}>
            Add, edit, or remove academic programs available for curriculum assignment.
          </p>
          <div className={styles.heroMeta}>
            <span className={styles.metaPill}>
              {programs.length} program{programs.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
        <div className={styles.heroActions}>
          <button
            className={styles.btnPrimary}
            onClick={() => setFormMode("create")}
            disabled={submitting}
          >
            + Add Program
          </button>
        </div>
      </section>

      {programs.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <ProgramIcon />
          </span>
          <h2 className={styles.emptyTitle}>No programs yet</h2>
          <p className={styles.emptyBody}>
            Create your first academic program to start building curriculums and assigning subjects.
          </p>
          <button
            className={styles.btnPrimary}
            onClick={() => setFormMode("create")}
            disabled={submitting}
          >
            Create First Program
          </button>
        </div>
      ) : (
        <section className={styles.programGrid}>
          {programs.map((program) => (
            <article className={styles.programCard} key={program.id}>
              <div className={styles.cardMain}>
                <span className={styles.departmentLogoWrap}>
                  <ProgramLogo logoUrl={program.logo_url} code={program.code} name={program.name} />
                </span>
                <div className={styles.cardInfo}>
                  <span className={styles.codePill}>{program.code}</span>
                  <h2 className={styles.programName}>{program.name}</h2>
                  <p className={styles.programDescription}>
                    Registered in the curriculum database.
                  </p>
                </div>
              </div>

              <div className={styles.cardFooter}>
                <div className={styles.cardFooterLeft}>
                  <span className={`${styles.statusBadge} ${styles.statusSynced}`}>
                    <span className={styles.statusDot} />
                    Active
                  </span>
                  <span className={styles.programUpdated}>
                    Updated {formatTimestamp(program.updated_at ?? program.created_at)}
                  </span>
                </div>
                <div className={styles.cardActions}>
                  <button
                    className={styles.iconBtnEdit}
                    title="Edit program"
                    disabled={submitting}
                    onClick={() => {
                      setEditTarget(program);
                      setFormMode("edit");
                    }}
                  >
                    <EditIcon />
                  </button>
                  <button
                    className={styles.iconBtnDelete}
                    title="Delete program"
                    disabled={submitting}
                    onClick={() => setDeleteTarget(program)}
                  >
                    <TrashIcon />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {(formMode === "create" || formMode === "edit") && (
        <ProgramForm
          mode={formMode}
          program={editTarget}
          onCancel={() => {
            setFormMode(null);
            setEditTarget(null);
          }}
          onSubmit={handleFormSubmit}
          submitting={submitting}
        />
      )}

      {deleteTarget && (
        <DeleteProgramDialog
          program={deleteTarget}
          pending={submitting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteConfirm}
        />
      )}
    </>
  );
}

function ProgramIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}
