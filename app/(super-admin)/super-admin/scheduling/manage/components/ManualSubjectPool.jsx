"use client";
import { useDroppable } from "@dnd-kit/core";
import styles from "../page.module.css";
import { colorForSubject } from "./ScheduleBlock";
import { UNSCHEDULE_POOL_ID } from "./DraggableScheduleTable";

const PATTERN_LABEL = { single_day: "Single Day", split: "Split" };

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
        venue_id:         item.venueId,
        venues:           item.venue,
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
      {isPlaced ? "Placed" : `${durLabel} · Click to place`}
    </button>
  );
}

function PoolItem({ item, onTogglePattern, onArmPart, armedPartId }) {
  const color        = colorForSubject(item.subject);
  const anyPlaced     = item.parts.some((p) => p.placed);
  const teacherName  = item.teacher
    ? `${item.teacher.last_name}, ${item.teacher.first_name}`
    : "TBA";

  return (
    <div className={styles.poolItem}>
      <div className={styles.poolItemHeader}>
        <span className={styles.poolItemCode} style={{ backgroundColor: color.bg, color: color.text }}>
          {item.subject.subject_code}
        </span>
        <div className={styles.poolItemMeta}>
          <span className={styles.poolItemTitle}>{item.subject.title}</span>
          <span className={styles.poolItemTeacher}>{teacherName}</span>
        </div>
      </div>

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
        <span className={styles.poolTraySub}>
          {isDragActive
            ? "Drop a Lecture-Only subject here to unschedule it"
            : "Drag a Lecture-Only block here to unschedule and re-arrange it"}
        </span>
      </div>

      {list.length === 0 ? (
        <div className={styles.poolTrayEmpty}>Nothing pooled right now.</div>
      ) : (
        <div className={styles.poolTrayList}>
          {list.map((item) => (
            <PoolItem
              key={item.poolItemId}
              item={item}
              onTogglePattern={onTogglePattern}
              onArmPart={onArmPart}
              armedPartId={armedPartId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
