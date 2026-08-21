"use client";
import { useDroppable } from "@dnd-kit/core";
import styles from "../page.module.css";
import { colorForSubject } from "./ScheduleBlock";
import { UNSCHEDULE_POOL_ID } from "./DraggableScheduleTable";

const PATTERN_LABEL = { single_day: "Single Day", split: "Split" };

// Informational (non-toggle) label for subjects whose pattern is fixed —
// lecture_lab, pe, and ojt only ever have one valid (program-determined)
// shape once pulled into the pool, so there's nothing to switch between.
const FIXED_PATTERN_LABEL = {
  split_lec_lab:    "Split Lecture + Lab",
  combined_lec_lab: "Combined Lecture + Lab",
  pe:               "PE",
  ojt:              "OJT",
};

function PoolPart({ item, part, onArmPart, armedPartId }) {
  const isArmed   = armedPartId === part.partId;
  const isPlaced  = part.placed;
  const durLabel  = part.durationMinutes >= 60
    ? `${(part.durationMinutes / 60).toFixed(part.durationMinutes % 60 === 0 ? 0 : 1)}h`
    : `${part.durationMinutes}m`;

  return (
    <button
      type="button"
      className={`${styles.poolPartChip} ${isArmed ? styles.poolPartChipArmed : ""} ${isPlaced ? styles.poolPartChipPlaced : ""}`}
      disabled={isPlaced}
      onClick={() => onArmPart({
        id:               part.partId,
        subject_id:       item.subject.id,
        subjects:         item.subject,
        teacher_id:       item.teacherId,
        teachers:         item.teacher,
        venue_id:         part.venueId,
        venues:           part.venue,
        section_id:       item.sectionId,
        duration_minutes: part.durationMinutes,
        session_type:     part.sessionType,
        schedule_status:  "draft",
        conflict_flag:    false,
        is_manual:        true,
        _isPoolPart:      true,
        _poolItemId:      item.poolItemId,
      })}
      title={isPlaced ? "Already placed on the grid" : `Click, then click a grid cell to place (${durLabel})`}
    >
      {isPlaced ? "Placed" : durLabel}
    </button>
  );
}

// A subject with no schedule row at all yet (either a straggler generation
// left behind, or a subject on a section that was never generated) — has no
// teacher attached, so it can't be placed until one's picked. Unlike venue,
// there's no way to fix this up after the fact (no "edit teacher" UI exists
// anywhere in Manage), so it's a hard prerequisite here.
function GapPoolItem({ item, onClaimGapSubject }) {
  const color = colorForSubject(item.subject);
  const teachers = item.eligibleTeachers ?? [];
  const allAtCapacity = teachers.length > 0 && teachers.every((t) => t.atCapacity);

  function handleChange(e) {
    const teacherId = e.target.value;
    if (!teacherId) return;
    const teacher = teachers.find((t) => t.teacherId === teacherId);
    if (!teacher || teacher.atCapacity) return;
    onClaimGapSubject?.(item, teacher);
  }

  return (
    <div className={styles.poolItem}>
      <div className={styles.poolItemHeader}>
        <span className={styles.poolItemCode} style={{ backgroundColor: color.bg, color: color.text }} title={item.subject.title}>
          {item.subject.subject_code}
        </span>
        <div className={styles.poolItemMeta}>
          <span className={styles.poolItemGapLabel}>Not yet scheduled</span>
        </div>
      </div>

      {teachers.length === 0 ? (
        <p className={styles.poolItemGapHint}>No teacher assigned to this subject yet — add one in Subject Assignments first.</p>
      ) : (
        <>
          <select className={styles.poolTeacherSelect} defaultValue="" onChange={handleChange}>
            <option value="" disabled>Pick a teacher to configure…</option>
            {teachers.map((t) => (
              <option key={t.teacherId} value={t.teacherId} disabled={t.atCapacity}>
                {t.teacher.last_name}, {t.teacher.first_name}
                {t.maxSections != null ? ` (${t.currentSections}/${t.maxSections})` : ""}
                {t.atCapacity ? " — At capacity" : ""}
              </option>
            ))}
          </select>
          {allAtCapacity && (
            <p className={styles.poolItemGapHint}>All qualified teachers are at capacity for this subject.</p>
          )}
        </>
      )}
    </div>
  );
}

