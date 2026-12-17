import { Skeleton } from "@heroui/react";
import { useState } from "react";
import { LuArrowRight, LuCheck, LuRefreshCw, LuShuffle, LuX } from "react-icons/lu";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { EmptyState } from "@/components/shared/EmptyState";
import { ViewTabs } from "@/components/shared/ViewTabs";
import { errorToast, successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MemberAvatar } from "@/features/chapter/components/MemberAvatar";
import { MemberNumber } from "@/features/chapter/components/MemberNumber";
import { formatDate } from "@/features/chapter/lib/member-utils";
import useCurrentUser from "@/hooks/useCurrentUser";
import { useAdminTransfers, useApproveTransfer, useRejectTransfer } from "@/lib/api/chapter-admin";
import type { Transfer } from "@/types/transfer";
import { isSuperAdmin } from "@/types/user";

type Status = Transfer["status"];

const TABS: { id: Status; label: string }[] = [
  { id: "pending", label: "Awaiting approval" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

/** Member transfers between chapters, opened from Members. Only a super admin can approve or reject. */
export function AdminTransfersDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [status, setStatus] = useState<Status>("pending");
  const { data: pending } = useAdminTransfers("pending");

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      size="2xl"
      title="Transfers"
      description="Members moving between chapters. They keep their member ID and history."
      media={
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <LuShuffle size={20} aria-hidden />
        </span>
      }
    >
      <div className="space-y-5">
        <ViewTabs
          aria-label="Transfer status"
          tabs={TABS.map((t) => (t.id === "pending" ? { ...t, count: pending?.length } : t))}
          value={status}
          onChange={setStatus}
        />
        {open ? <TransferList status={status} /> : null}
      </div>
    </DetailDrawer>
  );
}

function TransferList({ status }: { status: Status }) {
  const canReview = isSuperAdmin(useCurrentUser((s) => s.user)?.role);
  const { data: transfers = [], isLoading, isError, refetch, isRefetching } = useAdminTransfers(status);
  const approve = useApproveTransfer();
  const reject = useRejectTransfer();
  const [rejecting, setRejecting] = useState<Transfer | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const reviewing = status === "pending" && canReview;

  const handleApprove = async (t: Transfer) => {
    try {
      await approve.mutateAsync(t.id);
      successToast(`${t.member?.fullName} moved to ${t.toChapter?.name}.`);
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to approve.", "Error");
    }
  };

  const closeReject = () => {
    setRejecting(null);
    setNote("");
    setNoteError("");
  };

  const handleReject = async () => {
    if (!rejecting) return;
    if (note.trim().length < 3) {
      setNoteError("Give the chapter a short reason (at least 3 characters).");
      return;
    }
    try {
      await reject.mutateAsync({ id: rejecting.id, note: note.trim() });
      successToast("Transfer rejected.");
      closeReject();
    } catch (err) {
      errorToast((err as { message?: string })?.message ?? "Unable to reject.", "Error");
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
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
    );
  }

  if (transfers.length === 0) {
    return (
      <EmptyState
        icon={LuShuffle}
        title={status === "pending" ? "No transfers waiting" : `No ${status} transfers`}
        description={status === "pending" ? "Transfer requests from chapters appear here." : undefined}
      />
    );
  }

  return (
    <div className="space-y-3">
      {status === "pending" && !canReview ? (
        <p className="rounded-lg border border-border bg-surface-secondary px-4 py-3 text-sm text-muted">
          Only a super admin can approve or reject transfers.
        </p>
      ) : null}

      <ul className="space-y-3" aria-label={`${status} transfers`}>
        {transfers.map((t) => (
          <li key={t.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="flex min-w-0 items-center gap-3">
              <MemberAvatar photo={t.member?.photo} name={t.member?.fullName ?? ""} size={38} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">{t.member?.fullName}</p>
                {t.member ? <MemberNumber member={t.member} fallback="" className="block truncate" /> : null}
              </div>
              <p className="shrink-0 text-right text-xs text-muted">
                {formatDate(t.createdAt)}
                {t.requestedBy ? <span className="block">by {t.requestedBy.name}</span> : null}
              </p>
            </div>

            <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg bg-surface-secondary px-3 py-2.5 text-sm">
              <ChapterLabel name={t.fromChapter?.name} church={t.fromChapter?.churchName} />
              <LuArrowRight size={15} aria-label="to" className="text-muted" />
              <ChapterLabel name={t.toChapter?.name} church={t.toChapter?.churchName} />
            </div>

            {t.reason ? <p className="mt-3 text-sm text-muted">{t.reason}</p> : null}
            {t.reviewNote ? (
              <p className="mt-3 rounded-lg bg-danger/[0.06] px-3 py-2 text-sm text-danger">
                <span className="font-medium">Rejected:</span> {t.reviewNote}
              </p>
            ) : null}

            {reviewing ? (
              <div className="mt-4 flex justify-end gap-2 border-t border-separator pt-3">
                <Button type="button" size="sm" variant="ghost" className="text-danger" onClick={() => setRejecting(t)}>
                  <LuX size={15} aria-hidden />
                  Reject
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="bg-success text-white hover:bg-success/90"
                  loading={approve.isPending && approve.variables === t.id}
                  disabled={approve.isPending}
                  onClick={() => handleApprove(t)}
                >
                  <LuCheck size={15} aria-hidden />
                  Approve
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        isOpen={!!rejecting}
        title="Reject transfer?"
        message={`${rejecting?.member?.fullName ?? "The member"} stays in ${rejecting?.fromChapter?.name ?? "their chapter"}. The chapter will see your reason.`}
        confirmLabel="Reject transfer"
        loading={reject.isPending}
        onClose={closeReject}
        onConfirm={handleReject}
      >
        <Textarea
          label="Reason"
          rows={3}
          value={note}
          error={noteError || undefined}
          onChange={(e) => {
            setNote(e.target.value);
            if (noteError) setNoteError("");
          }}
          autoFocus
        />
      </ConfirmDialog>
    </div>
  );
}

function ChapterLabel({ name, church }: { name?: string; church?: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate font-medium text-foreground">{name ?? "—"}</span>
      {church ? <span className="block truncate text-xs text-muted">{church}</span> : null}
    </span>
  );
}
