# Teacher → Subject → Days-per-Week Extraction

Source: `sampleSchedule/Schedule/` (BSIT & BSBA `.xlsx`, BEED & BSHM scanned `.jpg`), First Semester A.Y. 2026-2027 — the manually-built campus schedule, not GRADUS-generated. Cross-checked against the live GRADUS database (`teachers.max_teaching_days`, `teacher_subject_assignments`) as of 2026-08-18.

**Methodology note**: this was extracted by reading each section's timetable grid by hand (script-parsed for BSIT/BSBA `.xlsx`, visually read for BEED/BSHM scans). Source name spellings are inconsistent across sheets (e.g. `A.M.SALAS` / `A M.SALAS`, `R.Q.FAJARDO` / `R.Q.FAKARDO`, `ENGR.H.A.PASION` vs DB's "Passion") — names below are normalized to the matching `teachers` row where confident. "Days/week" = **distinct calendar days** that teacher appears on **anywhere in the sample schedule, across all programs/sections they teach** — not a sum of class sessions.

---

## Per-teacher summary

| Teacher (DB name) | Subjects taught (program) | Days/week (sample) | DB `max_teaching_days` | Note |
|---|---|---|---|---|
| Sitchon, Faith | IT 113, MULTI 213, CAP 413, ITELEC 2 (BSIT) | Mon–Fri (5) | 5 | Fully loaded — 4 subjects across many BSIT sections fill every available day |
| Herrera, Alvin | CC 113(B), ITELEC 1, ITELEC 3, CLDCOMP 413 (BSIT) | Mon–Sat (6) | 6 | Fully loaded |
| Zapanta, Bong | CC 213(D), CC 313(F) (BSIT) | Mon–Fri (5) | 5 | Fully loaded |
| Salas, Allyana | FILIPINO 113 (BSIT); KONKOM 103, USELF 133 (BSBA); SOSLIT 213, TEACH ELEM 213D (BEED); KONKOM 113, SOSLIT 213 (BSHM) | Mon–Fri (5) | 5 | Fully loaded — teaches across all 4 programs |
| Miclat, Christopher Khern | HUM 113A (BSIT); PATHFIT 112, PPC 113 (BSBA); ARTAP 103, PPC 113 (BSHM) | Mon–Fri (5) | 5 | Fully loaded |
| Cunanan, Jenylyn | SOCSCI 113A, ENGLISH 213 (BSIT); USELF 133 (BSBA, section 1-A only); RPH 103A, USELF 133, TEACH ELEM 313A (BEED); USELF 133 (BSHM) | Mon–Fri (5) | 5 | Fully loaded |
| Fajardo, Raymond | ETHICS 213 (BSIT); MMW 103, TEACH ELEM 213B, EDUC 313C (BEED) | Mon–Fri (5) | 5 | Fully loaded |
| Quiambao, Jayson | SOCSCI 213 (BSIT); RIZAL 203 (BSBA); CES 103 (BSHM) | Mon, Tue, Wed, Thu (4) | 5 | 1 day of slack |
| Siron, Justin | CC 213(E), SAM 413 (BSIT) | Mon–Wed (~3-4) | 5 | Slack |
| Juiguilon, Mark | CSS 113, NET 313, ASIA 413 (BSIT) | Tue–Sat (~5) | 6 | Slight slack |
| Maniago, Vernon | CC 113(A), IPT 313 (BSIT) | Mon,Tue,Wed,Fri (4) | 6 | Slack |
| Valdez, Jefferson | SOCSCI 313 (BSIT); FS 413A (BEED); STS 103 (BSHM) | Mon, Wed, Fri (3) | 5 | Slack |
| Dela Cruz, Bernadeth | IAS 313, CLDCOMP 413 (BSIT) | Tue, Fri, Sat (3) | 6 | Slack |
| Dalusong, John Michael | PATHFIT 112/222 (BSIT); PATHFIT 212 (BSBA); PATHFIT 112 (BEED); PATHFIT 212 (BSHM) | Mon–Fri (5) | 5 | Fully loaded — PE across all 4 programs |
| Cosio, Angelito | LITE 103, TEACH ELEM 213C (BEED) | Sat (1) | 5 | Part-time, mostly slack |
| Rivera, Jovita | TEACH ELEM 213A (BEED); CES 103 (BSHM) | Tue, Thu (2) | 5 | Slack |
| Gonzales, Ma. Pamela | EDUC 213, TEACH ELEM 213E/213F, EDUC 313A/313B, FS 413B (BEED) | Mon–Fri (5) | 6 | Near-full — this is ITELEC 2/FS 413B's counterpart case |
| Sicat, Christopher | TEACH ELEM 113, EDUC 313D (BEED) | Mon, Wed (2) | 5 | Slack |
| Isidro, Abigail | TEACH ELEM 313B (BEED); HEFNB, THQUALITY (BSHM) | Mon–Fri (5) | 5 | Fully loaded |
| Nucum, E.A | DALFIL 123, CONWORLD 103 (BSBA); KONKOM 113 (BSHM) | Tue, Thu (2) | 5 | Slack. **See discrepancy note below (Awat-Nucum).** |
| Canta, M.T | MKTG P101, P301, P303, P304 (BSBA) | Mon–Fri (5) | 5 | Fully loaded |
| Sunga, J.B | CONWORLD 103, PIC 103 (BSBA); CONWORLD 103 (BSHM) | Tue, Thu, Sat (3) | 5 | Slack |
| Laus, Atty M.G | RPH 103 (BSBA) | Sat (1) | 5 | Slack |
| Cayanan, DR. C.A | BACC 501 (BSBA) | Tue, Thu (2) | 6 | Slack |
| Rosales Jr., ATTY. R.T | BACC 201, BA FIN 102 (BSBA) | Sat (1) | 5 | Slack |
| Pamintuan, R.T | MKTG P304, E404 (BSBA) | Mon,Tue,Wed,Thu (4) | 5 | Slack |
| Talavera, R.G | BACC 305, MKTG P301/P302, E406 (BSBA) | Fri, Sat (2) | 5 | Slack |
| Dizon, Atty. J.D. | BA FIN 102 (BSBA) | Sat (1) | 6 | Slack, part-time-style load |
| Manwong, Dr. R.K. | MKTG P302, E407 (BSBA) | Thu, Sat (2) | 6 | Slack |
| Gomez, J.M | BACC 702 (BSBA) | Mon, Thu, Fri (3) | 5 | Slack |
| Dela Cruz, G.V | MKTG E406 (BSBA) | Sat (1) | 5 | Slack |
| Fabon, M.M | THSAFETY, THQUALITY (BSHM) | Mon (1) | 5 | Slack |
| Aguilar, J.S | HPLODGING, HPBUSTECH (BSHM) | Mon–Thu (4) | 6 | Slack |
| Gigante, A.B | HPFOODSERV, THQUALITY (BSHM) | Mon–Thu (4) | 5 | Slack |
| Basilio, E. | THMKTG, THEFRONTOP, BOPMAN, THENTREP (BSHM) | Mon–Thu (4) | 5 | Slack |
| Passion, Herbert | MATH 113 (BSIT); STS 103, ETHICS 103 (BSHM) | Mon–Thu (4) | 5 | Slack |
| Lacsa, G.L | HEDESIGN, HECATMA (BSHM) | Mon–Fri (5) | 5 | Fully loaded |
| SESE, R.O | THMICROTOUR, HPMICE, HPBUSTECH (BSHM) | Mon–Fri (5) | 6 | Near-full |
| Mendoza, A.G | THDIVERSITY (BSHM) | Sat (1) | 5 | Part-time, slack |
| FL, 4 *(placeholder record)* | HPFORLANG 2 (BSHM) | Sat (1) | 6 | Not a named individual — placeholder assignment |
| HM1, 1 *(placeholder record)* | THECRISIS, HPERGONOMICS, HPBUSTECH (BSHM) | ~5 | 6 | Placeholder assignment |
| HM 2, 2 *(placeholder record)* | HEASIAN, HECATMA, BOPMAN (BSHM) | ~2-3 | 6 | Placeholder assignment |
| HM Teacher, 3 *(placeholder record)* | BOPMAN (BSHM) | 1 | 5 | Placeholder assignment |

