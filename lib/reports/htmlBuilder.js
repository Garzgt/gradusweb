import { COLLEGE_MAP, SEMESTER_LABEL, VENUE_TYPE_LABEL } from './scheduleData.js';

// Layout/typography match the real campus-printed schedule
// (sampleSchedule/Schedule/firstSem/BSIT 1Sem 2026-2027.xlsx) — Arial Narrow,
// gray (not navy) chrome, "CLASS PROGRAM" title — kept in sync with
// excelBuilder.js so the PDF preview and the Excel download look the same.
// The grid window itself is no longer a fixed 7:00 AM-6:00 PM guess — the
// caller (the API route) passes dayStartTime/dayEndTime already
// reconstructed from the whole term's actual schedule_entries (see
// lib/schedulingHours.js's getTermScheduleDisplayBounds), not the live
// Generation Start/End Time config and not just this export's own
// selected entities — a 2-teacher export can't tell on its own whether
// those 2 happen to span the full generated window, so that
// reconstruction has to happen term-wide, upstream of this file.

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DEFAULT_DAY_END_TIME   = '17:30'; // matches lib/schedulingHours.js's own fallback
const DEFAULT_DAY_START_TIME = '07:00'; // matches lib/schedulingHours.js's own fallback

function timeToMin(t) { const [h,m] = t.split(':').map(Number); return h*60+m; }

function buildTimeSlotLabels(slotCount, base) {
  return Array.from({ length: slotCount }, (_, i) => {
    const m = base + i * 30;
    return `${String(Math.floor(m / 60)).padStart(2,'0')}:${String(m % 60).padStart(2,'0')}`;
  });
}

function fmtSlot(s, durationMins = 30) {
  const [h,m] = s.split(':').map(Number);
  const e  = h*60+m+durationMins;
  const eh = Math.floor(e/60), em = e%60;
  const fmt = (hh,mm) => `${hh%12||12}:${String(mm).padStart(2,'0')}`;
  return `${fmt(h,m)} - ${fmt(eh,em)}`;
}

const TEXT_DARK = '#1a1a1a'; // subject text color — always dark, even on dark fills, matching the real file

