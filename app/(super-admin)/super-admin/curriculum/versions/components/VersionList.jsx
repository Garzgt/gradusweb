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
          {toast.message}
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
              <div className={styles.cardHeader}>
                <div className={styles.cardHeadLeft}>
                  <DepartmentLogo
                    code={version.program?.code}
                    label={version.program?.name ?? version.program?.code ?? "Department"}
                  />
                  <span className={styles.codePill}>{version.program?.code ?? "N/A"}</span>
                </div>

                <span
                  className={`${styles.statusBadge} ${
                    version.is_active ? styles.statusActive : styles.statusInactive
                  }`}
                >
                  {version.is_active ? "Active" : "Archived"}
                </span>
              </div>

              <div className={styles.cardBody}>
                <h2 className={styles.versionName}>{version.name}</h2>
                <p className={styles.versionProgram}>{version.program?.name ?? "Unknown program"}</p>
                <p className={styles.versionMeta}>
                  Activation term: {formatTermLabel(version.effective_term)}
                </p>
                {!version.effective_term && (
                  <span className={`${styles.statusBadge} ${styles.statusUnlinked}`}>
                    No linked academic term
                  </span>
                )}
                {version.effective_term && !version.effective_term?.is_active && (
                  <span className={`${styles.statusBadge} ${styles.statusUnlinked}`}>
                    Linked to archived term
                  </span>
                )}
                {version.effective_term?.is_active && (
                  <span className={`${styles.statusBadge} ${styles.statusLinked}`}>
                    Linked to active term
                  </span>
                )}
                <p className={styles.versionMetaSecondary}>
                  Last updated: {formatVersionDate(version.updated_at || version.created_at)}
                </p>
              </div>

              <div className={styles.cardActions}>
                <button
                  className={styles.btnSecondary}
                  onClick={() => setFormState({ mode: "edit", version })}
                  disabled={submitting}
                >
                  Edit
                </button>
                <button
                  className={styles.btnGhost}
                  onClick={() => handleToggleVersion(version)}
                  disabled={submitting}
                >
                  {version.is_active ? "Archive" : "Activate"}
                </button>
                <button
                  className={styles.btnDanger}
                  onClick={() => setDeleteTarget(version)}
                  disabled={submitting}
                >
                  Delete
                </button>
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
    </>
  );
}

function VersionIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="M9 12h6" />
      <path d="M9 16h6" />
    </svg>
  );
}

function DepartmentLogo({ code, label }) {
  const [hasImageError, setHasImageError] = useState(false);
  const logoSrc = getDepartmentLogoSrc(code);

  return (
    <span className={styles.departmentLogoWrap}>
      {logoSrc && !hasImageError ? (
        <Image
          src={logoSrc}
          alt={`${label} logo`}
          width={44}
          height={44}
          className={styles.departmentLogo}
          onError={() => setHasImageError(true)}
        />
      ) : (
        <span className={styles.departmentLogoFallback} aria-hidden="true">
          <VersionIcon />
        </span>
      )}
    </span>
  );
}

