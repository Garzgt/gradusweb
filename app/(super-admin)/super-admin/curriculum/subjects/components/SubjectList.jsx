"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  checkSubjectCodeAvailabilityAction,
  createSubjectAction,
  deleteSubjectAction,
  setSubjectActiveStatusAction,
  updateSubjectAction,
} from "../actions/subjectActions";
import DeleteSubjectDialog from "./DeleteSubjectDialog";
import SubjectForm from "./SubjectForm";
import styles from "../page.module.css";
import {
  SEMESTER_OPTIONS,
  SUBJECT_PAGE_SIZE_OPTIONS,
  YEAR_LEVEL_OPTIONS,
  formatDeliveryPatternLabel,
  formatSemesterLabel,
  formatUnits,
  getVenueTypeByValue,
} from "../utils/subjectUtils";

function buildPageNums(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [];
  pages.push(1);
  if (current > 3) pages.push("…");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
    pages.push(i);
  }
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}

function ChevronLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function buildFilterQuery(filters, pagination) {
  const params = new URLSearchParams();

  if (filters.q) params.set("q", filters.q);
  if (filters.curriculumVersionId) params.set("curriculumVersionId", filters.curriculumVersionId);
  if (filters.yearLevel) params.set("yearLevel", String(filters.yearLevel));
  if (filters.semester) params.set("semester", String(filters.semester));

  params.set("page", String(pagination.page));
  params.set("pageSize", String(pagination.pageSize));

  return params.toString();
}

function mapFiltersFromData(data) {
  return {
    q: data.filters?.q ?? "",
    curriculumVersionId: data.filters?.curriculumVersionId ?? "",
    yearLevel: data.filters?.yearLevel ? String(data.filters.yearLevel) : "",
    semester: data.filters?.semester ? String(data.filters.semester) : "",
  };
}

function coerceFilterOptionValue(value, validValues) {
  const parsed = Number.parseInt(String(value ?? "").trim(), 10);
  if (!Number.isFinite(parsed) || !validValues.includes(parsed)) {
    return "";
  }

  return String(parsed);
}

function buildCreateDefaultsFromFilters(filters, versions) {
  const curriculumVersionId = String(filters.curriculumVersionId ?? "").trim();
  const hasSelectedVersion = (versions ?? []).some((item) => item.id === curriculumVersionId);

  return {
    curriculum_version_id: hasSelectedVersion ? curriculumVersionId : "",
    year_level: coerceFilterOptionValue(filters.yearLevel, YEAR_LEVEL_OPTIONS),
    semester: coerceFilterOptionValue(
      filters.semester,
      SEMESTER_OPTIONS.map((item) => item.value)
    ),
  };
}

