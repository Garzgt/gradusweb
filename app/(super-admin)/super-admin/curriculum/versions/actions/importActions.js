"use server";

import { revalidatePath } from "next/cache";
import { ROLES } from "../../../../../../config/roles";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import { parseCurriculumPdf } from "../services/pdfParserService";
import {
  SUBJECT_TYPE_PRESETS,
  normalizeSubjectCode,
  normalizeSubjectTitle,
} from "../../subjects/utils/subjectUtils";

async function assertSuperAdmin() {
  const session = await getSession();
  if (!session || session.role !== ROLES.SUPER_ADMIN) {
    return { success: false, message: "Only Super Admin can import curriculum subjects." };
  }
  return { success: true, session };
}

// Greedy longest-match split for concatenated prereq codes.
// E.g. "CC 213(E)ITELEC 1" → ["CC 213(E)", "ITELEC 1"]
// A match boundary is valid when the next char is uppercase (new code) or end-of-string.
function splitPrereqCodes(raw, knownCodes) {
  if (!raw || knownCodes.length === 0) return [];

  const str = raw.trim().replace(/\s+/g, " ").toUpperCase();
  // Longest codes tried first so "CC 213(E)" beats "CC 2"
  const sorted = [...knownCodes].sort((a, b) => b.length - a.length);

  const result = [];
  let pos = 0;

  while (pos < str.length) {
    // Skip stray spaces between codes
    while (pos < str.length && str[pos] === " ") pos++;
    if (pos >= str.length) break;

    let matched = false;
    for (const code of sorted) {
      if (str.startsWith(code, pos)) {
        const after = pos + code.length;
        // Boundary: end-of-string OR next char is uppercase (start of another code)
        if (after >= str.length || /[A-Z]/.test(str[after])) {
          result.push(code);
          pos = after;
          matched = true;
          break;
        }
      }
    }

    if (!matched) break; // remainder unresolvable
  }

  return result;
}

// Step 1: Receive PDF file, parse it, return subject preview data.
// Called from the client with FormData containing the PDF file.
export async function parseCurriculumPdfAction(formData) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  const file = formData.get("file");

  if (!file || typeof file === "string") {
    return { success: false, message: "No PDF file provided." };
  }

  const name = file.name ?? "";
  const isLikelyPdf =
    name.toLowerCase().endsWith(".pdf") ||
    file.type === "application/pdf";

  if (!isLikelyPdf) {
    return { success: false, message: "File must be a PDF (.pdf)." };
  }

  if (file.size > 15 * 1024 * 1024) {
    return { success: false, message: "PDF is too large (max 15 MB)." };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const { subjects, warnings } = await parseCurriculumPdf(arrayBuffer);

    if (subjects.length === 0) {
      return {
        success: false,
        message:
          "No subjects found. Make sure the PDF uses the standard DHVSU curriculum table format.",
      };
    }

    return { success: true, subjects, warnings: warnings ?? [] };
  } catch (err) {
    console.error("[parseCurriculumPdfAction]", err);
    return {
      success: false,
      message:
        "Failed to parse the PDF. Make sure it is a valid DHVSU curriculum file.",
    };
  }
}

