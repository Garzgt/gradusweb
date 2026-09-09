"use client";
import { useState, useCallback } from "react";
import styles from "../page.module.css";

function IconCheck() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconX() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function formatSeverity(severity) {
  const value = Number(severity || 4);
  if (value <= 1) return `S${value} Critical`;
  if (value === 2) return 'S2 High';
  if (value === 3) return 'S3 Medium';
  return `S${value} Low`;
}

function formatTeacherBlockReasons(counts) {
  const reasons = counts?.teacher_block_reasons ?? null;
  if (!reasons) return null;

  const entries = Object.entries(reasons).filter(([, value]) => Number(value) > 0);
  if (entries.length === 0) return null;

  return entries.map(([key, value]) => `${key}=${value}`).join(', ');
}

// Section's own day-cap context — e.g. "BEED Year 4 capped at 1 day/week" —
// folded into the same line so a tight cap is visible right where the
// venue_slots=0 count is, instead of requiring a cross-reference against the
// separate day-cap table at the top of the report.
function formatSectionDayCap(counts) {
  if (counts?.section_max_days_per_week == null) return null;
  return `section day-cap=${counts.section_max_days_per_week}/wk (using ${counts.section_scheduled_day_count})`;
}

function formatSlotCounts(counts) {
  if (!counts) return null;
  const base = `slots section=${counts.section_slots}, teacher=${counts.teacher_slots}, venue=${counts.venue_slots}; days section=${counts.section_days}, teacher=${counts.teacher_days}, venue=${counts.venue_days}`;
  const teacherMetaParts = [];
  if (Number.isFinite(counts.assigned_teachers)) teacherMetaParts.push(`assigned=${counts.assigned_teachers}`);
  if (Number.isFinite(counts.qualified_teachers)) teacherMetaParts.push(`active=${counts.qualified_teachers}`);
  const teacherMeta = teacherMetaParts.length > 0 ? `; teachers ${teacherMetaParts.join(', ')}` : '';
  const blockers = formatTeacherBlockReasons(counts);
  const blockerText = blockers ? `; blockers ${blockers}` : '';
  const dayCap = formatSectionDayCap(counts);
  const dayCapText = dayCap ? `; ${dayCap}` : '';
  return `${base}${teacherMeta}${blockerText}${dayCapText}`;
}

// Named, per-teacher load snapshot — answers "who exactly is the bottleneck,
// and how full is their week" directly in the report, which previously
// required a separate database lookup to find out.
function formatTeacherSummaries(counts) {
  const list = counts?.teacher_summaries;
  if (!list || list.length === 0) return null;
  return list
    .map((t) => {
      const cap = t.max_teaching_days != null ? `${t.scheduled_day_count}/${t.max_teaching_days}` : `${t.scheduled_day_count}`;
      const days = (t.scheduled_days || []).map((d) => DAY_SHORT_LABEL[d] ?? d).join(',') || 'none yet';
      return `${t.name} (${cap} days used: ${days})`;
    })
    .join(' | ');
}

function formatTeacherSummaryLine(counts) {
  const summary = formatTeacherSummaries(counts);
  return summary ? [`     Teachers: ${summary}`] : [];
}

function formatSlotDiagnosticsLines(diagnostics) {
  if (!diagnostics) return [];

  if (diagnostics.pattern === 'flexible') {
    return [
      `     Diagnostics (3h): ${formatSlotCounts(diagnostics.slot_counts_3h)}`,
      ...formatTeacherSummaryLine(diagnostics.slot_counts_3h),
      `     Diagnostics (1.5h): ${formatSlotCounts(diagnostics.slot_counts_1_5h)}`,
      ...formatTeacherSummaryLine(diagnostics.slot_counts_1_5h),
    ];
  }

  if (diagnostics.pattern === 'split_lec_lab') {
    return [
      `     Diagnostics (lecture): ${formatSlotCounts(diagnostics.slot_counts_lecture)}`,
      ...formatTeacherSummaryLine(diagnostics.slot_counts_lecture),
      `     Diagnostics (lab): ${formatSlotCounts(diagnostics.slot_counts_lab)}`,
      ...formatTeacherSummaryLine(diagnostics.slot_counts_lab),
    ];
  }

  const duration = diagnostics.duration_hours ? `${diagnostics.duration_hours}h` : diagnostics.pattern;
  return [
    `     Diagnostics (${duration}): ${formatSlotCounts(diagnostics.slot_counts)}`,
    ...formatTeacherSummaryLine(diagnostics.slot_counts),
  ];
}

function formatSlotDiagnosticsSummary(diagnostics) {
  if (!diagnostics) return null;

  if (diagnostics.pattern === 'flexible') {
    const three = formatSlotCounts(diagnostics.slot_counts_3h);
    const split = formatSlotCounts(diagnostics.slot_counts_1_5h);
    return `3h { ${three} } | 1.5h { ${split} }`;
  }

  if (diagnostics.pattern === 'split_lec_lab') {
    const lecture = formatSlotCounts(diagnostics.slot_counts_lecture);
    const lab = formatSlotCounts(diagnostics.slot_counts_lab);
    return `lecture { ${lecture} } | lab { ${lab} }`;
  }

  const duration = diagnostics.duration_hours ? `${diagnostics.duration_hours}h` : diagnostics.pattern;
  const single = formatSlotCounts(diagnostics.slot_counts);
  return `${duration} { ${single} }`;
}

