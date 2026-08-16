"use client";

import { useEffect, useState } from "react";
import { fetchVersionSubjectsAction } from "../actions/importActions";
import styles from "../page.module.css";

export default function PreviewVersionModal({ version, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [prereqMap, setPrereqMap] = useState({});

  useEffect(() => {
    fetchVersionSubjectsAction(version.id).then((res) => {
      if (!res.success) {
        setError(res.message ?? "Failed to load subjects.");
      } else {
        setSubjects(res.subjects ?? []);
        setPrereqMap(res.prereqMap ?? {});
      }
      setLoading(false);
    });
  }, [version.id]);

  // Group by "year-sem"
  const byYearSem = subjects.reduce((acc, s) => {
    const key = `${s.year_level}-${s.semester}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(s);
    return acc;
  }, {});

  return (
    <div className={styles.formOverlay} role="dialog" aria-modal="true">
      <div className={styles.importPanel}>
        {/* Header */}
        <div className={styles.formHeaderV2}>
          <div className={styles.formHeaderLeft}>
            <span className={styles.formAvatarLg}>
              <EyeIcon />
            </span>
            <div>
              <p className={styles.formHeaderName}>Preview Subjects</p>
              <p className={styles.formHeaderSub}>
                {version.program?.code ?? "—"} &middot; {version.name}
              </p>
            </div>
          </div>
          <button
            className={styles.formCloseBtn}
            onClick={onClose}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Body */}
        <div className={styles.importBody}>
          {loading && (
            <div className={styles.importLoadingWrap}>
              <span className={styles.importLoadingSpinner} />
              <p className={styles.importLoadingText}>Loading subjects…</p>
            </div>
          )}

          {!loading && error && (
            <div className={styles.importErrorBanner}>{error}</div>
          )}

          {!loading && !error && subjects.length === 0 && (
            <div className={styles.importEmptyHint}>
              No subjects found for this version. Use Import PDF to add subjects.
            </div>
          )}

          {!loading && !error && subjects.length > 0 && (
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
                          {group.map((s) => {
                            const prereqs = prereqMap[s.id];
                            return (
                              <tr key={s.id} className={styles.importTr}>
                                <td className={styles.importTd} title={s.subject_code}>{s.subject_code}</td>
                                <td className={`${styles.importTd} ${styles.importTdTitle}`}>{s.title}</td>
                                <td className={`${styles.importTd} ${styles.importTdNum}`}>{s.lec_units}</td>
                                <td className={`${styles.importTd} ${styles.importTdNum}`}>{s.lab_units}</td>
                                <td className={`${styles.importTd} ${styles.importTdNum}`}>{s.credit_units}</td>
                                <td className={`${styles.importTd} ${styles.importTdPrereq}`}>
                                  {prereqs?.length
                                    ? prereqs.join(", ")
                                    : <span className={styles.importPrereqNone}>—</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className={styles.importTotalRow}>
                            <td className={styles.importTotalLabel} colSpan={2}>Total Units</td>
                            <td className={styles.importTotalNum}>{totalLec}</td>
                            <td className={styles.importTotalNum}>{totalLab}</td>
                            <td className={styles.importTotalNum}>{totalCredit}</td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.importFooter}>
          <p className={styles.importPreviewCount}>
            {!loading && !error && `${subjects.length} subject${subjects.length !== 1 ? "s" : ""} total`}
          </p>
          <button className={styles.btnSubmitV2} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
