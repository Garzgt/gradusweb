"use client";

import styles from "../section.module.css";
import { useAchieverFilters } from "./AchieverFilterContext";

// Wraps the server-rendered ranking list so it can react to a filter change
// that's still in flight: the stale list dims and stops accepting pointer
// input, and a progress sweep runs along the top. Purely presentational —
// the list itself stays server-rendered.
export default function AchieverResults({ children }) {
	const { isPending } = useAchieverFilters();

	return (
		<div aria-busy={isPending} className={styles.results} data-pending={isPending ? "true" : undefined}>
			<span aria-hidden="true" className={styles.resultsProgress} />
			{children}
		</div>
	);
}