const DAY_SHORT_LABEL = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };

function formatSubjectMeta(item) {
  const parts = [];
  if (item?.subject_type) parts.push(`type=${item.subject_type}`);
  if (item?.delivery_pattern) parts.push(`pattern=${item.delivery_pattern}`);
  if (item?.credit_units != null) parts.push(`credits=${item.credit_units}`);
  if (item?.lec_units != null || item?.lab_units != null) {
    parts.push(`lec/lab=${item.lec_units ?? '—'}/${item.lab_units ?? '—'}`);
  }
  if (item?.required_venue_type) {
    parts.push(`venue=${item.required_venue_type}${item.required_venue_subtype ? `/${item.required_venue_subtype}` : ''}`);
  }
  return parts.length > 0 ? parts.join(', ') : null;
}

function formatBlockedDays(blockedDays) {
  const list = Array.isArray(blockedDays) ? blockedDays : [];
  if (list.length === 0) return null;
  return list.map((d) => DAY_SHORT_LABEL[d] ?? d).join(', ');
}

function truncateText(value, maxLen = 120) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(maxLen - 3, 0)).trim()}...`;
}

function formatHighlightList(items, emptyLabel = '—') {
  const list = (items || []).filter(Boolean);
  if (list.length === 0) return emptyLabel;
  return list.join(' | ');
}

function pickDominantSlotCounts(diagnostics) {
  if (!diagnostics) return null;
  const candidates = [];
  if (diagnostics.slot_counts) candidates.push(diagnostics.slot_counts);
  if (diagnostics.slot_counts_3h) candidates.push(diagnostics.slot_counts_3h);
  if (diagnostics.slot_counts_1_5h) candidates.push(diagnostics.slot_counts_1_5h);
  if (diagnostics.slot_counts_lecture) candidates.push(diagnostics.slot_counts_lecture);
  if (diagnostics.slot_counts_lab) candidates.push(diagnostics.slot_counts_lab);
  if (candidates.length === 0) return null;

  return candidates.reduce((best, current) => {
    const bestScore = (best?.section_slots || 0) + (best?.teacher_slots || 0) + (best?.venue_slots || 0);
    const currentScore = (current?.section_slots || 0) + (current?.teacher_slots || 0) + (current?.venue_slots || 0);
    return currentScore > bestScore ? current : best;
  }, candidates[0]);
}

function buildBlockerSummary(details = []) {
  const summary = { section: 0, teacher: 0, venue: 0, other: 0 };

  for (const item of details) {
    const counts = pickDominantSlotCounts(item?.diagnostics);
    if (!counts) {
      summary.other += 1;
      continue;
    }

    if (Number(counts.section_slots || 0) === 0) {
      summary.section += 1;
      continue;
    }

    if (Number(counts.teacher_slots || 0) === 0) {
      summary.teacher += 1;
      continue;
    }

    if (Number(counts.venue_slots || 0) === 0) {
      summary.venue += 1;
      continue;
    }

    summary.other += 1;
  }

  const parts = [];
  if (summary.teacher > 0) parts.push(`Teacher availability (${summary.teacher})`);
  if (summary.section > 0) parts.push(`Section slots (${summary.section})`);
  if (summary.venue > 0) parts.push(`Venue availability (${summary.venue})`);
  if (summary.other > 0) parts.push(`Other (${summary.other})`);
  return parts.length > 0 ? parts.join(' | ') : null;
}

function buildProgramYearHotspots(details = [], limit = 3) {
  const map = new Map();
  for (const item of details) {
    const program = item?.program_code ? String(item.program_code) : null;
    const year = Number.isFinite(item?.year_level) ? `Yr${item.year_level}` : null;
    const sem = Number.isFinite(item?.semester) ? `Sem${item.semester}` : null;
    const parts = [program, year, sem].filter(Boolean);
    if (parts.length === 0) continue;
    const label = parts.join(' ');
    map.set(label, (map.get(label) || 0) + 1);
  }

  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, count]) => `${label} (${count})`);
}

function buildTopReasonList(unscheduledNotes, limit = 3) {
  const list = Array.isArray(unscheduledNotes?.by_reason) ? unscheduledNotes.by_reason : [];
  return list.slice(0, limit).map((item) => `${item.reason} (${item.count})`);
}

function buildTopConflictList(conflictNotes, limit = 3) {
  const list = Array.isArray(conflictNotes?.by_type) ? conflictNotes.by_type : [];
  return list.slice(0, limit).map((item) => `${item.type_label} (${item.count})`);
}

function buildTopAdjustments(unscheduledNotes, conflictNotes, options = {}) {
  const { limit = 3, maxLen = 110, withCounts = false } = options;
  const counts = new Map();
  const add = (adjustment, count) => {
    if (!adjustment) return;
    counts.set(adjustment, (counts.get(adjustment) || 0) + Number(count || 0));
  };

  (unscheduledNotes?.by_reason || []).forEach((item) => add(item.adjustment, item.count));
  (conflictNotes?.by_type || []).forEach((item) => add(item.adjustment, item.count));

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([adjustment, count]) => (withCounts ? `${adjustment} (${count})` : truncateText(adjustment, maxLen)));
}

function buildDiagnosisHighlights(unscheduledNotes, conflictNotes, options = {}) {
  const { limit = 3, adjustmentMaxLen = 110, includeAdjustmentCounts = false } = options;
  const details = Array.isArray(unscheduledNotes?.details) ? unscheduledNotes.details : [];
  const detailsTruncated = Number(unscheduledNotes?.details_truncated || 0);

  return {
    topReasons: buildTopReasonList(unscheduledNotes, limit),
    topConflicts: buildTopConflictList(conflictNotes, limit),
    blockerSummary: buildBlockerSummary(details),
    hotspots: buildProgramYearHotspots(details, limit),
    topAdjustments: buildTopAdjustments(unscheduledNotes, conflictNotes, {
      limit,
      maxLen: adjustmentMaxLen,
      withCounts: includeAdjustmentCounts,
    }),
    detailsCoverageNote: detailsTruncated > 0
      ? `Based on first ${details.length} item(s); +${detailsTruncated} more not shown.`
      : null,
  };
}

const SCOPE_LABEL = { full: 'Full Schedule', per_program: 'By Program', per_section: 'By Section', whole_term: 'Whole Term', program: 'By Program', single_section: 'By Section' };
const MODE_LABEL  = { full: 'Full Regeneration', scoped: 'Scoped Run', targeted: 'Targeted Correction', full_regeneration: 'Full Regeneration', replace_section: 'Replace Section', generate_unscheduled: 'Generate Unscheduled' };

function readSetupCache() {
  try { return JSON.parse(localStorage.getItem('gradus_scheduling_setup') || '{}'); }
  catch { return {}; }
}

function buildAIDiagnosticReport(job) {
  const { status, summary = {}, scope, regeneration_mode, strategy, started_at, finished_at } = job;

  const durationMs = summary.duration_ms ?? (
    started_at && finished_at ? new Date(finished_at) - new Date(started_at) : null
  );
  const durationStr = durationMs != null
    ? durationMs >= 60000 ? `${(durationMs / 60000).toFixed(1)}m` : `${(durationMs / 1000).toFixed(1)}s`
    : '—';

  const scheduled   = summary.entries_created ?? summary.scheduled_count ?? 0;
  const unscheduled = summary.unscheduled_count ?? 0;
  const conflicts   = summary.conflicts_found ?? summary.conflict_count ?? 0;
  const covered     = summary.sections_covered ?? 0;
  const total       = summary.sections_total ?? 0;
  const notes       = summary.generation_notes ?? null;
  const stratMeta   = notes?.strategy ?? null;
  const unschNotes  = notes?.unscheduled ?? null;
  const confNotes   = notes?.conflicts ?? null;
  const recs        = Array.isArray(notes?.recommendations) ? notes.recommendations : [];
  const highlights  = buildDiagnosisHighlights(unschNotes, confNotes, {
    limit: 3,
    adjustmentMaxLen: 160,
    includeAdjustmentCounts: true,
  });

  const selectedStrategyId    = stratMeta?.selected?.id ?? null;
  const selectedStrategyLabel = stratMeta?.selected?.label ?? selectedStrategyId ?? null;

  // Weekly class day caps — prefer summary (what was actually sent to engine), fall back to localStorage
  const capRules = Array.isArray(summary.section_day_cap_rules) ? summary.section_day_cap_rules : [];
  let weeklyDayLines = [];
  if (capRules.length > 0) {
    const byProgram = new Map();
    for (const rule of capRules) {
      if (!rule.program_id) continue;
      if (!byProgram.has(rule.program_id)) byProgram.set(rule.program_id, {});
      byProgram.get(rule.program_id)[rule.year_level] = rule.max_days_per_week;
    }
    for (const [pid, yearMap] of byProgram) {
      const short = pid.slice(0, 8);
      const years = [1, 2, 3, 4].map((y) => `Yr${y}: ${yearMap[y] ?? '—'}`).join(' | ');
      weeklyDayLines.push(`  [${short}…] ${years}`);
    }
  } else {
    const setupCache = readSetupCache();
    const wd = setupCache.weeklyDays ?? {};
    for (const [pid, yearMap] of Object.entries(wd)) {
      const short = pid.slice(0, 8);
      const years = [1, 2, 3, 4].map((y) => `Yr${y}: ${yearMap?.[y] ?? '—'}`).join(' | ');
      weeklyDayLines.push(`  [${short}…] ${years}`);
    }
  }

  const lines = [];
  const h = (t) => lines.push(t, '');
  const s = (t) => lines.push(t);

  h('## GRADUS SCHEDULE GENERATION — AI DIAGNOSTIC REPORT');
  h(`Generated: ${new Date().toLocaleString()}`);

  h('### RUN PARAMETERS');
  s(`- Status   : ${status?.toUpperCase() ?? '—'}`);
  s(`- Scope    : ${SCOPE_LABEL[scope] ?? scope ?? '—'}`);
  s(`- Mode     : ${MODE_LABEL[regeneration_mode] ?? regeneration_mode ?? '—'}`);
  s(`- Strategy : flex_rescue — Flex Rescue (Strict)`);
  if (selectedStrategyId) {
    s(`  → Auto-selected: ${selectedStrategyId} — ${selectedStrategyLabel ?? selectedStrategyId}`);
  }
  h(`- Duration : ${durationStr}`);

  const timings = summary.timings;
  if (timings && typeof timings === 'object') {
    const phaseLabels = {
      context_load_ms: 'Context load',
      primary_strategy_ms: 'Primary strategy pass',
      variant_search_ms: 'Variant search (multi-signal / flex_rescue)',
      blocker_focus_ms: 'Blocker-focus retry',
      local_rebalance_ms: 'Local section rebalance',
      full_term_neighbor_rescue_ms: 'Full-term neighbor rescue',
      single_entry_swap_rescue_ms: 'Single-entry swap rescue',
      venue_congestion_rescue_ms: 'Venue congestion rescue',
      split_lec_lab_venue_rescue_ms: 'Split lec/lab venue rescue',
      quota_rebalance_rescue_ms: 'Quota rebalance rescue',
      room_preference_rescue_ms: 'Room preference rescue',
      max_teaching_days_rescue_ms: 'Max teaching days rescue',
      finalization_ms: 'Finalization',
      db_commit_ms: 'DB commit + conflict detection',
    };
    const entries = Object.entries(timings)
      .filter(([, ms]) => Number.isFinite(ms) && ms > 0)
      .sort((a, b) => b[1] - a[1]);
    if (entries.length > 0) {
      h('### PHASE TIMINGS (diagnostic — slowest first)');
      for (const [key, ms] of entries) {
        const label = phaseLabels[key] || key;
        s(`- ${label.padEnd(42)} : ${(ms / 1000).toFixed(1)}s`);
      }
      s('');
    }
  }

  if (weeklyDayLines.length > 0) {
    h('### WEEKLY CLASS DAYS CAP (per program · per year level)');
    const source = capRules.length > 0 ? '(from this run)' : '(from setup cache — may differ from run)';
    s(`${source}`);
    for (const line of weeklyDayLines) s(line);
    s('');
  }

  h('### RESULTS');
  s(`- Scheduled entries : ${scheduled}`);
  s(`- Unscheduled       : ${unscheduled}`);
  s(`- Conflicts         : ${conflicts}`);
  h(`- Sections covered  : ${covered} / ${total}`);

  if (unscheduled > 0 || conflicts > 0) {
    h('### KEY FINDINGS');
    if (!notes) {
      s('- Detailed notes were not recorded for this run. Re-run generation to capture diagnostics.');
    } else {
      if (unscheduled > 0) {
        s(`- Top unscheduled reasons: ${formatHighlightList(highlights.topReasons)}`);
        s(`- Primary blockers        : ${highlights.blockerSummary || '—'}`);
        if (highlights.hotspots.length > 0) {
          s(`- Hotspots (program/year) : ${formatHighlightList(highlights.hotspots)}`);
        }
      }
      if (conflicts > 0) {
        s(`- Top conflict types      : ${formatHighlightList(highlights.topConflicts)}`);
      }
      if (highlights.topAdjustments.length > 0) {
        s(`- Top adjustments         : ${formatHighlightList(highlights.topAdjustments)}`);
      }
      if (highlights.detailsCoverageNote) {
        s(`- Note                    : ${highlights.detailsCoverageNote}`);
      }
    }
    s('');
  }

  if (stratMeta) {
    h('### STRATEGY META');
    s(`- Attempts tried          : ${stratMeta.attempts_considered ?? '—'}`);
    s(`- Strategy selected       : ${stratMeta.selected?.label ?? stratMeta.selected?.id ?? '—'}`);
    s(`- Section sort            : ${stratMeta.selected?.section_sort ?? '—'}`);
    s(`- Subject order           : ${stratMeta.selected?.subject_order ?? '—'}`);
    s(`- Projected conflict delta: ${stratMeta.selected?.projected_conflicts_delta ?? '—'}`);
    h(`- Zero unscheduled + zero conflicts: ${stratMeta.zero_unassigned_zero_projected_conflicts ?? false}`);

    const rebal = stratMeta.scoped_rebalance;
    if (rebal?.attempted) {
      h('### SCOPED REBALANCE');
      s(`- Applied: ${rebal.applied}`);
      if (rebal.in_scope?.attempted) {
        s(`- In-scope: applied=${rebal.in_scope.applied}, tier=${rebal.in_scope.search_tier ?? '—'}, attempts=${rebal.in_scope.attempts_tried ?? 0}`);
      }
      if (rebal.neighbor?.attempted) {
        const nn = rebal.neighbor.rebalance_neighbors ?? [];
        s(`- Neighbor rescue: applied=${rebal.neighbor.applied}, neighbors=[${nn.join(', ')}]`);
      }
      s('');
    }

    const fullTermRescue = stratMeta.full_term_neighbor_rescue;
    if (fullTermRescue?.attempted) {
      h('### FULL-TERM NEIGHBOR RESCUE');
      const nn = fullTermRescue.rebalance_neighbors ?? [];
      s(`- Applied: ${fullTermRescue.applied} (attempts=${fullTermRescue.attempts_tried ?? 0}, candidate sets=${fullTermRescue.candidate_sets_tried ?? 0})`);
      if (fullTermRescue.applied) {
        s(`- Neighbors rearranged: [${nn.join(', ')}]`);
      }
      s('');
    }

    const swapRescue = stratMeta.single_entry_swap_rescue;
    if (swapRescue?.attempted) {
      h('### SINGLE-ENTRY SWAP RESCUE');
      s(`- Applied: ${swapRescue.applied}`);
      if (swapRescue.applied && Array.isArray(swapRescue.swaps)) {
        swapRescue.swaps.forEach((swap) => {
          s(`- Moved ${swap.evicted_subject} (${swap.evicted_section}) to make room for ${swap.target_subject} (${swap.target_section})`);
        });
      }
      s('');
    }

    const congestionRescue = stratMeta.venue_congestion_rescue;
    if (congestionRescue?.attempted) {
      h('### VENUE CONGESTION RESCUE');
      s(`- Applied: ${congestionRescue.applied}`);
      if (congestionRescue.applied && Array.isArray(congestionRescue.swaps)) {
        congestionRescue.swaps.forEach((swap) => {
          s(`- Displaced ${swap.displaced_subject} (${swap.displaced_section}) to free a room for ${swap.subject} (${swap.section})`);
        });
      }
      s('');
    }

    const splitVenueRescue = stratMeta.split_lec_lab_venue_rescue;
    if (splitVenueRescue?.attempted) {
      h('### SPLIT LEC/LAB VENUE RESCUE');
      s(`- Applied: ${splitVenueRescue.applied}`);
      if (splitVenueRescue.applied && Array.isArray(splitVenueRescue.swaps)) {
        splitVenueRescue.swaps.forEach((swap) => {
          s(`- Displaced ${swap.displaced_subject} (${swap.displaced_section}) to free a room for ${swap.subject} (${swap.section})`);
        });
      }
      s('');
    }

    const quotaRebalance = stratMeta.quota_rebalance_rescue;
    if (quotaRebalance?.attempted) {
      h('### QUOTA REBALANCE RESCUE');
      s(`- Applied: ${quotaRebalance.applied}`);
      if (quotaRebalance.applied && Array.isArray(quotaRebalance.swaps)) {
        quotaRebalance.swaps.forEach((swap) => {
          s(`- Reassigned ${swap.subject} (${swap.section}) from ${swap.from_teacher} to ${swap.to_teacher}`);
          if (swap.reshuffled) {
            s(`  (made room by moving ${swap.reshuffled.subject} (${swap.reshuffled.section}) elsewhere for ${swap.reshuffled.teacher})`);
          }
        });
      }
      if (Array.isArray(quotaRebalance.debug) && quotaRebalance.debug.length > 0) {
        s('- Debug trace:');
        quotaRebalance.debug.forEach((line) => s(`  ${line}`));
      }
      s('');
    }

    const roomRescue = stratMeta.room_preference_rescue;
    if (roomRescue?.attempted) {
      h('### ROOM PREFERENCE RESCUE');
      s(`- Applied: ${roomRescue.applied}`);
      if (roomRescue.applied && Array.isArray(roomRescue.swaps)) {
        roomRescue.swaps.forEach((swap) => {
          s(
            swap.displaced_subject
              ? `- Moved ${swap.subject} (${swap.section}, ${swap.teacher}) into their preferred room by displacing ${swap.displaced_subject} (${swap.displaced_section})`
              : `- Moved ${swap.subject} (${swap.section}, ${swap.teacher}) into their preferred room (it was already free — nothing displaced)`
          );
        });
      }
      s('');
    }

    const prefRooms = stratMeta.preferred_room_satisfaction;
    if (prefRooms) {
      h('### PREFERRED ROOM SATISFACTION');
      s(`- Honored: ${prefRooms.honored} / ${prefRooms.honored + prefRooms.missed} sessions`);
      if (prefRooms.missed > 0) {
        s('- Not honored:');
        prefRooms.misses.forEach((m) => {
          s(
            `  - ${m.subject} (${m.section}, ${m.teacher}) day${m.day} ${m.start_time}-${m.end_time}: ` +
            `wanted ${m.preferred_venue}, got ${m.placed_in_venue}` +
            (m.blocked_by ? ` — ${m.preferred_venue} was held by ${m.blocked_by}` : ` — ${m.preferred_venue} was free at that slot`)
          );
        });
      }
      s('');
    }

    const maxDaysRescue = stratMeta.max_teaching_days_rescue;
    if (maxDaysRescue?.attempted) {
      h('### MAX TEACHING DAYS RESCUE');
      s(`- Applied: ${maxDaysRescue.applied}`);
      if (maxDaysRescue.applied && Array.isArray(maxDaysRescue.swaps)) {
        maxDaysRescue.swaps.forEach((swap) => {
          s(`- Evacuated ${swap.teacher} off day ${swap.evacuated_day}: ${(swap.moves || []).join('; ')}`);
        });
      }
      if (Array.isArray(maxDaysRescue.debug) && maxDaysRescue.debug.length > 0) {
        s('- Debug trace:');
        maxDaysRescue.debug.forEach((line) => s(`  ${line}`));
      }
      s('');
    }
  }

  if (unscheduled > 0) {
    h(`### UNSCHEDULED SUBJECTS [${unscheduled} total]`);
    if (unschNotes?.by_reason?.length > 0) {
      s('GROUPED BY REASON:');
      for (const item of unschNotes.by_reason) {
        s(`  ${item.count}x — ${item.reason}`);
        s(`       → Adjust: ${item.adjustment}`);
      }
      s('');
    }
    if (unschNotes?.details?.length > 0) {
      s('ITEM DETAILS:');
      unschNotes.details.forEach((item, i) => {
        const prog = item.program_code ? `[${item.program_code}] ` : '';
        const title = item.subject_title ? ` — ${item.subject_title}` : '';
        const yl = item.year_level != null ? ` (Yr${item.year_level} Sem${item.semester ?? '?'})` : '';
        s(`  ${i + 1}. ${prog}${item.section_code} | ${item.subject_code}${title}${yl}`);
        const subjectMeta = formatSubjectMeta(item);
        if (subjectMeta) s(`     Subject: ${subjectMeta}`);
        const blockedDays = formatBlockedDays(item.blocked_days);
        if (blockedDays) s(`     Section blocked days: ${blockedDays}`);
        s(`     Reason: ${item.reason}`);
        const diagLines = formatSlotDiagnosticsLines(item.diagnostics);
        diagLines.forEach((line) => s(line));
      });
      if ((unschNotes.details_truncated ?? 0) > 0) {
        s(`  ... +${unschNotes.details_truncated} more not shown`);
      }
      s('');
    }
  }

  if (conflicts > 0) {
    h(`### CONFLICTS [${conflicts} total]`);
    if (confNotes?.by_type?.length > 0) {
      s('GROUPED BY TYPE:');
      for (const item of confNotes.by_type) {
        s(`  ${item.count}x — ${item.type_label}`);
        s(`       → Adjust: ${item.adjustment}`);
      }
      s('');
    }
    if (confNotes?.details?.length > 0) {
      s('CONFLICT DETAILS:');
      confNotes.details.forEach((item, i) => {
        s(`  ${i + 1}. ${item.type_label} [${formatSeverity(item.severity)}] — ${item.description}`);
      });
      if ((confNotes.details_truncated ?? 0) > 0) {
        s(`  ... +${confNotes.details_truncated} more not shown`);
      }
      s('');
    }
  }

  if (unscheduled === 0 && conflicts === 0) {
    h('### RESULT: CLEAN');
    h('No unscheduled subjects and no conflicts. Schedule is ready to publish.');
  }

  if (recs.length > 0) {
    h('### RECOMMENDATIONS');
    for (const r of recs) s(`  • ${r}`);
    s('');
  }

  const conflictBySev = summary.conflict_by_severity ?? {};
  const sevKeys = Object.keys(conflictBySev).filter((k) => Number(conflictBySev[k]) > 0);
  if (sevKeys.length > 0) {
    h('### CONFLICT SEVERITY BREAKDOWN');
    for (const k of sevKeys.sort()) {
      s(`  S${k}: ${conflictBySev[k]} conflict(s)`);
    }
    s('');
  }

  h('---');
  s('Paste this report to Claude and describe what you want fixed (e.g. "fix the unscheduled" or "why are there room overlaps").');

  return lines.join('\n');
}