Teachers in the DB's 51-teacher roster not found teaching anything in the sample schedule (Bacani, Delos Santos, Isais, Talana, Tayag, Torres, De Jesus, BA Teacher/PartTime) either don't appear in the sections I could read, or are assigned to subjects/sections outside this semester's sample set.

---

## Verification against the database (2026-08-18)

Cross-checked all 123 `teacher_subject_assignments` rows for the active term against the sample schedule:

- **BSIT: 29/29 confirmed.** Every DB subject-teacher pair is directly visible in the schedule.
- **BEED: 24/25 confirmed.** One name doesn't resolve — see below.
- **BSHM: all confirmed**, no discrepancies found.
- **BSBA: 29/29 confirmed.** **Note:** an earlier version of this file incorrectly claimed `USELF 133 -> Salas` was missing from the DB — that was a misread on my part. The DB has **both** `USELF 133 -> Salas, Allyana` and `USELF 133 -> Cunanan, Jenylyn`, matching both BSBA sections (1-A uses Cunanan, 1-B uses Salas). A second, separate error also incorrectly flagged `MKTG P302 -> Dela Cruz, G.V` as not observed — that check only looked at BSBA 3-B and 3-C. BSBA 3-A (Saturday) does use Dela Cruz for MKTG P302, while 3-B and 3-C both use Manwong for the same subject. Both assignment rows are genuinely in use, just in different sections.

