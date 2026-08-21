import ExcelJS from 'exceljs';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import { COLLEGE_MAP, SEMESTER_LABEL, VENUE_TYPE_LABEL } from './scheduleData.js';

// ── Constants ─────────────────────────────────────────────────

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BASE_MINUTES = 7 * 60; // 7:00 AM

// 21 slots: 7:00 → 17:30 (30-min each)
const TIME_SLOTS = Array.from({ length: 21 }, (_, i) => {
  const totalMin = BASE_MINUTES + i * 30;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
});

const SIGNATORIES = [
  { label: 'Prepared by:', name: 'JEFFERSON S. VALDEZ, MAN, MAEd', title: 'Programmer', hasSignature: true },
  { label: 'Noted by:', name: 'JOVITA G. RIVERA, Ph.D', title: 'Campus Director' },
  { label: 'Course Complete:', name: 'DOLORES D. MALLARI, Ph.D', title: 'University Registrar' },
  {
    label: 'Recommending Approval:',
    name: 'REDEN M. HERNANDEZ, RCE, MM',
    title: 'OIC, Executive Vice President and OIC, VP for Administration and Finance\nVice President for Academic Affairs',
  },
  { label: 'Approved by:', name: 'ENRIQUE G. BAKING, Ed.D', title: 'SUC President III' },
];

const LOGO_DIR   = path.join(process.cwd(), 'public', 'images', 'ExportLogo');
const LOGO_LEFT  = path.join(LOGO_DIR, 'logoLeft.jpg');
const LOGO_RIGHT = path.join(LOGO_DIR, 'logoRight.jpg');
const SIGNATURE  = path.join(LOGO_DIR, 'JeffersonValdezSignature.png');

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
  get SLOTS_END()  { return this.SLOTS_START + TIME_SLOTS.length - 1; },
  get BLANK4()     { return this.SLOTS_END + 1; },
  get SIG_START()  { return this.SLOTS_END + 2; },
};

// Column indices (1-based): A=1 Time, B=2 Mon … G=7 Sat
const COL_TIME      = 1;
const COL_DAY_START = 2; // Monday = col 2; day_of_week 1-6 → col = day + 1

// Course table lives under columns E-G (within the same grid width)
const COL_COURSE_CODE  = 5; // E (shares Thursday day-column width)
const COL_COURSE_TITLE = 6; // F (Friday)
const COL_COURSE_UNITS = 7; // G (Saturday)

