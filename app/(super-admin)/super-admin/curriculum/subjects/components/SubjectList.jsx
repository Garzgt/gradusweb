"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  createSubjectAction,
  deleteSubjectAction,
  setSubjectActiveStatusAction,
  updateSubjectAction,
} from "../actions/subjectActions";
import DeleteSubjectDialog from "./DeleteSubjectDialog";
import SubjectForm from "./SubjectForm";
import SubjectTypeTag from "./SubjectTypeTag";
import styles from "../page.module.css";
import {
  ACTIVE_FILTER_OPTIONS,
  SEMESTER_OPTIONS,
  SUBJECT_PAGE_SIZE_OPTIONS,
  SUBJECT_TYPE_OPTIONS,
  formatDeliveryPatternLabel,
  formatSemesterLabel,
  formatUnits,
} from "../utils/subjectUtils";

function buildFilterQuery(filters, pagination) {
  const params = new URLSearchParams();

  if (filters.q) params.set("q", filters.q);
  if (filters.programId) params.set("programId", filters.programId);
  if (filters.curriculumVersionId) params.set("curriculumVersionId", filters.curriculumVersionId);
  if (filters.yearLevel) params.set("yearLevel", String(filters.yearLevel));
  if (filters.semester) params.set("semester", String(filters.semester));
  if (filters.subjectType) params.set("subjectType", filters.subjectType);
  if (filters.active && filters.active !== "all") params.set("active", filters.active);

  params.set("page", String(pagination.page));
  params.set("pageSize", String(pagination.pageSize));

  return params.toString();
}

function mapFiltersFromData(data) {
  return {
    q: data.filters?.q ?? "",
    programId: data.filters?.programId ?? "",
    curriculumVersionId: data.filters?.curriculumVersionId ?? "",
    yearLevel: data.filters?.yearLevel ? String(data.filters.yearLevel) : "",
    semester: data.filters?.semester ? String(data.filters.semester) : "",
    subjectType: data.filters?.subjectType ?? "",
    active: data.filters?.active ?? "all",
  };
}

