// Server-only: parses DHVSU-format curriculum PDFs using pdfjs-dist with position-based column detection.
// Column layout detected from actual PDF inspection (X coordinates are stable across DHVSU PDFs):
//   CODE  x < 100
//   TITLE 100 ≤ x < 305
//   LEC   305 ≤ x < 325   ← LEC comes before LAB in the PDF column order
//   LAB   325 ≤ x < 355
//   CREDIT 355 ≤ x < 400
//   PREREQ x ≥ 400

const COL = {
  titleStart: 100,
  lecStart: 305,
  labStart: 325,
  creditStart: 355,
  prereqStart: 400,
};

const SECTION_HEADER_RE =
  /\b(1st|2nd|3rd|4th)\s+Year\s*[-–]\s*(1st|2nd)\s+Semester\b/i;

const ORDINAL = { "1st": 1, "2nd": 2, "3rd": 3, "4th": 4 };

const SKIP_ROW_RE =
  /Total Units|SUBJECT CODE|DESCRIPTIVE TITLE|PRE-REQUISITE|CO-REQUISITE|^Page \d+ of|DON HONORIO|VENTURA STATE|Bachelor of|Curriculum for|STC-|^U$|^N$|^I$|^T$|^LAB$|^LEC$|^CREDIT$/i;

// Fixed colors for special subject types
const PE_COLOR   = "#16a34a"; // always green
const NSTP_COLOR = "#ffffff"; // always white

// General rotation palette (greens excluded — reserved for PE).
// Colors restart fresh every semester so they don't repeat within one sem.
const ROTATION_PALETTE = [
  "#3b82f6",
  "#2563eb",
  "#0f766e",
  "#ca8a04",
  "#ea580c",
  "#dc2626",
  "#be123c",
  "#7c3aed",
  "#4338ca",
  "#334155",
];

export async function parseCurriculumPdf(arrayBuffer) {
  // pdfjs-dist references these browser globals at module evaluation time.
  // Vercel/Node.js doesn't have them — stub them before the dynamic import
  // so they exist when the pdfjs bundle is first evaluated by Turbopack.
  // We only use getTextContent() so full canvas implementations are not needed.
  if (typeof globalThis.DOMMatrix === "undefined") {
    globalThis.DOMMatrix = class DOMMatrix {
      constructor(init) {
        const m = Array.isArray(init) && init.length === 6 ? init : [1, 0, 0, 1, 0, 0];
        [this.a, this.b, this.c, this.d, this.e, this.f] = m;
        this.m11 = this.a; this.m12 = this.b;
        this.m21 = this.c; this.m22 = this.d;
        this.m41 = this.e; this.m42 = this.f;
        this.is2D = true; this.isIdentity = !init;
      }
      multiply() { return new globalThis.DOMMatrix(); }
      inverse()  { return new globalThis.DOMMatrix(); }
      translate(x = 0, y = 0) { return new globalThis.DOMMatrix([1, 0, 0, 1, x, y]); }
      scale(sx = 1, sy = 1)  { return new globalThis.DOMMatrix([sx, 0, 0, sy, 0, 0]); }
      transformPoint(p) { return { x: p?.x ?? 0, y: p?.y ?? 0, z: 0, w: 1 }; }
    };
  }
  if (typeof globalThis.ImageData === "undefined") {
    globalThis.ImageData = class ImageData {
      constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); }
    };
  }
  if (typeof globalThis.Path2D === "undefined") {
    globalThis.Path2D = class Path2D {};
  }

  const { getDocument, GlobalWorkerOptions } = await import(
    "pdfjs-dist/legacy/build/pdf.mjs"
  );

  // Resolve worker via process.cwd()/node_modules.
  // Locally: cwd = project root, node_modules is right there.
  // Vercel: cwd = /var/task, worker file is included via outputFileTracingIncludes in next.config.ts.
  const { pathToFileURL } = await import("url");
  const path = await import("path");
  GlobalWorkerOptions.workerSrc = pathToFileURL(
    path.resolve(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs")
  ).href;

  const data = new Uint8Array(arrayBuffer);
  const doc = await getDocument({ data }).promise;

  const allRows = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();

    // Group text items by Y position (2-unit bucket for tolerance)
    const yMap = new Map();
    for (const item of content.items) {
      const str = item.str?.trim();
      if (!str) continue;
      const y = Math.round(item.transform[5] / 2) * 2;
      const x = Math.round(item.transform[4]);
      if (!yMap.has(y)) yMap.set(y, []);
      yMap.get(y).push({ x, str });
    }

    // Sort rows top-to-bottom (PDF Y axis is bottom-up, so sort descending)
    const pageRows = [...yMap.entries()]
      .sort(([ya], [yb]) => yb - ya)
      .map(([, items]) => items.sort((a, b) => a.x - b.x));

    allRows.push(...pageRows);
  }

  return parseRows(allRows);
}

