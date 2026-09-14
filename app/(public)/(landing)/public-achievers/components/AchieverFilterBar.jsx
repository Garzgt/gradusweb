"use client";

import styles from "../section.module.css";
import { useAchieverFilters } from "./AchieverFilterContext";

export default function AchieverFilterBar({
	termOptions,
	yearOptions,
	programOptions,
	selectedTerm,
	selectedYear,
	selectedProgram,
	resultCount = 0,
}) {
	const { isPending, setFilter } = useAchieverFilters();

	return (
		<div className={styles.controls} data-pending={isPending ? "true" : undefined}>
			<label>
				Term
				<select
					disabled={isPending}
					value={selectedTerm}
					onChange={(event) => setFilter("term", event.target.value)}
				>
					{termOptions.map((term) => (
						<option key={term} value={term}>
							{term}
						</option>
					))}
				</select>
			</label>

			<label>
				Academic Year
				<select
					disabled={isPending}
					value={selectedYear}
					onChange={(event) => setFilter("year", event.target.value)}
				>
					{yearOptions.map((year) => (
						<option key={year} value={year}>
							{year}
						</option>
					))}
				</select>
			</label>

			<label>
				Program
				<select
					disabled={isPending}
					value={selectedProgram}
					onChange={(event) => setFilter("program", event.target.value)}
				>
					{programOptions.map((program) => (
						<option key={program.value} value={program.value}>
							{program.label}
						</option>
					))}
				</select>
			</label>

			{/* Mounted unconditionally and visually hidden. The visible result count
			    was removed, but a live region only announces reliably if it exists
			    in the DOM *before* its contents change — rendering it alongside the
			    pending row would mean it appears and disappears, and most screen
			    readers would miss the update entirely. */}
			<span aria-live="polite" className={styles.srOnly}>
				{isPending
					? "Updating rankings"
					: `${resultCount} ${resultCount === 1 ? "achiever" : "achievers"} shown`}
			</span>

			{/* Only rendered while a filter change is in flight — there is nothing
			    else in this row now that the result count and the Reset button are
			    gone, and rendering it always left a dashed divider over an empty
			    strip. */}
			{isPending && (
				<div className={styles.controlsStatus}>
					<span aria-hidden="true" className={styles.pendingNote}>
						<span className={styles.spinner} />
						Updating rankings
					</span>
				</div>
			)}

		</div>
	);
}
