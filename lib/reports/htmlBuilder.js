import { COLLEGE_MAP, SEMESTER_LABEL, VENUE_TYPE_LABEL } from './scheduleData.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BASE  = 7 * 60;
const SLOTS = 21;

const TIME_SLOTS = Array.from({ length: SLOTS }, (_, i) => {
  const m = BASE + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2,'0')}:${String(m % 60).padStart(2,'0')}`;
});

function timeToMin(t) { const [h,m] = t.split(':').map(Number); return h*60+m; }

function fmtSlot(s) {
  const [h,m] = s.split(':').map(Number);
  const e = h*60+m+30;
  return `${h}:${String(m).padStart(2,'0')} - ${Math.floor(e/60)}:${String(e%60).padStart(2,'0')}`;
}

function isDark(hex) {
  const c = (hex||'#3b82f6').replace('#','');
  return (parseInt(c.slice(0,2),16)*299 + parseInt(c.slice(2,4),16)*587 + parseInt(c.slice(4,6),16)*114)/1000 < 128;
}

function esc(s) {
  return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function teacherInitials(t) {
  if (!t) return '';
  return `${t.first_name?t.first_name[0]+'.':''}${t.middle_name?t.middle_name[0]+'.':''}${t.last_name??''}`.trim();
}

function calcSlotCount(entries) {
  let maxEnd = 0;
  for (const e of entries ?? []) {
    if (!e.end_time) continue;
    const slot = Math.round((timeToMin(e.end_time) - BASE) / 30);
    if (slot > maxEnd) maxEnd = slot;
  }
  return Math.min(Math.max(maxEnd, 2), SLOTS);
}

function buildGrid(entries, slotCount) {
  const grid = {};
  for (let d = 1; d <= 6; d++) grid[d] = Array(slotCount).fill(null);
  for (const entry of entries ?? []) {
    const day   = Number(entry.day_of_week);
    if (day < 1 || day > 6) continue;
    const start = Math.round((timeToMin(entry.start_time) - BASE) / 30);
    const end   = Math.round((timeToMin(entry.end_time)   - BASE) / 30);
    const span  = end - start;
    if (span <= 0 || start < 0 || start >= slotCount) continue;
    grid[day][start] = { entry, rowSpan: span };
    for (let s = start+1; s < Math.min(start+span, slotCount); s++) grid[day][s] = 'skip';
  }
  return grid;
}

function sheetHtml(info1, info2, info1Label, info2Label, entries, courseRows, term, type, slotCount) {
  const semLabel = SEMESTER_LABEL[term?.semester] ?? 'First';
  const grid     = buildGrid(entries, slotCount);

  // ── Grid rows ──────────────────────────────────────────────
  let gridRows = '';
  for (let i = 0; i < slotCount; i++) {
    let cells = `<td class="tc">${esc(fmtSlot(TIME_SLOTS[i]))}</td>`;
    for (let d = 1; d <= 6; d++) {
      const cell = grid[d][i];
      if (cell === 'skip') continue;
      if (!cell) { cells += `<td class="ec"></td>`; continue; }

      const { entry, rowSpan } = cell;
      const subj    = entry.subjects ?? {};
      const teacher = entry.teachers ?? null;
      const venue   = entry.venues   ?? {};
      const section = entry.sections ?? {};
      const color   = subj.color_hex ?? '#3b82f6';
      const fg      = isDark(color) ? '#ffffff' : '#111111';

      let l1 = esc(subj.subject_code ?? '');
      let l2 = '', l3 = '';

      if (type === 'teacher') {
        l2 = esc(section.section_code ?? '');
        l3 = esc(venue.name ?? '');
      } else if (type === 'venue') {
        l2 = esc(section.section_code ?? '');
        l3 = teacher ? esc(teacher.last_name ?? '') : '';
      } else {
        l2 = teacher ? esc(teacherInitials(teacher)) : '';
        l3 = esc(venue.name ?? '');
      }

      const lines = [l1,l2,l3].filter(Boolean).join('<br>');
      cells += `<td rowspan="${rowSpan}" class="entr" style="background:${color};color:${fg}">${lines}</td>`;
    }
    gridRows += `<tr>${cells}</tr>`;
  }

  // ── Course list ────────────────────────────────────────────
  let clRows = '';
  let total  = 0;
  for (const cr of courseRows ?? []) {
    const color = cr.color_hex ?? '#3b82f6';
    const fg    = isDark(color) ? '#ffffff' : '#111111';
    const u     = Number(cr.credit_units ?? 0);
    total += u;
    clRows += `<tr>
      <td style="background:${color};color:${fg};font-weight:700;text-align:center">${esc(cr.subject_code??'')}</td>
      <td>${esc(cr.title??'')}</td>
      <td style="text-align:center">${u||''}</td>
    </tr>`;
  }
  clRows += `<tr>
    <td colspan="2" style="background:#eff6ff;font-weight:700;text-align:right;padding-right:3pt">Total</td>
    <td style="font-weight:700;text-align:center;background:#eff6ff">${total}</td>
  </tr>`;

  return `<div class="sheet">
    <div class="hdr">
      <img src="/images/ExportLogo/logoLeft.jpg"  class="logo" alt="">
      <div class="school">
        <p>Republic of the Philippines</p>
        <p>Commission on Higher Education</p>
        <p class="sn">PAMPANGA STATE UNIVERSITY</p>
        <p class="cn">STO. TOMAS CAMPUS</p>
        <p>Moras dela Paz, Sto. Tomas, Pampanga 2020</p>
      </div>
      <img src="/images/ExportLogo/logoRight.jpg" class="logo" alt="">
    </div>

    <h2 class="stitle">CLASS SCHEDULE</h2>
    <p  class="ssem">${esc(semLabel)} Semester, A.Y. ${esc(term?.school_year??'')}</p>

    <div class="info"><span class="ilbl">${esc(info1Label)}:</span> <strong>${esc(info1)}</strong></div>
    <div class="info"><span class="ilbl">${esc(info2Label)}:</span> ${esc(info2)}</div>

    <table class="gt">
      <thead>
        <tr>
          <th class="thtime" rowspan="2">Time</th>
          <th colspan="6" class="thday">Day</th>
        </tr>
        <tr>${DAYS.map(d=>`<th class="thdn">${d}</th>`).join('')}</tr>
      </thead>
      <tbody>${gridRows}</tbody>
    </table>

    <div class="bot">
      <div class="sigs">
        <div class="sig">
          <div class="slbl">Prepared by:</div>
          <img src="/images/ExportLogo/JeffersonValdezSignature.png" class="sigimg" alt="">
          <div class="sname">JEFFERSON S. VALDEZ, MAN, MAEd</div>
          <div class="stit">Programmer</div>
        </div>
        <div class="sig">
          <div class="slbl">Noted by:</div><div class="ssp"></div>
          <div class="sname">JOVITA G. RIVERA, Ph.D</div>
          <div class="stit">Campus Director</div>
        </div>
        <div class="sig">
          <div class="slbl">Course Complete:</div><div class="ssp"></div>
          <div class="sname">DOLORES D. MALLARI, Ph.D</div>
          <div class="stit">University Registrar</div>
        </div>
        <div class="sig">
          <div class="slbl">Recommending Approval:</div><div class="ssp"></div>
          <div class="sname">REDEN M. HERNANDEZ, RCE, MM</div>
          <div class="stit">OIC, Executive Vice President and OIC, VP for Administration and Finance<br>Vice President for Academic Affairs</div>
        </div>
        <div class="sig">
          <div class="slbl">Approved by:</div><div class="ssp"></div>
          <div class="sname">ENRIQUE G. BAKING, Ed.D</div>
          <div class="stit">SUC President III</div>
        </div>
      </div>

      <div class="cltbl">
        <table class="cl">
          <thead><tr><th>Course Code</th><th>Course Title</th><th>Units</th></tr></thead>
          <tbody>${clRows}</tbody>
        </table>
      </div>
    </div>
  </div>`;
}

// ── Public export ─────────────────────────────────────────────

export function buildPreviewHtml({ type, entities, term, programCode }) {
  const college = COLLEGE_MAP[programCode] ?? programCode ?? '';

  let sheets = '';
  for (const entity of entities ?? []) {
    let info1 = '', info2 = '', lbl1 = 'College', lbl2 = 'Section';
    let entries = entity.entries ?? [];

    if (type === 'section') {
      const pc = entity.programs?.code ?? programCode ?? '';
      info1 = COLLEGE_MAP[pc] ?? pc;
      info2 = entity.section_code ?? '';
    } else if (type === 'teacher') {
      info1 = college;
      info2 = `${entity.last_name??''}, ${entity.first_name??''}`;
      lbl1  = 'College';
      lbl2  = 'Teacher';
    } else if (type === 'venue') {
      info1 = VENUE_TYPE_LABEL[entity.venue_type] ?? entity.venue_type ?? '';
      info2 = entity.name ?? '';
      lbl1  = 'Venue Type';
      lbl2  = 'Room / Venue';
    }

    const subjectMap = new Map();
    for (const e of entries) {
      const s = e.subjects ?? {};
      if (s.id && !subjectMap.has(s.id)) subjectMap.set(s.id, s);
    }
    const courseRows = [...subjectMap.values()].sort((a,b)=>(a.subject_code??'').localeCompare(b.subject_code??''));
    const slotCount  = calcSlotCount(entries);
    sheets += sheetHtml(info1, info2, lbl1, lbl2, entries, courseRows, term, type, slotCount);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Schedule Preview</title>
<style>
/* ── Reset ──────────────────────────────────── */
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;font-size:8pt;background:#dde2ea}

/* ── Print-button bar (screen only) ─────────── */
.ctrl{
  position:fixed;top:0;left:0;right:0;z-index:100;
  background:#1c3356;color:#fff;
  display:flex;align-items:center;justify-content:space-between;
  padding:10px 20px;gap:12px;
}
.ctrl-left{display:flex;flex-direction:column;gap:2px}
.ctrl-title{font-size:14px;font-weight:700}
.ctrl-sub{font-size:11px;opacity:.7}
.btn-print{
  padding:8px 20px;border-radius:7px;
  background:#fff;color:#1c3356;
  font-size:13px;font-weight:700;border:none;cursor:pointer;
}
.btn-print:hover{background:#dbeafe}

/* ── Screen wrapper ──────────────────────────── */
.wrap{padding:60px 16px 24px;display:flex;flex-direction:column;gap:24px;align-items:center}

/* ── One schedule sheet ──────────────────────── */
.sheet{
  background:#fff;
  border:1px solid #bbb;
  box-shadow:0 2px 12px rgba(0,0,0,.12);
  padding:7mm 8mm 5mm;
  width:297mm;
  font-family:Arial,sans-serif;
  font-size:8pt;
  color:#111;
}

/* ── School header ───────────────────────────── */
.hdr{
  display:flex;align-items:center;justify-content:space-between;
  gap:5mm;margin-bottom:2.5mm;
}
.logo{width:18mm;height:18mm;object-fit:cover;border-radius:50%;flex-shrink:0}
.school{text-align:center;flex:1;line-height:1.45;font-size:8pt}
.sn{font-size:10.5pt!important;font-weight:700!important;display:block}
.cn{font-size:9.5pt!important;font-weight:700!important;display:block}

/* ── Title / subtitle ────────────────────────── */
.stitle{text-align:center;font-size:11.5pt;font-weight:700;margin-bottom:1.5mm}
.ssem{text-align:center;font-size:9.5pt;font-weight:700;margin-bottom:2mm}

/* ── Info rows ───────────────────────────────── */
.info{font-size:8.5pt;line-height:4mm;margin:0}
.ilbl{color:#444}

/* ── Timetable grid ──────────────────────────── */
.gt{
  width:100%;border-collapse:collapse;
  margin:3mm 0 2mm;
  table-layout:fixed;
  font-size:6.5pt;
}
col.c-time{width:52pt}
.gt th{
  background:#1c3356;color:#fff;font-weight:700;
  text-align:center;padding:2pt 1pt;
  border:0.5pt solid #1c3356;font-size:7pt;
  line-height:1.3;
}
.thdn{background:#2c4770!important;font-size:6.5pt!important}
.tc{
  text-align:center;font-size:6pt;color:#555;
  padding:0 1pt;border:0.5pt solid #ccc;background:#f7f9fc;
  white-space:nowrap;line-height:1.2;
}
.ec{border:0.5pt solid #e4eaf2;background:#fff}
.entr{
  text-align:center;font-weight:700;font-size:6.5pt;
  padding:1pt;border:0.5pt solid rgba(0,0,0,.25);
  vertical-align:middle;line-height:1.3;
}

/* ── Bottom section ──────────────────────────── */
.bot{display:flex;gap:6mm;align-items:flex-start;margin-top:1.5mm}
.sigs{flex:0 0 58mm;display:flex;flex-direction:column;gap:0}
.sig{margin-bottom:2mm}
.slbl{font-size:7pt;color:#444;line-height:1.4}
.sigimg{height:7mm;width:auto;max-width:22mm;margin:1mm 0 0.5mm}
.ssp{height:5.5mm}
.sname{font-size:7.5pt;font-weight:700;border-top:0.5pt solid #333;padding-top:0.5mm;line-height:3.5mm}
.stit{font-size:6.5pt;color:#555;line-height:2.8mm}
.cltbl{flex:1;overflow:hidden}
.cl{width:100%;border-collapse:collapse;font-size:7pt}
.cl th{
  background:#1c3356;color:#fff;font-weight:700;
  padding:2pt 3pt;text-align:center;border:0.5pt solid #1c3356;
}
.cl td{border:0.5pt solid #ccc;padding:1.5pt 3pt;line-height:1.35}

/* ════════════════════════════════════════════════
   PRINT  — A4 Landscape  (297 × 210 mm)
   Margins: 8mm each side → printable 281 × 194 mm
   ════════════════════════════════════════════════ */
@media print{
  *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
  body{background:none}
  .ctrl{display:none!important}
  .wrap{padding:0;gap:0;display:block}

  @page{size:A4 landscape;margin:8mm}

  .sheet{
    width:281mm;
    /* JS will scale if needed; here we just set basic page props */
    padding:0;
    border:none;
    box-shadow:none;
    page-break-after:always;
    display:block;
    overflow:hidden;
    font-size:7pt;
  }

  /* Header */
  .hdr{margin-bottom:2mm}
  .logo{width:16mm;height:16mm}
  .school{font-size:7pt}
  .sn{font-size:9.5pt!important}
  .cn{font-size:8.5pt!important}

  /* Title */
  .stitle{font-size:10.5pt;margin-bottom:1mm}
  .ssem{font-size:9pt;margin-bottom:1.5mm}

  /* Info */
  .info{font-size:7.5pt;line-height:3.5mm}

  /* Grid */
  .gt{margin:2mm 0 1.5mm;font-size:6pt}
  .gt th{font-size:6.5pt;padding:1pt;height:4.5mm}
  .thdn{font-size:6pt!important}
  .gt tbody tr{height:4.3mm}
  .gt tbody td{font-size:5.5pt;padding:0;overflow:hidden;line-height:1.15}
  .tc{font-size:5.5pt!important;white-space:nowrap}
  .entr{font-size:5.5pt!important;padding:0!important}

  /* Bottom */
  .bot{margin-top:1mm;gap:5mm}
  .sigs{flex:0 0 52mm}
  .sig{margin-bottom:1.5mm}
  .slbl{font-size:6.5pt;line-height:3mm}
  .sigimg{height:6mm}
  .ssp{height:5mm}
  .sname{font-size:7pt;line-height:3mm}
  .stit{font-size:6pt;line-height:2.5mm}
  .cl{font-size:6.5pt}
  .cl th{padding:1.5pt 2pt;font-size:6.5pt}
  .cl td{padding:1pt 2pt}
}
</style>
</head>
<body>

<div class="ctrl">
  <div class="ctrl-left">
    <div class="ctrl-title">Schedule Preview</div>
    <div class="ctrl-sub">Review the schedule, then click Print to save as PDF (choose A4, Landscape).</div>
  </div>
  <button class="btn-print" onclick="printSchedule()">Print / Save as PDF</button>
</div>

<div class="wrap">
${sheets}
</div>

<script>
/* Use CSS zoom (not transform) so browser paginates based on scaled dimensions */
function printSchedule() {
  var PX = 96 / 25.4;
  var targetW = 281 * PX;
  var targetH = 194 * PX;
  document.querySelectorAll('.sheet').forEach(function(s) {
    s.style.zoom = '1';
    var scale = Math.min(targetW / s.scrollWidth, targetH / s.scrollHeight, 1);
    if (scale < 0.99) s.style.zoom = scale.toFixed(4);
  });
  setTimeout(function() { window.print(); }, 80);
}

window.addEventListener('afterprint', function() {
  document.querySelectorAll('.sheet').forEach(function(s) { s.style.zoom = ''; });
});
</script>
</body>
</html>`;
}
