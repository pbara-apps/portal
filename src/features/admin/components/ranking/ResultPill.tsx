import { cn } from "@/lib/utils";
import { RANKING_RESULT_CLASSES, RANKING_RESULT_LABELS, type RankingResult } from "@/types/ranking";

/** Passed / Failed / Absent. `provisional` dims it while results aren't published yet. */
export function ResultPill({ result, provisional = false }: { result: RankingResult; provisional?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold",
        RANKING_RESULT_CLASSES[result],
        provisional && "opacity-70 ring-1 ring-inset ring-current/20",
      )}
      title={provisional ? "Not published yet" : undefined}
    >
      {RANKING_RESULT_LABELS[result]}
    </span>
  );
}
