import { LuArrowRight, LuRefreshCw, LuShuffle } from "react-icons/lu";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useTransfers } from "../api/transfers";
import { formatDate } from "../lib/member-utils";
import { MemberAvatar } from "./MemberAvatar";

const STATUS = {
  pending: <Badge className="bg-sky-100 text-sky-800">Awaiting approval</Badge>,
  approved: <Badge variant="success">Approved</Badge>,
  rejected: <Badge variant="destructive">Not approved</Badge>,
};

/**
 * Transfers in and out of the user's chapters, opened from Members.
 * To start one, open a member and choose "Transfer".
 */
export function ChapterTransfersDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: transfers = [], isLoading, isError, refetch, isRefetching } = useTransfers(open);

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      size="lg"
      title="Transfers"
      description='Members moving in and out of your chapters. To move a member, open them from Members and choose "Transfer".'
      media={
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <LuShuffle size={20} aria-hidden />
        </span>
      }
    >
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : isError ? (
        <EmptyState
          tone="danger"
          title="We couldn't load transfers"
          action={
            <Button type="button" variant="outline" onClick={() => refetch()} loading={isRefetching}>
              <LuRefreshCw size={15} aria-hidden />
              Try again
            </Button>
          }
        />
      ) : transfers.length === 0 ? (
        <EmptyState icon={LuShuffle} title="No transfers yet" />
      ) : (
        <ul className="space-y-3">
          {transfers.map((t) => (
            <li key={t.id} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex items-start gap-3">
                <MemberAvatar photo={t.member?.photo} name={t.member?.fullName ?? ""} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{t.member?.fullName}</p>
                  <p className="text-xs text-muted">{formatDate(t.createdAt)}</p>
                </div>
                <span className="shrink-0">{STATUS[t.status]}</span>
              </div>
              <p className="mt-3 flex flex-wrap items-center gap-1.5 rounded-lg bg-surface-secondary px-3 py-2 text-sm">
                <span className="font-medium text-foreground">{t.fromChapter?.name}</span>
                <LuArrowRight size={13} aria-label="to" className="text-muted" />
                <span className="font-medium text-foreground">{t.toChapter?.name}</span>
                {t.toChapter?.churchName ? <span className="text-muted">({t.toChapter.churchName})</span> : null}
              </p>
              {t.reason ? <p className="mt-2 text-sm text-muted">{t.reason}</p> : null}
              {t.reviewNote ? (
                <p className="mt-2 rounded-lg bg-danger/[0.06] px-3 py-2 text-sm text-danger">
                  <span className="font-medium">Reason:</span> {t.reviewNote}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </DetailDrawer>
  );
}
