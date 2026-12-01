import { cn } from "@/lib/utils";
import { memberNumbers } from "../lib/ran-number";

type Numbered = { ranNumber?: string | null; memberId?: string | null };

/**
 * A member's ID, with the RAN number taking the lead.
 *
 * - `stacked` (profiles, headers): the RAN number large, the association
 *   ID small beneath it. Without a RAN number, the association ID alone.
 * - `inline` (table rows, pickers, lists): just the leading ID on one line.
 *
 * `fallback` shows when the member has neither (e.g. "Pending approval").
 */
export function MemberNumber({
  member,
  layout = "inline",
  fallback = "No member ID",
  className,
}: {
  member: Numbered;
  layout?: "stacked" | "inline";
  fallback?: string;
  className?: string;
}) {
  const { primary, secondary, isRan } = memberNumbers(member);

  if (layout === "inline") {
    return (
      <span className={cn("font-mono text-xs text-muted", className)}>
        {isRan ? <span className="sr-only">RAN number </span> : null}
        {primary ?? fallback}
      </span>
    );
  }

  if (!primary) return <span className={cn("block font-mono text-xs text-muted", className)}>{fallback}</span>;

  return (
    <span className={cn("flex min-w-0 flex-col", className)}>
      <span className={cn("truncate font-mono", isRan ? "text-sm font-semibold text-foreground" : "text-xs text-muted")}>
        {isRan ? <span className="sr-only">RAN number </span> : null}
        {primary}
      </span>
      {secondary ? (
        <span className="truncate font-mono text-[11px] leading-tight text-muted">
          <span className="sr-only">Association ID </span>
          {secondary}
        </span>
      ) : null}
    </span>
  );
}
