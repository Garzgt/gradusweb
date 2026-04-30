# GRADUS Scheduling — Session Handoff

## Project Overview
Next.js + Supabase academic scheduling system. Auto-generates weekly timetables for 40 sections across 4 programs: **BSIT, BSHM, BSBA, BEED**. The scheduling engine lives entirely in `lib/scheduling/`.

---

## Key Files

| File | Purpose |
|---|---|
| `lib/scheduling/engine.js` | Main orchestrator — strategies, scoring, section ordering, auto_best loop |
| `lib/scheduling/patternResolver.js` | Resolves delivery patterns into time-slot blueprints |
| `lib/scheduling/conflictChecker.js` | Post-placement conflict detection (teacher/room/venue overlaps) |
| `lib/scheduling/venueMapper.js` | Venue availability checks and venue selection logic |
| `lib/scheduling/restrictions.js` | Teacher availability, section day caps, venue program rules |
| `lib/scheduling/loadBalancer.js` | Teacher selection and eligibility checks |
| `lib/scheduling/timeSlotUtils.js` | Time math, free-slot finder, overlap checker |

---

## Current Stable Results

```
Scheduled entries : 321
Unscheduled       : 5
Conflicts         : 0
Sections covered  : 38 / 40
Strategy selected : scarcity_driven (Teacher Scarcity First)
Duration          : ~1.6 min
```

---

## The 5 Permanently Unscheduled (data issues — engine cannot fix these)

| Subject | Section | Why |
|---|---|---|
| HPRAC | BSHM 4-A | OJT (3×3h/week), teacher fully booked by other sections |
| MKTG PRACT | BSBA 4-D | OJT single_day (6h block), teacher fully booked |
| MKTG P306 | BSBA 3-B | `single_day`, section is congested — no 3h block left |
| THPROFDEV | BSHM 3-B | `single_day`, section is congested — no 3h block left |
| PURCOM 101 | BSHM 1-C | `flexible`, teacher has no availability slots configured |

**Fix options:** Add teacher availability in scheduling setup, or manually add these entries after generation.

---

## All Code Changes Made (vs original codebase)

### `lib/scheduling/conflictChecker.js`

**1. BSHM combined-session false positive fix**
BSHM `combined` sessions can legitimately land in lecture rooms (fallback when Function Hall is full). Added `isBshmCombinedLectureFallback` flag that suppresses both the venue TYPE and venue SUBTYPE conflict checks for this case.

```js
const isBshmCombinedLectureFallback =
  requiredType === 'lab' &&
  sp === 'combined' &&
  programCode === 'BSHM' &&
  venue.venue_type === 'lecture';

// Suppresses venue_type mismatch AND venue_subtype mismatch for this case
```

**2. OFF CAMPUS venue excluded from room overlap**
`checkRoomOverlap` skips any entry whose subject is OJT or whose venue name is `'OFF CAMPUS'`. It is a virtual/unlimited marker, not a bookable room.

```js
(e) => {
  if (!e.venue_id) return null;
  const subject = getSubject(e);
  if (subject?.subject_type === 'ojt') return null;
  const venue = getVenue(e);
  if (venue && String(venue.name || '').trim().toUpperCase() === 'OFF CAMPUS') return null;
  return `${e.venue_id}|${Number(e.day)}`;
}
```

**3. OFF CAMPUS excluded from program restriction checks**
`checkVenueProgramRestrictions` skips OJT entries and any entry at OFF CAMPUS venue.

---

### `lib/scheduling/venueMapper.js`

**1. BSHM combined fallback — any lecture room**
When Function Hall is full, BSHM combined sessions now fall back to ANY available lecture room (sorted A-Z), not a hard-coded list of RM 1–8.

```js
const lectureFallback = filterVenuesForSubject(
  venues, programCode, programId, VENUE_TYPES.LECTURE
).sort((left, right) => String(left.name || '').localeCompare(String(right.name || '')));
return findFirstFreeVenue(lectureFallback, day, startTime, endTime, existingEntries);
```

**2. BSIT lecture fallback — COMLAB 1/2 only (no Library)**
BSIT lecture rooms → COMLAB 1/2 as final fallback. Library was removed entirely.

```js
const lectureRooms = lectureCandidates.filter((venue) => !isLibraryVenueName(venue.name));
// ... if no lecture room free, try COMLAB 1/2 only
const comlabFallbackCandidates = filterProgramAllowedVenues(getComputerLabs(venues), ...)
  .filter((venue) => isBSITComputerLabVenueName(venue.name));
// Library fallback lines removed — returns null if comlabs also full
```

**3. Removed dead code**
`BSHM_COMBINED_LECTURE_FALLBACK_NAMES`, `getRoomNumberFromName`, `isBSHMCombinedLectureFallbackRoom` — all deleted.

---

### `lib/scheduling/patternResolver.js`

**1. OJT entries get OFF CAMPUS venue**
All OJT subjects now receive the `OFF CAMPUS` venue from the DB instead of `null`, so the schedule view displays it properly. Both resolvers updated:
- `resolveBSHMOjtSplit` (BSHM 3×3h/week) — `venues` parameter added, uses `getOffCampusVenue(venues)`
- `resolveSingleDay` when `requiresVenue: false` (other programs 6h block) — uses `getOffCampusVenue(venues)`

