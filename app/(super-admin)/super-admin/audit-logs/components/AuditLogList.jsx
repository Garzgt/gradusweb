"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "../page.module.css";

const PAGE_SIZE = 20;

// Pure pagination-math helper, copied verbatim from
// user-role-management/teachers/components/TeacherAccountList.jsx — not
// teacher-specific, just generic "1 ... 4 5 6 ... 12" ellipsis logic.
function buildPageNums(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  if (current > 3) pages.push("…");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}

// "teacher_account_created" -> "Teacher Account Created" — works
// automatically for any future event name added while instrumenting more
// pages, no lookup table to keep in sync.
function formatEventLabel(event) {
  return event
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function plural(n, word) {
  const count = n ?? 0;
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function dayName(n) {
  return DAY_NAMES[n] ?? "a day";
}

// "14:30" -> "2:30 PM" — scheduling_day_settings stores plain 24-hour
// "HH:MM" strings, not ISO timestamps, so this can't reuse formatWhen.
function fmt12(timeStr) {
  if (!timeStr || typeof timeStr !== "string" || !timeStr.includes(":")) return timeStr;
  const [h, m] = timeStr.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return timeStr;
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Summer is never "semester 3" in this app — it's semester 1 with a
// separate is_summer flag (see AGENTS.md) — so that flag has to be checked
// before the semester number, or a Summer term would misreport as 1st Sem.
function termLabel({ school_year, semester, is_summer } = {}) {
  if (!school_year) return "a term";
  if (is_summer) return `the Summer ${school_year} term`;
  return `the ${semester === 2 ? "2nd" : "1st"} Semester ${school_year} term`;
}

// One sentence per known event — IP addresses and raw ids are deliberately
// left out of the sentence (they're still in the full JSON tooltip); the
// point of this column is "what happened, in plain words," not a field dump.
const EVENT_SENTENCES = {
  admin_account_deactivated: () => "Deactivated an admin account.",
  admin_account_reactivated: () => "Reactivated an admin account.",
  admin_email_changed: (m) => `Changed their email${m.old_email && m.new_email ? ` from ${m.old_email} to ${m.new_email}` : ""}.`,
  academic_term_created: (m) => `Created ${termLabel(m)}.`,
  academic_term_updated: (m) => `Updated ${termLabel(m)}.`,
  academic_term_activated: (m) => `Activated ${termLabel(m)}.`,
  academic_term_locked: (m) => `Locked ${termLabel(m)}.`,
  academic_term_unlocked: (m) => `Unlocked ${termLabel(m)}.`,
  academic_term_deleted: (m) => `Deleted ${termLabel(m)}.`,
  academic_term_carried_over: (m) =>
    `Carried over ${plural(m.availability_copied, "availability record")} and ${plural(m.assignments_copied, "assignment")} between terms.`,
  program_created: (m) => `Created the ${m.name ?? m.code ?? "new"} program${m.code ? ` (${m.code})` : ""}.`,
  program_updated: (m) => `Updated the ${m.name ?? m.code ?? "a"} program.`,
  program_deleted: (m) => `Deleted the ${m.name ?? m.code ?? "a"} program.`,
  curriculum_version_created: (m) => `Created the ${m.name ?? "new"} curriculum version${m.program_code ? ` for ${m.program_code}` : ""}.`,
  curriculum_version_updated: (m) => `Updated the ${m.name ?? "a"} curriculum version${m.program_code ? ` for ${m.program_code}` : ""}.`,
  curriculum_version_activated: (m) => `Activated the ${m.name ?? "a"} curriculum version${m.program_code ? ` for ${m.program_code}` : ""}.`,
  curriculum_version_deactivated: (m) => `Deactivated the ${m.name ?? "a"} curriculum version${m.program_code ? ` for ${m.program_code}` : ""}.`,
  curriculum_version_deleted: (m) => `Deleted the ${m.name ?? "a"} curriculum version${m.program_code ? ` for ${m.program_code}` : ""}.`,
  subject_created: (m) => `Created the subject ${m.subject_code ?? m.title ?? "unknown"}.`,
  subject_updated: (m) => `Updated the subject ${m.subject_code ?? m.title ?? "unknown"}.`,
  subject_activated: (m) => `Activated the subject ${m.subject_code ?? m.title ?? "unknown"}.`,
  subject_deactivated: (m) => `Deactivated the subject ${m.subject_code ?? m.title ?? "unknown"}.`,
  subject_deleted: (m) => `Deleted the subject ${m.subject_code ?? m.title ?? "unknown"}.`,
  subjects_imported: (m) =>
    `Imported ${plural(m.inserted, "subject")}${m.program_code ? ` into ${m.program_code}` : ""}${m.skipped ? `, skipped ${plural(m.skipped, "duplicate")}` : ""}.`,
  section_created: (m) => `Created the section ${m.section_code ?? "unknown"}.`,
  section_updated: (m) => `Updated the section ${m.section_code ?? "unknown"}.`,
  section_deleted: (m) => `Deleted the section ${m.section_code ?? "unknown"}.`,
  section_activated: (m) => `Activated the section ${m.section_code ?? "unknown"}.`,
  section_deactivated: (m) => `Deactivated the section ${m.section_code ?? "unknown"}.`,
  section_roster_saved: (m) =>
    `Saved the subject roster for section ${m.section_code ?? "unknown"}, now ${plural(m.subject_count, "subject")}.`,
  section_roster_duplicated: (m) =>
    `Copied the roster from section ${m.source_section_code ?? "unknown"} to ${m.new_section_code ?? "unknown"}.`,
  teacher_record_created: (m) => `Added ${m.name ?? "a new teacher"} to the teacher roster.`,
  teacher_record_updated: (m) => `Updated the teacher record for ${m.name ?? "a teacher"}.`,
  teacher_record_deleted: (m) => `Removed ${m.name ?? "a teacher"} from the teacher roster.`,
  teacher_record_activated: (m) => `Activated the teacher record for ${m.name ?? "a teacher"}.`,
  teacher_record_deactivated: (m) => `Deactivated the teacher record for ${m.name ?? "a teacher"}.`,
  teacher_availability_slot_created: (m) => `Set ${m.teacher_name ?? "a teacher"}'s availability for ${dayName(m.day_of_week)}.`,
  teacher_availability_slot_deleted: (m) => `Removed ${m.teacher_name ?? "a teacher"}'s availability for ${dayName(m.day_of_week)}.`,
  teacher_availability_cleared: (m) => `Cleared all availability for ${m.teacher_name ?? "a teacher"}.`,
  teacher_break_created: (m) => `Added a break for ${m.teacher_name ?? "a teacher"} on ${dayName(m.day_of_week)}.`,
  teacher_break_moved: (m) => `Moved a break for ${m.teacher_name ?? "a teacher"} on ${dayName(m.day_of_week)}.`,
  teacher_break_deleted: (m) => `Removed a break for ${m.teacher_name ?? "a teacher"} on ${dayName(m.day_of_week)}.`,
  teacher_breaks_cleared: (m) => `Cleared all breaks for ${m.teacher_name ?? "a teacher"}.`,
  teacher_breaks_bulk_cleared: (m) => `Cleared all breaks for ${plural(m.teacher_count, "teacher")}.`,
  teacher_early_day_cutoff_enabled: (m) => `Turned on Early Start, Early End for ${m.teacher_name ?? "a teacher"}.`,
  teacher_early_day_cutoff_disabled: (m) => `Turned off Early Start, Early End for ${m.teacher_name ?? "a teacher"}.`,
  teacher_early_day_cutoff_bulk_enabled: (m) => `Turned on Early Start, Early End for ${plural(m.teacher_count, "teacher")}.`,
  teacher_early_day_cutoff_bulk_disabled: (m) => `Turned off Early Start, Early End for ${plural(m.teacher_count, "teacher")}.`,
  teacher_break_override_enabled: (m) => `Turned on break override for ${m.teacher_name ?? "a teacher"}.`,
  teacher_break_override_disabled: (m) => `Turned off break override for ${m.teacher_name ?? "a teacher"}.`,
  teacher_break_override_bulk_enabled: (m) => `Turned on break override for ${plural(m.teacher_count, "teacher")}.`,
  teacher_break_override_bulk_disabled: (m) => `Turned off break override for ${plural(m.teacher_count, "teacher")}.`,
  teacher_subject_assignment_created: (m) => `Assigned ${m.subject_code ?? "a subject"} to ${m.teacher_name ?? "a teacher"}.`,
  teacher_subject_assignments_bulk_created: (m) => `Assigned ${plural(m.assigned_count, "subject")} to ${m.teacher_name ?? "a teacher"}.`,
  teacher_subject_assignment_deleted: (m) => `Removed the ${m.subject_code ?? "subject"} assignment from ${m.teacher_name ?? "a teacher"}.`,
  teacher_subject_assignment_updated: (m) => `Updated the ${m.subject_code ?? "subject"} assignment for ${m.teacher_name ?? "a teacher"}.`,
  teacher_load_limits_updated: (m) => `Updated teaching load limits for ${m.teacher_name ?? "a teacher"}.`,
  teacher_other_task_created: (m) => `Added the task ${m.task_name ?? "unnamed"} for ${m.teacher_name ?? "a teacher"}.`,
  teacher_other_task_deleted: (m) => `Removed the task ${m.task_name ?? "unnamed"} from ${m.teacher_name ?? "a teacher"}.`,
  venue_created: (m) => `Created the venue ${m.name ?? "new"}${m.venue_type ? ` (${formatEventLabel(m.venue_type)})` : ""}.`,
  venue_updated: (m) => `Updated the venue ${m.name ?? "a venue"}.`,
  venue_deleted: (m) => `Deleted the venue ${m.name ?? "a venue"}.`,
  venue_activated: (m) => `Activated the venue ${m.name ?? "a venue"}.`,
  venue_deactivated: (m) => `Deactivated the venue ${m.name ?? "a venue"}.`,
  scheduling_teachers_follow_window_enabled: () => "Turned on Teachers Follow Generation Start and End Time.",
  scheduling_teachers_follow_window_disabled: () => "Turned off Teachers Follow Generation Start and End Time.",
  scheduling_early_day_cutoff_time_updated: (m) => `Set the Early Start, Early End cutoff time to ${fmt12(m.new_time)}.`,
  scheduling_generation_start_time_updated: (m) => `Set the generation start time to ${fmt12(m.new_time)}.`,
  scheduling_generation_end_time_updated: (m) => `Set the generation end time to ${fmt12(m.new_time)}.`,
  scheduling_force_lecture_single_day_enabled: () => "Turned on Lecture Subjects Stay Single Day.",
  scheduling_force_lecture_single_day_disabled: () => "Turned off Lecture Subjects Stay Single Day.",
  scheduling_hourly_starts_only_enabled: () => "Turned on Hourly Start Times Only.",
  scheduling_hourly_starts_only_disabled: () => "Turned off Hourly Start Times Only.",
  weekly_class_days_updated: (m) => `Updated Weekly Class Days settings, now ${plural(m.configured_cells, "program and year rule")} configured.`,
  schedule_generation_started: () => "Started a schedule generation run.",
  schedule_generation_cancelled: () => "Cancelled a schedule generation run.",
  schedule_generation_completed: (m) =>
    `Finished a schedule generation run, ${plural(m.entries_created, "entry")} created, ${plural(m.unscheduled_count, "item")} left unscheduled.`,
  schedule_generation_failed: (m) => `A schedule generation run failed${m.reason ? ` (${m.reason})` : ""}.`,
  manage_day_end_time_updated: (m) => `Set Manage's day end time to ${fmt12(m.new_time)}.`,
  manage_grid_hourly_view_enabled: () => "Turned on hourly view for the Manage grid.",
  manage_grid_hourly_view_disabled: () => "Turned off hourly view for the Manage grid.",
  manage_subject_color_changed: (m) => `Changed the color for ${m.subject_code ?? "a subject"}.`,
  manage_schedules_deleted: (m) => {
    const scopeLabel = m.scope === "whole_term" ? "the entire term" : m.scope === "program" ? "a department" : "a section";
    return `Deleted the generated schedule for ${scopeLabel}, removing ${plural(m.deleted_entries, "entry")} across ${plural(m.affected_sections, "section")}.`;
  },
  manage_schedule_entries_saved: (m) => {
    const parts = [];
    if (m.placed) parts.push(`${plural(m.placed, "class")} placed`);
    if (m.moved) parts.push(`${plural(m.moved, "class")} moved`);
    if (m.unscheduled) parts.push(`${plural(m.unscheduled, "class")} unscheduled`);
    return `Edited the schedule grid: ${parts.join(", ") || "no changes"}.`;
  },
  schedule_conflict_resolved: (m) => `Resolved a ${formatEventLabel(m.conflict_type ?? "scheduling").toLowerCase()} conflict.`,
  schedule_conflicts_bulk_resolved: (m) => `Resolved ${plural(m.resolved_count, "conflict")} at once.`,
  scheduling_exception_approved: (m) => `Approved the ${m.subject_code ?? "a"} exception for section ${m.section_code ?? "unknown"}.`,
  scheduling_exception_rejected: (m) => `Rejected the ${m.subject_code ?? "a"} exception for section ${m.section_code ?? "unknown"}, removing it from the schedule.`,
  schedule_published: (m) => `Published the schedule for ${termLabel(m)}, ${plural(m.entry_count, "class")}.`,
  schedule_republished: (m) => `Republished the schedule for ${termLabel(m)}, ${plural(m.entry_count, "class")}.`,
  schedule_unpublished: (m) => `Unpublished the schedule for ${termLabel(m)}.`,
  schedule_generation_logs_cleared: (m) => `Cleared ${plural(m.deleted_count, "generation log")}.`,
  report_signatory_created: (m) => `Added ${m.name ?? "a new"} as a report signatory${m.label ? ` (${m.label})` : ""}.`,
  report_signatory_updated: (m) => `Updated the report signatory ${m.name ?? "unknown"}.`,
  report_signatory_deleted: (m) => `Removed ${m.name ?? "a"} as a report signatory.`,
  report_signatory_reordered: (m) => `Moved the report signatory ${m.name ?? "unknown"} ${m.direction ?? ""} in the list.`,
  nav_account_management_hidden: () => "Hid Account Management from the sidebar for everyone.",
  nav_account_management_shown: () => "Showed Account Management in the sidebar for everyone.",
  admin_name_changed: (m) => `Changed their display name${m.old_name && m.new_name ? ` from ${m.old_name} to ${m.new_name}` : m.new_name ? ` to ${m.new_name}` : ""}.`,
  admin_password_changed: () => "Changed their password.",
};

// orphaned_*_account_purged / _purge_failed carry a dynamic prefix
// ("teacher", "admin", ...) rather than a fixed event name, so these need a
// pattern match instead of a plain map lookup.
function orphanSentence(event, metadata) {
  const purged = event.match(/^orphaned_(.+)_account_purged$/);
  if (purged) return `Automatically cleaned up a leftover ${purged[1]} account.`;
  const failed = event.match(/^orphaned_(.+)_account_purge_failed$/);
  if (failed) return `Failed to clean up a leftover ${failed[1]} account${metadata.reason ? ` (${metadata.reason})` : ""}.`;
  return null;
}

const ID_KEY_PATTERN = /(^id$|_id$)/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatMetaValue(value) {
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (value === null || value === undefined || value === "") return "unknown";
  if (typeof value === "string" && UUID_PATTERN.test(value)) return `${value.slice(0, 8)}…`;
  return String(value);
}

// Last-resort sentence for any event added to a page not yet given a
// template above — still reads as a sentence, just generic.
function fallbackSentence(event, metadata) {
  const entries = Object.entries(metadata ?? {}).filter(([k, v]) => v !== undefined && !ID_KEY_PATTERN.test(k));
  const action = formatEventLabel(event).toLowerCase();
  if (entries.length === 0) return `${capitalize(action)}.`;
  const details = entries.map(([k, v]) => `${formatEventLabel(k)} ${formatMetaValue(v)}`).join(", ");
  return `${capitalize(action)} — ${details}.`;
}

function formatMetadata(event, metadata) {
  const full = JSON.stringify(metadata ?? {}, null, 2);
  const sentence =
    EVENT_SENTENCES[event]?.(metadata ?? {}) ?? orphanSentence(event, metadata ?? {}) ?? fallbackSentence(event, metadata ?? {});
  return { summary: sentence, full };
}

function formatWhen(iso) {
  const d = new Date(iso);
  return {
    relative: d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }),
    full: d.toISOString(),
  };
}

export default function AuditLogList({ initialLogs }) {
  const [logs, setLogs] = useState(initialLogs);
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const distinctEvents = useMemo(() => {
    return [...new Set(logs.map((l) => l.event))].sort();
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(dateFrom + "T00:00:00").getTime() : null;
    const toMs = dateTo ? new Date(dateTo + "T23:59:59.999").getTime() : null;

    return logs.filter((l) => {
      if (eventFilter && l.event !== eventFilter) return false;

      const created = new Date(l.created_at).getTime();
      if (fromMs !== null && created < fromMs) return false;
      if (toMs !== null && created > toMs) return false;

      if (q) {
        const haystack = [
          l.actor_email ?? "",
          l.actor_name ?? "",
          l.event,
          formatEventLabel(l.event),
          JSON.stringify(l.metadata ?? {}),
        ].join(" ").toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, eventFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const effectivePage = Math.min(page, totalPages);
  const paged = filtered.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : (effectivePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(effectivePage * PAGE_SIZE, filtered.length);

  function resetFilters() {
    setSearch("");
    setEventFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/super-admin/audit-logs");
      const data = await res.json();
      if (!res.ok) { setToast({ message: data.error || "Failed to refresh.", type: "error" }); return; }
      setLogs(data.logs ?? []);
      setPage(1);
      setToast({ message: "Audit log refreshed.", type: "success" });
    } catch {
      setToast({ message: "Failed to refresh.", type: "error" });
    } finally {
      setRefreshing(false);
    }
  }

  const isFiltered = !!(search || eventFilter || dateFrom || dateTo);

  return (
    <>
      {toast && (
        <div className={`${styles.toast} ${toast.type === "success" ? styles.toastSuccess : styles.toastError}`} role="status" aria-live="polite">
          <span className={`${styles.toastIconWrap} ${toast.type === "success" ? styles.toastIconWrapSuccess : styles.toastIconWrapError}`}>
            {toast.type === "success" ? <ToastCheckIcon /> : <ToastAlertIcon />}
          </span>
          <span className={styles.toastMessage}>{toast.message}</span>
          <button className={styles.toastClose} onClick={() => setToast(null)} aria-label="Dismiss"><ToastCloseIcon /></button>
        </div>
      )}

      {/* Header */}
      <section className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Accountability</span>
          <h1 className={styles.pageTitle}>Audit Logs</h1>
          <p className={styles.pageSubtitle}>Every recorded action across the system, with who did it and when.</p>
          <div className={styles.metaRow}>
            <span className={styles.metaPill}>{logs.length} total</span>
            <span className={styles.metaPill}>{distinctEvents.length} event types</span>
          </div>
        </div>
        <button className={styles.btnPrimary} onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </section>

      {/* Filter bar */}
      <div className={styles.filterBar}>
        <div className={styles.filterRow}>
          <div className={styles.filterSearchWrap}>
            <SearchIcon />
            <input
              className={styles.filterSearch}
              type="text"
              placeholder="Search by actor, event, or details…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
            {search && <button className={styles.filterSearchClear} onClick={() => setSearch("")} aria-label="Clear search"><ClearIcon /></button>}
          </div>

          <div className={`${styles.filterSelectWrap} ${styles.filterSelectMed} ${eventFilter ? styles.filterSelectActive : ""}`}>
            <select className={styles.filterSelect} value={eventFilter} onChange={(e) => { setEventFilter(e.target.value); setPage(1); }} aria-label="Filter by event type">
              <option value="">All Events</option>
              {distinctEvents.map((ev) => (
                <option key={ev} value={ev}>{formatEventLabel(ev)}</option>
              ))}
            </select>
            <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
          </div>

          <input
            className={styles.dateInput}
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            aria-label="From date"
          />
          <span className={styles.dateSep}>to</span>
          <input
            className={styles.dateInput}
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            aria-label="To date"
          />

          {isFiltered && (
            <button type="button" className={styles.btnCancel} onClick={resetFilters}>Reset</button>
          )}
        </div>
      </div>

      {/* Table or empty state */}
      {filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}><ShieldIcon /></span>
          <h2 className={styles.emptyTitle}>{logs.length === 0 ? "No audit activity yet" : "No entries match your filters"}</h2>
          <p className={styles.emptyBody}>
            {logs.length === 0
              ? "Actions recorded by the system will show up here."
              : "Try adjusting your search, event type, or date range."}
          </p>
        </div>
      ) : (
        <div className={styles.tableCard}>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Actor</th>
                  <th>Event</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((log) => {
                  const when = formatWhen(log.created_at);
                  const details = formatMetadata(log.event, log.metadata);
                  const actorLabel = log.actor_name || log.actor_email || "Deleted account";
                  return (
                    <tr key={log.id}>
                      <td><span className={styles.dashCell} title={when.full}>{when.relative}</span></td>
                      <td>
                        {log.actor_email || log.actor_name ? (
                          <>
                            <span className={styles.teacherName}>{actorLabel}</span>
                            {log.actor_name && log.actor_email && (
                              <span className={styles.emailCell} style={{ display: "block" }}>{log.actor_email}</span>
                            )}
                          </>
                        ) : (
                          <span className={styles.dashCell}>Deleted account</span>
                        )}
                      </td>
                      <td>
                        <span className={`${styles.badge} ${styles.badgeEvent}`}>{formatEventLabel(log.event)}</span>
                      </td>
                      <td>
                        <span className={styles.detailsCell} title={details.full}>{details.summary}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>Showing {rangeStart}–{rangeEnd} of {filtered.length} entries</span>
          <div className={styles.paginationControls}>
            <button className={styles.pageBtn} onClick={() => setPage(Math.max(1, effectivePage - 1))} disabled={effectivePage === 1} aria-label="Previous page"><ChevronLeftIcon /></button>
            {buildPageNums(effectivePage, totalPages).map((item, i) =>
              item === "…"
                ? <span key={`e-${i}`} className={styles.pageEllipsis}>…</span>
                : <button key={item} className={`${styles.pageBtn} ${item === effectivePage ? styles.pageBtnActive : ""}`} onClick={() => setPage(item)}>{item}</button>
            )}
            <button className={styles.pageBtn} onClick={() => setPage(Math.min(totalPages, effectivePage + 1))} disabled={effectivePage === totalPages} aria-label="Next page"><ChevronRightIcon /></button>
          </div>
        </div>
      )}
    </>
  );
}

// ── Icons ────────────────────────────────────────────────────────────────
function ChevronDownIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>; }
function SearchIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>; }
function ClearIcon() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function ShieldIcon() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4 7v6c0 5 3.5 7.8 8 8 4.5-.2 8-3 8-8V7z" /><path d="m9.2 12.3 1.9 1.9 3.8-3.8" /></svg>; }
function ToastCheckIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>; }
function ToastAlertIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>; }
function ToastCloseIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>; }
function ChevronLeftIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>; }
function ChevronRightIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>; }
