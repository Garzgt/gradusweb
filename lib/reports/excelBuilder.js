import ExcelJS from 'exceljs';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import { COLLEGE_MAP, SEMESTER_LABEL, VENUE_TYPE_LABEL } from './scheduleData.js';

// ── Constants ─────────────────────────────────────────────────
// Layout/typography match the real campus-printed schedule
// (sampleSchedule/Schedule/firstSem/BSIT 1Sem 2026-2027.xlsx) — Arial Narrow,
// portrait, gray (not navy) chrome, "CLASS PROGRAM" title, and course
// code/title/units table in columns D-G. The grid window itself is no
// longer a fixed guess — the caller (the API route) passes dayStartTime/
// dayEndTime already reconstructed from the whole term's actual
// schedule_entries (see lib/schedulingHours.js's
// getTermScheduleDisplayBounds), not the live Generation Start/End Time
// config and not just this export's own selected entities — a 2-teacher
// export can't tell on its own whether those 2 happen to span the full
// generated window, so that reconstruction has to happen term-wide,
// upstream of this file.

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DEFAULT_BASE_MINUTES = 7 * 60; // 7:00 AM, fallback when no dayStartTime is given
const DEFAULT_SLOT_COUNT = 22; // original 7:00 AM-6:00 PM fallback

function buildTimeSlots(slotCount, base = DEFAULT_BASE_MINUTES) {
  return Array.from({ length: slotCount }, (_, i) => {
    const totalMin = base + i * 30;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  });
}

const LOGO_DIR   = path.join(process.cwd(), 'public', 'images', 'ExportLogo');
const LOGO_LEFT  = path.join(LOGO_DIR, 'logoLeft.jpg');
const LOGO_RIGHT = path.join(LOGO_DIR, 'logoRight.jpg');

const FONT = 'Arial Narrow';
const GRAY_HEADER = 'FFBFBFBF'; // grid "Time/Day" banner — white @ -25% tint
const GRAY_TABLE  = 'FFA6A6A6'; // course-table header — white @ -35% tint
const TEXT_DARK   = 'FF1A1A1A'; // subject text color — always dark, even on dark fills, matching the real file

// Row indices (1-based)
const R = {
  HEADER_START : 1,
  HEADER_END   : 5,
  BLANK1       : 6,
  TITLE        : 7,
  SUBTITLE     : 8,
  BLANK2       : 9,
  INFO1        : 10,
  INFO2        : 11,
  BLANK3       : 12,
  GRID_HEAD1   : 13,
  GRID_HEAD2   : 14,
  SLOTS_START  : 15,
};

// Column indices (1-based): A=1 Time, B=2 Mon … G=7 Sat
const COL_TIME      = 1;
const COL_DAY_START = 2; // Monday = col 2; day_of_week 1-6 → col = day + 1

// Course table lives under columns D-G (matches the real file); title spans E:F.
const COL_COURSE_CODE  = 4; // D
const COL_COURSE_TITLE = 5; // E (merged E:F)
const COL_COURSE_UNITS = 7; // G

// ── Helpers ───────────────────────────────────────────────────

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function formatSlotLabel(slotStr, durationMins = 30) {
  const [h, m] = slotStr.split(':').map(Number);
  const end = h * 60 + m + durationMins;
  const eh  = Math.floor(end / 60);
  const em  = end % 60;
  const fmt = (hh, mm) => `${hh % 12 || 12}:${String(mm).padStart(2, '0')}`;
  return `${fmt(h, m)} - ${fmt(eh, em)}`;
}

// Precomputes which (day, slotIndex) cells end up occupied by an entry —
// mirrors the start/end/skip-on-conflict math the real entry-placement
// loop below (buildSheet's "Place entries" section) uses, but data-only
// (no worksheet writes). Needed because the hour-pair merge decision for
// day columns happens in the time-slot pass, which must keep running
// BEFORE the entry-placement pass (entries still need to paint their
// colored fill over the slot pass's white background, same order as
// before this feature) — so occupancy has to be known one step ahead of
// where it's normally computed.
// NOTE: kept in sync by hand with the entry-placement loop's own
// start/end/skip logic further down — if that logic changes, mirror the
// change here too.
function computeOccupancy(entries, slotCount, base) {
  const occupied = {};
  for (let d = 1; d <= 6; d++) occupied[d] = Array(slotCount).fill(false);
  const used = new Set();

  for (const entry of entries ?? []) {
    const day = Number(entry.day_of_week);
    if (day < 1 || day > 6) continue;

    const startMin = timeToMinutes(entry.start_time);
    const endMin   = timeToMinutes(entry.end_time);
    if (startMin < base) continue;

    const startSlot = Math.round((startMin - base) / 30);
    const endSlot   = Math.round((endMin   - base) / 30);
    if (endSlot - startSlot <= 0 || startSlot >= slotCount) continue;

    const lastSlot = Math.min(endSlot, slotCount) - 1;
    let conflict = false;
    for (let s = startSlot; s <= lastSlot; s++) {
      if (used.has(`${day},${s}`)) { conflict = true; break; }
    }
    if (conflict) continue;
    for (let s = startSlot; s <= lastSlot; s++) {
      used.add(`${day},${s}`);
      occupied[day][s] = true;
    }
  }
  return occupied;
}

// Same shape/precedence as computeOccupancy above, for break windows — kept
// as its own function (not merged into computeOccupancy) since breaks have
// no conflict-skip concept of their own (a teacher can't have two breaks
// overlapping the same slot in valid data) and are fed into the hourly-merge
// decision alongside class occupancy, never into `usedCells` directly (a
// break never competes with a class for placement priority — see the
// "Place breaks" pass below, which checks `usedCells` instead).
function computeBreakOccupancy(breaks, slotCount, base) {
  const occupied = {};
  for (let d = 1; d <= 6; d++) occupied[d] = Array(slotCount).fill(false);

  for (const brk of breaks ?? []) {
    const day = Number(brk.day_of_week);
    if (day < 1 || day > 6) continue;

    const startMin = timeToMinutes(brk.start_time);
    const endMin   = timeToMinutes(brk.end_time);
    if (startMin < base) continue;

    const startSlot = Math.round((startMin - base) / 30);
    const endSlot   = Math.round((endMin   - base) / 30);
    if (endSlot - startSlot <= 0 || startSlot >= slotCount) continue;

    const lastSlot = Math.min(endSlot, slotCount) - 1;
    for (let s = startSlot; s <= lastSlot; s++) occupied[day][s] = true;
  }
  return occupied;
}

function hexArgb(hex) {
  return 'FF' + (hex ?? '#3b82f6').replace('#', '').toUpperCase();
}

// Up to 2 initials + last name, e.g. "V. Maniago", "M.P Gonzales" (first_name
// alone is 2 words — middle_name isn't also added on top of that), "C.C
// Miclat" (first_name is 1 word, so middle_name fills the second slot).
function teacherInitials(t) {
  if (!t) return '';
  const firstWords = String(t.first_name ?? '').trim().split(/\s+/).filter(Boolean);
  const middle      = String(t.middle_name ?? '').trim();
  const lastName    = String(t.last_name ?? '').trim();

  let initials = [];
  if (firstWords.length >= 2) {
    initials = [firstWords[0][0], firstWords[1][0]];
  } else if (firstWords.length === 1) {
    initials = [firstWords[0][0]];
    if (middle) initials.push(middle[0]);
  }

  if (initials.length === 0) return lastName;
  const initialsStr = initials.length === 1
    ? `${initials[0].toUpperCase()}.`
    : `${initials[0].toUpperCase()}.${initials[1].toUpperCase()}`;
  return lastName ? `${initialsStr} ${lastName}` : initialsStr;
}

