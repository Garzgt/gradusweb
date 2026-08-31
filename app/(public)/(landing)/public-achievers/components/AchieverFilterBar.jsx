"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import styles from "../section.module.css";

export default function AchieverFilterBar({ termOptions, yearOptions, programOptions, selectedTerm, selectedYear, selectedProgram, updatedAtLabel }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams.toString());
    next.set(key, value);
    router.push(`${pathname}?${next.toString()}#achievers`, { scroll: false });
  }

  return (
    <div className={styles.controls}>
      <label>
        Term
        <select value={selectedTerm} onChange={(event) => updateParam("term", event.target.value)}>
          {termOptions.map((term) => (
            <option key={term} value={term}>
              {term}
            </option>
          ))}
        </select>
      </label>

      <label>
        Academic Year
        <select value={selectedYear} onChange={(event) => updateParam("year", event.target.value)}>
          {yearOptions.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </label>

      <label>
        Program
        <select value={selectedProgram} onChange={(event) => updateParam("program", event.target.value)}>
          {programOptions.map((program) => (
            <option key={program} value={program}>
              {program}
            </option>
          ))}
        </select>
      </label>

      <p>{updatedAtLabel ? `Updated: ${updatedAtLabel}` : "Not yet published for this term"}</p>
    </div>
  );
}