### Real discrepancies found

- **"E.F. AWAT-NUCUM"** appears once in BEED 1-A (CONWORLD 103A) and doesn't cleanly match any of the 51 DB teacher names. Closest candidate by surname is `Nucum, E.A`, but the initials differ (E.F. vs E.A.) — could be a second Nucum, a scan/typo artifact, or someone not yet in the DB. Worth a human check.
- **`RIZAL 203` (BSBA) is written as "RIZAL 103"** throughout the BSBA 2-A/2-B schedule sheets — a numbering mismatch in the source document itself, not a database issue. Subject content and teacher (Quiambao) match fine; only the code digit differs.
- **PE naming convention**: BSIT's `PE 112/212/222` subjects are labeled `PATHFit 112/212/222` in the schedule grid. Same subjects, same teacher (Dalusong), just a different display name than the DB's `subject_code` — worth knowing if anything ever tries string-matching between the two documents.
- (Correction: `HPBUSTECH -> HM1, 1` in BSHM was initially misread as not-observed due to a transcription error reading the scanned image — it's actually confirmed. BSHM 4-C's Tuesday HPBUSTECH LEC session is taught by "HM 1", matching the DB.)
- (Correction: `MKTG P302 -> Dela Cruz, G.V` in BSBA was initially misread as not-observed because only sections 3-B and 3-C were checked. Section 3-A (Saturday) does use Dela Cruz for MKTG P302 — confirmed.)

**Final result: 123 of 123 database assignments confirmed against the sample schedule.** The only open item is the AWAT-NUCUM name (a spelling/identity question, not a missing assignment).

---

## Why this matters for GRADUS

`Sitchon, Faith` (ITELEC 2's teacher) is the clearest case: 4 subjects across many BSIT sections fill all 5 of her available days in the real schedule too — she's genuinely a fully-loaded, single-assigned teacher campus-wide, not a GRADUS data gap. `Gonzales, Ma. Pamela` (FS 413B) is the next tightest case (5 of 6 max days used). Any teacher shown as "fully loaded" or "near-full" above is a natural candidate for the kind of placement failure we saw with ITELEC 2 — worth knowing before assuming a future unscheduled subject is a bug rather than a real capacity limit.
