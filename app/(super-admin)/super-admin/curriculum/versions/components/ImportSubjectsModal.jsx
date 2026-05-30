"use client";

import { useRef, useState } from "react";
import {
  parseCurriculumPdfAction,
  importSubjectsAction,
} from "../actions/importActions";
import styles from "../page.module.css";

const YEAR_LABELS = { 1: "Y1", 2: "Y2", 3: "Y3", 4: "Y4" };

// Greedy longest-match split for concatenated prereq codes (mirrors server logic).
function splitPrereqCodes(raw, knownCodes) {
  if (!raw || knownCodes.length === 0) return null;
  const str = raw.trim().replace(/\s+/g, " ").toUpperCase();
  const sorted = [...knownCodes].sort((a, b) => b.length - a.length);
  const result = [];
  let pos = 0;
  while (pos < str.length) {
    while (pos < str.length && str[pos] === " ") pos++;
    if (pos >= str.length) break;
    let matched = false;
    for (const code of sorted) {
      if (str.startsWith(code, pos)) {
        const after = pos + code.length;
        if (after >= str.length || /[A-Z]/.test(str[after])) {
          result.push(code);
          pos = after;
          matched = true;
          break;
        }
      }
    }
    if (!matched) break;
  }
  return result.length > 0 ? result : null;
}

