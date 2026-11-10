// Shared drag-and-drop pieces between DraggableScheduleTable.jsx (Manage's
// main editable grid) and ViewScheduleTable.jsx (the smaller drag-enabled
// grid inside the Teacher Schedule modal). Extracted here, not duplicated,
// so a color/behavior change only ever needs to happen in one place, and so
// both grids read/write the SAME admin-configured localStorage preferences
// — a color choice made on the main page already applies inside the modal
// too, with no separate preference surface needed there.

// ── Color guide (5-status drop indicator) ───────────────────────────────
// Order matters — it's what both the toggle box and the Drop Guide legend
// iterate over, so they always read as the same 5 things in the same order.
export const COLOR_TOGGLE_DEFS = [
  { key: "free",            label: "Free slot",             bg: "rgba(21,128,61,0.55)",  border: "#16a34a" },
  { key: "venueConflict",   label: "Room auto-switch",       bg: "rgba(217,119,6,0.55)",  border: "#d97706" },
  { key: "teacherRoomOk",   label: "Teacher busy, room OK",  bg: "rgba(139,92,246,0.55)", border: "#8b5cf6" },
  { key: "roomUnavailable", label: "No room available",      bg: "rgba(8,145,178,0.55)",  border: "#0891b2" },
  { key: "blocked",         label: "Blocked",                bg: "rgba(220,38,38,0.55)",  border: "#dc2626" },
];
export const DEFAULT_COLOR_VISIBILITY = Object.fromEntries(COLOR_TOGGLE_DEFS.map((d) => [d.key, true]));
export const COLOR_VISIBILITY_STORAGE_KEY = "gradus-manage-color-visibility-v1";

export function loadColorVisibility() {
  if (typeof window === "undefined") return DEFAULT_COLOR_VISIBILITY;
  try {
    const raw = window.localStorage.getItem(COLOR_VISIBILITY_STORAGE_KEY);
    if (!raw) return DEFAULT_COLOR_VISIBILITY;
    return { ...DEFAULT_COLOR_VISIBILITY, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COLOR_VISIBILITY;
  }
}

// ── Custom color values (right-click a swatch to recolor it, on the main
// grid — read-only here, this modal has no picker of its own) ───────────
export const DEFAULT_COLOR_RGB = {
  free:            { bgRgb: "21,128,61",  borderRgb: "22,163,74" },
  venueConflict:   { bgRgb: "217,119,6",  borderRgb: "217,119,6" },
  teacherRoomOk:   { bgRgb: "139,92,246", borderRgb: "139,92,246" },
  roomUnavailable: { bgRgb: "8,145,178",  borderRgb: "8,145,178" },
  blocked:         { bgRgb: "220,38,38",  borderRgb: "220,38,38" },
};
export const DEFAULT_COLOR_HEX = {
  free: "#16a34a", venueConflict: "#d97706", teacherRoomOk: "#8b5cf6", roomUnavailable: "#0891b2", blocked: "#dc2626",
};
export const COLOR_VALUES_STORAGE_KEY = "gradus-manage-color-values-v1";

export function loadCustomColors() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(COLOR_VALUES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(Object.entries(parsed).filter(([k]) => k in DEFAULT_COLOR_HEX));
  } catch {
    return {};
  }
}

export function hexToRgbTriplet(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  if (!m) return null;
  return `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}`;
}

// Effective rgb triplets for one status — the custom pick (same shade for
// both roles) if set, otherwise the exact original two-role default.
export function effectiveColorRgb(key, customColors) {
  const customHex = customColors[key];
  const customRgb = customHex ? hexToRgbTriplet(customHex) : null;
  if (customRgb) return { bgRgb: customRgb, borderRgb: customRgb };
  return DEFAULT_COLOR_RGB[key] ?? { bgRgb: "0,0,0", borderRgb: "0,0,0" };
}

// Same bucketing the idle-cell render branch already uses to pick a CSS
// class from bgStatus — kept as one shared function so the toggle box and
// the actual paint logic (in either grid) can never drift out of sync.
export function colorKeyForBgStatus(status) {
  if (status === "available")      return "free";
  if (status === "venue-conflict") return "venueConflict";
  if (status === "conflict-teacher-roomok" || status === "conflict-teacher-unavail-roomok" || status === "overflow")
    return "teacherRoomOk";
  if (status === "conflict-room")  return "roomUnavailable";
  if (status === "conflict" || status?.startsWith("conflict-")) return "blocked";
  return null;
}