function parseRows(rows) {
  const subjects = [];
  const warnings = [];
  let currentYear = null;
  let currentSem = null;
  let inSection = false;
  const semColorIdx = {};

  for (const items of rows) {
    if (!items.length) continue;

    const rowText = items.map((i) => i.str).join(" ");

    // Detect section header: "2nd Year - 1st Semester" etc.
    const sectionMatch = rowText.match(SECTION_HEADER_RE);
    if (sectionMatch) {
      const yr = sectionMatch[1].toLowerCase();
      const sm = sectionMatch[2].toLowerCase();
      currentYear = ORDINAL[yr] ?? null;
      currentSem = ORDINAL[sm] ?? null;
      inSection = true;
      continue;
    }

    if (!inSection) continue;

    // AGENTS.md: only year 1-4, semester 1-2
    if (!currentYear || currentYear < 1 || currentYear > 4) continue;
    if (!currentSem || currentSem < 1 || currentSem > 2) continue;

    // Skip non-subject rows
    if (SKIP_ROW_RE.test(rowText)) continue;
    if (/^\d+$/.test(rowText.trim())) continue; // lone numbers (totals)

    const subject = parseSubjectRow(items, currentYear, currentSem);
    if (!subject) continue;

    // Assign color — PE always green, NSTP always white,
    // everything else cycles through ROTATION_PALETTE without repeating within the same semester.
    const semKey = `${currentYear}-${currentSem}`;
    if (subject.subject_type === "pe") {
      subject.color_hex = PE_COLOR;
    } else if (subject.subject_type === "nstp") {
      subject.color_hex = NSTP_COLOR;
    } else {
      if (semColorIdx[semKey] === undefined) semColorIdx[semKey] = 0;
      subject.color_hex =
        ROTATION_PALETTE[semColorIdx[semKey] % ROTATION_PALETTE.length];
      semColorIdx[semKey]++;
    }

    subjects.push(subject);
  }

  if (subjects.length === 0) {
    warnings.push(
      "No subjects detected. Make sure the PDF follows the DHVSU curriculum table format."
    );
  }

  return { subjects, warnings };
}

function parseSubjectRow(items, yearLevel, semester) {
  const codeParts = [];
  const titleParts = [];
  let lec = null;
  let lab = null;
  let credit = null;
  const prereqParts = [];

  for (const { x, str } of items) {
    if (x < COL.titleStart) {
      codeParts.push(str);
    } else if (x < COL.lecStart) {
      titleParts.push(str);
    } else if (x < COL.labStart) {
      const n = parseFloat(str);
      if (Number.isFinite(n)) lec = n;
    } else if (x < COL.creditStart) {
      const n = parseFloat(str);
      if (Number.isFinite(n)) lab = n;
    } else if (x < COL.prereqStart) {
      const n = parseFloat(str);
      if (Number.isFinite(n)) credit = n;
    } else {
      prereqParts.push(str);
    }
  }

  const subjectCode = codeParts.join(" ").trim();
  const title = titleParts.join(" ").trim();

  if (!subjectCode || !title) return null;

  // Code must start uppercase and not look like a sentence
  if (!/^[A-Z]/.test(subjectCode)) return null;
  if (/[a-z]{5,}/.test(subjectCode)) return null; // long lowercase = likely title text

  // Need at least credit units
  if (credit === null || !Number.isFinite(credit) || credit <= 0) return null;

  const lecUnits = Number.isFinite(lec) ? lec : 0;
  const labUnits = Number.isFinite(lab) ? lab : 0;
  const creditUnits = credit;

  const subjectType = detectType(subjectCode, title, labUnits);
  const deliveryPattern = defaultDelivery(subjectType);
  const { venueType, venueSubtype } = defaultVenue(subjectType, labUnits);

  return {
    subject_code: subjectCode,
    title,
    year_level: yearLevel,
    semester,
    lec_units: lecUnits,
    lab_units: labUnits,
    credit_units: creditUnits,
    subject_type: subjectType,
    delivery_pattern: deliveryPattern,
    required_venue_type: venueType,
    required_venue_subtype: venueSubtype,
    // color_hex assigned in parseRows based on type + semester position
    is_active: true,
    _raw_prereqs: prereqParts.join(" ").trim() || null,
  };
}

function detectType(code, title, labUnits) {
  const up = code.toUpperCase();

  if (/^NSTP/.test(up)) return "nstp";
  if (/^(PE\s|PE$|PATHFIT)/.test(up)) return "pe";

  if (
    /^OJT/.test(up) ||
    up.endsWith("PRACT") ||
    /practicum|internship/i.test(title)
  ) {
    return "ojt";
  }

  if (labUnits > 0) return "lecture_lab";
  return "lecture_only";
}

function defaultDelivery(type) {
  if (["pe", "nstp", "ojt", "practicum"].includes(type)) return "single_day";
  if (type === "lecture_lab") return "split_lec_lab";
  return "flexible";
}

function defaultVenue(type, labUnits) {
  if (type === "pe" || type === "nstp") {
    return { venueType: null, venueSubtype: null };
  }
  if (type === "ojt" || type === "practicum") {
    return { venueType: "off_campus", venueSubtype: "External" };
  }
  if (type === "lecture_lab") {
    return { venueType: "lab", venueSubtype: null };
  }
  // lecture_only default
  return { venueType: "lecture", venueSubtype: "General" };
}