export default function ImportSubjectsModal({ version, onClose, onImported }) {
  const [step, setStep] = useState("upload"); // upload | preview | done
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const fileInputRef = useRef(null);

  // ── File handling ──────────────────────────────────────────────
  function handleDragOver(e) {
    e.preventDefault();
    setDragging(true);
  }

  function handleDragLeave() {
    setDragging(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) selectFile(dropped);
  }

  function handleFileInput(e) {
    const picked = e.target.files[0];
    if (picked) selectFile(picked);
  }

  function selectFile(f) {
    setFile(f);
    setParseError(null);
  }

  // ── Parse PDF ─────────────────────────────────────────────────
  async function handleParse() {
    if (!file) return;
    setParsing(true);
    setParseError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await parseCurriculumPdfAction(fd);

      if (!res.success) {
        setParseError(res.message);
        return;
      }

      setSubjects(res.subjects ?? []);
      setWarnings(res.warnings ?? []);
      setStep("preview");
    } catch (err) {
      setParseError(err.message || "Unexpected error while parsing.");
    } finally {
      setParsing(false);
    }
  }

  // ── Import subjects ────────────────────────────────────────────
  async function handleImport() {
    setImporting(true);
    try {
      const res = await importSubjectsAction(
        version.id,
        version.program_id,
        subjects
      );
      setResult(res);
      setStep("done");
      if (res.inserted > 0 && onImported) onImported();
    } catch (err) {
      setResult({ success: false, message: err.message, inserted: 0, skipped: 0, errors: [] });
      setStep("done");
    } finally {
      setImporting(false);
    }
  }

  // ── Known codes for prereq splitting ─────────────────────────
  const knownCodes = subjects.map((s) =>
    s.subject_code.trim().replace(/\s+/g, " ").toUpperCase()
  );

  // ── Groupings for preview — keyed by "year-sem" ───────────────
  const byYearSem = subjects.reduce((acc, s) => {
    const key = `${s.year_level}-${s.semester}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(s);
    return acc;
  }, {});

  // ── Render ─────────────────────────────────────────────────────
  return (
    <div className={styles.formOverlay} role="dialog" aria-modal="true">
      <div className={styles.importPanel}>
        {/* Header */}
        <div className={styles.formHeaderV2}>
          <div className={styles.formHeaderLeft}>
            <span className={styles.formAvatarLg}>
              <PdfIcon />
            </span>
            <div>
              <p className={styles.formHeaderName}>Import Subjects from PDF</p>
              <p className={styles.formHeaderSub}>
                {version.program?.code ?? "—"} &middot; {version.name}
              </p>
            </div>
          </div>
          <button
            className={styles.formCloseBtn}
            onClick={onClose}
            disabled={parsing || importing}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Step dots */}
        <div className={styles.importStepBar}>
          <StepDot label="Upload" active={step === "upload"} done={step !== "upload"} />
          <div className={styles.importStepLine} />
          <StepDot label="Preview" active={step === "preview"} done={step === "done"} />
          <div className={styles.importStepLine} />
          <StepDot label="Done" active={step === "done"} done={false} />
        </div>

        {/* Body */}
        <div className={styles.importBody}>

          {/* ── UPLOAD STEP ── */}
          {step === "upload" && (
            <>
              <p className={styles.importHint}>
                Upload your DHVSU curriculum PDF. Subjects across all year levels
                and semesters will be detected and previewed before import.
              </p>

              {/* Drop zone */}
              <div
                className={`${styles.importDropZone} ${dragging ? styles.importDropZoneActive : ""} ${file ? styles.importDropZoneHasFile : ""}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className={styles.importFileInput}
                  onChange={handleFileInput}
                />
                {file ? (
                  <div className={styles.importFileInfo}>
                    <span className={styles.importFileIcon}><PdfIcon /></span>
                    <div>
                      <p className={styles.importFileName}>{file.name}</p>
                      <p className={styles.importFileSize}>
                        {(file.size / 1024).toFixed(1)} KB &middot; Click to change
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className={styles.importDropPrompt}>
                    <span className={styles.importDropIcon}><UploadIcon /></span>
                    <p className={styles.importDropText}>
                      Drop PDF here or <span className={styles.importDropLink}>browse</span>
                    </p>
                    <p className={styles.importDropSub}>DHVSU curriculum format only &middot; max 15 MB</p>
                  </div>
                )}
              </div>

              {parseError && (
                <div className={styles.importErrorBanner}>{parseError}</div>
              )}
            </>
          )}

          {/* ── PREVIEW STEP ── */}
          {step === "preview" && (
            <>
              {warnings.length > 0 && (
                <div className={styles.importWarningBanner}>
                  <WarnIcon /> Prerequisites noted in PDF are not linked automatically.
                  You can add them via Edit after import.
                </div>
              )}

              {/* Subject tables grouped by Year → Semester (mirrors PDF layout) */}
              <div className={styles.importTableWrap}>
                {Object.keys(byYearSem)
                  .sort((a, b) => {
                    const [ay, as_] = a.split("-").map(Number);
                    const [by, bs] = b.split("-").map(Number);
                    return ay !== by ? ay - by : as_ - bs;
                  })
                  .map((key) => {
                    const [yr, sem] = key.split("-").map(Number);
                    const group = byYearSem[key];
                    const semLabel = sem === 1 ? "1st Semester" : "2nd Semester";
                    const yrOrd = ["", "1st", "2nd", "3rd", "4th"][yr] ?? `${yr}th`;
                    const totalLec    = group.reduce((n, s) => n + (s.lec_units    ?? 0), 0);
                    const totalLab    = group.reduce((n, s) => n + (s.lab_units    ?? 0), 0);
                    const totalCredit = group.reduce((n, s) => n + (s.credit_units ?? 0), 0);

                    return (
                      <div key={key}>
                        <div className={styles.importYearHeader}>
                          {yrOrd} Year &mdash; {semLabel}
                          <span className={styles.importYearCount}>
                            {group.length} subjects
                          </span>
                        </div>
                        <table className={styles.importTable}>
                          <colgroup>
                            <col /><col /><col /><col /><col /><col />
                          </colgroup>
                          <thead>
                            <tr>
                              <th className={styles.importTh}>Subject Code</th>
                              <th className={styles.importTh}>Descriptive Title</th>
                              <th className={`${styles.importTh} ${styles.importThNum}`}>Lec</th>
                              <th className={`${styles.importTh} ${styles.importThNum}`}>Lab</th>
                              <th className={`${styles.importTh} ${styles.importThNum}`}>Credit</th>
                              <th className={styles.importTh}>Pre-requisite</th>
                            </tr>
                          </thead>
                          <tbody>
                            {group.map((s, i) => (
                              <tr key={i} className={styles.importTr}>
                                <td className={styles.importTd}>
                                  {s.subject_code}
                                </td>
                                <td className={`${styles.importTd} ${styles.importTdTitle}`}>
                                  {s.title}
                                </td>
                                <td className={`${styles.importTd} ${styles.importTdNum}`}>
                                  {s.lec_units}
                                </td>
                                <td className={`${styles.importTd} ${styles.importTdNum}`}>
                                  {s.lab_units}
                                </td>
                                <td className={`${styles.importTd} ${styles.importTdNum}`}>
                                  {s.credit_units}
                                </td>
                                <td className={`${styles.importTd} ${styles.importTdPrereq}`}>
                                  {s._raw_prereqs
                                    ? (splitPrereqCodes(s._raw_prereqs, knownCodes) ?? [s._raw_prereqs]).join(", ")
                                    : <span className={styles.importPrereqNone}>—</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className={styles.importTotalRow}>
                              <td className={styles.importTotalLabel} colSpan={2}>
                                Total Units
                              </td>
                              <td className={`${styles.importTotalNum}`}>{totalLec}</td>
                              <td className={`${styles.importTotalNum}`}>{totalLab}</td>
                              <td className={`${styles.importTotalNum}`}>{totalCredit}</td>
                              <td />
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    );
                  })}
              </div>
            </>
          )}

          {/* ── DONE STEP ── */}
          {step === "done" && result && (
            <div className={styles.importDone}>
              {result.inserted > 0 ? (
                <span className={styles.importDoneIcon + " " + styles.importDoneIconSuccess}>
                  <CheckCircleIcon />
                </span>
              ) : (
                <span className={styles.importDoneIcon + " " + styles.importDoneIconWarn}>
                  <WarnIcon />
                </span>
              )}

              <h3 className={styles.importDoneTitle}>
                {result.inserted > 0 ? "Import Complete" : "Nothing Imported"}
              </h3>

              <div className={styles.importDoneStats}>
                <div className={styles.importDoneStat}>
                  <span className={styles.importDoneNum}>{result.inserted}</span>
                  <span className={styles.importDoneLabel}>inserted</span>
                </div>
                <div className={styles.importDoneStat}>
                  <span className={styles.importDoneNum}>{result.skipped}</span>
                  <span className={styles.importDoneLabel}>already existed</span>
                </div>
                <div className={styles.importDoneStat}>
                  <span className={styles.importDoneNum}>{result.linked ?? 0}</span>
                  <span className={styles.importDoneLabel}>prereqs linked</span>
                </div>
                <div className={styles.importDoneStat}>
                  <span className={`${styles.importDoneNum} ${result.errors?.length ? styles.importDoneNumErr : ""}`}>
                    {result.errors?.length ?? 0}
                  </span>
                  <span className={styles.importDoneLabel}>errors</span>
                </div>
              </div>

              {result.errors?.length > 0 && (
                <div className={styles.importErrorList}>
                  <p className={styles.importErrorListTitle}>Errors:</p>
                  {result.errors.map((e, i) => (
                    <p key={i} className={styles.importErrorListItem}>{e}</p>
                  ))}
                </div>
              )}

              {result.inserted > 0 && (
                <p className={styles.importDoneHint}>
                  Subjects are now available in the Subjects page. Prerequisites
                  can be linked via the Edit form.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.importFooter}>
          {step === "upload" && (
            <>
              <button
                className={styles.btnCancel}
                onClick={onClose}
                disabled={parsing}
              >
                Cancel
              </button>
              <button
                className={styles.btnSubmitV2}
                onClick={handleParse}
                disabled={!file || parsing}
              >
                {parsing ? "Parsing…" : "Parse PDF →"}
              </button>
            </>
          )}

          {step === "preview" && (
            <>
              <button
                className={styles.btnCancel}
                onClick={() => setStep("upload")}
                disabled={importing}
              >
                ← Back
              </button>
              <button
                className={styles.btnCancel}
                onClick={onClose}
                disabled={importing}
              >
                Cancel
              </button>
              <button
                className={styles.btnSubmitV2}
                onClick={handleImport}
                disabled={importing || subjects.length === 0}
              >
                {importing ? "Importing…" : `Import ${subjects.length} Subjects`}
              </button>
            </>
          )}

          {step === "done" && (
            <button className={styles.btnSubmitV2} onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Step indicator ─────────────────────────────────────────────────────────

function StepDot({ label, active, done }) {
  return (
    <div className={styles.importStepDotWrap}>
      <span
        className={`${styles.importStepDot} ${active ? styles.importStepDotActive : ""} ${done ? styles.importStepDotDone : ""}`}
      />
      <span className={styles.importStepLabel}>{label}</span>
    </div>
  );
}

// ── Icons ──────────────────────────────────────────────────────────────────

function CloseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="9" y1="13" x2="15" y2="13" />
      <line x1="9" y1="17" x2="15" y2="17" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 16 12 12 8 16" />
      <line x1="12" y1="12" x2="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}