// "2 (1)" when the subject has lab hours, otherwise the plain lecture number
// — matches the real file's course-table units column exactly.
function formatUnitsDisplay(subject) {
  const lec = Number(subject?.lec_units);
  const lab = Number(subject?.lab_units);
  if (Number.isFinite(lab) && lab > 0) {
    return `${Number.isFinite(lec) ? lec : 0} (${lab})`;
  }
  if (Number.isFinite(lec) && lec > 0) return String(lec);
  const credit = Number(subject?.credit_units);
  return Number.isFinite(credit) ? String(credit) : '';
}

function applyBorderAll(cell, style = 'thin') {
  cell.border = {
    top: { style }, bottom: { style }, left: { style }, right: { style },
  };
}

// Sets identical font+alignment on every cell in a merged range, not just
// the top-left master cell. Genuine Excel only ever reads the master cell's
// style for a merge, but WPS Office (a common non-Microsoft viewer) has been
// observed picking up stray formatting from the covered cells underneath —
// showing blue/underlined text on lines that were only styled on the master
// cell. Setting it redundantly on every covered cell removes the ambiguity.
function applyFontToMergedRange(ws, row, startCol, endCol, font, alignment) {
  for (let c = startCol; c <= endCol; c++) {
    const cell = ws.getCell(row, c);
    cell.font = font;
    if (alignment) cell.alignment = alignment;
  }
}

// ── Image loading ─────────────────────────────────────────────

async function circularPng(imagePath) {
  // Always output a fixed 200×200 px PNG so both logos are identical in size/DPI.
  // Build the circular mask from raw RGBA pixels — SVG requires librsvg which is
  // absent from the Sharp binary on Vercel's serverless (Amazon Linux) runtime.
  const SIZE   = 200;
  const center = SIZE / 2;
  const maskData = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = x - center;
      const dy = y - center;
      const idx = (y * SIZE + x) * 4;
      maskData[idx]     = 255;
      maskData[idx + 1] = 255;
      maskData[idx + 2] = 255;
      maskData[idx + 3] = dx * dx + dy * dy <= center * center ? 255 : 0;
    }
  }
  const mask = await sharp(maskData, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .png()
    .toBuffer();

  return sharp(imagePath)
    .resize(SIZE, SIZE, { fit: 'cover' })
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .withMetadata({ density: 96 })
    .toBuffer();
}

// Extracts a usable file extension from a Storage public URL for ExcelJS's
// addImage, which needs an explicit extension rather than inferring it.
function inferImageExtension(url) {
  const clean = url.split('?')[0];
  const ext = clean.split('.').pop()?.toLowerCase();
  if (ext === 'jpg') return 'jpeg';
  return ['png', 'jpeg', 'gif'].includes(ext) ? ext : 'png';
}

// ── Signature sizing — width based on the printed name ──────────────────
// There's no font-rendering engine available server-side (adding one, e.g.
// node-canvas, means native bindings — the same class of problem already
// hit with SVG support in Sharp on Vercel's runtime, noted above), so the
// name's rendered width is approximated from character count rather than
// measured exactly. ~6.3px/char is a calibrated average for Arial Narrow
// Bold at 11pt — real text isn't monospaced, so this is a reasonable
// stand-in, not pixel-perfect.
const EMU_PER_PX = 9525; // standard OOXML conversion at 96 DPI
const COL_WIDTH_PX_PER_UNIT = 7; // standard Excel column-width-unit → px approximation
const AVG_CHAR_WIDTH_PX = 6.3;
const MIN_SIGNATURE_WIDTH_PX = 70;

function estimateNameWidthPx(name) {
  return Math.max(MIN_SIGNATURE_WIDTH_PX, (name ?? '').length * AVG_CHAR_WIDTH_PX);
}

// Converts a target width in px (measured from the left edge of startCol)
// into a {nativeCol, nativeColOff} anchor, walking across however many of
// the following columns' actual configured widths it needs to cross —
// reads real column widths off the worksheet rather than assuming them, so
// it stays correct if those ever change.
function pxToColAnchor(ws, startCol, widthPx) {
  let col = startCol;
  let remaining = widthPx;
  while (true) {
    const colWidthPx = (ws.getColumn(col + 1).width ?? 8.43) * COL_WIDTH_PX_PER_UNIT;
    if (remaining <= colWidthPx || col > 50) {
      return { nativeCol: col, nativeColOff: Math.round(remaining * EMU_PER_PX) };
    }
    remaining -= colWidthPx;
    col += 1;
  }
}

async function loadImageIds(workbook, signatories = []) {
  const ids = { signatureByPersonId: new Map() };

  if (fs.existsSync(LOGO_LEFT)) {
    const buf = await circularPng(LOGO_LEFT);
    ids.logoLeft = workbook.addImage({ buffer: buf, extension: 'png' });
  }
  if (fs.existsSync(LOGO_RIGHT)) {
    const buf = await circularPng(LOGO_RIGHT);
    ids.logoRight = workbook.addImage({ buffer: buf, extension: 'png' });
  }

  // Each signatory's signature image lives in Supabase Storage now (admin
  // uploaded or hand-drawn) rather than a bundled static file, so it has to
  // be fetched rather than read off disk. One fetch per distinct person per
  // workbook build, not per sheet. A bad/unreachable URL shouldn't fail the
  // whole export — same graceful-skip behavior the static logos already get
  // from the fs.existsSync checks above.
  for (const sig of signatories) {
    if (!sig.signature_url) continue;
    try {
      const res = await fetch(sig.signature_url);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      const imageId = workbook.addImage({ buffer: buf, extension: inferImageExtension(sig.signature_url) });
      ids.signatureByPersonId.set(sig.id, imageId);
    } catch (err) {
      console.error(`[loadImageIds] failed to fetch signature for ${sig.name}:`, err.message);
    }
  }

  return ids;
}

