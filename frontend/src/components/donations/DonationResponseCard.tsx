import { Link } from "react-router-dom";
import { BloodTypeTile, DonationStatusBadge, UrgencyBadge, VerifiedBadge } from "@/components/common/badges";
import { Button } from "@/components/ui/button";
import type { Donation } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export function DonationResponseCard({
  donation,
  onCancel,
  cancelling,
}: {
  donation: Donation;
  onCancel: (id: number) => void;
  cancelling: boolean;
}) {
  const req = donation.request;
  const when =
    donation.status === "donated"
      ? `Donated on ${formatDateTime(donation.donated_at)}`
      : donation.status === "confirmed"
        ? `Confirmed on ${formatDateTime(donation.confirmed_at)}`
        : `Responded on ${formatDateTime(donation.created_at)}`;
  return (
    <article className="card flex flex-wrap items-center gap-4 p-5">
      <BloodTypeTile type={req.blood_type_needed} urgency={req.urgency} />
      <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          <DonationStatusBadge status={donation.status} />
          <UrgencyBadge urgency={req.urgency} />
          <VerifiedBadge verified={req.is_verified} />
        </div>
        <Link to={`/requests/${req.id}`} className="text-[17px] font-bold text-ink hover:underline">
          {req.hospital_name}
        </Link>
        <span className="text-sm text-ink-subtle">
          {req.city}, {req.governorate} · {when}
        </span>
      </div>
      {(donation.status === "pending" || donation.status === "confirmed") && (
        <Button variant="outline" size="sm" loading={cancelling} onClick={() => onCancel(donation.id)}>
          Cancel response
        </Button>
      )}
    </article>
  );
}