// ── Helpers ───────────────────────────────────────────────────

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function formatSlotLabel(slotStr) {
  const [h, m] = slotStr.split(':').map(Number);
  const end = h * 60 + m + 30;
  const eh  = Math.floor(end / 60);
  const em  = end % 60;
  const fmt = (hh, mm) => `${hh % 12 || 12}:${String(mm).padStart(2, '0')}`;
  return `${fmt(h, m)} - ${fmt(eh, em)}`;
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

function isDarkColor(hex) {
  const c = (hex ?? '#3b82f6').replace('#', '');
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

function applyBorderAll(cell, style = 'thin') {
  cell.border = {
    top: { style }, bottom: { style }, left: { style }, right: { style },
  };
}

function calcSlotCount() {
  return TIME_SLOTS.length; // always show full 7:00 AM – 5:30 PM grid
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

async function loadImageIds(workbook) {
  const ids = {};

  if (fs.existsSync(LOGO_LEFT)) {
    const buf = await circularPng(LOGO_LEFT);
    ids.logoLeft = workbook.addImage({ buffer: buf, extension: 'png' });
  }
  if (fs.existsSync(LOGO_RIGHT)) {
    const buf = await circularPng(LOGO_RIGHT);
    ids.logoRight = workbook.addImage({ buffer: buf, extension: 'png' });
  }
  if (fs.existsSync(SIGNATURE)) {
    ids.signature = workbook.addImage({ filename: SIGNATURE, extension: 'png' });
  }

  return ids;
}

// ── Sheet builder ─────────────────────────────────────────────

function buildSheet(
  workbook, imageIds, sheetName,
  info1, info2, entries, courseRows, term,
  info1Label = 'College', info2Label = 'Section',
  slotCount = TIME_SLOTS.length
) {
  const ws = workbook.addWorksheet(sheetName, {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  // Dynamic row positions that depend on how many slots we're rendering
  const slotsEnd  = R.SLOTS_START + slotCount - 1;
  const blank4Row = slotsEnd + 1;
  const sigStart  = slotsEnd + 2;

  // Column widths — A=Time, B-G=Days (no extra columns needed; course table reuses E-G)
  ws.getColumn(1).width = 18; // Time — same as day columns so logo areas A-B and F-G are equal width
  for (let c = 2; c <= 7; c++) ws.getColumn(c).width = 18; // Mon-Sat

  // ── Header rows 1-5 ───────────────────────────────────────
  for (let r = R.HEADER_START; r <= R.HEADER_END; r++) ws.getRow(r).height = 21;

  // School name: merge C1:E5
  ws.mergeCells('C1:E5');
  const headerCell = ws.getCell('C1');
  headerCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  headerCell.value = {
    richText: [
      { text: 'Republic of the Philippines\n',    font: { name: 'Arial', size: 9 } },
      { text: 'Commission on Higher Education\n', font: { name: 'Arial', size: 9 } },
      { text: 'PAMPANGA STATE UNIVERSITY\n',      font: { name: 'Arial', size: 11, bold: true } },
      { text: 'STO. TOMAS CAMPUS\n',              font: { name: 'Arial', size: 10, bold: true } },
      { text: 'Moras dela Paz, Sto. Tomas, Pampanga 2020', font: { name: 'Arial', size: 9 } },
    ],
  };

  // Logos — use nativeColOff/nativeRowOff in EMU so both sides share identical values.
  // 18-char col ≈ 131px = 1,247,775 EMU (18×7px+5px padding × 9525 EMU/px).
  // 2-col area = 2,495,550 EMU wide; 5-row header = 1,333,500 EMU tall (21pt×12700×5).
  // 95px logo = 904,875 EMU.  Center: H = (2,495,550−904,875)/2, V = (1,333,500−904,875)/2.
  const LOGO_PX   = 95;
  const H_OFF_EMU = 795338;  // horizontal center of 95px logo in a 2×18-char column area
  const V_OFF_EMU = 214313;  // vertical center of 95px logo in a 5×21pt row header

  if (imageIds.logoLeft != null) {
    ws.addImage(imageIds.logoLeft, {
      tl: { nativeCol: 0, nativeColOff: H_OFF_EMU, nativeRow: 0, nativeRowOff: V_OFF_EMU },
      ext: { width: LOGO_PX, height: LOGO_PX },
      editAs: 'oneCell',
    });
  }
  if (imageIds.logoRight != null) {
    ws.addImage(imageIds.logoRight, {
      tl: { nativeCol: 5, nativeColOff: H_OFF_EMU, nativeRow: 0, nativeRowOff: V_OFF_EMU },
      ext: { width: LOGO_PX, height: LOGO_PX },
      editAs: 'oneCell',
    });
  }

  // ── Title rows 7-8 ────────────────────────────────────────
  ws.getRow(R.BLANK1).height = 5;

  ws.mergeCells(`A${R.TITLE}:G${R.TITLE}`);
  const titleCell = ws.getCell(`A${R.TITLE}`);
  titleCell.value = 'CLASS SCHEDULE';
  titleCell.font  = { name: 'Arial', bold: true, size: 13 };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(R.TITLE).height = 18;

  const semLabel = SEMESTER_LABEL[term?.semester] ?? 'First';
  ws.mergeCells(`A${R.SUBTITLE}:G${R.SUBTITLE}`);
  const subCell = ws.getCell(`A${R.SUBTITLE}`);
  subCell.value = `${semLabel} Semester, A.Y. ${term?.school_year ?? ''}`;
  subCell.font  = { name: 'Arial', bold: true, size: 11 };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(R.SUBTITLE).height = 16;

  ws.getRow(R.BLANK2).height = 4;

  // ── Info rows 10-11 ───────────────────────────────────────
  ws.getRow(R.INFO1).height = 14;
  ws.getRow(R.INFO2).height = 14;
  ws.getRow(R.BLANK3).height = 4;

  const lbl1 = ws.getCell(`A${R.INFO1}`);
  lbl1.value = `${info1Label}:`;
  lbl1.font  = { name: 'Arial', size: 10 };
  ws.mergeCells(`B${R.INFO1}:G${R.INFO1}`);
  const val1 = ws.getCell(`B${R.INFO1}`);
  val1.value = info1;
  val1.font  = { name: 'Arial', bold: true, size: 10 };

  const lbl2 = ws.getCell(`A${R.INFO2}`);
  lbl2.value = `${info2Label}:`;
  lbl2.font  = { name: 'Arial', size: 10 };
  ws.mergeCells(`B${R.INFO2}:G${R.INFO2}`);
  const val2 = ws.getCell(`B${R.INFO2}`);
  val2.value = info2;
  val2.font  = { name: 'Arial', size: 10 };

  // ── Grid header row 13 — "Day" banner ─────────────────────
  ws.getRow(R.GRID_HEAD1).height = 15;
  const NAVY = 'FF1C3356';

  const timeH1 = ws.getCell(`A${R.GRID_HEAD1}`);
  timeH1.value = 'Time';
  timeH1.font  = { name: 'Arial', bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
  timeH1.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  timeH1.alignment = { horizontal: 'center', vertical: 'middle' };
  applyBorderAll(timeH1);

  ws.mergeCells(`B${R.GRID_HEAD1}:G${R.GRID_HEAD1}`);
  const dayH1 = ws.getCell(`B${R.GRID_HEAD1}`);
  dayH1.value = 'Day';
  dayH1.font  = { name: 'Arial', bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
  dayH1.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  dayH1.alignment = { horizontal: 'center', vertical: 'middle' };
  applyBorderAll(dayH1);

  // ── Grid header row 14 — day names ────────────────────────
  ws.getRow(R.GRID_HEAD2).height = 14;
  const H2_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2C4770' } };
  const H2_FONT  = { name: 'Arial', bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
  const H2_ALIGN = { horizontal: 'center', vertical: 'middle' };

  const timeH2 = ws.getCell(`A${R.GRID_HEAD2}`);
  timeH2.value = 'Time'; timeH2.font = H2_FONT; timeH2.fill = H2_FILL; timeH2.alignment = H2_ALIGN;
  applyBorderAll(timeH2);

  DAYS.forEach((day, i) => {
    const cell = ws.getCell(R.GRID_HEAD2, COL_DAY_START + i);
    cell.value = day; cell.font = H2_FONT; cell.fill = H2_FILL; cell.alignment = H2_ALIGN;
    applyBorderAll(cell);
  });

  // ── Time slot rows (background + time label) ──────────────
  const SLOT_H = 28; // compact but readable
  for (let i = 0; i < slotCount; i++) {
    const row = R.SLOTS_START + i;
    ws.getRow(row).height = SLOT_H;

    const tc = ws.getCell(row, COL_TIME);
    tc.value = formatSlotLabel(TIME_SLOTS[i]);
    tc.font  = { name: 'Arial', size: 8 };
    tc.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    tc.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F9FC' } };
    applyBorderAll(tc, 'hair');

    for (let d = 1; d <= 6; d++) {
      const cell = ws.getCell(row, COL_DAY_START + d - 1);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      applyBorderAll(cell, 'hair');
    }
  }

  // ── Place entries — NO merging, soft internal lines ───────
  const usedCells = new Set();

  for (const entry of entries) {
    const day = Number(entry.day_of_week);
    if (day < 1 || day > 6) continue;

    const startMin  = timeToMinutes(entry.start_time);
    const endMin    = timeToMinutes(entry.end_time);
    if (startMin < BASE_MINUTES) continue;

    const startSlot = Math.round((startMin - BASE_MINUTES) / 30);
    const endSlot   = Math.round((endMin   - BASE_MINUTES) / 30);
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
    const darkBg    = isDarkColor(colorHex);
    const textArgb  = darkBg ? 'FFFFFFFF' : 'FF1A1A1A';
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

    const content = [line1, line2, line3].filter(Boolean).join('\n');

    for (let r = rowStart; r <= rowEnd; r++) {
      const cell    = ws.getCell(r, col);
      const isFirst = r === rowStart;
      const isLast  = r === rowEnd;

      cell.fill = fill;

      if (isFirst) {
        // Content goes in the first (top) row of the block
        cell.value = content;
        cell.font  = { name: 'Arial', bold: true, size: 8, color: { argb: textArgb } };
        cell.alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
      } else {
        cell.value = '';
      }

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

  // ── Blank row after grid ──────────────────────────────────
  ws.getRow(blank4Row).height = 5;

  // ── Signature blocks (columns A-D) ───────────────────────
  let sigRow = sigStart;

  for (const sig of SIGNATORIES) {
    ws.getRow(sigRow).height = 13;
    const lblCell = ws.getCell(sigRow, 1);
    lblCell.value = sig.label;
    lblCell.font  = { name: 'Arial', size: 9 };
    sigRow++;

    if (sig.hasSignature && imageIds.signature != null) {
      ws.getRow(sigRow).height = 22;
      ws.getRow(sigRow + 1).height = 22;
      ws.addImage(imageIds.signature, {
        tl: { col: 0, row: sigRow - 1 },
        br: { col: 2.5, row: sigRow + 1 },
        editAs: 'oneCell',
      });
      sigRow += 2;
    } else {
      ws.getRow(sigRow).height = 18;
      sigRow++;
    }

    ws.getRow(sigRow).height = 13;
    const nameCell = ws.getCell(sigRow, 1);
    nameCell.value = sig.name;
    nameCell.font  = { name: 'Arial', bold: true, size: 9 };
    ws.mergeCells(sigRow, 1, sigRow, 4);
    sigRow++;

    for (const tLine of sig.title.split('\n')) {
      ws.getRow(sigRow).height = 12;
      const tCell = ws.getCell(sigRow, 1);
      tCell.value = tLine;
      tCell.font  = { name: 'Arial', size: 9 };
      ws.mergeCells(sigRow, 1, sigRow, 4);
      sigRow++;
    }

    ws.getRow(sigRow).height = 8;
    sigRow++; // spacer between signatories
  }

  // ── Course list table — columns E-G (5-7), starts at SIG_START ──
  if (courseRows && courseRows.length > 0) {
    const TABLE_START = sigStart;
    const HDR_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1C3356' } };
    const HDR_FONT  = { name: 'Arial', bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
    const HDR_ALIGN = { horizontal: 'center', vertical: 'middle', wrapText: true };

    ws.getRow(TABLE_START).height = 15;

    const hCode  = ws.getCell(TABLE_START, COL_COURSE_CODE);
    const hTitle = ws.getCell(TABLE_START, COL_COURSE_TITLE);
    const hUnits = ws.getCell(TABLE_START, COL_COURSE_UNITS);

    hCode.value  = 'Course Code';       hCode.font  = HDR_FONT; hCode.fill  = HDR_FILL; hCode.alignment  = HDR_ALIGN; applyBorderAll(hCode);
    hTitle.value = 'Course Title';      hTitle.font = HDR_FONT; hTitle.fill = HDR_FILL; hTitle.alignment = HDR_ALIGN; applyBorderAll(hTitle);
    hUnits.value = 'Lec/\n(Lab) Units'; hUnits.font = HDR_FONT; hUnits.fill = HDR_FILL; hUnits.alignment = HDR_ALIGN; applyBorderAll(hUnits);

    let totalUnits = 0;
    courseRows.forEach((cr, idx) => {
      const r       = TABLE_START + 1 + idx;
      const cHex    = cr.color_hex ?? '#3b82f6';
      const cDark   = isDarkColor(cHex);
      const units   = Number(cr.credit_units ?? 0);
      totalUnits   += units;

      ws.getRow(r).height = 14;

      const cCode  = ws.getCell(r, COL_COURSE_CODE);
      cCode.value  = cr.subject_code;
      cCode.font   = { name: 'Arial', bold: true, size: 9, color: { argb: cDark ? 'FFFFFFFF' : 'FF1A1A1A' } };
      cCode.fill   = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexArgb(cHex) } };
      cCode.alignment = { horizontal: 'center', vertical: 'middle' };
      applyBorderAll(cCode);

      const cTitle = ws.getCell(r, COL_COURSE_TITLE);
      cTitle.value = cr.title;
      cTitle.font  = { name: 'Arial', size: 9 };
      cTitle.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      applyBorderAll(cTitle);

      const cUnits = ws.getCell(r, COL_COURSE_UNITS);
      cUnits.value = units;
      cUnits.font  = { name: 'Arial', size: 9 };
      cUnits.alignment = { horizontal: 'center', vertical: 'middle' };
      applyBorderAll(cUnits);
    });

    // Total row
    const totalR = TABLE_START + 1 + courseRows.length;
    ws.getRow(totalR).height = 14;
    ws.mergeCells(totalR, COL_COURSE_CODE, totalR, COL_COURSE_TITLE);
    const totLabel = ws.getCell(totalR, COL_COURSE_CODE);
    totLabel.value = 'Total';
    totLabel.font  = { name: 'Arial', bold: true, size: 9 };
    totLabel.alignment = { horizontal: 'right', vertical: 'middle' };
    totLabel.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
    applyBorderAll(totLabel);

    const totVal = ws.getCell(totalR, COL_COURSE_UNITS);
    totVal.value = totalUnits;
    totVal.font  = { name: 'Arial', bold: true, size: 9 };
    totVal.alignment = { horizontal: 'center', vertical: 'middle' };
    totVal.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
    applyBorderAll(totVal);
  }

  return ws;
}

// ── Public builders ───────────────────────────────────────────

export async function buildSectionScheduleWorkbook(sections, term) {
  const workbook  = new ExcelJS.Workbook();
  workbook.creator = 'Gradus Scheduling System';
  const imageIds  = await loadImageIds(workbook);

  for (const section of sections) {
    const programCode = section.programs?.code ?? '';
    const college     = COLLEGE_MAP[programCode] ?? programCode;
    const sheetName   = section.section_code.substring(0, 31);

    const subjectMap = new Map();
    for (const e of section.entries ?? []) {
      const s = e.subjects ?? {};
      if (s.id && !subjectMap.has(s.id)) subjectMap.set(s.id, s);
    }
    const courseRows = [...subjectMap.values()].sort((a, b) =>
      (a.subject_code ?? '').localeCompare(b.subject_code ?? '')
    );
    const slotCount = calcSlotCount(section.entries ?? []);

    buildSheet(workbook, imageIds, sheetName,
      college, section.section_code,
      section.entries ?? [], courseRows, term,
      'College', 'Section', slotCount
    );
  }

  return workbook;
}

export async function buildTeacherScheduleWorkbook(teachers, term, programCode) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Gradus Scheduling System';
  const imageIds = await loadImageIds(workbook);
  const college  = COLLEGE_MAP[programCode] ?? programCode;

  for (const teacher of teachers) {
    const fullName  = `${teacher.last_name}, ${teacher.first_name}`;
    const sheetName = fullName.substring(0, 31);

    const taggedEntries = (teacher.entries ?? []).map(e => ({ ...e, _type: 'teacher' }));

    const subjectMap = new Map();
    for (const e of taggedEntries) {
      const s = e.subjects ?? {};
      if (s.id && !subjectMap.has(s.id)) subjectMap.set(s.id, s);
    }
    const courseRows = [...subjectMap.values()].sort((a, b) =>
      (a.subject_code ?? '').localeCompare(b.subject_code ?? '')
    );
    const slotCount = calcSlotCount(taggedEntries);

    buildSheet(workbook, imageIds, sheetName,
      college, fullName,
      taggedEntries, courseRows, term,
      'College', 'Teacher', slotCount
    );
  }

  return workbook;
}

export async function buildVenueScheduleWorkbook(venues, term, venueTypeLabel) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Gradus Scheduling System';
  const imageIds = await loadImageIds(workbook);

  for (const venue of venues) {
    const sheetName     = venue.name.substring(0, 31);
    const taggedEntries = (venue.entries ?? []).map(e => ({ ...e, _type: 'venue' }));

    const subjectMap = new Map();
    for (const e of taggedEntries) {
      const s = e.subjects ?? {};
      if (s.id && !subjectMap.has(s.id)) subjectMap.set(s.id, s);
    }
    const courseRows = [...subjectMap.values()].sort((a, b) =>
      (a.subject_code ?? '').localeCompare(b.subject_code ?? '')
    );
    const slotCount = calcSlotCount(taggedEntries);

    buildSheet(workbook, imageIds, sheetName,
      venueTypeLabel, venue.name,
      taggedEntries, courseRows, term,
      'Venue Type', 'Room / Venue', slotCount
    );
  }

  return workbook;
}