// ── Teacher-only summary block — written where Section/Venue sheets show a
// single course table (columns D-G). Mirrors the real campus "Individual
// Teaching Load" form: a stats strip, then three small tables (teaching
// units, subjects, other tasks).
function writeTeacherSummaryBlock(ws, startRow, entries, courseRows, otherTasks) {
  const LBL_FONT     = { name: FONT, size: 10 };
  const VAL_FONT     = { name: FONT, bold: true, size: 10 };
  const HEAD_TXT     = { name: FONT, bold: true, size: 10, underline: true };
  const TBL_HDR_FONT = { name: FONT, bold: true, size: 10 };
  const TBL_HDR_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRAY_TABLE } };
  const CENTER = { horizontal: 'center', vertical: 'middle' };
  const LEFT   = { horizontal: 'left', vertical: 'middle' };
  const RIGHT  = { horizontal: 'right', vertical: 'middle' };

  const COL_TU_CREDIT = COL_COURSE_CODE + 1; // E
  const COL_TU_SECS   = COL_COURSE_CODE + 2; // F

  // Grouped by subject_code, not subjects.id — the same course can exist as
  // multiple distinct `subjects` rows (one per curriculum
  // version/program/year level sharing the same code, e.g. a GE subject
  // like USELF 133 offered to several programs), which would otherwise
  // split one course into several rows here instead of merging it into
  // one, same as the real printed form shows it.
  const bySubject = new Map();
  for (const entry of entries ?? []) {
    const subj = entry.subjects ?? {};
    const code = (subj.subject_code ?? '').trim();
    if (!code) continue;
    if (!bySubject.has(code)) bySubject.set(code, { subject: subj, sectionIds: new Set() });
    const sec = entry.sections ?? {};
    if (sec.id) bySubject.get(code).sectionIds.add(sec.id);
  }
  const subjectRows = [...bySubject.values()].sort((a, b) =>
    (a.subject.subject_code ?? '').localeCompare(b.subject.subject_code ?? '')
  );

  let teachingUnitsTotal = 0;
  for (const { subject, sectionIds } of subjectRows) {
    const sections = sectionIds.size;
    const credit = Number(subject.credit_units ?? 0);
    teachingUnitsTotal += credit * sections;
  }

  // Lecture/Laboratory hours — actual scheduled clock-hours, split by each
  // entry's own session_type. NOT lec_units/lab_units × section count:
  // curriculum-configured units can diverge from the real scheduled block
  // length (e.g. BSIT's split lec/lab pattern hardcodes 2h/3h regardless of
  // the subject's configured units), so that would silently misreport this
  // stat against what the grid above actually shows.
  let lectureHours = 0, labHours = 0;
  for (const entry of entries ?? []) {
    const mins = timeToMinutes(entry.end_time) - timeToMinutes(entry.start_time);
    if (mins <= 0) continue;
    const hrs = mins / 60;
    if (entry.session_type === 'lab') labHours += hrs;
    else lectureHours += hrs;
  }
  const fmtHrs = (h) => Number.isInteger(h) ? h : Number(h.toFixed(1));

  const otherTaskHours = (otherTasks ?? []).reduce((sum, t) => sum + Number(t.hours_per_week ?? 0), 0);
  const grandTotal = lectureHours + labHours + otherTaskHours;

  let r = startRow;

  // ── Stats strip ──
  const stat = (label, value, bold = false) => {
    ws.getRow(r).height = 13;
    ws.mergeCells(r, COL_COURSE_CODE, r, COL_COURSE_TITLE + 1);
    const lbl = ws.getCell(r, COL_COURSE_CODE);
    lbl.value = label; lbl.font = bold ? VAL_FONT : LBL_FONT; lbl.alignment = LEFT;
    const val = ws.getCell(r, COL_COURSE_UNITS);
    val.value = value; val.font = VAL_FONT; val.alignment = CENTER;
    if (bold) {
      lbl.border = { top: { style: 'thin' } };
      val.border = { top: { style: 'thin' } };
    }
    r++;
  };
  stat('No. of Lecture Hours', fmtHrs(lectureHours));
  stat('No. of Laboratory Hours', fmtHrs(labHours));
  stat('Other Task(s)', fmtHrs(otherTaskHours));
  stat('', fmtHrs(grandTotal), true);
  // Counts distinct TITLES, not distinct course codes — a GE subject offered
  // under different codes per program (e.g. USELF 133 / SOCSCI 113A, both
  // "Understanding the Self") is one actual preparation for the teacher, not
  // two, since it's the same lesson content either way.
  const distinctPrepTitles = new Set(
    subjectRows.map(({ subject }) => (subject.title ?? '').trim().toLowerCase())
  );
  stat('No. of Preparation(s)', distinctPrepTitles.size);
  r++; // spacer

  // ── SUMMARY OF TEACHING UNITS ──
  ws.getRow(r).height = 14;
  ws.mergeCells(r, COL_COURSE_CODE, r, COL_COURSE_UNITS);
  const tuHead = ws.getCell(r, COL_COURSE_CODE);
  tuHead.value = 'SUMMARY OF TEACHING UNITS'; tuHead.font = HEAD_TXT; tuHead.alignment = CENTER;
  r++;

  ws.getRow(r).height = 14;
  const tuCols = [
    { col: COL_COURSE_CODE, label: 'Course Code' },
    { col: COL_TU_CREDIT,   label: 'Credit Units' },
    { col: COL_TU_SECS,     label: 'No. of Section(s)' },
    { col: COL_COURSE_UNITS, label: 'Total Units' },
  ];
  for (const { col, label } of tuCols) {
    const c = ws.getCell(r, col);
    c.value = label; c.font = TBL_HDR_FONT; c.fill = TBL_HDR_FILL; c.alignment = CENTER;
    applyBorderAll(c);
  }
  r++;

  for (const { subject, sectionIds } of subjectRows) {
    const sections = sectionIds.size;
    const credit = Number(subject.credit_units ?? 0);
    const total = credit * sections;
    ws.getRow(r).height = 13;
    const cCode = ws.getCell(r, COL_COURSE_CODE);
    cCode.value = subject.subject_code; cCode.font = LBL_FONT; cCode.alignment = CENTER; applyBorderAll(cCode);
    const cCredit = ws.getCell(r, COL_TU_CREDIT);
    cCredit.value = credit; cCredit.font = LBL_FONT; cCredit.alignment = CENTER; applyBorderAll(cCredit);
    const cSec = ws.getCell(r, COL_TU_SECS);
    cSec.value = sections; cSec.font = LBL_FONT; cSec.alignment = CENTER; applyBorderAll(cSec);
    const cTot = ws.getCell(r, COL_COURSE_UNITS);
    cTot.value = total; cTot.font = LBL_FONT; cTot.alignment = CENTER; applyBorderAll(cTot);
    r++;
  }
  ws.getRow(r).height = 13;
  ws.mergeCells(r, COL_COURSE_CODE, r, COL_TU_SECS);
  const tuTotLbl = ws.getCell(r, COL_COURSE_CODE);
  tuTotLbl.value = 'Total'; tuTotLbl.font = VAL_FONT; tuTotLbl.alignment = RIGHT; applyBorderAll(tuTotLbl);
  const tuTotVal = ws.getCell(r, COL_COURSE_UNITS);
  tuTotVal.value = teachingUnitsTotal; tuTotVal.font = VAL_FONT; tuTotVal.alignment = CENTER; applyBorderAll(tuTotVal);
  r += 2; // spacer

  // ── SUBJECTS ──
  ws.getRow(r).height = 14;
  ws.mergeCells(r, COL_COURSE_CODE, r, COL_COURSE_UNITS);
  const subjHead = ws.getCell(r, COL_COURSE_CODE);
  subjHead.value = 'SUBJECTS'; subjHead.font = HEAD_TXT; subjHead.alignment = CENTER;
  r++;

  ws.getRow(r).height = 14;
  const sCode = ws.getCell(r, COL_COURSE_CODE);
  sCode.value = 'Course Code'; sCode.font = TBL_HDR_FONT; sCode.fill = TBL_HDR_FILL; sCode.alignment = CENTER; applyBorderAll(sCode);
  ws.mergeCells(r, COL_COURSE_TITLE, r, COL_COURSE_TITLE + 1);
  const sTitle = ws.getCell(r, COL_COURSE_TITLE);
  sTitle.value = 'Course Title'; sTitle.font = TBL_HDR_FONT; sTitle.fill = TBL_HDR_FILL; sTitle.alignment = CENTER; applyBorderAll(sTitle);
  applyBorderAll(ws.getCell(r, COL_COURSE_TITLE + 1));
  const sUnits = ws.getCell(r, COL_COURSE_UNITS);
  sUnits.value = 'Lec / (Lab) Units'; sUnits.font = TBL_HDR_FONT; sUnits.fill = TBL_HDR_FILL; sUnits.alignment = CENTER; applyBorderAll(sUnits);
  r++;

  // courseRows arrives pre-sorted title-first (see buildTeacherScheduleWorkbook)
  // specifically so matching titles end up adjacent here — a GE subject
  // offered under different codes per program (e.g. USELF 133 / SOCSCI 113A,
  // both "Understanding the Self") shares ONE title cell spanning every code
  // row it covers, instead of repeating the same text once per code.
  const rows = courseRows ?? [];
  for (let idx = 0; idx < rows.length; ) {
    let span = 1;
    while (idx + span < rows.length && (rows[idx + span].title ?? '') === (rows[idx].title ?? '')) span++;
    const rowStart = r;

    for (let k = 0; k < span; k++) {
      const cr = rows[idx + k];
      ws.getRow(r).height = 14;
      const cCode = ws.getCell(r, COL_COURSE_CODE);
      cCode.value = cr.subject_code; cCode.font = LBL_FONT;
      cCode.alignment = CENTER; applyBorderAll(cCode);

      // Border applied to every covered cell, not just the eventual merge
      // master — same WPS-Office-safe convention applyFontToMergedRange
      // documents above, extended here to a vertical range too.
      applyBorderAll(ws.getCell(r, COL_COURSE_TITLE));
      applyBorderAll(ws.getCell(r, COL_COURSE_TITLE + 1));

      const cUnits = ws.getCell(r, COL_COURSE_UNITS);
      cUnits.value = formatUnitsDisplay(cr); cUnits.font = LBL_FONT; cUnits.alignment = CENTER; applyBorderAll(cUnits);
      r++;
    }

    const rowEnd = r - 1;
    ws.mergeCells(rowStart, COL_COURSE_TITLE, rowEnd, COL_COURSE_TITLE + 1);
    const titleFont = LBL_FONT;
    const titleAlign = { horizontal: 'center', vertical: 'middle', wrapText: true };
    for (let rr = rowStart; rr <= rowEnd; rr++) {
      const cell = ws.getCell(rr, COL_COURSE_TITLE);
      cell.font = titleFont; cell.alignment = titleAlign;
      if (rr === rowStart) cell.value = rows[idx].title;
    }

    idx += span;
  }
  r++; // spacer

  // ── OTHER TASKS ──
  ws.getRow(r).height = 14;
  ws.mergeCells(r, COL_COURSE_CODE, r, COL_COURSE_UNITS);
  const otHead = ws.getCell(r, COL_COURSE_CODE);
  otHead.value = 'OTHER TASKS'; otHead.font = HEAD_TXT; otHead.alignment = CENTER;
  r++;

  ws.getRow(r).height = 14;
  ws.mergeCells(r, COL_COURSE_CODE, r, COL_TU_SECS);
  const otTaskHdr = ws.getCell(r, COL_COURSE_CODE);
  otTaskHdr.value = 'Tasks'; otTaskHdr.font = TBL_HDR_FONT; otTaskHdr.fill = TBL_HDR_FILL; otTaskHdr.alignment = CENTER; applyBorderAll(otTaskHdr);
  applyBorderAll(ws.getCell(r, COL_TU_CREDIT));
  applyBorderAll(ws.getCell(r, COL_TU_SECS));
  const otHrsHdr = ws.getCell(r, COL_COURSE_UNITS);
  otHrsHdr.value = 'Total Hrs'; otHrsHdr.font = TBL_HDR_FONT; otHrsHdr.fill = TBL_HDR_FILL; otHrsHdr.alignment = CENTER; applyBorderAll(otHrsHdr);
  r++;

  if (!otherTasks || otherTasks.length === 0) {
    ws.getRow(r).height = 13;
    ws.mergeCells(r, COL_COURSE_CODE, r, COL_COURSE_UNITS);
    const none = ws.getCell(r, COL_COURSE_CODE);
    none.value = 'None'; none.font = { name: FONT, italic: true, size: 10, color: { argb: 'FF888888' } }; none.alignment = CENTER;
    applyBorderAll(none);
    r++;
  } else {
    for (const t of otherTasks) {
      ws.getRow(r).height = 13;
      ws.mergeCells(r, COL_COURSE_CODE, r, COL_TU_SECS);
      const name = ws.getCell(r, COL_COURSE_CODE);
      name.value = t.task_name; name.font = LBL_FONT; name.alignment = LEFT; applyBorderAll(name);
      applyBorderAll(ws.getCell(r, COL_TU_CREDIT));
      applyBorderAll(ws.getCell(r, COL_TU_SECS));
      const hrs = ws.getCell(r, COL_COURSE_UNITS);
      hrs.value = Number(t.hours_per_week ?? 0); hrs.font = LBL_FONT; hrs.alignment = CENTER; applyBorderAll(hrs);
      r++;
    }
    ws.getRow(r).height = 13;
    ws.mergeCells(r, COL_COURSE_CODE, r, COL_TU_SECS);
    const totLbl = ws.getCell(r, COL_COURSE_CODE);
    totLbl.value = 'Total'; totLbl.font = VAL_FONT; totLbl.alignment = RIGHT; applyBorderAll(totLbl);
    applyBorderAll(ws.getCell(r, COL_TU_CREDIT));
    applyBorderAll(ws.getCell(r, COL_TU_SECS));
    const totVal = ws.getCell(r, COL_COURSE_UNITS);
    totVal.value = otherTaskHours; totVal.font = VAL_FONT; totVal.alignment = CENTER; applyBorderAll(totVal);
    r++;
  }
}