function PoolItem({ item, onTogglePattern, onArmPart, armedPartId, onClaimGapSubject, onUnclaimGapSubject }) {
  if (item.teacherId == null) {
    return <GapPoolItem item={item} onClaimGapSubject={onClaimGapSubject} />;
  }

  const color        = colorForSubject(item.subject);
  const anyPlaced     = item.parts.some((p) => p.placed);
  const teacherName  = item.teacher
    ? `${item.teacher.last_name}, ${item.teacher.first_name}`
    : "TBA";
  // Any pool item — a fresh claim or a subject dragged out of the grid —
  // can have its teacher choice redone any time before Save, whether or
  // not a part's already been placed: onUnclaimGapSubject rolls back the
  // placement(s) too. For a dragged-out real subject this only redoes the
  // *replacement* teacher — the original row stays queued for deletion
  // either way (sourceEntryIds is untouched).
  const isLectureOnly = item.subject?.subject_type === "lecture_only";
  // Each half of a split subject can be pooled independently — while the
  // other half is still a real entry on the grid (not tracked by this
  // card), toggling Single Day/Split would produce an incoherent shape.
  const canToggle = isLectureOnly && !item.hasSiblingOnGrid;
  const infoLabel = canToggle
    ? null
    : item.hasSiblingOnGrid
      ? "Other session still on the grid"
      : (FIXED_PATTERN_LABEL[item.pattern] ?? item.pattern);

  return (
    <div className={styles.poolItem}>
      <div className={styles.poolItemHeader}>
        <span className={styles.poolItemCode} style={{ backgroundColor: color.bg, color: color.text }} title={item.subject.title}>
          {item.subject.subject_code}
        </span>
        <div className={styles.poolItemMeta}>
          <span className={styles.poolItemTeacher}>{teacherName}</span>
        </div>
        <button
          type="button"
          className={styles.poolItemUnclaimBtn}
          onClick={() => onUnclaimGapSubject?.(item.poolItemId)}
          title={anyPlaced ? "Change teacher (un-places its session(s) too)" : "Change teacher"}
        >
          Change
        </button>
      </div>

      {canToggle ? (
        <div className={styles.poolItemToggle}>
          {["single_day", "split"].map((pattern) => (
            <button
              key={pattern}
              type="button"
              className={`${styles.poolToggleBtn} ${item.pattern === pattern ? styles.poolToggleBtnActive : ""}`}
              disabled={anyPlaced}
              onClick={() => onTogglePattern(item.poolItemId, pattern)}
              title={anyPlaced ? "Move the placed session back to the pool first" : undefined}
            >
              {PATTERN_LABEL[pattern]}
            </button>
          ))}
        </div>
      ) : (
        <span
          className={styles.poolItemFixedPattern}
          title={item.hasSiblingOnGrid ? "Pull the other session into the pool too to switch Single Day/Split" : undefined}
        >
          {infoLabel}
        </span>
      )}

      <div className={styles.poolItemParts}>
        {item.parts.map((part) => (
          <PoolPart
            key={part.partId}
            item={item}
            part={part}
            onArmPart={onArmPart}
            armedPartId={armedPartId}
          />
        ))}
      </div>
    </div>
  );
}

export default function ManualSubjectPool({
  items,
  onTogglePattern,
  onArmPart,
  onClaimGapSubject,
  onUnclaimGapSubject,
  armedPartId,
  isDragActive,
  isValidDropTarget,
  isHovering,
}) {
  const { setNodeRef } = useDroppable({ id: UNSCHEDULE_POOL_ID });
  const list = items ?? [];

  return (
    <div
      ref={setNodeRef}
      className={[
        styles.poolTray,
        isValidDropTarget ? styles.poolTrayValidTarget : "",
        isHovering ? styles.poolTrayHovering : "",
      ].join(" ")}
    >
      <div className={styles.poolTrayHeader}>
        <span className={styles.poolTrayTitle}>Unscheduled</span>
        {isDragActive && (
          <span className={styles.poolTraySub}>Drop here to unschedule it</span>
        )}
      </div>

      {list.length === 0 ? (
        <div className={styles.poolTrayEmpty}>
          <div className={styles.poolTrayEmptyIcon}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5"/>
            </svg>
          </div>
          <p className={styles.poolTrayEmptyTitle}>All caught up</p>
          <p className={styles.poolTrayEmptySub}>Every subject has a spot on the timetable.</p>
        </div>
      ) : (
        <div className={styles.poolTrayList}>
          {list.map((item) => (
            <PoolItem
              key={item.poolItemId}
              item={item}
              onTogglePattern={onTogglePattern}
              onArmPart={onArmPart}
              armedPartId={armedPartId}
              onClaimGapSubject={onClaimGapSubject}
              onUnclaimGapSubject={onUnclaimGapSubject}
            />
          ))}
        </div>
      )}
    </div>
  );
}
