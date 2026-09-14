"use client";

import { createContext, useContext, useMemo, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Filter changes here are server round-trips (the ranking list is a server
// component reading Supabase), so a plain router.push left the page looking
// frozen: the old list just sat there, fully interactive-looking, until the
// new one swapped in. useTransition lives in this provider rather than in the
// filter bar so that BOTH the bar and the results pane can read the same
// pending flag — the bar locks its selects, the pane dims and shows a
// progress sweep. Without the shared context the results pane would have no
// way to know a navigation was in flight.
const AchieverFilterContext = createContext({
	isPending: false,
	setFilter: () => {},
});

export function useAchieverFilters() {
	return useContext(AchieverFilterContext);
}

export default function AchieverFilterProvider({ children }) {
	const [isPending, startTransition] = useTransition();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const value = useMemo(
		() => ({
			isPending,
			setFilter(key, nextValue) {
				const next = new URLSearchParams(searchParams.toString());
				next.set(key, nextValue);
				startTransition(() => {
					router.push(`${pathname}?${next.toString()}#achievers`, { scroll: false });
				});
			},
		}),
		[isPending, pathname, router, searchParams]
	);

	return <AchieverFilterContext.Provider value={value}>{children}</AchieverFilterContext.Provider>;
}