// ── Sheet builder ─────────────────────────────────────────────

function buildSheet(
  workbook, imageIds, sheetName,
  info1, info2, entries, courseRows, term, signatories,
  info1Label = 'College', info2Label = 'Section',
  slotCount = DEFAULT_SLOT_COUNT,
  timeSlots = buildTimeSlots(slotCount),
  base = DEFAULT_BASE_MINUTES,
  gridHourlyView = false,
  teacherExtras = null,
  docTitle = null
) {
  const ws = workbook.addWorksheet(sheetName, {
    pageSetup: {
      paperSize: 14, // Executive — matches the real campus file
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.34, right: 0.2, top: 0.31, bottom: 0.2, header: 0.2, footer: 0.2 },
    },
  });

  // Dynamic row positions that depend on how many slots we're rendering.
  // Teacher sheets get one extra "No. of Hours" row right under the grid
  // (teacherExtras is null for Section/Venue, so footerBase === slotsEnd
  // and nothing here shifts for them). Two blank rows between the grid and
  // the signature/course-table footer — matches the real file's spacing.
  const slotsEnd   = R.SLOTS_START + slotCount - 1;
  const hoursRow   = teacherExtras ? slotsEnd + 1 : null;
  const footerBase = hoursRow ?? slotsEnd;
  const blank4Row  = footerBase + 1;
  const blank5Row  = footerBase + 2;
  const sigStart   = footerBase + 3;

  // Column widths — A=Time, B-G=Days, matching the real file's proportions
  ws.getColumn(1).width = 14;
  for (let c = 2; c <= 7; c++) ws.getColumn(c).width = 17;

  // ── Header rows 1-5 — full-width merge per line, logos floated over it ──
  for (let r = R.HEADER_START; r <= R.HEADER_END; r++) ws.getRow(r).height = 16;

  const HEADER_ALIGN = { horizontal: 'center', vertical: 'middle' };
  const HEADER_LINES = [
    { text: 'Republic of the Philippines', bold: false },
    { text: 'Commission on Higher Education', bold: false },
    { text: 'PAMPANGA STATE UNIVERSITY', bold: true },
    { text: 'STO. TOMAS CAMPUS', bold: true },
    { text: 'Moras dela Paz, Sto. Tomas, Pampanga 2020', bold: false },
  ];
  HEADER_LINES.forEach((line, i) => {
    const r = R.HEADER_START + i;
    ws.mergeCells(`A${r}:G${r}`);
    const font = { name: FONT, size: 12, bold: line.bold, underline: false, color: { argb: TEXT_DARK } };
    applyFontToMergedRange(ws, r, 1, 7, font, HEADER_ALIGN);
    ws.getCell(r, 1).value = line.text;
  });

  // Logos sit in column B (left) and column F (right) — confirmed against
  // the real file's own raw image anchors (nativeCol:1 and nativeCol:5) —
  // not the outer edge columns A/G. A fixed pixel size (not a fraction of
  // the column's width) is what keeps the logo a true circle instead of a
  // stretched oval, since a column's rendered width doesn't reliably match
  // its rendered height across viewers (Excel vs WPS Office vs LibreOffice).
  // The 5-row height (~107px) is the tighter dimension than column B/F's
  // width (~124px), so it caps how big a square logo can go while still
  // fully fitting — sized and centered against that.
  const LOGO_PX  = 95;
  const V_OFF    = 55600;  // centers a 95px logo within the ~107px-tall 5-row band
  const H_OFF    = 138000; // centers a 95px logo within column B/F's ~124px width
  if (imageIds.logoLeft != null) {
    ws.addImage(imageIds.logoLeft, {
      tl: { nativeCol: 1, nativeColOff: H_OFF, nativeRow: R.HEADER_START - 1, nativeRowOff: V_OFF },
      ext: { width: LOGO_PX, height: LOGO_PX },
      editAs: 'oneCell',
    });
  }
  if (imageIds.logoRight != null) {
    ws.addImage(imageIds.logoRight, {
      tl: { nativeCol: 5, nativeColOff: H_OFF, nativeRow: R.HEADER_START - 1, nativeRowOff: V_OFF },
      ext: { width: LOGO_PX, height: LOGO_PX },
      editAs: 'oneCell',
    });
  }

  // ── Title rows 7-8 ────────────────────────────────────────
  // Rows 6-12 (blanks included) all share one row height — the real file
  // spaces this whole block evenly rather than squeezing the blank rows
  // down to a few points the way the earlier version did.
  const TITLE_BLOCK_HEIGHT = 16;
  for (let r = R.BLANK1; r <= R.BLANK3; r++) ws.getRow(r).height = TITLE_BLOCK_HEIGHT;

  ws.mergeCells(`A${R.TITLE}:G${R.TITLE}`);
  const titleFont = { name: FONT, bold: true, size: 12, underline: false, color: { argb: TEXT_DARK } };
  applyFontToMergedRange(ws, R.TITLE, 1, 7, titleFont, HEADER_ALIGN);
  ws.getCell(R.TITLE, 1).value = teacherExtras ? 'INDIVIDUAL TEACHING LOAD' : (docTitle ?? 'CLASS PROGRAM');

  const termLabel = term?.is_summer ? 'Summer Term' : `${SEMESTER_LABEL[term?.semester] ?? 'First'} Semester`;
  ws.mergeCells(`A${R.SUBTITLE}:G${R.SUBTITLE}`);
  applyFontToMergedRange(ws, R.SUBTITLE, 1, 7, titleFont, HEADER_ALIGN);
  ws.getCell(R.SUBTITLE, 1).value = `${termLabel}, A.Y. ${term?.school_year ?? ''}`;

  // ── Info rows 10-11 ───────────────────────────────────────
  const infoLblFont = { name: FONT, size: 11, underline: false, color: { argb: TEXT_DARK } };
  // College's value is underlined in the real file — Section's isn't. Kept
  // exactly as-is, not "cleaned up" — it's a deliberate distinction there.
  const infoValFont = { name: FONT, bold: true, size: 11, underline: true, color: { argb: TEXT_DARK } };
  const infoValFontPlain = { name: FONT, size: 11, underline: false, color: { argb: TEXT_DARK } };
  const infoValFontBold  = { name: FONT, bold: true, size: 11, underline: false, color: { argb: TEXT_DARK } };

  if (teacherExtras) {
    // Teacher sheets replace College/Teacher with a 2x2 details strip —
    // Name/Designation on row 10, Position/Appointment Status on row 11 —
    // same two rows, just split left/right instead of one full-width pair.
    const td = teacherExtras.details ?? {};
    const pairs = [
      ['Name:', info2, 'Designation:', td.designation || '', infoValFontBold],
      ['Position:', td.position || '', 'Appointment Status:', td.appointment_status || '', infoValFontPlain],
    ];
    const rows = [R.INFO1, R.INFO2];
    pairs.forEach(([lLbl, lVal, rLbl, rVal, leftValFont], i) => {
      const row = rows[i];
      const lLblCell = ws.getCell(row, 1);
      lLblCell.value = lLbl; lLblCell.font = infoLblFont;
      ws.mergeCells(row, 2, row, 4);
      applyFontToMergedRange(ws, row, 2, 4, leftValFont);
      ws.getCell(row, 2).value = lVal;

      const rLblCell = ws.getCell(row, 5);
      rLblCell.value = rLbl; rLblCell.font = infoLblFont;
      ws.mergeCells(row, 6, row, 7);
      applyFontToMergedRange(ws, row, 6, 7, infoValFontPlain);
      ws.getCell(row, 6).value = rVal;
    });
  } else {
    ws.getCell(R.INFO1, 1).font = infoLblFont;
    ws.getCell(R.INFO1, 1).value = info1Label; // no colon — matches the real file's "College" line
    ws.mergeCells(`B${R.INFO1}:G${R.INFO1}`);
    applyFontToMergedRange(ws, R.INFO1, 2, 7, infoValFont);
    ws.getCell(R.INFO1, 2).value = info1;

    ws.getCell(R.INFO2, 1).font = infoLblFont;
    ws.getCell(R.INFO2, 1).value = `${info2Label}:`;
    ws.mergeCells(`B${R.INFO2}:G${R.INFO2}`);
    applyFontToMergedRange(ws, R.INFO2, 2, 7, infoValFontPlain);
    ws.getCell(R.INFO2, 2).value = info2;
  }

  // ── Grid header rows 13-14 — "Day" banner + day names, both gray ──────
  ws.getRow(R.GRID_HEAD1).height = 15;
  ws.getRow(R.GRID_HEAD2).height = 14;
  const HEAD_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRAY_HEADER } };
  const HEAD_FONT  = { name: FONT, bold: true, size: 11, underline: false, color: { argb: TEXT_DARK } };
  // Day names (Monday-Saturday) aren't bold in the real file — only the
  // "Time"/"Day" banner row above them is.
  const DAY_NAME_FONT = { name: FONT, bold: false, size: 11, underline: false, color: { argb: TEXT_DARK } };
  const HEAD_ALIGN = { horizontal: 'center', vertical: 'middle' };

  // "Time" spans both header rows as one vertically-merged cell — it isn't
  // repeated per row the way "Day"/day-names legitimately are.
  ws.mergeCells(`A${R.GRID_HEAD1}:A${R.GRID_HEAD2}`);
  for (const r of [R.GRID_HEAD1, R.GRID_HEAD2]) {
    const cell = ws.getCell(r, 1);
    cell.font = HEAD_FONT;
    cell.fill = HEAD_FILL;
    cell.alignment = HEAD_ALIGN;
    applyBorderAll(cell);
  }
  ws.getCell(R.GRID_HEAD1, 1).value = 'Time';

  ws.mergeCells(`B${R.GRID_HEAD1}:G${R.GRID_HEAD1}`);
  for (let c = 2; c <= 7; c++) {
    const cell = ws.getCell(R.GRID_HEAD1, c);
    cell.font = HEAD_FONT;
    cell.fill = HEAD_FILL;
    cell.alignment = HEAD_ALIGN;
    applyBorderAll(cell);
  }
  ws.getCell(R.GRID_HEAD1, 2).value = 'Day';

  DAYS.forEach((day, i) => {
    const cell = ws.getCell(R.GRID_HEAD2, COL_DAY_START + i);
    cell.value = day; cell.font = DAY_NAME_FONT; cell.fill = HEAD_FILL; cell.alignment = HEAD_ALIGN;
    applyBorderAll(cell);
  });

  // ── Time slot rows (background + time label) ──────────────
  const SLOT_H = 15; // matches the real file's default row height for grid rows

  const occupied      = computeOccupancy(entries, slotCount, base);
  // Breaks have to feed this SAME pre-render occupancy snapshot, not just
  // the later placement pass — otherwise the hourly-merge pass below could
  // already fuse a break's own two rows into one merged cell before the
  // "Place breaks" pass (further down) ever gets to write into them. See
  // this file's own plan notes / computeBreakOccupancy's comment.
  const breakOccupied = computeBreakOccupancy(teacherExtras?.breaks, slotCount, base);

  // Same merge rule as htmlBuilder.js's sheetHtml (see its own comment):
  // ruler always merges an hour-pair; a day column merges only if BOTH
  // halves are unoccupied (by a class OR a break). Trailing/leading orphans
  // (i+1 out of range, or slot i's own start isn't on the hour) simply
  // never get set, falling through to the normal single-row branch below.
  const rulerMergeStart = Array(slotCount).fill(false);
  const dayMergeStart   = {};
  for (let d = 1; d <= 6; d++) dayMergeStart[d] = Array(slotCount).fill(false);

  if (gridHourlyView) {
    for (let i = 0; i < slotCount; i++) {
      const isHourSlot = Number(timeSlots[i].split(':')[1]) === 0;
      if (!isHourSlot || i + 1 >= slotCount) continue;
      rulerMergeStart[i] = true;
      for (let d = 1; d <= 6; d++) {
        if (!occupied[d][i] && !occupied[d][i + 1] && !breakOccupied[d][i] && !breakOccupied[d][i + 1]) {
          dayMergeStart[d][i] = true;
        }
      }
    }
  }

  for (let i = 0; i < slotCount; i++) {
    const row = R.SLOTS_START + i;
    ws.getRow(row).height = SLOT_H;

    const timeAbsorbed = gridHourlyView && i > 0 && rulerMergeStart[i - 1];
    if (!timeAbsorbed) {
      if (rulerMergeStart[i]) {
        ws.mergeCells(row, COL_TIME, row + 1, COL_TIME);
        // Style every covered cell, not just the master — see
        // applyFontToMergedRange's own comment on why (WPS Office can
        // render a covered cell's own stale style).
        for (const r of [row, row + 1]) {
          const c = ws.getCell(r, COL_TIME);
          c.font = { name: FONT, size: 11 };
          c.alignment = { horizontal: 'left', vertical: 'middle' };
          applyBorderAll(c, 'hair');
        }
        ws.getCell(row, COL_TIME).value = formatSlotLabel(timeSlots[i], 60);
      } else {
        const tc = ws.getCell(row, COL_TIME);
        tc.value = formatSlotLabel(timeSlots[i]);
        tc.font  = { name: FONT, size: 11 };
        tc.alignment = { horizontal: 'left', vertical: 'middle' };
        applyBorderAll(tc, 'hair');
      }
    }

    for (let d = 1; d <= 6; d++) {
      const col = COL_DAY_START + d - 1;
      const dayAbsorbed = gridHourlyView && i > 0 && dayMergeStart[d][i - 1];
      if (dayAbsorbed) continue;

      if (dayMergeStart[d][i]) {
        ws.mergeCells(row, col, row + 1, col);
        for (const r of [row, row + 1]) {
          const c = ws.getCell(r, col);
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
          applyBorderAll(c, 'hair');
        }
      } else {
        const cell = ws.getCell(row, col);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
        applyBorderAll(cell, 'hair');
      }
    }
  }

  // ── Place entries — subject/teacher/room each get their OWN row within
  // the block (no wrapped multi-line single cell), same as the real file.
  // A 1-hour block (2 rows) shows subject+teacher only; room only appears
  // if the block is tall enough (3+ rows) to fit a third line.
  const usedCells = new Set();

  for (const entry of entries) {
    const day = Number(entry.day_of_week);
    if (day < 1 || day > 6) continue;

    const startMin  = timeToMinutes(entry.start_time);
    const endMin    = timeToMinutes(entry.end_time);
    if (startMin < base) continue;

    const startSlot = Math.round((startMin - base) / 30);
    const endSlot   = Math.round((endMin   - base) / 30);
    const spanSlots = endSlot - startSlot;
    if (spanSlots <= 0 || startSlot >= slotCount) continue;

    const col      = COL_DAY_START + day - 1;
    const rowStart = R.SLOTS_START + startSlot;
    const rowEnd   = R.SLOTS_START + Math.min(endSlot, slotCount) - 1;

    // Skip if any slot already taken
    let occupied = false;
    for (let r = rowStart; r <= rowEnd; r++) {
      if (usedCells.has(`${r},${col}`)) { occupied = true; break; }
    }
    if (occupied) continue;
    for (let r = rowStart; r <= rowEnd; r++) usedCells.add(`${r},${col}`);

    const subject = entry.subjects ?? {};
    const teacher = entry.teachers ?? null;
    const venue   = entry.venues   ?? {};
    const section = entry.sections ?? {};

    const colorHex  = subject.color_hex ?? '#3b82f6';
    const textArgb  = TEXT_DARK; // always dark text, even on dark fills — matches the real file
    const fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexArgb(colorHex) } };

    let line1 = subject.subject_code ?? '';
    let line2 = '', line3 = '';

    if (entry._type === 'teacher') {
      line2 = section.section_code ?? '';
      line3 = venue.name ?? '';
    } else if (entry._type === 'venue') {
      line2 = section.section_code ?? '';
      line3 = teacher ? teacherInitials(teacher) : '';
    } else {
      line2 = teacher ? teacherInitials(teacher) : '';
      line3 = venue.name ?? '';
    }

    const lines = [line1, line2, line3].filter(Boolean);

    for (let r = rowStart; r <= rowEnd; r++) {
      const cell    = ws.getCell(r, col);
      const lineIdx = r - rowStart;

      cell.fill = fill;
      cell.value = lines[lineIdx] ?? '';
      cell.font  = {
        name: FONT, size: 10, bold: lineIdx === 0,
        color: { argb: textArgb },
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };

      // Solid black thin border on all 4 sides every row.
      // Adjacent cells share borders — internal separators show as single black lines.
      cell.border = {
        top:    { style: 'thin', color: { argb: 'FF000000' } },
        bottom: { style: 'thin', color: { argb: 'FF000000' } },
        left:   { style: 'thin', color: { argb: 'FF000000' } },
        right:  { style: 'thin', color: { argb: 'FF000000' } },
      };
    }
  }

  // ── Place breaks (teacher sheets only) — same start/end/slot math as a
  // real entry above, but run AFTER it so `usedCells` already reflects
  // every class: a break never hides or displaces a real class, it only
  // ever fills a cell nothing else claimed (mirrors the on-screen grid's
  // own z-index precedence, where a class block always paints over a break
  // block). Muted diagonal-hatch fill instead of a subject's solid
  // color_hex, so it reads as "not a real class" at a glance.
  const BREAK_FILL = {
    type: 'pattern', pattern: 'lightUp',
    fgColor: { argb: 'FF94A3B8' }, bgColor: { argb: 'FFE2E8F0' },
  };
  for (const brk of teacherExtras?.breaks ?? []) {
    const day = Number(brk.day_of_week);
    if (day < 1 || day > 6) continue;

    const startMin = timeToMinutes(brk.start_time);
    const endMin   = timeToMinutes(brk.end_time);
    if (startMin < base) continue;

    const startSlot = Math.round((startMin - base) / 30);
    const endSlot   = Math.round((endMin   - base) / 30);
    const spanSlots = endSlot - startSlot;
    if (spanSlots <= 0 || startSlot >= slotCount) continue;

    const col      = COL_DAY_START + day - 1;
    const rowStart = R.SLOTS_START + startSlot;
    const rowEnd   = R.SLOTS_START + Math.min(endSlot, slotCount) - 1;

    let claimed = false;
    for (let r = rowStart; r <= rowEnd; r++) {
      if (usedCells.has(`${r},${col}`)) { claimed = true; break; }
    }
    if (claimed) continue;
    for (let r = rowStart; r <= rowEnd; r++) usedCells.add(`${r},${col}`);

    // A real Excel merge (not one row per slot the way a 3-line class block
    // works) so "Break Time" sits vertically centered across however many
    // rows the break spans — odd or even — instead of only ever printing on
    // the span's first row. Safe to merge unconditionally here: the
    // hourly-merge pass above already excluded every one of these cells via
    // breakOccupied, so none of them can already belong to another merge.
    if (rowEnd > rowStart) ws.mergeCells(rowStart, col, rowEnd, col);
    const font      = { name: FONT, size: 9, bold: true, italic: true, color: { argb: TEXT_DARK } };
    const alignment = { horizontal: 'center', vertical: 'middle' };
    const border    = {
      top:    { style: 'thin', color: { argb: 'FF000000' } },
      bottom: { style: 'thin', color: { argb: 'FF000000' } },
      left:   { style: 'thin', color: { argb: 'FF000000' } },
      right:  { style: 'thin', color: { argb: 'FF000000' } },
    };
    // Styled on every covered row, not just the master — WPS Office has
    // been observed picking up stray formatting from cells under a merge
    // (see applyFontToMergedRange's own comment above).
    for (let r = rowStart; r <= rowEnd; r++) {
      const cell = ws.getCell(r, col);
      cell.fill = BREAK_FILL;
      cell.font = font;
      cell.alignment = alignment;
      cell.border = border;
    }
    ws.getCell(rowStart, col).value = 'Break Time';
  }

  // ── "No. of Hours" footer row (teacher sheets only) — one total per
  // day, under the last time-slot row, matching the real campus form.
  if (teacherExtras) {
    const dayTotalsMin = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const entry of entries ?? []) {
      const day = Number(entry.day_of_week);
      if (day < 1 || day > 6) continue;
      const mins = timeToMinutes(entry.end_time) - timeToMinutes(entry.start_time);
      if (mins > 0) dayTotalsMin[day] += mins;
    }

    ws.getRow(hoursRow).height = SLOT_H;
    const lblCell = ws.getCell(hoursRow, COL_TIME);
    lblCell.value = 'No. of Hours';
    lblCell.font  = { name: FONT, bold: true, size: 10 };
    lblCell.alignment = { horizontal: 'left', vertical: 'middle' };
    applyBorderAll(lblCell, 'hair');

    for (let d = 1; d <= 6; d++) {
      const col  = COL_DAY_START + d - 1;
      const cell = ws.getCell(hoursRow, col);
      const hrs  = dayTotalsMin[d] / 60;
      cell.value = hrs > 0 ? hrs : '';
      cell.font  = { name: FONT, bold: true, size: 10 };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
      applyBorderAll(cell, 'hair');
    }
  }

  // ── Blank rows after grid — two of them, matching the real file. Full
  // row height (not a thin 5pt sliver) so they read as actual spacing.
  ws.getRow(blank4Row).height = SLOT_H;
  ws.getRow(blank5Row).height = SLOT_H;

  // ── Signature blocks (column A — overflows naturally into the empty
  // B-C columns, since the course table only occupies D-G) ───────────
  let sigRow = sigStart;

  for (const sig of signatories) {
    const labelRow = sigRow;
    // 11pt Arial Narrow needs more than 13pt of row height to render without
    // clipping — at 13 (and with no explicit vertical alignment, so Excel
    // defaults to bottom), capital letters' tops and accent marks were
    // getting cut off against the row's upper edge. 15 gives real clearance;
    // vertical:'middle' makes the centering intentional instead of
    // depending on whatever Excel's default happens to be.
    ws.getRow(sigRow).height = 15;
    const lblCell = ws.getCell(sigRow, 1);
    lblCell.value = sig.label;
    lblCell.font  = { name: FONT, size: 11 };
    lblCell.alignment = { vertical: 'middle' };
    sigRow++;

    const signature = imageIds.signatureByPersonId.get(sig.id);
    if (signature != null) {
      // One row for the signature image, not two — matches the real file's
      // "Prepared by:" / signature / name / title being 4 consecutive rows.
      ws.getRow(sigRow).height = 28;

      // Height still fills the label row + this spacer row exactly (a
      // tl/br cell-range anchor). Width is sized to roughly match the
      // printed name below it rather than a fixed span, so a short name
      // doesn't carry an oversized signature and a long one isn't
      // squeezed — see estimateNameWidthPx above for how that's
      // approximated. Transparent background means it sits over
      // "Prepared by:" without actually covering the text, only the ink does.
      const nameWidthPx = estimateNameWidthPx(sig.name);
      const brAnchor = pxToColAnchor(ws, 0, nameWidthPx);
      ws.addImage(signature, {
        tl: { nativeCol: 0, nativeColOff: 0, nativeRow: labelRow - 1, nativeRowOff: 0 },
        br: { ...brAnchor, nativeRow: sigRow, nativeRowOff: 0 },
      });
      sigRow += 1;
    } else {
      ws.getRow(sigRow).height = 18;
      sigRow++;
    }

    ws.getRow(sigRow).height = 15;
    const nameCell = ws.getCell(sigRow, 1);
    nameCell.value = sig.name;
    nameCell.font  = { name: FONT, bold: true, size: 11 };
    nameCell.alignment = { vertical: 'middle' };
    sigRow++;

    for (const tLine of sig.title.split('\n')) {
      ws.getRow(sigRow).height = 14;
      const tCell = ws.getCell(sigRow, 1);
      tCell.value = tLine;
      tCell.font  = { name: FONT, size: 11 };
      tCell.alignment = { vertical: 'middle' };
      sigRow++;
    }

    ws.getRow(sigRow).height = 8;
    sigRow++; // spacer between signatories
  }

  // ── Course list table — columns D-G, starts at SIG_START.
  // Teacher sheets get the 4-block summary instead (stats + teaching
  // units + subjects + other tasks); Section/Venue keep the single table.
  if (teacherExtras) {
    writeTeacherSummaryBlock(ws, sigStart, entries, courseRows, teacherExtras.otherTasks ?? []);
  } else if (courseRows && courseRows.length > 0) {
    const TABLE_START = sigStart;
    const HDR_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRAY_TABLE } };
    const HDR_FONT  = { name: FONT, bold: true, size: 11 };
    const HDR_ALIGN = { horizontal: 'center', vertical: 'middle' };

    ws.getRow(TABLE_START).height = 15;

    const hCode  = ws.getCell(TABLE_START, COL_COURSE_CODE);
    ws.mergeCells(TABLE_START, COL_COURSE_TITLE, TABLE_START, COL_COURSE_TITLE + 1);
    const hTitle = ws.getCell(TABLE_START, COL_COURSE_TITLE);
    const hUnits = ws.getCell(TABLE_START, COL_COURSE_UNITS);

    hCode.value  = 'Course Code';  hCode.font  = HDR_FONT; hCode.fill  = HDR_FILL; hCode.alignment  = HDR_ALIGN; applyBorderAll(hCode);
    hTitle.value = 'Course Title'; hTitle.font = HDR_FONT; hTitle.fill = HDR_FILL; hTitle.alignment = HDR_ALIGN; applyBorderAll(hTitle);
    hUnits.value = 'Units';        hUnits.font = HDR_FONT; hUnits.fill = HDR_FILL; hUnits.alignment = HDR_ALIGN; applyBorderAll(hUnits);
    applyBorderAll(ws.getCell(TABLE_START, COL_COURSE_TITLE + 1));

    let totalUnits = 0;
    courseRows.forEach((cr, idx) => {
      const r       = TABLE_START + 1 + idx;
      const cHex    = cr.color_hex ?? '#3b82f6';
      const units   = Number(cr.credit_units ?? 0);
      totalUnits   += units;

      ws.getRow(r).height = 14;

      const cCode  = ws.getCell(r, COL_COURSE_CODE);
      cCode.value  = cr.subject_code;
      cCode.font   = { name: FONT, size: 11, color: { argb: TEXT_DARK } };
      cCode.fill   = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexArgb(cHex) } };
      cCode.alignment = { horizontal: 'center', vertical: 'middle' };
      applyBorderAll(cCode);

      ws.mergeCells(r, COL_COURSE_TITLE, r, COL_COURSE_TITLE + 1);
      const cTitle = ws.getCell(r, COL_COURSE_TITLE);
      cTitle.value = cr.title;
      cTitle.font  = { name: FONT, size: 11 };
      cTitle.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      applyBorderAll(cTitle);
      applyBorderAll(ws.getCell(r, COL_COURSE_TITLE + 1));

      const cUnits = ws.getCell(r, COL_COURSE_UNITS);
      cUnits.value = formatUnitsDisplay(cr);
      cUnits.font  = { name: FONT, size: 11 };
      cUnits.alignment = { horizontal: 'center', vertical: 'middle' };
      applyBorderAll(cUnits);
    });

    // Total row
    const totalR = TABLE_START + 1 + courseRows.length;
    ws.getRow(totalR).height = 14;
    ws.mergeCells(totalR, COL_COURSE_CODE, totalR, COL_COURSE_TITLE + 1);
    const totLabel = ws.getCell(totalR, COL_COURSE_CODE);
    totLabel.value = 'Total';
    totLabel.font  = { name: FONT, bold: true, size: 11 };
    totLabel.alignment = { horizontal: 'right', vertical: 'middle' };
    applyBorderAll(totLabel);
    applyBorderAll(ws.getCell(totalR, COL_COURSE_TITLE + 1));

    const totVal = ws.getCell(totalR, COL_COURSE_UNITS);
    totVal.value = totalUnits;
    totVal.font  = { name: FONT, bold: true, size: 11 };
    totVal.alignment = { horizontal: 'center', vertical: 'middle' };
    applyBorderAll(totVal);
  }

  return ws;
}