export default function GenerationSummary({ job }) {
  const { status, summary = {}, started_at, finished_at } = job;
  const isFailed = status === "failed";
  const [copied, setCopied] = useState(false);

  const handleCopyDiag = useCallback(() => {
    const report = buildAIDiagnosticReport(job);
    navigator.clipboard.writeText(report).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }).catch(() => {});
  }, [job]);

  const durationMs = summary.duration_ms ?? (
    started_at && finished_at
      ? new Date(finished_at) - new Date(started_at)
      : null
  );
  const durationStr = durationMs != null
    ? durationMs >= 60000
      ? `${(durationMs / 60000).toFixed(1)}m`
      : `${(durationMs / 1000).toFixed(1)}s`
    : "—";

  const scheduled   = summary.scheduled_count   ?? summary.entries_created ?? 0;
  const unscheduled = summary.unscheduled_count ?? 0;
  const conflicts   = summary.conflict_count    ?? summary.conflicts_found ?? 0;
  const covered     = summary.sections_covered  ?? 0;
  const total       = summary.sections_total    ?? 0;
  const generationNotes = summary.generation_notes ?? null;
  const strategyMeta = generationNotes?.strategy ?? null;
  const scopedRebalance = strategyMeta?.scoped_rebalance ?? null;
  const unscheduledNotes = generationNotes?.unscheduled ?? null;
  const conflictNotes = generationNotes?.conflicts ?? null;
  const recommendations = Array.isArray(generationNotes?.recommendations)
    ? generationNotes.recommendations
    : [];
  const highlights = buildDiagnosisHighlights(unscheduledNotes, conflictNotes, {
    limit: 3,
    adjustmentMaxLen: 110,
  });
  const showHighlights = Boolean(generationNotes) && (unscheduled > 0 || conflicts > 0);
  const noOutputLikelyNoMatchingSubjects = !isFailed && scheduled === 0 && unscheduled === 0 && covered === 0 && total > 0;

  return (
    <div className={styles.summaryWrap}>
      {/* Result banner */}
      <div className={`${styles.summaryResultBanner} ${isFailed ? styles.summaryResultBannerFailed : styles.summaryResultBannerDone}`}>
        <span className={`${styles.summaryResultIconWrap} ${isFailed ? styles.summaryResultIconWrapFailed : styles.summaryResultIconWrapDone}`}>
          {isFailed ? <IconX /> : <IconCheck />}
        </span>
        <div className={styles.summaryResultText}>
          <p className={`${styles.summaryResultTitle} ${isFailed ? styles.summaryResultTitleFailed : styles.summaryResultTitleDone}`}>
            {isFailed ? "Generation failed" : "Schedule generated successfully"}
          </p>
          <p className={styles.summaryResultSub}>
            {isFailed
              ? "See the error below for details."
              : noOutputLikelyNoMatchingSubjects
                ? "No schedulable subjects matched the selected scope. Check section curriculum, year level, and semester mappings."
                : "Review the stats below, then proceed to manage."}
          </p>
        </div>
        {!isFailed && durationMs != null && (
          <span className={styles.summaryDurationBadge}>{durationStr}</span>
        )}
      </div>

      {isFailed ? (
        <div className={styles.summaryFailedBody}>
          <div className={styles.summaryFailedMsgWrap}>
            <p className={styles.summaryFailedMsg}>
              {summary.error ?? "An unknown error occurred during generation."}
            </p>
          </div>
        </div>
      ) : (
        <>
        <div className={styles.summaryStatsGrid}>
          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${scheduled === 0 ? styles.summaryStatValueZero : styles.summaryStatValueOk}`}>
              {scheduled}
            </span>
            <span className={styles.summaryStatLabel}>Scheduled</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${unscheduled > 0 ? styles.summaryStatValueWarn : styles.summaryStatValueZero}`}>
              {unscheduled}
            </span>
            <span className={styles.summaryStatLabel}>Unscheduled</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${conflicts > 0 ? styles.summaryStatValueRed : styles.summaryStatValueZero}`}>
              {conflicts}
            </span>
            <span className={styles.summaryStatLabel}>Conflicts</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${covered > 0 ? styles.summaryStatValueOk : styles.summaryStatValueZero}`}>
              {covered}
            </span>
            <span className={styles.summaryStatLabel}>Sections Covered</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${total === 0 ? styles.summaryStatValueZero : ""}`}>
              {total}
            </span>
            <span className={styles.summaryStatLabel}>Total Sections</span>
          </div>

          <div className={styles.summaryStat}>
            <span className={`${styles.summaryStatValue} ${styles.summaryStatValueZero}`}>
              {durationStr}
            </span>
            <span className={styles.summaryStatLabel}>Duration</span>
          </div>
        </div>

        <div className={styles.notesWrap}>
          <div className={styles.notesHeader}>
            <div>
              <p className={styles.notesTitle}>Generation Notes</p>
              <p className={styles.notesSub}>
                Full run diagnostics for unscheduled subjects, conflicts, and recommended adjustments.
              </p>
            </div>
            <button
              type="button"
              className={copied ? styles.btnCopyDiagDone : styles.btnCopyDiag}
              onClick={handleCopyDiag}
            >
              {copied ? "Copied!" : "Copy for Claude"}
            </button>
          </div>

          {strategyMeta?.enabled ? (
            <div className={styles.notesStrategyBar}>
              <p className={styles.notesStrategyText}>
                Strategy search tried {strategyMeta.attempts_considered} attempt(s); selected:
                {' '}
                <strong>{strategyMeta.selected?.label ?? strategyMeta.selected?.id ?? "Best Attempt"}</strong>
              </p>
              <p className={styles.notesStrategyMeta}>
                Unscheduled: {strategyMeta.selected?.unscheduled_count ?? 0} ·
                {' '}
                Projected conflict delta: {strategyMeta.selected?.projected_conflicts_delta ?? 0}
              </p>
              {scopedRebalance?.applied ? (
                <p className={styles.notesStrategyMeta}>
                  Scoped rebalance applied:
                  {' '}
                  {scopedRebalance.in_scope?.applied ? "in-scope order variants" : "in-scope skipped"}
                  {' '}
                  {scopedRebalance.neighbor?.applied
                    ? `+ neighbor rescue (${scopedRebalance.neighbor.rebalance_neighbors?.length ?? 0} section${(scopedRebalance.neighbor.rebalance_neighbors?.length ?? 0) === 1 ? "" : "s"})`
                    : ""}
                </p>
              ) : scopedRebalance?.attempted ? (
                <p className={styles.notesStrategyMeta}>
                  Scoped rebalance attempted but no better scoped result was found under current constraints.
                </p>
              ) : null}
            </div>
          ) : null}

          {showHighlights ? (
            <div className={styles.notesHighlights}>
              <div className={styles.notesHighlightsHeader}>
                <p className={styles.notesHighlightsTitle}>AI Diagnostic Highlights</p>
                {highlights.detailsCoverageNote ? (
                  <p className={styles.notesHighlightsSub}>{highlights.detailsCoverageNote}</p>
                ) : null}
              </div>
              <div className={styles.notesHighlightsGrid}>
                {unscheduled > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Top unscheduled reasons</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.topReasons)}</p>
                  </div>
                ) : null}
                {unscheduled > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Primary blockers</p>
                    <p className={styles.notesHighlightValue}>{highlights.blockerSummary || '—'}</p>
                  </div>
                ) : null}
                {unscheduled > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Most affected program/year</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.hotspots)}</p>
                  </div>
                ) : null}
                {conflicts > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Top conflict types</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.topConflicts)}</p>
                  </div>
                ) : null}
                {highlights.topAdjustments.length > 0 ? (
                  <div className={styles.notesHighlightItem}>
                    <p className={styles.notesHighlightLabel}>Top adjustments</p>
                    <p className={styles.notesHighlightValue}>{formatHighlightList(highlights.topAdjustments)}</p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {unscheduled > 0 ? (
            <div className={styles.notesSection}>
              <p className={styles.notesSectionTitle}>Why subjects were unscheduled</p>
              <div className={styles.notesSectionBody}>
                {unscheduledNotes?.by_reason?.length > 0 ? (
                  <div className={styles.notesReasonList}>
                    {unscheduledNotes.by_reason.map((item, idx) => (
                      <div key={`${item.reason}-${idx}`} className={styles.notesReasonItem}>
                        <span className={styles.notesReasonCount}>{item.count}x</span>
                        <div className={styles.notesReasonBody}>
                          <p className={styles.notesReasonText}>{item.reason}</p>
                          <p className={styles.notesAdjustText}>Adjust: {item.adjustment}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={styles.notesEmpty}>No unscheduled reason details were recorded for this run.</p>
                )}

                {unscheduledNotes?.details?.length > 0 ? (
                  <div className={styles.notesDetailList}>
                    {unscheduledNotes.details.map((item, idx) => {
                      const metaParts = [];
                      if (item.program_code) metaParts.push(item.program_code);
                      if (item.year_level != null) metaParts.push(`Yr${item.year_level}`);
                      if (item.semester != null) metaParts.push(`Sem${item.semester}`);
                      const metaText = metaParts.join(' ');

                      return (
                        <div key={`${item.section_code}-${item.subject_code}-${idx}`} className={styles.notesDetailItem}>
                          <p className={styles.notesDetailTitle}>
                            {item.section_code} - {item.subject_code}
                            {item.subject_title ? ` (${item.subject_title})` : ""}
                          </p>
                          {metaText ? <p className={styles.notesDetailMeta}>{metaText}</p> : null}
                          {formatSubjectMeta(item) ? (
                            <p className={styles.notesDetailMeta}>{formatSubjectMeta(item)}</p>
                          ) : null}
                          {formatBlockedDays(item.blocked_days) ? (
                            <p className={styles.notesDetailMeta}>
                              Section blocked days: {formatBlockedDays(item.blocked_days)}
                            </p>
                          ) : null}
                          <p className={styles.notesDetailReason}>{item.reason}</p>
                          {item.adjustment ? (
                            <p className={styles.notesDetailAdjust}>Adjust: {item.adjustment}</p>
                          ) : null}
                          {formatSlotDiagnosticsSummary(item.diagnostics) ? (
                            <p className={styles.notesDetailReason}>
                              Diagnostics: {formatSlotDiagnosticsSummary(item.diagnostics)}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                    {unscheduledNotes.details_truncated > 0 ? (
                      <p className={styles.notesMore}>
                        +{unscheduledNotes.details_truncated} more unscheduled items not shown.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {conflicts > 0 ? (
            <div className={styles.notesSection}>
              <p className={styles.notesSectionTitle}>Conflict diagnostics</p>
              <div className={styles.notesSectionBody}>
                {conflictNotes?.by_type?.length > 0 ? (
                  <div className={styles.notesReasonList}>
                    {conflictNotes.by_type.map((item) => (
                      <div key={item.type} className={styles.notesReasonItem}>
                        <span className={styles.notesReasonCount}>{item.count}x</span>
                        <div className={styles.notesReasonBody}>
                          <p className={styles.notesReasonText}>{item.type_label}</p>
                          <p className={styles.notesAdjustText}>Adjust: {item.adjustment}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={styles.notesEmpty}>No conflict type details were recorded for this run.</p>
                )}

                {conflictNotes?.details?.length > 0 ? (
                  <div className={styles.notesDetailList}>
                    {conflictNotes.details.map((item, idx) => (
                      <div key={`${item.type}-${idx}`} className={styles.notesDetailItem}>
                        <p className={styles.notesDetailTitle}>
                          {item.type_label} - {formatSeverity(item.severity)}
                        </p>
                        <p className={styles.notesDetailReason}>{item.description}</p>
                        {item.adjustment ? (
                          <p className={styles.notesDetailAdjust}>Adjust: {item.adjustment}</p>
                        ) : null}
                      </div>
                    ))}
                    {conflictNotes.details_truncated > 0 ? (
                      <p className={styles.notesMore}>
                        +{conflictNotes.details_truncated} more conflict items not shown.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {recommendations.length > 0 ? (
            <div className={styles.notesSection}>
              <p className={styles.notesSectionTitle}>What to adjust next</p>
              <div className={styles.notesSectionBody}>
                <ul className={styles.notesAdjustList}>
                  {recommendations.map((item, idx) => (
                    <li key={`${item}-${idx}`} className={styles.notesAdjustItem}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {unscheduled === 0 && conflicts === 0 ? (
            <p className={styles.notesSuccess}>No unscheduled subjects or conflicts were recorded in this generation run.</p>
          ) : null}

          {!generationNotes && (unscheduled > 0 || conflicts > 0) ? (
            <p className={styles.notesEmpty}>
              This run summary does not include detailed notes. Run generation again to capture full diagnostics.
            </p>
          ) : null}
        </div>

        </>
      )}
    </div>
  );
}
