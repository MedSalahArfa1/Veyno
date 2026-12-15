import { ShieldCheck } from "lucide-react";
import type { BloodType, Urgency } from "@/lib/constants";
import { URGENCY_META } from "@/lib/constants";
import type { DonationStatus, HealthCheckStatus, RequestStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const PILL = "inline-flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-bold tracking-[0.3px]";

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return <span className={cn(PILL, URGENCY_META[urgency].badge)}>{URGENCY_META[urgency].label.toUpperCase()}</span>;
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className={cn(PILL, "bg-ok-bg text-ok-fg")} title="A hospital admin confirmed this request">
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      Verified by hospital
    </span>
  ) : (
    <span
      className={cn(PILL, "bg-neutral-bg text-neutral-fg")}
      title="Posted by an individual and not yet confirmed by a hospital admin"
    >
      Unverified
    </span>
  );
}

export function BloodTypeTile({
  type,
  urgency,
  size = "md",
}: {
  type: BloodType;
  urgency?: Urgency;
  size?: "sm" | "md" | "lg";
}) {
  const dims = { sm: "h-11 w-11 rounded-[10px] text-[17px]", md: "h-[60px] w-[60px] rounded-[14px] text-2xl", lg: "h-24 w-24 rounded-[22px] text-[40px]" }[size];
  return (
    <span
      className={cn(
        "flex flex-none items-center justify-center font-display font-extrabold tracking-tight",
        dims,
        urgency ? cn(URGENCY_META[urgency].tile, "text-white") : "border border-line bg-ground text-ink",
      )}
      aria-label={`Blood type ${type}`}
    >
      {type}
    </span>
  );
}

const REQUEST_STATUS: Record<RequestStatus, { label: string; cls: string }> = {
  open: { label: "Open", cls: "bg-info-bg text-info-fg" },
  partially_fulfilled: { label: "Partially fulfilled", cls: "bg-warn-bg text-warn-fg" },
  fulfilled: { label: "Fulfilled", cls: "bg-ok-bg text-ok-fg" },
  cancelled: { label: "Cancelled", cls: "bg-neutral-bg text-neutral-fg" },
  expired: { label: "Expired", cls: "bg-neutral-bg text-neutral-fg" },
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return <span className={cn(PILL, REQUEST_STATUS[status].cls)}>{REQUEST_STATUS[status].label}</span>;
}

const DONATION_STATUS: Record<DonationStatus, { label: string; cls: string }> = {
  pending: { label: "Waiting for confirmation", cls: "bg-warn-bg text-warn-fg" },
  confirmed: { label: "Confirmed", cls: "bg-info-bg text-info-fg" },
  donated: { label: "Donated", cls: "bg-ok-bg text-ok-fg" },
  cancelled: { label: "Cancelled", cls: "bg-neutral-bg text-neutral-fg" },
};

export function DonationStatusBadge({ status }: { status: DonationStatus }) {
  return <span className={cn(PILL, DONATION_STATUS[status].cls)}>{DONATION_STATUS[status].label}</span>;
}

const HC_STATUS: Record<HealthCheckStatus, { label: string; cls: string }> = {
  pending: { label: "Pending review", cls: "bg-warn-bg text-warn-fg" },
  approved: { label: "Approved", cls: "bg-ok-bg text-ok-fg" },
  rejected: { label: "Rejected", cls: "bg-critical-bg text-critical-fg" },
};

export function HealthCheckStatusBadge({ status }: { status: HealthCheckStatus }) {
  return <span className={cn(PILL, HC_STATUS[status].cls)}>{HC_STATUS[status].label}</span>;
}