// ── Public builders ───────────────────────────────────────────

export async function buildSectionScheduleWorkbook(sections, term, dayEndTime, signatories = [], dayStartTime, gridHourlyView = false) {
  const workbook  = new ExcelJS.Workbook();
  workbook.creator = 'Gradus Scheduling System';
  const imageIds  = await loadImageIds(workbook, signatories);
  const base      = dayStartTime ? timeToMinutes(dayStartTime) : DEFAULT_BASE_MINUTES;
  const slotCount = dayEndTime ? Math.max(1, Math.round((timeToMinutes(dayEndTime) - base) / 30)) : DEFAULT_SLOT_COUNT;
  const timeSlots = buildTimeSlots(slotCount, base);

  for (const section of sections) {
    const programCode = section.programs?.code ?? '';
    const college     = COLLEGE_MAP[programCode] ?? programCode;
    const sheetName   = section.section_code.substring(0, 31);

    // Deduped by subject_code, not subjects.id — the same course can exist
    // as multiple distinct `subjects` rows (one per curriculum
    // version/program/year level sharing the same code), which would
    // otherwise list it twice in the course table instead of once.
    const subjectMap = new Map();
    for (const e of section.entries ?? []) {
      const s = e.subjects ?? {};
      const code = (s.subject_code ?? '').trim();
      if (code && !subjectMap.has(code)) subjectMap.set(code, s);
    }
    const courseRows = [...subjectMap.values()].sort((a, b) =>
      (a.subject_code ?? '').localeCompare(b.subject_code ?? '')
    );

    buildSheet(workbook, imageIds, sheetName,
      college, section.section_code,
      section.entries ?? [], courseRows, term, signatories,
      'College', 'Section', slotCount, timeSlots, base, gridHourlyView
    );
  }

  return workbook;
}

