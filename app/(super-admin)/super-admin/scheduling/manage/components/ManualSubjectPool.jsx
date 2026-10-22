"use client";
import { useDroppable, useDraggable } from "@dnd-kit/core";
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

// Dispatches to one of two components rather than conditionally skipping
// useDraggable inside a single one (not allowed — hooks can't be called
// conditionally). That distinction is what actually matters here: a
// *disabled* useDraggable still registers its id with dnd-kit's shared drag
// context, and while a part is placed, the real grid block it was
// optimistically turned into briefly carries that exact same id (see
// handlePoolPlace's syntheticId in ManagePanel.jsx) — two components
// simultaneously claiming one id. Rendering a plain, non-hook div instead
// of a merely-disabled draggable button while placed means nothing is
// registered to collide with, and the problem this caused (hold-drag
// silently stops working, only for the one part that went through a
// place-then-unschedule-again cycle, fixed only by a full page refresh —
// i.e. dnd-kit's own internal registry got corrupted, not anything in
// pooledSubjects) can't happen anymore.
function PoolPart({ item, part, onArmPart, armedPartId }) {
  if (part.placed) {
    return (
      <button
        type="button"
        className={`${styles.poolPartChip} ${styles.poolPartChipPlaced}`}
        disabled
        title="Already placed on the grid"
      >
        Placed
      </button>
    );
  }
  return <DraggablePoolPart item={item} part={part} onArmPart={onArmPart} armedPartId={armedPartId} />;
}

function DraggablePoolPart({ item, part, onArmPart, armedPartId }) {
  const isArmed  = armedPartId === part.partId;
  const durLabel = part.durationMinutes >= 60
    ? `${(part.durationMinutes / 60).toFixed(part.durationMinutes % 60 === 0 ? 0 : 1)}h`
    : `${part.durationMinutes}m`;

  // Same payload either way: a plain click arms it (click a grid cell next
  // to place), or pressing and dragging it straight onto the grid places it
  // in one gesture, mirroring how an already-placed block is moved.
  // useDraggable's own activation distance is what lets a plain click still
  // fire onClick below instead of starting a drag (same combo
  // DraggableBlock already relies on for its own click vs. drag split).
  const payload = {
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
  };

  const { setNodeRef, attributes, listeners } = useDraggable({
    id:   part.partId,
    data: { part: payload },
  });

  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      type="button"
      className={`${styles.poolPartChip} ${isArmed ? styles.poolPartChipArmed : ""}`}
      onClick={() => onArmPart(payload)}
      title={`Drag onto the grid, or click then click a grid cell (${durLabel})`}
    >
      {durLabel}
    </button>
  );
}

// A subject with no schedule row at all yet (either a straggler generation
// left behind, or a subject on a section that was never generated) — has no
// teacher attached, so it can't be placed until one's picked. Unlike venue,
// there's no way to fix this up after the fact (no "edit teacher" UI exists
// anywhere in Manage), so it's a hard prerequisite here. The actual
// candidate list (department-filtered, with a general open-time pre-screen)
// is fetched on demand when the picker opens — see PoolTeacherPopover.jsx.
function GapPoolItem({ item, onOpenTeacherPicker }) {
  const color = colorForSubject(item.subject);

  function handleClick(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    onOpenTeacherPicker?.(item, rect);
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

      <button type="button" className={styles.poolClaimBtn} onClick={handleClick}>
        + Claim Teacher
      </button>
    </div>
  );
}

function PoolItem({ item, onTogglePattern, onArmPart, armedPartId, onOpenTeacherPicker, onUnclaimGapSubject, onViewTeacherSchedule }) {
  if (item.teacherId == null) {
    return <GapPoolItem item={item} onOpenTeacherPicker={onOpenTeacherPicker} />;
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
        <div className={styles.poolItemHeaderActions}>
          <button
            type="button"
            className={styles.poolItemViewBtn}
            onClick={() => onViewTeacherSchedule?.(item)}
            title="View teacher's full schedule"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </button>
          <button
            type="button"
            className={styles.poolItemUnclaimBtn}
            onClick={() => onUnclaimGapSubject?.(item.poolItemId)}
            disabled={item.hasSiblingOnGrid}
            title={
              item.hasSiblingOnGrid
                ? "Pull the other session into the pool first — changing just this one would leave the subject with two different teachers"
                : anyPlaced ? "Change teacher (un-places its session(s) too)" : "Change teacher"
            }
          >
            Change
          </button>
        </div>
      </div>
      <span className={styles.poolItemTeacher} title={teacherName}>{teacherName}</span>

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
  onOpenTeacherPicker,
  onUnclaimGapSubject,
  onViewTeacherSchedule,
  armedPartId,
  isDragActive,
  isValidDropTarget,
  isHovering,
  maxHeight, // px — kept in sync with the grid's own rendered height (see DraggableScheduleTable.jsx); falls back to the CSS default (matching the original 17:30 baseline) if not provided
}) {
  const { setNodeRef } = useDroppable({ id: UNSCHEDULE_POOL_ID });
  const list = items ?? [];

  return (
    <div
      ref={setNodeRef}
      data-pool-tray
      className={[
        styles.poolTray,
        isValidDropTarget ? styles.poolTrayValidTarget : "",
        isHovering ? styles.poolTrayHovering : "",
      ].join(" ")}
      style={maxHeight ? { maxHeight } : undefined}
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
              onOpenTeacherPicker={onOpenTeacherPicker}
              onUnclaimGapSubject={onUnclaimGapSubject}
              onViewTeacherSchedule={onViewTeacherSchedule}
            />
          ))}
        </div>
      )}
    </div>
  );
}