function esc(s) {
  return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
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


// Each occupied grid row gets its own cell (lineIndex 0/1/2 = subject/teacher/
// room) instead of one rowspan'd cell with <br> line breaks — a 1-hour block
// (2 rows) shows subject+teacher only; room only appears if the block is
// tall enough (3+ rows) to fit a third line. Matches the real file, where
// each line is its own row, not a single cramped multi-line cell.
// `breaks` (teacher sheets only — [] for Section/Venue) are placed in a
// SECOND pass, after every real entry, and only into a cell that's still
// `null` — a break never overwrites/hides a real class (mirrors the
// on-screen grid's own z-index precedence, and excelBuilder.js's matching
// "Place breaks runs after Place entries, checks usedCells" rule). This
// same `grid` is also what the hourly-merge decision in sheetHtml reads, so
// a break's cells have to land here BEFORE that decision runs, not drawn
// separately afterward — otherwise the merge pass could already fuse two
// rows a break is about to occupy.
function buildGrid(entries, slotCount, base, breaks = []) {
  const grid = {};
  for (let d = 1; d <= 6; d++) grid[d] = Array(slotCount).fill(null);
  for (const entry of entries ?? []) {
    const day   = Number(entry.day_of_week);
    if (day < 1 || day > 6) continue;
    const start = Math.round((timeToMin(entry.start_time) - base) / 30);
    const end   = Math.round((timeToMin(entry.end_time)   - base) / 30);
    const span  = end - start;
    if (span <= 0 || start < 0 || start >= slotCount) continue;
    for (let s = start; s < Math.min(start + span, slotCount); s++) {
      grid[day][s] = { entry, lineIndex: s - start };
    }
  }
  for (const brk of breaks ?? []) {
    const day   = Number(brk.day_of_week);
    if (day < 1 || day > 6) continue;
    const start = Math.round((timeToMin(brk.start_time) - base) / 30);
    const end   = Math.round((timeToMin(brk.end_time)   - base) / 30);
    const span  = end - start;
    if (span <= 0 || start < 0 || start >= slotCount) continue;
    for (let s = start; s < Math.min(start + span, slotCount); s++) {
      if (grid[day][s]) continue; // a real class already occupies this slot
      grid[day][s] = { isBreak: true };
    }
  }
  return grid;
}

function sheetHtml(info1, info2, info1Label, info2Label, entries, courseRows, term, type, slotCount, timeSlots, signatories, base, gridHourlyView, otherTasks = [], teacherDetails = null, breaks = []) {
  const termLabel = term?.is_summer ? 'Summer Term' : `${SEMESTER_LABEL[term?.semester] ?? 'First'} Semester`;
  const isTeacherDoc = type === 'teacher';
  const grid     = buildGrid(entries, slotCount, base, breaks);

  // ── Hour-pair merge plan (hourly display mode only) ─────────────
  // Mirrors the live Manage grid's rule (lib/timeGrid.js's canMerge /
  // ViewScheduleTable.jsx), adapted to this file's table/rowspan primitive
  // (no CSS grid here):
  //   - the ruler ALWAYS merges a complete hour-pair, independent of
  //     occupancy — its styling never varies with what's scheduled.
  //   - a day column only merges when BOTH halves of the pair are empty
  //     (grid[d][i] and grid[d][i+1] are both null, already computed
  //     above — nothing recomputed here). If either half has an entry,
  //     both rows render separately, completely unchanged — an entry's
  //     own multi-row lineIndex text/color is never touched or absorbed.
  // Trailing/leading orphans (i+1 out of range, or slot i's own start
  // isn't on the hour) simply never set rulerMergeStart[i], so they fall
  // straight through to the normal single-row branch below.
  const rulerMergeStart = Array(slotCount).fill(false);
  const dayMergeStart   = {};
  for (let d = 1; d <= 6; d++) dayMergeStart[d] = Array(slotCount).fill(false);

  if (gridHourlyView) {
    for (let i = 0; i < slotCount; i++) {
      const isHourSlot = Number(timeSlots[i].split(':')[1]) === 0;
      if (!isHourSlot || i + 1 >= slotCount) continue;
      rulerMergeStart[i] = true;
      for (let d = 1; d <= 6; d++) {
        if (!grid[d][i] && !grid[d][i + 1]) dayMergeStart[d][i] = true;
      }
    }
  }

  // ── Grid rows ──────────────────────────────────────────────
  // Tracks rows a break's own rowspan already covers — independent of
  // gridHourlyView's ruler/day merging above (a break centers its label
  // across its full span at BOTH granularities, not just the hourly view).
  const brkConsumed = {};
  for (let d = 1; d <= 6; d++) brkConsumed[d] = Array(slotCount).fill(false);

  let gridRows = '';
  for (let i = 0; i < slotCount; i++) {
    let cells = '';

    // Time column
    if (rulerMergeStart[i]) {
      cells += `<td class="tc" rowspan="2">${esc(fmtSlot(timeSlots[i], 60))}</td>`;
    } else if (!(gridHourlyView && i > 0 && rulerMergeStart[i - 1])) {
      cells += `<td class="tc">${esc(fmtSlot(timeSlots[i]))}</td>`;
    }
    // else: second half of a ruler-merged pair — the previous row's
    // rowspan="2" already covers it, emit nothing for the time column.

    for (let d = 1; d <= 6; d++) {
      if (dayMergeStart[d][i]) {
        cells += `<td class="ec" rowspan="2"></td>`;
        continue;
      }
      if (gridHourlyView && i > 0 && dayMergeStart[d][i - 1]) {
        continue; // absorbed by the previous row's rowspan — emit nothing
      }
      if (brkConsumed[d][i]) continue; // absorbed by an earlier row's break rowspan

      const cell = grid[d][i];
      if (!cell) { cells += `<td class="ec"></td>`; continue; }

      if (cell.isBreak) {
        // One cell with a real rowspan across the break's whole contiguous
        // run (not one row per slot), so "Break Time" sits vertically
        // centered via .brk's own vertical-align — whether the run is an
        // odd or even number of rows. A run can end early if a real class
        // happens to occupy a slot in the middle of the break window (rare,
        // but the grid itself already guarantees a class always wins that
        // slot — see buildGrid) — this just stops the span there instead of
        // spanning over it.
        let span = 1;
        while (i + span < slotCount && grid[d][i + span]?.isBreak) span++;
        for (let k = 1; k < span; k++) brkConsumed[d][i + k] = true;
        cells += `<td class="brk" rowspan="${span}">Break Time</td>`;
        continue;
      }

      const { entry, lineIndex } = cell;
      const subj    = entry.subjects ?? {};
      const teacher = entry.teachers ?? null;
      const venue   = entry.venues   ?? {};
      const section = entry.sections ?? {};
      const color   = subj.color_hex ?? '#3b82f6';
      const fg      = TEXT_DARK;

      let l1 = esc(subj.subject_code ?? '');
      let l2 = '', l3 = '';

      if (type === 'teacher') {
        l2 = esc(section.section_code ?? '');
        l3 = esc(venue.name ?? '');
      } else if (type === 'venue') {
        l2 = esc(section.section_code ?? '');
        l3 = teacher ? esc(teacherInitials(teacher)) : '';
      } else {
        l2 = teacher ? esc(teacherInitials(teacher)) : '';
        l3 = esc(venue.name ?? '');
      }

      const lines = [l1, l2, l3];
      const text  = lines[lineIndex] ?? '';
      const cls   = lineIndex === 0 ? 'entr first' : 'entr';
      cells += `<td class="${cls}" style="background:${color};color:${fg}">${text}</td>`;
    }
    gridRows += `<tr>${cells}</tr>`;
  }

  // ── "No. of Hours" footer row (teacher sheets only) — one total per
  // day, under the last time-slot row, matching the real campus form.
  let hoursRowHtml = '';
  if (type === 'teacher') {
    const dayTotalsMin = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const entry of entries ?? []) {
      const day = Number(entry.day_of_week);
      if (day < 1 || day > 6) continue;
      const mins = timeToMin(entry.end_time) - timeToMin(entry.start_time);
      if (mins > 0) dayTotalsMin[day] += mins;
    }
    let hrCells = `<td class="tc hrlbl">No. of Hours</td>`;
    for (let d = 1; d <= 6; d++) {
      const hrs = dayTotalsMin[d] / 60;
      hrCells += `<td class="hrval">${hrs > 0 ? (Number.isInteger(hrs) ? hrs : hrs.toFixed(1)) : ''}</td>`;
    }
    hoursRowHtml = `<tr>${hrCells}</tr>`;
  }

  // ── Course list (Section/Venue) ───────────────────────────────
  let clRows = '';
  let total  = 0;
  for (const cr of courseRows ?? []) {
    const color = cr.color_hex ?? '#3b82f6';
    const fg    = TEXT_DARK;
    const u     = Number(cr.credit_units ?? 0);
    total += u;
    clRows += `<tr>
      <td style="background:${color};color:${fg};text-align:center">${esc(cr.subject_code??'')}</td>
      <td style="text-align:center">${esc(cr.title??'')}</td>
      <td style="text-align:center">${esc(formatUnitsDisplay(cr))}</td>
    </tr>`;
  }
  clRows += `<tr>
    <td colspan="2" style="font-weight:700;text-align:right;padding-right:3pt">Total</td>
    <td style="font-weight:700;text-align:center">${total}</td>
  </tr>`;

  // ── Teacher-only bottom-right summary (replaces the single course table
  // with 4 blocks, matching the real "Individual Teaching Load" form) ──
  let teacherSummaryHtml = '';
  if (type === 'teacher') {
    // Grouped by subject_code, not subjects.id — the same course can exist
    // as multiple distinct `subjects` rows (one per curriculum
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
    let tuRows = '';
    for (const { subject, sectionIds } of subjectRows) {
      const sections = sectionIds.size;
      const credit = Number(subject.credit_units ?? 0);
      const totalUnits = credit * sections;
      teachingUnitsTotal += totalUnits;
      tuRows += `<tr>
        <td>${esc(subject.subject_code ?? '')}</td>
        <td style="text-align:center">${credit}</td>
        <td style="text-align:center">${sections}</td>
        <td style="text-align:center">${totalUnits}</td>
      </tr>`;
    }
    tuRows += `<tr>
      <td colspan="3" style="font-weight:700;text-align:right;padding-right:3pt">Total</td>
      <td style="font-weight:700;text-align:center">${teachingUnitsTotal}</td>
    </tr>`;

    // Lecture/Laboratory hours — actual scheduled clock-hours, split by
    // each entry's own session_type. NOT lec_units/lab_units × section
    // count: curriculum-configured units can diverge from the real
    // scheduled block length (e.g. BSIT's split lec/lab pattern hardcodes
    // 2h/3h regardless of the subject's configured units), so that would
    // silently misreport this stat against what the grid above actually
    // shows.
    let lectureHours = 0, labHours = 0;
    for (const entry of entries ?? []) {
      const mins = timeToMin(entry.end_time) - timeToMin(entry.start_time);
      if (mins <= 0) continue;
      const hrs = mins / 60;
      if (entry.session_type === 'lab') labHours += hrs;
      else lectureHours += hrs;
    }
    const fmtHrs = (h) => Number.isInteger(h) ? h : Number(h.toFixed(1));

    const otherTaskHours = (otherTasks ?? []).reduce((sum, t) => sum + Number(t.hours_per_week ?? 0), 0);
    const grandTotal = lectureHours + labHours + otherTaskHours;

    let otRows = '';
    if (!otherTasks || otherTasks.length === 0) {
      otRows = `<tr><td colspan="2" class="tunone">None</td></tr>`;
    } else {
      for (const t of otherTasks) {
        otRows += `<tr>
          <td>${esc(t.task_name ?? '')}</td>
          <td style="text-align:center">${Number(t.hours_per_week ?? 0)}</td>
        </tr>`;
      }
      otRows += `<tr>
        <td style="font-weight:700;text-align:right;padding-right:3pt">Total</td>
        <td style="font-weight:700;text-align:center">${otherTaskHours}</td>
      </tr>`;
    }

    // courseRows arrives pre-sorted title-first (see buildPreviewHtml) so
    // matching titles end up adjacent here — a GE subject offered under
    // different codes per program (e.g. USELF 133 / SOCSCI 113A, both
    // "Understanding the Self") gets ONE title cell, spanned via rowspan
    // across every code row it covers, instead of repeating the same text
    // once per code.
    let subjRows = '';
    const subjList = courseRows ?? [];
    for (let i = 0; i < subjList.length; i++) {
      const cr = subjList[i];
      const isGroupStart = i === 0 || (subjList[i - 1].title ?? '') !== (cr.title ?? '');
      if (!isGroupStart) {
        subjRows += `<tr>
          <td style="text-align:center">${esc(cr.subject_code ?? '')}</td>
          <td style="text-align:center">${esc(formatUnitsDisplay(cr))}</td>
        </tr>`;
        continue;
      }
      let span = 1;
      while (i + span < subjList.length && (subjList[i + span].title ?? '') === (cr.title ?? '')) span++;
      subjRows += `<tr>
        <td style="text-align:center">${esc(cr.subject_code ?? '')}</td>
        <td rowspan="${span}" style="text-align:center">${esc(cr.title ?? '')}</td>
        <td style="text-align:center">${esc(formatUnitsDisplay(cr))}</td>
      </tr>`;
    }

    // Counts distinct TITLES, not distinct course codes — a GE subject
    // offered under different codes per program (e.g. USELF 133 /
    // SOCSCI 113A, both "Understanding the Self") is one actual preparation
    // for the teacher, not two, since it's the same lesson content either way.
    const distinctPrepTitles = new Set(
      subjectRows.map(({ subject }) => (subject.title ?? '').trim().toLowerCase())
    );

    teacherSummaryHtml = `
      <div class="tstats">
        <div class="tstatrow"><span>No. of Lecture Hours</span><strong>${fmtHrs(lectureHours)}</strong></div>
        <div class="tstatrow"><span>No. of Laboratory Hours</span><strong>${fmtHrs(labHours)}</strong></div>
        <div class="tstatrow"><span>Other Task(s)</span><strong>${fmtHrs(otherTaskHours)}</strong></div>
        <div class="tstatrow tstattotal"><span></span><strong>${fmtHrs(grandTotal)}</strong></div>
        <div class="tstatrow"><span>No. of Preparation(s)</span><strong>${distinctPrepTitles.size}</strong></div>
      </div>

      <p class="tblhead">SUMMARY OF TEACHING UNITS</p>
      <table class="tu">
        <thead><tr><th>Course Code</th><th>Credit Units</th><th>No. of Section(s)</th><th>Total Units</th></tr></thead>
        <tbody>${tuRows}</tbody>
      </table>

      <p class="tblhead">SUBJECTS</p>
      <table class="tu">
        <thead><tr><th>Course Code</th><th>Course Title</th><th>Lec / (Lab) Units</th></tr></thead>
        <tbody>${subjRows}</tbody>
      </table>

      <p class="tblhead">OTHER TASKS</p>
      <table class="tu">
        <thead><tr><th>Tasks</th><th>Total Hrs</th></tr></thead>
        <tbody>${otRows}</tbody>
      </table>
    `;
  }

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

    <h2 class="stitle">${isTeacherDoc ? 'INDIVIDUAL TEACHING LOAD' : type === 'venue' ? 'ROOM &amp; VENUE SCHEDULE' : 'CLASS PROGRAM'}</h2>
    <p  class="ssem">${esc(termLabel)}, A.Y. ${esc(term?.school_year??'')}</p>

    ${isTeacherDoc ? `
    <div class="infogrid">
      <div class="infocell"><span class="ilbl">Name:</span> <strong>${esc(info2)}</strong></div>
      <div class="infocell"><span class="ilbl">Designation:</span> ${esc(teacherDetails?.designation || '')}</div>
      <div class="infocell"><span class="ilbl">Position:</span> ${esc(teacherDetails?.position || '')}</div>
      <div class="infocell"><span class="ilbl">Appointment Status:</span> ${esc(teacherDetails?.appointment_status || '')}</div>
    </div>
    ` : `
    <div class="info"><span class="ilbl">${esc(info1Label)}</span> <strong>${esc(info1)}</strong></div>
    <div class="info"><span class="ilbl">${esc(info2Label)}:</span> ${esc(info2)}</div>
    `}

    <table class="gt">
      <thead>
        <tr>
          <th class="thtime" rowspan="2">Time</th>
          <th colspan="6" class="thday">Day</th>
        </tr>
        <tr>${DAYS.map(d=>`<th class="thdn">${d}</th>`).join('')}</tr>
      </thead>
      <tbody>${gridRows}${hoursRowHtml}</tbody>
    </table>

    <div class="bot">
      <div class="sigs">
        ${(signatories ?? []).map((sig) => `
        <div class="sig">
          <div class="slbl">${esc(sig.label)}</div>
          ${sig.signature_url
            ? `<img src="${esc(sig.signature_url)}" class="sigimg" alt="">`
            : `<div class="ssp"></div>`}
          <div class="sname">${esc(sig.name)}</div>
          <div class="stit">${(sig.title ?? '').split('\n').map(esc).join('<br>')}</div>
        </div>`).join('')}
      </div>

      <div class="cltbl">
        ${type === 'teacher' ? teacherSummaryHtml : `
        <table class="cl">
          <thead><tr><th>Course Code</th><th>Course Title</th><th>Units</th></tr></thead>
          <tbody>${clRows}</tbody>
        </table>`}
      </div>
    </div>
  </div>`;
}

// ── Public export ─────────────────────────────────────────────

export function buildPreviewHtml({ type, entities, term, dayEndTime = DEFAULT_DAY_END_TIME, dayStartTime = DEFAULT_DAY_START_TIME, signatories = [], gridHourlyView = false }) {
  const base      = timeToMin(dayStartTime);
  const slotCount = Math.max(1, Math.round((timeToMin(dayEndTime) - base) / 30));
  const timeSlots = buildTimeSlotLabels(slotCount, base);

  let sheets = '';
  for (const entity of entities ?? []) {
    let info1 = '', info2 = '', lbl1 = 'College', lbl2 = 'Section';
    let entries = entity.entries ?? [];

    if (type === 'section') {
      const pc = entity.programs?.code ?? '';
      info1 = COLLEGE_MAP[pc] ?? pc;
      info2 = entity.section_code ?? '';
    } else if (type === 'teacher') {
      // A teacher can carry multiple department tags (or none) — unlike a
      // section's single program_id, so "College" is joined from whichever
      // departments this teacher is actually tagged with.
      info1 = (entity.department_tags ?? []).map((code) => COLLEGE_MAP[code] ?? code).join(' / ') || '—';
      info2 = `${entity.last_name??''}, ${entity.first_name??''}`;
      lbl1  = 'College';
      lbl2  = 'Teacher';
    } else if (type === 'venue') {
      info1 = VENUE_TYPE_LABEL[entity.venue_type] ?? entity.venue_type ?? '';
      info2 = entity.name ?? '';
      lbl1  = 'Venue Type';
      lbl2  = 'Room / Venue';
    }

    // Deduped by subject_code, not subjects.id — the same course can exist
    // as multiple distinct `subjects` rows (one per curriculum
    // version/program/year level sharing the same code), which would
    // otherwise list it twice in the course table instead of once.
    const subjectMap = new Map();
    for (const e of entries) {
      const s = e.subjects ?? {};
      const code = (s.subject_code ?? '').trim();
      if (code && !subjectMap.has(code)) subjectMap.set(code, s);
    }
    // Teacher sheets sort title-first, not just by code — sheetHtml's own
    // SUBJECTS table merges adjacent rows that share a title (e.g. USELF 133
    // and SOCSCI 113A both being "Understanding the Self"), which only works
    // if matching titles actually end up next to each other here. Section/
    // venue sheets don't merge, so they stay sorted by code alone.
    const courseRows = [...subjectMap.values()].sort((a, b) => {
      if (type === 'teacher') {
        const byTitle = (a.title ?? '').localeCompare(b.title ?? '');
        if (byTitle !== 0) return byTitle;
      }
      return (a.subject_code ?? '').localeCompare(b.subject_code ?? '');
    });
    const teacherDetails = type === 'teacher'
      ? { position: entity.position, designation: entity.designation, appointment_status: entity.appointment_status }
      : null;
    sheets += sheetHtml(info1, info2, lbl1, lbl2, entries, courseRows, term, type, slotCount, timeSlots, signatories, base, gridHourlyView, entity.otherTasks ?? [], teacherDetails, entity.breaks ?? []);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Schedule Preview</title>
<style>
/* ── Reset ──────────────────────────────────── */
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Arial Narrow',Arial,sans-serif;font-size:8pt;background:#dde2ea}

/* ── Print-button bar (screen only) ─────────── */
.ctrl{
  position:fixed;top:0;left:0;right:0;z-index:100;
  background:#4a4a4a;color:#fff;
  display:flex;align-items:center;justify-content:space-between;
  padding:10px 20px;gap:12px;
}
.ctrl-left{display:flex;flex-direction:column;gap:2px}
.ctrl-title{font-size:14px;font-weight:700}
.ctrl-sub{font-size:11px;opacity:.7}
.btn-print{
  padding:8px 20px;border-radius:7px;
  background:#fff;color:#333;
  font-size:13px;font-weight:700;border:none;cursor:pointer;
}
.btn-print:hover{background:#eee}

/* ── Screen wrapper ──────────────────────────── */
.wrap{padding:60px 16px 24px;display:flex;flex-direction:column;gap:24px;align-items:center}

/* ── One schedule sheet ──────────────────────── */
.sheet{
  background:#fff;
  border:1px solid #bbb;
  box-shadow:0 2px 12px rgba(0,0,0,.12);
  padding:6mm 7mm 5mm;
  width:210mm;
  font-family:'Arial Narrow',Arial,sans-serif;
  font-size:8pt;
  color:#111;
}

/* ── School header ───────────────────────────── */
.hdr{
  display:flex;align-items:center;justify-content:space-between;
  gap:4mm;margin-bottom:2mm;
}
.logo{width:16mm;height:16mm;object-fit:cover;border-radius:50%;flex-shrink:0}
.school{text-align:center;flex:1;line-height:1.4;font-size:7.5pt}
.sn{font-size:10pt!important;font-weight:700!important;display:block}
.cn{font-size:9pt!important;font-weight:700!important;display:block}

/* ── Title / subtitle ────────────────────────── */
.stitle{text-align:center;font-size:11pt;font-weight:700;margin-bottom:1mm}
.ssem{text-align:center;font-size:9pt;font-weight:700;margin-bottom:1.5mm}

/* ── Info rows ───────────────────────────────── */
.info{font-size:8pt;line-height:3.8mm;margin:0}
.ilbl{color:#444}

/* ── Teacher-only details strip (replaces .info for type=teacher) ── */
.infogrid{
  display:grid;grid-template-columns:1fr 1fr;
  gap:0.3mm 6mm;margin:0.5mm 0 1.5mm;font-size:8pt;
}
.infocell{line-height:3.8mm}

/* ── Timetable grid ──────────────────────────── */
.gt{
  width:100%;border-collapse:collapse;
  margin:2.5mm 0 1.5mm;
  table-layout:fixed;
  font-size:6pt;
}
.thtime{width:24mm}
.gt th{
  background:#bfbfbf;color:#111;font-weight:700;
  text-align:center;padding:2pt 1pt;
  border:0.5pt solid #999;font-size:6.5pt;
  line-height:1.3;
}
.thdn{background:#bfbfbf!important;font-size:6pt!important;font-weight:400!important}
.tc{
  text-align:left;font-size:5.5pt;color:#333;
  padding:0 1pt;border:0.5pt solid #ccc;background:#fff;
  white-space:nowrap;line-height:1.2;
}
.ec{border:0.5pt solid #e4eaf2;background:#fff}
.entr{
  text-align:center;font-size:6pt;
  padding:1pt;border:0.5pt solid rgba(0,0,0,.25);
  vertical-align:middle;line-height:1.25;
}
.entr.first{font-weight:700}
/* Break Time block — same box model as .entr but a muted diagonal-stripe
   fill instead of a subject's solid color_hex, so it reads as "not a real
   class" at a glance. Matches the on-screen Teacher Schedule modal's own
   .breakBlock treatment. */
.brk{
  text-align:center;font-size:6pt;font-weight:700;font-style:italic;color:#475569;
  padding:1pt;border:0.5pt solid rgba(0,0,0,.25);
  vertical-align:middle;line-height:1.25;
  background:repeating-linear-gradient(135deg,#e2e8f0,#e2e8f0 2pt,#cbd5e1 2pt,#cbd5e1 4pt);
}

/* ── Bottom section ──────────────────────────── */
.bot{display:flex;gap:5mm;align-items:flex-start;margin-top:1.5mm}
.sigs{flex:0 0 55mm;display:flex;flex-direction:column;gap:0}
.sig{margin-bottom:1.5mm}
.slbl{font-size:6.5pt;color:#444;line-height:1.4}
.sigimg{height:6.5mm;width:auto;max-width:20mm;margin:1mm 0 0.5mm}
.ssp{height:5mm}
.sname{font-size:7pt;font-weight:700;border-top:0.5pt solid #333;padding-top:0.5mm;line-height:3.5mm}
.stit{font-size:6pt;color:#555;line-height:2.6mm}
.cltbl{flex:1;overflow:hidden}
.cl{width:100%;border-collapse:collapse;font-size:6.5pt}
.cl th{
  background:#a6a6a6;color:#111;font-weight:700;
  padding:2pt 3pt;text-align:center;border:0.5pt solid #999;
}
.cl td{border:0.5pt solid #ccc;padding:1pt 2.5pt;line-height:1.3}

/* ── Teacher-only footer additions ───────────────── */
.hrlbl{font-weight:700}
.hrval{
  text-align:center;font-size:6pt;font-weight:700;
  padding:1pt;border:0.5pt solid #ccc;background:#f2f2f2;
}
.tstats{display:flex;flex-direction:column;margin-bottom:1mm}
.tstatrow{
  display:flex;justify-content:space-between;gap:4pt;
  font-size:6.5pt;line-height:1.6;border-bottom:0.5pt solid #eee;padding:0.3mm 0;
}
.tstatrow strong{font-weight:700}
.tstattotal{border-top:0.75pt solid #333;border-bottom:none;margin-top:0.3mm;padding-top:0.6mm}
.tblhead{font-size:6.5pt;font-weight:700;text-decoration:underline;text-align:center;margin:1.5mm 0 0.5mm}
.tu{width:100%;border-collapse:collapse;font-size:6pt;margin-bottom:1mm}
.tu th{
  background:#a6a6a6;color:#111;font-weight:700;
  padding:2pt 3pt;text-align:center;border:0.5pt solid #999;
}
.tu td{border:0.5pt solid #ccc;padding:1pt 2.5pt;line-height:1.3}
.tunone{text-align:center;color:#888;font-style:italic;padding:2pt}

/* ════════════════════════════════════════════════
   PRINT  — A4 Portrait  (210 × 297 mm)
   Margins: 8mm each side → printable 194 × 281 mm
   ════════════════════════════════════════════════ */
@media print{
  *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
  body{background:none}
  .ctrl{display:none!important}
  .wrap{padding:0;gap:0;display:block}

  @page{size:A4 portrait;margin:8mm}

  .sheet{
    width:194mm;
    padding:0;
    border:none;
    box-shadow:none;
    page-break-after:always;
    break-after:page;
    display:block;
    overflow:hidden;
    font-size:6.5pt;
  }

  /* Header */
  .hdr{margin-bottom:1.5mm}
  .logo{width:14mm;height:14mm}
  .school{font-size:6.5pt}
  .sn{font-size:9pt!important}
  .cn{font-size:8pt!important}

  /* Title */
  .stitle{font-size:10pt;margin-bottom:0.8mm}
  .ssem{font-size:8.5pt;margin-bottom:1mm}

  /* Info */
  .info{font-size:7pt;line-height:3.2mm}
  .infogrid{font-size:7pt;gap:0.2mm 5mm}
  .infocell{line-height:3.2mm}

  /* Grid */
  .gt{margin:1.5mm 0 1mm;font-size:5pt}
  .thtime{width:22mm!important}
  .gt th{font-size:5.5pt;padding:1pt;height:4mm}
  .thdn{font-size:5pt!important}
  .gt tbody tr{height:5.8mm}
  .gt tbody td{font-size:5pt;padding:0;overflow:hidden;line-height:1.1}
  .tc{font-size:5pt!important;white-space:nowrap}
  .entr{font-size:5pt!important;padding:0!important;line-height:1.1}
  .brk{font-size:5pt!important;padding:0!important;line-height:1.1}

  /* Bottom */
  .bot{margin-top:1mm;gap:4mm}
  .sigs{flex:0 0 50mm}
  .sig{margin-bottom:1mm}
  .slbl{font-size:6pt;line-height:2.8mm}
  .sigimg{height:5.5mm}
  .ssp{height:4.5mm}
  .sname{font-size:6.5pt;line-height:2.8mm}
  .stit{font-size:5.5pt;line-height:2.3mm}
  .cl{font-size:6pt}
  .cl th{padding:1pt 2pt;font-size:6pt}
  .cl td{padding:0.8pt 2pt}

  .hrval{font-size:5.5pt}
  .tstatrow{font-size:6pt;line-height:1.4}
  .tblhead{font-size:6pt;margin:1mm 0 0.4mm}
  .tu{font-size:5.5pt}
  .tu th{padding:1pt 2pt;font-size:5.5pt}
  .tu td{padding:0.8pt 2pt}
}
</style>
</head>
<body>

<div class="ctrl">
  <div class="ctrl-left">
    <div class="ctrl-title">Schedule Preview</div>
    <div class="ctrl-sub">Review the schedule, then click Print to save as PDF (choose A4, Portrait).</div>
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
  var targetW = 194 * PX;  // A4 portrait printable width  (194mm)
  var targetH = 281 * PX;  // A4 portrait printable height (281mm)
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