function toRgba(colorHex, alpha) {
  const normalized = String(colorHex ?? "").trim();
  const matched = normalized.match(/^#?([0-9a-fA-F]{6})$/);

  if (!matched) {
    return `rgba(59, 130, 246, ${alpha})`;
  }

  const hex = matched[1];
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function getSubjectCodeBadgeStyle(colorHex) {
  return {
    backgroundColor: toRgba(colorHex, 0.24),
    borderColor: toRgba(colorHex, 0.36),
  };
}

function formatUnitSummary(subject) {
  const lecUnits = Number(subject?.lec_units ?? 0);
  const labUnits = Number(subject?.lab_units ?? 0);
  const creditUnitsText = formatUnits(subject?.credit_units ?? 0);

  const lecText = formatUnits(lecUnits);
  const labText = formatUnits(labUnits);

  if (lecUnits > 0 && labUnits > 0) {
    return `${lecText} Lec + ${labText} Lab = ${creditUnitsText} units`;
  }

  if (lecUnits > 0) {
    return `${lecText} Lec = ${creditUnitsText} units`;
  }

  if (labUnits > 0) {
    return `${labText} Lab = ${creditUnitsText} units`;
  }

  return `${creditUnitsText} units`;
}

function formatVenueSummary(subject) {
  const venueTypeValue = String(subject?.required_venue_type ?? "").trim();
  if (!venueTypeValue) return "No venue restriction";

  const venueTypeLabel = getVenueTypeByValue(venueTypeValue)?.label ?? venueTypeValue;
  const venueSubtype = String(subject?.required_venue_subtype ?? "").trim();

  return venueSubtype ? `${venueTypeLabel} / ${venueSubtype}` : venueTypeLabel;
}

export default function SubjectList({ initialData, initialLoadError }) {
  const router = useRouter();
  const pathname = usePathname();
  const shouldSkipAutoFilterRef = useRef(true);

  const [pageData, setPageData] = useState(initialData);
  const [filters, setFilters] = useState(() => mapFiltersFromData(initialData));
  const [toast, setToast] = useState(null);
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [isListLoading, setIsListLoading] = useState(false);

  useEffect(() => {
    setPageData(initialData);
    setFilters(mapFiltersFromData(initialData));
    shouldSkipAutoFilterRef.current = true;
    setIsListLoading(false);
  }, [initialData]);

  useEffect(() => {
    if (!toast) return undefined;

    const timeoutId = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const subjects = pageData.subjects ?? [];
  const skeletonRowCount = Math.min(Math.max(pageData.pagination?.pageSize ?? 6, 4), 8);
  const isFiltered = Boolean(
    filters.q || filters.curriculumVersionId || filters.yearLevel || filters.semester
  );

  const navigateWithQuery = useCallback((nextFilters, nextPagination, options = {}) => {
    const { replaceHistory = false } = options;
    const query = buildFilterQuery(nextFilters, nextPagination);
    const currentQuery = typeof window !== "undefined" ? window.location.search.slice(1) : "";

    if (query === currentQuery) return;

    setIsListLoading(true);

    const nextPath = query ? `${pathname}?${query}` : pathname;
    if (replaceHistory) {
      router.replace(nextPath, { scroll: false });
      return;
    }

    router.push(nextPath, { scroll: false });
  }, [pathname, router]);

  useEffect(() => {
    if (shouldSkipAutoFilterRef.current) {
      shouldSkipAutoFilterRef.current = false;
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      navigateWithQuery(filters, {
        page: 1,
        pageSize: pageData.pagination.pageSize,
      }, { replaceHistory: true });
    }, 240);

    return () => window.clearTimeout(timeoutId);
  }, [filters, pageData.pagination.pageSize, navigateWithQuery]);

  function handleResetFilters() {
    const resetFilters = {
      q: "",
      curriculumVersionId: "",
      yearLevel: "",
      semester: "",
    };

    setFilters(resetFilters);
  }

  function handlePageChange(nextPage) {
    navigateWithQuery(filters, {
      page: nextPage,
      pageSize: pageData.pagination.pageSize,
    });
  }

  function handlePageSizeChange(nextPageSize) {
    navigateWithQuery(filters, {
      page: 1,
      pageSize: Number(nextPageSize),
    });
  }

  function handleOpenCreateSubjectForm() {
    setFormState({
      mode: "create",
      defaults: buildCreateDefaultsFromFilters(filters, pageData.versions),
    });
  }

  async function handleFormSubmit(payload, options = {}) {
    if (!formState) return { success: false, message: "Missing form state." };

    const keepOpenAfterSuccess = Boolean(options?.keepOpenAfterSuccess);

    setSubmitting(true);

    try {
      const result =
        formState.mode === "create"
          ? await createSubjectAction(payload)
          : await updateSubjectAction(formState.subject.id, payload);

      if (result.success) {
        if (!keepOpenAfterSuccess) {
          setFormState(null);
        }
        setToast({
          type: "success",
          message:
            formState.mode === "create"
              ? (keepOpenAfterSuccess
                ? "Curriculum subject created. Ready for another entry."
                : "Curriculum subject created.")
              : "Curriculum subject updated.",
        });
        router.refresh();
      }

      return result;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteSubject() {
    if (!deleteTarget) return;

    setSubmitting(true);
    const result = await deleteSubjectAction(deleteTarget.id);
    setSubmitting(false);

    if (result.success) {
      setDeleteTarget(null);
      setToast({ type: "success", message: "Curriculum subject deleted." });
      router.refresh();
      return;
    }

    setToast({
      type: "error",
      message: result.message || "Failed to delete curriculum subject.",
    });
  }

  async function handleToggleStatus(subject) {
    setSubmitting(true);
    const result = await setSubjectActiveStatusAction(subject.id, !subject.is_active);
    setSubmitting(false);

    if (result.success) {
      setToast({
        type: "success",
        message: subject.is_active ? "Subject archived." : "Subject activated.",
      });
      router.refresh();
      return;
    }

    setToast({
      type: "error",
      message: result.message || "Failed to update subject status.",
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
          <h1 className={styles.heroTitle}>Curriculum Subjects</h1>
          <p className={styles.heroBody}>
            Manage subject structures per department and curriculum version with rule-aware
            controls for units, delivery, and prerequisites.
          </p>

          <div className={styles.heroMeta}>
            <span className={styles.metaPill}>{pageData.stats.totalCount} total subjects</span>
            <span className={styles.metaPill}>{pageData.stats.activeCount} active on page</span>
            <span className={styles.metaPill}>{pageData.versions.length} available versions</span>
          </div>
        </div>

        <div className={styles.heroActions}>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={handleOpenCreateSubjectForm}
            disabled={submitting || pageData.versions.length === 0}
          >
            + Add Subject
          </button>
        </div>
      </section>

      <section className={styles.filterPanel}>
        {/* Row 1: Search */}
        <div className={styles.filterTopRow}>
          <div className={styles.filterSearchWrap}>
            <FilterSearchIcon />
            <input
              className={styles.filterSearchInput}
              value={filters.q}
              onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
              placeholder="Search by subject code or title…"
              aria-label="Search subjects"
            />
            {filters.q && (
              <button
                type="button"
                className={styles.filterSearchClear}
                onClick={() => setFilters((prev) => ({ ...prev, q: "" }))}
                aria-label="Clear search"
              >
                <FilterClearIcon />
              </button>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className={styles.filterDivider} />

        {/* Row 2: Year + Semester chips */}
        <div className={styles.filterChipRows}>
          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Year</span>
            <div className={styles.filterChips}>
              <button
                type="button"
                className={`${styles.filterChip} ${!filters.yearLevel ? styles.filterChipActive : ""}`}
                onClick={() => setFilters((prev) => ({ ...prev, yearLevel: "" }))}
              >
                All
              </button>
              {[
                { value: "1", label: "1st Year" },
                { value: "2", label: "2nd Year" },
                { value: "3", label: "3rd Year" },
                { value: "4", label: "4th Year" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`${styles.filterChip} ${filters.yearLevel === opt.value ? styles.filterChipActive : ""}`}
                  onClick={() => setFilters((prev) => ({ ...prev, yearLevel: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.filterChipSep} aria-hidden="true" />

          <div className={styles.filterChipGroup}>
            <span className={styles.filterChipLabel}>Semester</span>
            <div className={styles.filterChips}>
              <button
                type="button"
                className={`${styles.filterChip} ${!filters.semester ? styles.filterChipActive : ""}`}
                onClick={() => setFilters((prev) => ({ ...prev, semester: "" }))}
              >
                All
              </button>
              {[
                { value: "1", label: "1st Sem" },
                { value: "2", label: "2nd Sem" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`${styles.filterChip} ${filters.semester === opt.value ? styles.filterChipActive : ""}`}
                  onClick={() => setFilters((prev) => ({ ...prev, semester: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {(pageData.versions ?? []).length > 0 && (
            <>
              <div className={styles.filterChipSep} aria-hidden="true" />
              <div className={styles.filterChipGroup}>
                <span className={styles.filterChipLabel}>Version</span>
                <div className={styles.filterChips}>
                  {(pageData.versions ?? []).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`${styles.filterChip} ${filters.curriculumVersionId === v.id ? styles.filterChipActive : ""}`}
                      onClick={() => setFilters((prev) => ({
                        ...prev,
                        curriculumVersionId: prev.curriculumVersionId === v.id ? "" : v.id,
                      }))}
                      title={`${v.program?.code ?? "N/A"} – ${v.name}${v.is_active ? " (Active)" : ""}`}
                    >
                      {v.program?.code ?? "—"} · {v.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {isFiltered && (
            <button
              type="button"
              className={styles.filterClearAll}
              onClick={handleResetFilters}
            >
              Clear all
            </button>
          )}
        </div>
      </section>

      {isListLoading ? (
        <>
          <section className={styles.subjectSkeletonList} aria-live="polite" aria-busy="true">
            {Array.from({ length: skeletonRowCount }).map((_, index) => (
              <article className={styles.subjectSkeletonRow} key={`subject-skeleton-${index}`}>
                <div className={styles.subjectSkeletonMain}>
                  <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonLineShort}`} />
                  <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonLineWide}`} />

                  <div className={styles.subjectSkeletonChipRow}>
                    <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonChip}`} />
                    <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonChip}`} />
                    <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonChip}`} />
                  </div>
                </div>

                <div className={styles.subjectSkeletonActions}>
                  <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonActionBtn}`} />
                  <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonActionBtn}`} />
                  <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonActionBtn}`} />
                </div>
              </article>
            ))}
          </section>

          <section className={styles.subjectSkeletonFooter}>
            <span className={`${styles.subjectSkeletonShimmer} ${styles.subjectSkeletonFooterBar}`} />
          </section>
        </>
      ) : subjects.length === 0 ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>No curriculum subjects found</h2>
          <p className={styles.emptyBody}>
            {isFiltered
              ? "Try broadening your filters or reset them to see more results."
              : "Create a subject to start defining year/semester curriculum structures."}
          </p>

          {isFiltered && (
            <button type="button" className={styles.btnSecondary} onClick={handleResetFilters}>
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <section className={styles.subjectGrid}>
            {subjects.map((subject) => (
              <article
                className={styles.subjectCard}
                key={subject.id}
                style={{ "--subject-accent": subject.color_hex ?? "#3B82F6" }}
              >
                <div className={styles.subjectCardMain}>
                  <div className={styles.cardHeader}>
                    <div className={styles.cardHeaderLeft}>
                      <div className={styles.cardTitleRow}>
                        <span
                          className={styles.subjectCodeBadge}
                          style={getSubjectCodeBadgeStyle(subject.color_hex)}
                        >
                          {subject.subject_code}
                        </span>
                        <h2 className={styles.cardTitle}>{subject.title}</h2>
                      </div>
                    </div>

                    <div className={styles.cardHeaderRight}>
                      <button
                        type="button"
                        className={`${styles.statusBadge} ${
                          subject.is_active ? styles.statusActive : styles.statusInactive
                        } ${styles.statusBadgeButton}`}
                        onClick={() => handleToggleStatus(subject)}
                        disabled={submitting}
                        title={subject.is_active ? "Archive subject" : "Activate subject"}
                        aria-label={subject.is_active ? "Archive subject" : "Activate subject"}
                      >
                        {subject.is_active ? "Active" : "Archived"}
                      </button>
                    </div>
                  </div>

                  <p className={styles.cardSubtitle}>
                    {subject.program?.code ?? "N/A"} • {subject.curriculum_version?.name ?? "Unknown version"}
                  </p>

                  <div className={styles.chipRow}>
                    <span className={styles.chip}>
                      Year {subject.year_level} • {formatSemesterLabel(subject.semester)}
                    </span>
                    <span className={styles.chip}>{formatUnitSummary(subject)}</span>
                    <span className={`${styles.chip} ${styles.chipMuted}`}>
                      {formatDeliveryPatternLabel(subject.delivery_pattern, subject.subject_type)}
                    </span>
                    <span className={`${styles.chip} ${styles.chipVenue}`}>{formatVenueSummary(subject)}</span>
                  </div>
                </div>

                <div className={styles.cardActionRail}>
                  <button
                    type="button"
                    className={styles.iconActionBtn}
                    onClick={() => setFormState({ mode: "edit", subject })}
                    disabled={submitting}
                    title="Edit subject"
                    aria-label="Edit subject"
                  >
                    <svg
                      className={styles.actionIcon}
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="M16.862 3.487a2.1 2.1 0 1 1 2.97 2.97L8.21 18.108l-4.06 1.09 1.09-4.06L16.862 3.487Z"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`${styles.iconActionBtn} ${styles.iconActionDanger}`}
                    onClick={() => setDeleteTarget(subject)}
                    disabled={submitting}
                    title="Delete subject"
                    aria-label="Delete subject"
                  >
                    <svg
                      className={styles.actionIcon}
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="M4.5 6h15M9 6V4.5h6V6m-8.25 0 .75 12h8.5L17.25 6M10.5 10.5v5M13.5 10.5v5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              </article>
            ))}
          </section>

          <section className={styles.paginationBar}>
            <span className={styles.paginationInfo}>
              Showing {pageData.pagination.from}–{pageData.pagination.to} of {pageData.pagination.totalCount} subjects
            </span>

            <div className={styles.paginationControls}>
              <label className={styles.pageSizeWrap}>
                <span>Rows</span>
                <select
                  className={styles.pageSizeSelect}
                  value={pageData.pagination.pageSize}
                  onChange={(event) => handlePageSizeChange(event.target.value)}
                >
                  {SUBJECT_PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className={styles.paginationBtn}
                onClick={() => handlePageChange(pageData.pagination.page - 1)}
                disabled={pageData.pagination.page <= 1}
                aria-label="Previous page"
              >
                <ChevronLeftIcon />
              </button>

              {buildPageNums(pageData.pagination.page, pageData.pagination.totalPages).map((item, i) =>
                item === "…" ? (
                  <span key={`ellipsis-${i}`} className={styles.pageEllipsis}>…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`${styles.paginationBtn} ${item === pageData.pagination.page ? styles.paginationBtnActive : ""}`}
                    onClick={() => handlePageChange(item)}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                className={styles.paginationBtn}
                onClick={() => handlePageChange(pageData.pagination.page + 1)}
                disabled={pageData.pagination.page >= pageData.pagination.totalPages}
                aria-label="Next page"
              >
                <ChevronRightIcon />
              </button>
            </div>
          </section>
        </>
      )}

      {formState && (
        <SubjectForm
          mode={formState.mode}
          subject={formState.subject}
          createDefaults={formState.defaults}
          programs={pageData.programs}
          versions={pageData.versions}
          prerequisiteCatalog={pageData.prerequisiteCatalog}
          submitting={submitting}
          onCancel={() => setFormState(null)}
          onCheckSubjectCode={checkSubjectCodeAvailabilityAction}
          onSubmit={handleFormSubmit}
        />
      )}

      {deleteTarget && (
        <DeleteSubjectDialog
          subject={deleteTarget}
          pending={submitting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteSubject}
        />
      )}
    </>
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

function FilterSearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function FilterClearIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}