```js
import { getOffCampusVenue } from './restrictions.js'; // added import

// In resolveBSHMOjtSplit:
const offCampusVenue = getOffCampusVenue(venues);
makeBlueprint(..., offCampusVenue || null, ...)

// In resolveSingleDay when !requiresVenue:
const offCampusVenue = getOffCampusVenue(venues);
makeBlueprint(..., offCampusVenue || null, ...)
```

**2. `single_day` delivery pattern respected as-is**
`single_day` subjects route to `resolveSingleDay` (3h block only). There is NO override to `resolveFlexible`. The user controls the delivery pattern; the engine does not change it.

---

### `lib/scheduling/engine.js`

**1. Two new generation strategies added**

`scarcity_driven` — Teacher Scarcity First:
- Sections with rarest teachers (fewest qualified instructors) scheduled first
- Scoring: 0 teachers = +50, 1 = +35, 2 = +14, 3 = +5; OJT +20, PE +10
- Tiebreak: day cap → bottleneck score → year desc

`multi_signal` — Weighted composite:
- bottleneck ×0.40 + venue pressure ×0.25 + constraint ×0.20 + scarcity ×0.15
- Tiebreak: day cap → year desc

**2. Three weak strategies removed**
Replaced by the two above. Net result: engine has 9 strategies total.

**3. AUTO_BEST_STRATEGIES reordered (max 5 tries)**
```js
const AUTO_BEST_STRATEGIES = [
  'scarcity_driven', 'bottleneck_rescue', 'day_cap_tightest_first',
  'multi_signal', 'session_density_first', 'year_desc_constraints',
  'venue_pressure_constraints', 'constraints_only', 'year_desc_reverse_subjects',
];
const AUTO_BEST_MAX_STRATEGIES = 5;
```

**4. Subject difficulty scores tuned**
```js
if (pattern === 'combined_lec_lab')  score += 120;
if (pattern === 'split_lec_lab')     score += 95;
if (subjectType === 'lecture_lab')   score += 30;
if (subjectType === 'ojt')           score += 90;  // was 70
if (pattern === 'split_lecture_only') score += 50; // was 28
if (pattern === 'single_day')        score += 45;  // was 20
if (subjectType === 'pe')            score += 30;
```

**5. `buildSectionTeacherScarcityScores` — new scoring function**
Computes per-section teacher scarcity score used by `scarcity_driven` and `multi_signal` strategies. Also wired into the neighbor rebalance `combinedScoreContext`.

**6. `analyzeGenerationPressure` — takes `assignments` param, returns `teacherScarcityRatio`**
Used by the heuristic auto-selector to boost `scarcity_driven` when scarcity is detected.

---

## Domain Rules (never violate these)

- Semester values: **1 and 2 only** — no semester 3 / Summer anywhere
- Year levels: **1–4 only** — no year 5/6
- OJT subjects: **never require a venue** (OFF CAMPUS is assigned but excluded from conflict checks)
- BSHM OJT (HPRAC): **3 sessions × 3h** on separate days, no venue
- BSIT/BSBA/BEED OJT: **1 session × 6h**, no venue
- BSBA Yr3 day cap: **3 days** — intentional, teacher manually handles the rest
- BSHM 1st year: **Saturday blocked**
- BSIT lecture fallback: lecture rooms → COMLAB 1/2 only (**Library is NOT a fallback**)
- BSHM combined sessions in lecture rooms: **not a conflict** (Function Hall fallback)
- OFF CAMPUS venue: **never flagged for room overlap or program restriction**
- SCI LAB: **treated as a normal lecture room** — no program restriction added

---

## Venue Program Restrictions (in `restrictions.js`)

```js
'OLD CANTEEN'  : { blocked: ['BSIT'] },
'COMLAB 1'     : { allowed: ['BSIT'] },
'COMLAB 2'     : { allowed: ['BSIT'] },
'CL 1'         : { allowed: ['BSIT'] },
'CL 2'         : { allowed: ['BSIT'] },
'LIBRARY'      : { allowed: ['BSIT'] },
'KITCHEN'      : { allowed: ['BSHM'] },
'FUNCTION HALL': { allowed: ['BSHM'] },
```

---

## Weekly Day Caps (from last run)

| Program UUID (prefix) | Yr1 | Yr2 | Yr3 | Yr4 |
|---|---|---|---|---|
| c8b4caa1… | 4 | 4 | 5 | 6 |
| c6c2e9a3… | 5 | 4 | **3** | 6 |
| 5c3b0fec… | 4 | 5 | 5 | 6 |
| 5ce10653… | 4 | 5 | 6 | 6 |

BSBA Yr3 = 3 days is intentional — teacher manually schedules the remaining subjects.

---

## Things NOT to Do

- Do not add a `single_day → resolveFlexible` override — was tried, caused day cap exhaustion in BSBA 3-A/3-C and BSIT 3-B
- Do not try `resolveFlexible` split-first order — was tried, same day cap exhaustion issue
- Do not add SCI LAB to any program restriction — confirmed normal lecture room
- Do not raise BSBA Yr3 day cap above 3 — teacher confirmed 3 days is correct
- Do not add new generation strategies without testing — `sparse_section_first` and `teacher_contention_first` were tried and caused 8 unscheduled (worse than 5), both reverted
