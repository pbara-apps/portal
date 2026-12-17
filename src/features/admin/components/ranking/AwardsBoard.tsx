import { LuTrophy } from "react-icons/lu";
import { MemberAvatar } from "@/features/chapter/components/MemberAvatar";
import type { RankingAward } from "@/types/ranking";

/**
 * Best candidate in each rank category: the highest score among those who
 * passed. Ties share the award. Used on the admin Ranking page and, once
 * shared, on the chapter Ranking page.
 */
export function AwardsBoard({ awards }: { awards: RankingAward[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {awards.map((award) => (
        <li
          key={award.category}
          className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-[var(--surface-shadow)]"
        >
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-gold/10" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{award.category}</p>
              <p className="mt-0.5 text-sm text-muted">
                Best candidate{award.winners.length > 1 ? `s (tied)` : ""}
              </p>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-[#8a6d12]">
              <LuTrophy size={18} aria-hidden />
            </span>
          </div>

          <ul className="relative mt-4 space-y-3">
            {award.winners.map((w) => (
              <li key={w.registrationId} className="flex items-center gap-3">
                <MemberAvatar photo={w.photo} name={w.fullName} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground">{w.fullName}</p>
                  <p className="truncate text-xs text-muted">
                    {[w.chapter, w.church].filter(Boolean).join(" · ")}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {w.examRank} · <span className="font-mono">{w.candidateNumber}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <p className="relative mt-4 flex items-baseline gap-1.5 border-t border-border pt-3">
            <span className="text-2xl font-bold tabular-nums text-foreground">{award.topScore}</span>
            <span className="text-xs text-muted">out of 100</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