export default function SubjectList({ initialData, initialLoadError }) {
  const router = useRouter();
  const pathname = usePathname();

  const [pageData, setPageData] = useState(initialData);
  const [filters, setFilters] = useState(() => mapFiltersFromData(initialData));
  const [toast, setToast] = useState(null);
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPageData(initialData);
    setFilters(mapFiltersFromData(initialData));
  }, [initialData]);

  useEffect(() => {
    if (!toast) return undefined;

    const timeoutId = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const versionsForSelectedProgram = useMemo(() => {
    if (!filters.programId) return pageData.versions;
    return (pageData.versions ?? []).filter((version) => version.program_id === filters.programId);
  }, [pageData.versions, filters.programId]);

  const subjects = pageData.subjects ?? [];
  const isFiltered = Boolean(
    filters.q ||
      filters.programId ||
      filters.curriculumVersionId ||
      filters.yearLevel ||
      filters.semester ||
      filters.subjectType ||
      (filters.active && filters.active !== "all")
  );

  function navigateWithQuery(nextFilters, nextPagination) {
    const query = buildFilterQuery(nextFilters, nextPagination);
    const nextPath = query ? `${pathname}?${query}` : pathname;
    router.push(nextPath, { scroll: false });
  }

  function handleApplyFilters() {
    navigateWithQuery(filters, {
      page: 1,
      pageSize: pageData.pagination.pageSize,
    });
  }

  function handleResetFilters() {
    const resetFilters = {
      q: "",
      programId: "",
      curriculumVersionId: "",
      yearLevel: "",
      semester: "",
      subjectType: "",
      active: "all",
    };

    setFilters(resetFilters);
    navigateWithQuery(resetFilters, {
      page: 1,
      pageSize: pageData.pagination.pageSize,
    });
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

  async function handleFormSubmit(payload) {
    if (!formState) return { success: false, message: "Missing form state." };

    setSubmitting(true);

    try {
      const result =
        formState.mode === "create"
          ? await createSubjectAction(payload)
          : await updateSubjectAction(formState.subject.id, payload);

      if (result.success) {
        setFormState(null);
        setToast({
          type: "success",
          message:
            formState.mode === "create"
              ? "Curriculum subject created."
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
          {toast.message}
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
            onClick={() => setFormState({ mode: "create" })}
            disabled={submitting || pageData.versions.length === 0}
          >
            + Add Subject
          </button>
        </div>
      </section>

      <section className={styles.filterPanel}>
        <div className={styles.filterGrid}>
          <div className={`${styles.filterField} ${styles.filterSpan2}`}>
            <label className={styles.filterLabel}>Search</label>
            <input
              className={styles.input}
              value={filters.q}
              onChange={(event) => setFilters((prev) => ({ ...prev, q: event.target.value }))}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleApplyFilters();
                }
              }}
              placeholder="Search by subject code or title"
            />
          </div>

          <div className={styles.filterField}>
            <label className={styles.filterLabel}>Department</label>
            <select
              className={styles.input}
              value={filters.programId}
              onChange={(event) => {
                const nextProgramId = event.target.value;
                setFilters((prev) => ({
                  ...prev,
                  programId: nextProgramId,
                  curriculumVersionId:
                    nextProgramId &&
                    !(pageData.versions ?? []).some(
                      (version) =>
                        version.id === prev.curriculumVersionId && version.program_id === nextProgramId
                    )
                      ? ""
                      : prev.curriculumVersionId,
                }));
              }}
            >
              <option value="">All departments</option>
              {(pageData.programs ?? []).map((program) => (
                <option key={program.id} value={program.id}>
                  {program.code} - {program.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterField}>
            <label className={styles.filterLabel}>Curriculum Version</label>
            <select
              className={styles.input}
              value={filters.curriculumVersionId}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, curriculumVersionId: event.target.value }))
              }
            >
              <option value="">All versions</option>
              {versionsForSelectedProgram.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.program?.code ?? "N/A"} - {version.name}
                  {version.is_active ? " (Active)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterField}>
            <label className={styles.filterLabel}>Year Level</label>
            <select
              className={styles.input}
              value={filters.yearLevel}
              onChange={(event) => setFilters((prev) => ({ ...prev, yearLevel: event.target.value }))}
            >
              <option value="">All years</option>
              {[1, 2, 3, 4, 5, 6].map((yearLevel) => (
                <option key={yearLevel} value={yearLevel}>
                  Year {yearLevel}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterField}>
            <label className={styles.filterLabel}>Semester</label>
            <select
              className={styles.input}
              value={filters.semester}
              onChange={(event) => setFilters((prev) => ({ ...prev, semester: event.target.value }))}
            >
              <option value="">All semesters</option>
              {SEMESTER_OPTIONS.map((semester) => (
                <option key={semester.value} value={semester.value}>
                  {semester.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterField}>
            <label className={styles.filterLabel}>Subject Type</label>
            <select
              className={styles.input}
              value={filters.subjectType}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, subjectType: event.target.value }))
              }
            >
              <option value="">All types</option>
              {SUBJECT_TYPE_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterField}>
            <label className={styles.filterLabel}>Status</label>
            <select
              className={styles.input}
              value={filters.active}
              onChange={(event) => setFilters((prev) => ({ ...prev, active: event.target.value }))}
            >
              {ACTIVE_FILTER_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.filterActions}>
          <button type="button" className={styles.btnSecondary} onClick={handleApplyFilters}>
            Apply Filters
          </button>
          <button type="button" className={styles.btnGhost} onClick={handleResetFilters}>
            Reset
          </button>
        </div>
      </section>

      {subjects.length === 0 ? (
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
              <article className={styles.subjectCard} key={subject.id}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardHeaderLeft}>
                    <span
                      className={styles.colorDot}
                      style={{ backgroundColor: subject.color_hex ?? "#3B82F6" }}
                    />
                    <span className={styles.subjectCode}>{subject.subject_code}</span>
                  </div>

                  <span
                    className={`${styles.statusBadge} ${
                      subject.is_active ? styles.statusActive : styles.statusInactive
                    }`}
                  >
                    {subject.is_active ? "Active" : "Archived"}
                  </span>
                </div>

                <h2 className={styles.cardTitle}>{subject.title}</h2>
                <p className={styles.cardSubtitle}>
                  {subject.program?.code ?? "N/A"} • {subject.curriculum_version?.name ?? "Unknown version"}
                </p>

                <div className={styles.chipRow}>
                  <span className={styles.chip}>
                    Year {subject.year_level} • {formatSemesterLabel(subject.semester)}
                  </span>
                  <SubjectTypeTag value={subject.subject_type} />
                  <span className={`${styles.chip} ${styles.chipMuted}`}>
                    {formatDeliveryPatternLabel(subject.delivery_pattern)}
                  </span>
                </div>

                <div className={styles.subjectMeta}>
                  <div>
                    <span className={styles.subjectMetaLabel}>Units</span>
                    <span className={styles.subjectMetaValue}>
                      {formatUnits(subject.credit_units)} credit ({formatUnits(subject.lec_units)} lec /
                      {" "}
                      {formatUnits(subject.lab_units)} lab)
                    </span>
                  </div>

                  <div>
                    <span className={styles.subjectMetaLabel}>Venue</span>
                    <span className={styles.subjectMetaValue}>
                      {subject.required_venue_type
                        ? `${subject.required_venue_type.replaceAll("_", " ")}${
                            subject.required_venue_subtype
                              ? ` / ${subject.required_venue_subtype}`
                              : ""
                          }`
                        : "No fixed venue requirement"}
                    </span>
                  </div>
                </div>

                <div className={styles.prerequisiteRow}>
                  {(subject.prerequisites ?? []).length === 0 ? (
                    <span className={styles.prerequisiteBadge}>No prerequisites</span>
                  ) : (
                    <>
                      {(subject.prerequisites ?? []).slice(0, 3).map((item) => (
                        <span key={item.id} className={styles.prerequisiteBadge}>
                          {item.subject_code}
                        </span>
                      ))}

                      {(subject.prerequisites ?? []).length > 3 && (
                        <span className={styles.prerequisiteBadge}>
                          +{(subject.prerequisites ?? []).length - 3} more
                        </span>
                      )}
                    </>
                  )}
                </div>

                <div className={styles.cardActions}>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => setFormState({ mode: "edit", subject })}
                    disabled={submitting}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={styles.btnGhost}
                    onClick={() => handleToggleStatus(subject)}
                    disabled={submitting}
                  >
                    {subject.is_active ? "Archive" : "Activate"}
                  </button>
                  <button
                    type="button"
                    className={styles.btnDanger}
                    onClick={() => setDeleteTarget(subject)}
                    disabled={submitting}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </section>

          <section className={styles.paginationBar}>
            <span className={styles.paginationInfo}>
              Showing {pageData.pagination.from}-{pageData.pagination.to} of {pageData.pagination.totalCount}
            </span>

            <div className={styles.paginationControls}>
              <button
                type="button"
                className={styles.paginationBtn}
                onClick={() => handlePageChange(pageData.pagination.page - 1)}
                disabled={pageData.pagination.page <= 1}
              >
                Previous
              </button>

              <span className={styles.pageIndicator}>
                Page {pageData.pagination.page} of {pageData.pagination.totalPages}
              </span>

              <button
                type="button"
                className={styles.paginationBtn}
                onClick={() => handlePageChange(pageData.pagination.page + 1)}
                disabled={pageData.pagination.page >= pageData.pagination.totalPages}
              >
                Next
              </button>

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
            </div>
          </section>
        </>
      )}

      {formState && (
        <SubjectForm
          mode={formState.mode}
          subject={formState.subject}
          programs={pageData.programs}
          versions={pageData.versions}
          prerequisiteCatalog={pageData.prerequisiteCatalog}
          submitting={submitting}
          onCancel={() => setFormState(null)}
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

