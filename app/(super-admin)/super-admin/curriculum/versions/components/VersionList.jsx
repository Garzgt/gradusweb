"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createVersionAction,
  deleteVersionAction,
  setVersionActiveStatusAction,
  updateVersionAction,
} from "../actions/versionActions";
import DeleteVersionDialog from "./DeleteVersionDialog";
import ImportSubjectsModal from "./ImportSubjectsModal";
import PreviewVersionModal from "./PreviewVersionModal";
import VersionForm from "./VersionForm";
import styles from "../page.module.css";
import {
  formatTermLabel,
  formatVersionDate,
  formatSemesterLabel,
  getDepartmentLogoSrc,
} from "../utils/versionUtils";
import { getSupabaseClientSafe } from "../../../../../../lib/supabaseClient";

export default function VersionList({
  initialVersions,
  programs,
  terms,
  initialLoadError,
}) {
  const router = useRouter();

  const [versions, setVersions] = useState(initialVersions ?? []);
  const [toast, setToast] = useState(null);
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [liveState, setLiveState] = useState("connecting");
  const [importTarget, setImportTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);

  const refreshTimeoutRef = useRef(null);

  useEffect(() => {
    setVersions(initialVersions ?? []);
  }, [initialVersions]);

  useEffect(() => {
    if (!toast) return undefined;

    const timeoutId = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    const client = getSupabaseClientSafe();

    if (!client) {
      setLiveState("error");
      return undefined;
    }

    function scheduleRefresh() {
      if (refreshTimeoutRef.current) return;

      refreshTimeoutRef.current = window.setTimeout(() => {
        router.refresh();
        refreshTimeoutRef.current = null;
      }, 250);
    }

    const channel = client
      .channel(`sa-curriculum-versions-live-${Date.now()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "curriculum_versions" },
        () => {
          setLiveState("live");
          scheduleRefresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "academic_terms" },
        () => {
          setLiveState("live");
          scheduleRefresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "programs" },
        () => {
          setLiveState("live");
          scheduleRefresh();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setLiveState("live");
          return;
        }

        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setLiveState("error");
          return;
        }

        if (status === "CLOSED") {
          setLiveState("closed");
          return;
        }

        setLiveState("connecting");
      });

    return () => {
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
        refreshTimeoutRef.current = null;
      }

      client.removeChannel(channel);
    };
  }, [router]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [router]);

  const activeCount = useMemo(
    () => versions.filter((version) => version.is_active).length,
    [versions]
  );

  const hasPrograms = (programs ?? []).length > 0;

  async function handleFormSubmit(payload) {
    if (!formState) {
      return { success: false, message: "Missing form state." };
    }

    setSubmitting(true);

    try {
      const result =
        formState.mode === "create"
          ? await createVersionAction(payload)
          : await updateVersionAction(formState.version.id, payload);

      if (result.success) {
        setFormState(null);
        setToast({
          type: "success",
          message:
            formState.mode === "create"
              ? "Curriculum version created."
              : "Curriculum version updated.",
        });
        router.refresh();
      }

      return result;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteVersion() {
    if (!deleteTarget) return;

    setSubmitting(true);
    const result = await deleteVersionAction(deleteTarget.id);
    setSubmitting(false);

    if (result.success) {
      setDeleteTarget(null);
      setToast({ type: "success", message: "Curriculum version deleted." });
      router.refresh();
      return;
    }

    setToast({
      type: "error",
      message: result.message || "Failed to delete curriculum version.",
    });
  }

  async function handleToggleVersion(version) {
    setSubmitting(true);
    const result = await setVersionActiveStatusAction(version.id, !version.is_active);
    setSubmitting(false);

    if (result.success) {
      setToast({
        type: "success",
        message: version.is_active ? "Version archived." : "Version activated.",
      });
      router.refresh();
      return;
    }

    setToast({
      type: "error",
      message: result.message || "Failed to update version status.",
    });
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

      {initialLoadError && (
        <div className={`${styles.notice} ${styles.noticeError}`}>{initialLoadError}</div>
      )}

      <section className={styles.heroCard}>
        <div className={styles.heroLeft}>
          <span className={styles.heroLabel}>Curriculum Governance</span>
          <h1 className={styles.heroTitle}>Curriculum Versions</h1>
          <p className={styles.heroBody}>
            Manage department version sets used for subjects, sections, and schedule
            generation.
          </p>
          <div className={styles.heroMeta}>
            <span className={styles.metaPill}>{versions.length} total versions</span>
            <span className={styles.metaPill}>{activeCount} active versions</span>
            <span
              className={`${styles.livePill} ${
                liveState === "live"
                  ? styles.livePillActive
                  : liveState === "error"
                    ? styles.livePillError
                    : styles.livePillIdle
              }`}
            >
              {liveState === "live"
                ? "Realtime connected"
                : liveState === "error"
                  ? "Realtime offline"
                  : "Realtime connecting"}
            </span>
          </div>
        </div>

        <div className={styles.heroActions}>
          <button
            className={styles.btnPrimary}
            onClick={() => setFormState({ mode: "create" })}
            disabled={!hasPrograms || submitting}
          >
            + Add Version
          </button>
        </div>
      </section>

      {versions.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <VersionIcon />
          </span>
          <h2 className={styles.emptyTitle}>No curriculum versions yet</h2>
          <p className={styles.emptyBody}>
            Add a version per department to start building structured subject sets.
          </p>
          <button
            className={styles.btnPrimary}
            onClick={() => setFormState({ mode: "create" })}
            disabled={!hasPrograms || submitting}
          >
            Create First Version
          </button>
        </div>
      ) : (
        <section className={styles.versionGrid}>
          {versions.map((version) => (
            <article className={styles.versionCard} key={version.id}>
              <div className={styles.cardMain}>
                <DepartmentLogo
                  code={version.program?.code}
                  logoUrl={version.program?.logo_url}
                  label={version.program?.name ?? version.program?.code ?? "Department"}
                />
                <div className={styles.cardInfo}>
                  <span className={styles.codePill}>{version.program?.code ?? "N/A"}</span>
                  <h2 className={styles.versionName}>{version.name}</h2>
                  <p className={styles.versionProgram}>{version.program?.name ?? "Unknown program"}</p>
                  <div className={styles.termRow}>
                    <span className={`${styles.termChip} ${
                      version.effective_term?.is_active
                        ? styles.termChipLinked
                        : styles.termChipUnlinked
                    }`}>
                      <TermIcon />
                      {version.effective_term
                        ? formatTermLabel(version.effective_term)
                        : "No linked term"}
                    </span>
                    <span className={styles.versionMeta}>
                      {formatVersionDate(version.updated_at || version.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.cardFooter}>
                <span className={`${styles.statusBadge} ${
                  version.is_active ? styles.statusActive : styles.statusInactive
                }`}>
                  <span className={styles.statusDot} />
                  {version.is_active ? "Active" : "Archived"}
                </span>

                <div className={styles.cardActions}>
                  <button
                    className={`${styles.iconBtn} ${styles.iconBtnPreview}`}
                    onClick={() => setPreviewTarget(version)}
                    disabled={submitting}
                    title="Preview subjects"
                  >
                    <PreviewIcon />
                  </button>
                  <button
                    className={`${styles.iconBtn} ${styles.iconBtnImport}`}
                    onClick={() => setImportTarget(version)}
                    disabled={submitting}
                    title="Import subjects from PDF"
                  >
                    <ImportIcon />
                  </button>
                  <button
                    className={`${styles.iconBtn} ${styles.iconBtnEdit}`}
                    onClick={() => setFormState({ mode: "edit", version })}
                    disabled={submitting}
                    title="Edit version"
                  >
                    <EditIcon />
                  </button>
                  <button
                    className={`${styles.iconBtn} ${
                      version.is_active ? styles.iconBtnArchive : styles.iconBtnActivate
                    }`}
                    onClick={() => handleToggleVersion(version)}
                    disabled={submitting}
                    title={version.is_active ? "Archive version" : "Activate version"}
                  >
                    {version.is_active ? <ArchiveIcon /> : <ActivateIcon />}
                  </button>
                  <button
                    className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                    onClick={() => setDeleteTarget(version)}
                    disabled={submitting}
                    title="Delete version"
                  >
                    <TrashIcon />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {formState && (
        <VersionForm
          mode={formState.mode}
          version={formState.version}
          programs={programs}
          terms={terms}
          onCancel={() => setFormState(null)}
          onSubmit={handleFormSubmit}
          submitting={submitting}
          formatSemesterLabel={formatSemesterLabel}
        />
      )}

      {deleteTarget && (
        <DeleteVersionDialog
          version={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteVersion}
          pending={submitting}
        />
      )}

      {previewTarget && (
        <PreviewVersionModal
          version={previewTarget}
          onClose={() => setPreviewTarget(null)}
        />
      )}

      {importTarget && (
        <ImportSubjectsModal
          version={importTarget}
          onClose={() => setImportTarget(null)}
          onImported={() => {
            setImportTarget(null);
            setToast({ type: "success", message: "Subjects imported successfully." });
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function VersionIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="M9 12h6" />
      <path d="M9 16h6" />
    </svg>
  );
}

function TermIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function PreviewIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ImportIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="18" x2="12" y2="12" />
      <polyline points="9 15 12 18 15 15" />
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

function ArchiveIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="21 8 21 21 3 21 3 8" />
      <rect x="1" y="3" width="22" height="5" rx="1" />
      <line x1="10" y1="12" x2="14" y2="12" />
    </svg>
  );
}

function ActivateIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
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

function DepartmentLogo({ code, logoUrl, label }) {
  const [hasImageError, setHasImageError] = useState(false);
  const logoSrc = getDepartmentLogoSrc(code, logoUrl);

  useEffect(() => { setHasImageError(false); }, [logoSrc]);

  return (
    <span className={styles.departmentLogoWrap}>
      {logoSrc && !hasImageError ? (
        <Image
          src={logoSrc}
          alt={`${label} logo`}
          width={72}
          height={72}
          className={styles.departmentLogo}
          onError={() => setHasImageError(true)}
          unoptimized={logoSrc.startsWith("http")}
        />
      ) : (
        <span className={styles.departmentLogoFallback} aria-hidden="true">
          <VersionIcon />
        </span>
      )}
    </span>
  );
}