// Drop Guide legend swatch style — reads the same --status-KEY-*-rgb custom
// properties buildColorCssVars sets on an ancestor, so a custom color picked
// on the main grid reaches the legend (wherever it's rendered) automatically
// with no extra plumbing. Pure CSS var() lookups, no customColors dependency
// needed here at all.
export function legendSwatchStyle(key) {
  return {
    background: `rgba(var(--status-${key}-bg-rgb), 0.55)`,
    border: `2px solid rgb(var(--status-${key}-border-rgb))`,
  };
}

// Builds the --status-KEY-bg-rgb/--status-KEY-border-rgb custom properties
// every caller applies as an inline style on its own DOM root(s) — plain
// inline styles/CSS custom properties don't cross a portal boundary, so a
// component rendering into a portal needs to set this on that root too, not
// just its main tree.
export function buildColorCssVars(customColors) {
  const vars = {};
  for (const key of Object.keys(DEFAULT_COLOR_RGB)) {
    const { bgRgb, borderRgb } = effectiveColorRgb(key, customColors);
    vars[`--status-${key}-bg-rgb`]     = bgRgb;
    vars[`--status-${key}-border-rgb`] = borderRgb;
  }
  return vars;
}

// ── Drag-move helpers ────────────────────────────────────────────────────

// Library is a legal fallback (it's in `venues` with is_active=true) but
// shouldn't be what auto-assignment reaches for first just because it
// happens to sort early alphabetically — it's meant as a last resort, only
// picked when nothing else is free.
export function pickAutoVenue(venues, excludeId) {
  const candidates = venues.filter(v => v.isAvailable && v.id !== excludeId);
  const nonLibrary  = candidates.find(v => v.name?.trim().toUpperCase() !== "LIBRARY");
  return nonLibrary ?? candidates[0] ?? null;
}

// Short, plain-English reason shown when a drop onto a blue/violet/cyan/red
// slot gets blocked — collapses duplicate descriptions (teacher- and
// room-side checks can both fire the same wording) into one readable line.
export function describeConflicts(conflicts) {
  const descriptions = [...new Set(conflicts.map(c => c.description.replace(/\.$/, "")))];
  return `Can't drop here — ${descriptions.join(". ")}.`;
}

export function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function fmt12(t) {
  const [h, m] = t.split(":").map(Number);
  const h12 = h % 12 || 12;
  const ampm = h < 12 ? "AM" : "PM";
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

// ── Resting grid display mode ───────────────────────────────────────────
// "per-row" (default): the single native pass — every row shows only its
// own real candidate, exact, always matching hover. "per-subject": adds a
// second pass that spans EVERY color across the dragged subject's full
// duration footprint (not just its own starting row) — easier to read as
// solid blocks, at the cost of a block occasionally covering a row whose
// own real answer differs (hover always still tells the truth for that
// exact row; a real drop is always independently re-checked at save time
// regardless of what any preview shows, so this can never cause a bad
// placement, only a misleading shape). Persisted the same way as
// COLOR_VISIBILITY_STORAGE_KEY, a personal display preference shared
// between the main grid and the Teacher Schedule modal's own drag feature.
export const ROW_DISPLAY_MODE_STORAGE_KEY = "gradus-manage-row-display-mode-v1";

export function loadRowDisplayMode() {
  if (typeof window === "undefined") return "per-row";
  try {
    return window.localStorage.getItem(ROW_DISPLAY_MODE_STORAGE_KEY) === "per-subject" ? "per-subject" : "per-row";
  } catch {
    return "per-row";
  }
}

// Priority order for the "per-subject" span pass — a row a later, better
// candidate should overwrite the earlier, worse one it's covering.
export function spanScore(s) {
  if (s === "available")             return 6;
  if (s === "venue-conflict")        return 5;
  if (s === "conflict-teacher-roomok" || s === "conflict-teacher-unavail-roomok") return 3;
  if (s === "conflict-room")          return 2;
  if (s === "conflict" || s?.startsWith("conflict-")) return 1; // conflict-blocked, conflict-section
  return 0; // overflow / unknown
}

export function addMinsToTime(timeStr, mins) {
  const total = toMins(timeStr) + mins;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