export async function buildTeacherScheduleWorkbook(teachers, term, dayEndTime, signatories = [], dayStartTime, gridHourlyView = false) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Gradus Scheduling System';
  const imageIds = await loadImageIds(workbook, signatories);
  const base      = dayStartTime ? timeToMinutes(dayStartTime) : DEFAULT_BASE_MINUTES;
  const slotCount = dayEndTime ? Math.max(1, Math.round((timeToMinutes(dayEndTime) - base) / 30)) : DEFAULT_SLOT_COUNT;
  const timeSlots = buildTimeSlots(slotCount, base);

  for (const teacher of teachers) {
    const fullName  = `${teacher.last_name}, ${teacher.first_name}`;
    const sheetName = fullName.substring(0, 31);
    // A teacher can carry multiple department tags (or none) — unlike a
    // section's single program_id, so "College" is joined from whichever
    // departments this teacher is actually tagged with.
    const college = (teacher.department_tags ?? [])
      .map((code) => COLLEGE_MAP[code] ?? code)
      .join(' / ') || '—';

    const taggedEntries = (teacher.entries ?? []).map(e => ({ ...e, _type: 'teacher' }));

    // Deduped by subject_code, not subjects.id — the same course can exist
    // as multiple distinct `subjects` rows (one per curriculum
    // version/program/year level sharing the same code), which would
    // otherwise list it twice in the course table instead of once.
    const subjectMap = new Map();
    for (const e of taggedEntries) {
      const s = e.subjects ?? {};
      const code = (s.subject_code ?? '').trim();
      if (code && !subjectMap.has(code)) subjectMap.set(code, s);
    }
    // Sorted title-first, not just by code — writeTeacherSummaryBlock's own
    // SUBJECTS table merges adjacent rows that share a title (e.g. USELF 133
    // and SOCSCI 113A both being "Understanding the Self"), which only works
    // if matching titles actually end up next to each other here. Code is
    // still the tiebreaker within one title, keeping ties deterministic.
    const courseRows = [...subjectMap.values()].sort((a, b) => {
      const byTitle = (a.title ?? '').localeCompare(b.title ?? '');
      if (byTitle !== 0) return byTitle;
      return (a.subject_code ?? '').localeCompare(b.subject_code ?? '');
    });

    buildSheet(workbook, imageIds, sheetName,
      college, fullName,
      taggedEntries, courseRows, term, signatories,
      'College', 'Teacher', slotCount, timeSlots, base, gridHourlyView,
      {
        otherTasks: teacher.otherTasks ?? [],
        breaks: teacher.breaks ?? [],
        details: {
          position: teacher.position,
          designation: teacher.designation,
          appointment_status: teacher.appointment_status,
        },
      }
    );
  }

  return workbook;
}

