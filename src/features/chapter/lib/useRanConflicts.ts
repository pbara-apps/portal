import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { isValidRanNumber, normalizeRanNumber, type RanChecker, type RanConflict } from "./ran-number";

const DEBOUNCE_MS = 400;

/**
 * Live "is this RAN number taken?" check for forms. Takes every RAN number
 * in the form (one for an edit form, one per row when adding members),
 * waits for typing to pause, then asks the API about all of them at once.
 * The API checks again on save, so this is only an early warning.
 */
export function useRanConflicts(checker: RanChecker, values: (string | null | undefined)[], excludeId?: string) {
  // One stable string for the valid, distinct numbers ("RAN/NAT-0012|RAN/NAT-0040").
  const key = [...new Set(values.filter((v) => isValidRanNumber(v)).map((v) => normalizeRanNumber(v)!))]
    .sort()
    .join("|");
  const [settledKey, setSettledKey] = useState(key);
  useEffect(() => {
    const t = window.setTimeout(() => setSettledKey(key), DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [key]);

  const query = useQuery({
    queryKey: ["ran-check", checker.scope, settledKey, excludeId ?? null],
    enabled: settledKey.length > 0,
    queryFn: () => checker.check(settledKey.split("|"), excludeId),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  const taken = useMemo(
    () => new Map<string, RanConflict>((settledKey ? (query.data ?? []) : []).map((c) => [c.ranNumber, c])),
    [query.data, settledKey],
  );

  return {
    /** True while typing hasn't settled or the check is running. */
    checking: key.length > 0 && (key !== settledKey || query.isFetching),
    /** The conflict for a value, if it's taken by someone else. */
    conflictFor: (value: string | null | undefined) => taken.get(normalizeRanNumber(value) ?? ""),
  };
}
