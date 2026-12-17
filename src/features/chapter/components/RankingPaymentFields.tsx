import { LuCopy } from "react-icons/lu";
import { successToast } from "@/components/shared/toast-notification";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PaymentAccount } from "@/types/admin";
import { naira } from "@/types/finance";
import type { RankingPaymentDraft } from "../lib/ranking-payment";
import { FileUploadButton } from "./FileUploadButton";

/**
 * Pay-and-prove block for the ranking fee: the association account, the
 * amount to pay, payment date, bank reference and the proof upload.
 */
export function RankingPaymentFields({
  amount,
  account,
  value,
  onChange,
  showErrors,
}: {
  amount: number;
  account: PaymentAccount | null;
  value: RankingPaymentDraft;
  onChange: (next: RankingPaymentDraft) => void;
  showErrors: boolean;
}) {
  const set = (patch: Partial<RankingPaymentDraft>) => onChange({ ...value, ...patch });

  const copyAccount = async () => {
    if (!account) return;
    await navigator.clipboard.writeText(account.accountNumber);
    successToast("Account number copied.");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-surface-secondary p-4 text-sm">
        {account?.accountNumber ? (
          <>
            <p className="text-text-muted">
              Pay <strong className="tabular-nums text-text-dark">{naira(amount)}</strong> into the association account:
            </p>
            <p className="mt-2 font-semibold">{account.bankName}</p>
            <p>{account.accountName}</p>
            <p className="flex items-center gap-2 font-mono text-base">
              {account.accountNumber}
              <Button type="button" size="icon" variant="ghost" aria-label="Copy account number" onClick={copyAccount}>
                <LuCopy size={14} />
              </Button>
            </p>
          </>
        ) : (
          <p className="text-warning">The association hasn't set its payment account yet. Please contact the association.</p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Payment date"
          type="date"
          required
          max={new Date().toISOString().slice(0, 10)}
          value={value.paidOn}
          error={showErrors && !value.paidOn ? "Enter the payment date" : undefined}
          onChange={(e) => set({ paidOn: e.target.value })}
        />
        <Input label="Bank reference (optional)" value={value.reference} onChange={(e) => set({ reference: e.target.value })} />
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Proof of payment</p>
        <FileUploadButton purpose="payment-proof" value={value.proofUrl} onChange={(proofUrl) => set({ proofUrl })} />
        {showErrors && !value.proofUrl ? <p className="mt-1 text-xs text-danger">Upload the proof of payment.</p> : null}
      </div>
    </div>
  );
}
