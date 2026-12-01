import { LuCircleCheck, LuLoaderCircle, LuLock } from "react-icons/lu";
import { Input } from "@/components/ui/input";
import { RAN_MAX_DIGITS, RAN_PREFIX, ranDigits } from "../lib/ran-number";

/**
 * RAN number input. "RAN/NAT-" is fixed in front, so only the digits are
 * typed (a pasted full number is accepted too). Leading zeros are kept.
 *
 * `value` / `onChange` use the full number ("RAN/NAT-0012"), or "" when empty.
 * `error` (e.g. "already registered to…") and `checking` come from the
 * live check; `lockedReason` makes the field read-only with an explanation.
 */
export function RanNumberField({
  value,
  onChange,
  error,
  checking = false,
  lockedReason,
  label = "RAN member ID",
  hint = "From the Royal Ambassadors of Nigeria portal. Leave blank if not registered yet.",
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  checking?: boolean;
  lockedReason?: string;
  label?: string;
  hint?: string;
}) {
  const digits = ranDigits(value);
  const confirmed = Boolean(digits) && !checking && !error && !lockedReason;

  const status = lockedReason ? (
    <LuLock size={14} aria-hidden className="text-muted" />
  ) : checking && digits ? (
    <LuLoaderCircle size={15} aria-label="Checking the number" className="animate-spin text-muted motion-reduce:animate-none" />
  ) : confirmed ? (
    <LuCircleCheck size={15} aria-label="Number available" className="text-success" />
  ) : null;

  return (
    <div className="space-y-1.5">
      <Input
        label={label}
        value={digits}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0123"
        maxLength={RAN_MAX_DIGITS}
        readOnly={Boolean(lockedReason)}
        error={error}
        startContent={<span className="font-mono text-sm">{RAN_PREFIX}</span>}
        endContent={status ?? undefined}
        className="font-mono"
        onChange={(e) => {
          const next = ranDigits(e.target.value).replace(/\D/g, "").slice(0, RAN_MAX_DIGITS);
          onChange(next ? `${RAN_PREFIX}${next}` : "");
        }}
      />
      {!error ? <p className="text-xs text-muted">{lockedReason ?? hint}</p> : null}
    </div>
  );
}