// Step 2: Bulk insert the parsed subjects, then auto-link prerequisites.
// subjects: array of parsed subject objects from parseCurriculumPdfAction.
export async function importSubjectsAction(versionId, programId, subjects) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  if (!versionId || !programId) {
    return { success: false, message: "Missing version or program ID." };
  }

  if (!Array.isArray(subjects) || subjects.length === 0) {
    return { success: false, message: "No subjects to import." };
  }

  // Verify version exists once upfront
  const { data: version, error: vErr } = await supabaseAdmin
    .from("curriculum_versions")
    .select("id")
    .eq("id", versionId)
    .single();

  if (vErr || !version) {
    return { success: false, message: "Curriculum version not found." };
  }

  // Build all rows + collect raw prereq strings (pure CPU — no DB calls)
  const prereqMap = new Map(); // normalized subject_code → raw prereq string

  const rows = subjects.map((raw) => {
    const { _raw_prereqs, ...subject } = raw;

    const preset = SUBJECT_TYPE_PRESETS[subject.subject_type];
    const s = preset ? { ...subject, ...preset } : { ...subject };

    if (s.subject_type === "ojt") {
      s.delivery_pattern = "single_day";
      s.required_venue_type = "off_campus";
      s.required_venue_subtype = "External";
    }

    const row = {
      curriculum_version_id: versionId,
      program_id: programId,
      subject_code: normalizeSubjectCode(s.subject_code),
      title: normalizeSubjectTitle(s.title),
      year_level: s.year_level,
      semester: s.semester,
      lec_units: s.lec_units ?? 0,
      lab_units: s.lab_units ?? 0,
      credit_units: s.credit_units,
      subject_type: s.subject_type,
      delivery_pattern: s.delivery_pattern,
      required_venue_type: s.required_venue_type ?? null,
      required_venue_subtype: s.required_venue_subtype ?? null,
      color_hex: s.color_hex ?? "#3b82f6",
      is_active: s.is_active ?? true,
    };

    if (_raw_prereqs) prereqMap.set(row.subject_code, _raw_prereqs);

    return row;
  });

  // ── Insert subjects ───────────────────────────────────────────────────────

  // Fast path — single bulk INSERT (1 DB call for all subjects)
  const { error: bulkError } = await supabaseAdmin
    .from("subjects")
    .insert(rows);

  let inserted = 0;
  let skipped = 0;
  const errors = [];

  if (!bulkError) {
    inserted = rows.length;
  } else {
    // Fallback — bulk failed (likely duplicate codes).
    // Run rows in parallel chunks of 10 to identify new vs duplicate.
    const CHUNK = 10;

    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK);
      const settled = await Promise.allSettled(
        chunk.map((row) => supabaseAdmin.from("subjects").insert(row))
      );

      settled.forEach((outcome, j) => {
        const row = chunk[j];
        if (outcome.status === "rejected") {
          errors.push(`${row.subject_code}: ${outcome.reason?.message ?? "unknown error"}`);
          return;
        }
        const { error } = outcome.value;
        if (!error) {
          inserted++;
        } else if (error.code === "23505") {
          skipped++;
        } else {
          errors.push(`${row.subject_code}: ${error.message}`);
        }
      });
    }
  }

  // ── Link prerequisites ────────────────────────────────────────────────────

  let linked = 0;
  let unresolved = 0;

  if (prereqMap.size > 0) {
    // Fetch all subjects in this version to build code → id map
    const { data: versionSubjects } = await supabaseAdmin
      .from("subjects")
      .select("id, subject_code")
      .eq("curriculum_version_id", versionId);

    if (versionSubjects?.length > 0) {
      const codeToId = new Map(versionSubjects.map((s) => [s.subject_code, s.id]));
      const knownCodes = [...codeToId.keys()];

      const prereqRows = [];

      for (const [subjectCode, rawPrereqs] of prereqMap) {
        const subjectId = codeToId.get(subjectCode);
        if (!subjectId) continue;

        const resolved = splitPrereqCodes(rawPrereqs, knownCodes);

        if (resolved.length === 0) {
          unresolved++;
          continue;
        }

        for (const prereqCode of resolved) {
          const prereqId = codeToId.get(prereqCode);
          if (prereqId) {
            prereqRows.push({
              subject_id: subjectId,
              prerequisite_subject_id: prereqId,
            });
          } else {
            unresolved++;
          }
        }
      }

      if (prereqRows.length > 0) {
        const { error: prereqErr } = await supabaseAdmin
          .from("subject_prerequisites")
          .upsert(prereqRows, {
            onConflict: "subject_id,prerequisite_subject_id",
            ignoreDuplicates: true,
          });

        if (!prereqErr) {
          linked = prereqRows.length;
        } else {
          console.error("[importSubjectsAction] prereq upsert error:", prereqErr);
        }
      }
    }
  }

  if (inserted > 0) {
    const { data: program } = await supabaseAdmin.from("programs").select("code").eq("id", programId).maybeSingle();
    await writeAuditLog("subjects_imported", {
      userId: guard.session.user.id,
      metadata: { version_id: versionId, program_code: program?.code, inserted, skipped },
    });
  }

  revalidatePath("/super-admin/curriculum/subjects");

  return {
    success: inserted > 0 || (skipped > 0 && errors.length === 0),
    inserted,
    skipped,
    errors,
    linked,
    unresolved,
  };
}

// Fetch all subjects for a curriculum version with resolved prerequisite codes.
export async function fetchVersionSubjectsAction(versionId) {
  const guard = await assertSuperAdmin();
  if (!guard.success) return guard;

  if (!versionId) return { success: false, message: "Missing version ID." };

  const { data: subjects, error } = await supabaseAdmin
    .from("subjects")
    .select("id, subject_code, title, year_level, semester, lec_units, lab_units, credit_units, subject_type, color_hex")
    .eq("curriculum_version_id", versionId)
    .order("year_level")
    .order("semester")
    .order("subject_code");

  if (error) return { success: false, message: "Failed to load subjects." };

  if (!subjects || subjects.length === 0) {
    return { success: true, subjects: [], prereqMap: {} };
  }

  const subjectIds = subjects.map((s) => s.id);

  const { data: prereqs } = await supabaseAdmin
    .from("subject_prerequisites")
    .select("subject_id, prerequisite:prerequisite_subject_id(subject_code)")
    .in("subject_id", subjectIds);

  // subject_id → ["CC 213(E)", "ITELEC 1", ...]
  const prereqMap = {};
  for (const p of prereqs ?? []) {
    if (!prereqMap[p.subject_id]) prereqMap[p.subject_id] = [];
    prereqMap[p.subject_id].push(p.prerequisite.subject_code);
  }

  return { success: true, subjects, prereqMap };
}