export async function buildVenueScheduleWorkbook(venues, term, dayEndTime, signatories = [], dayStartTime, gridHourlyView = false) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Gradus Scheduling System';
  const imageIds = await loadImageIds(workbook, signatories);
  const base      = dayStartTime ? timeToMinutes(dayStartTime) : DEFAULT_BASE_MINUTES;
  const slotCount = dayEndTime ? Math.max(1, Math.round((timeToMinutes(dayEndTime) - base) / 30)) : DEFAULT_SLOT_COUNT;
  const timeSlots = buildTimeSlots(slotCount, base);

  for (const venue of venues) {
    const sheetName     = venue.name.substring(0, 31);
    const taggedEntries = (venue.entries ?? []).map(e => ({ ...e, _type: 'venue' }));
    // Selection can now span multiple venue types in one export (not just
    // one, like before), so the type label is derived per-venue instead of
    // passed in once for the whole workbook.
    const venueTypeLabel = VENUE_TYPE_LABEL[venue.venue_type] ?? venue.venue_type ?? '';

    // Deduped by subject_code, not subjects.id — the same course can exist
    // as multiple distinct `subjects` rows (one per curriculum
    // version/program/year level sharing the same code), which would
    // otherwise list it twice in the course table instead of once.
    const subjectMap = new Map();
    for (const e of taggedEntries) {
      const s = e.subjects ?? {};
      const code = (s.subject_code ?? '').trim();
      if (code && !subjectMap.has(code)) subjectMap.set(code, s);
    }
    const courseRows = [...subjectMap.values()].sort((a, b) =>
      (a.subject_code ?? '').localeCompare(b.subject_code ?? '')
    );

    buildSheet(workbook, imageIds, sheetName,
      venueTypeLabel, venue.name,
      taggedEntries, courseRows, term, signatories,
      'Venue Type', 'Room / Venue', slotCount, timeSlots, base, gridHourlyView,
      null, 'ROOM & VENUE SCHEDULE'
    );
  }

  return workbook;
}
