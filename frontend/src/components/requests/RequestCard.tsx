import { Clock, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { BloodTypeTile, UrgencyBadge, VerifiedBadge } from "@/components/common/badges";
import { buttonClasses } from "@/components/ui/button";
import { canDonateTo } from "@/lib/compatibility";
import type { BloodRequest, User } from "@/lib/types";
import { expiresLabel } from "@/lib/utils";
import { RequestProgress } from "./RequestProgress";

/** Explains why a donor cannot respond, from data already on the client (the server re-checks everything). */
export function donorBlocker(user: User, req: BloodRequest): string | null {
  if (user.role !== "donor") return null;
  if (!canDonateTo(user.blood_type, req.blood_type_needed))
    return `Your blood type (${user.blood_type}) is not compatible with ${req.blood_type_needed}`;
  if (!user.is_available) return "Turn on 'Available to donate' in your profile";
  if (!user.is_eligible)
    return user.days_until_eligible > 0
      ? `You can donate again in ${user.days_until_eligible} day(s)`
      : "You are currently marked as not eligible";
  if (!user.has_approved_health_check) return "You need an approved health check first";
  return null;
}

export function RequestCard({ request, user }: { request: BloodRequest; user: User }) {
  const blocker = donorBlocker(user, request);
  return (
    <article className="card flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3.5">
        <BloodTypeTile type={request.blood_type_needed} urgency={request.urgency} />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            <UrgencyBadge urgency={request.urgency} />
            <VerifiedBadge verified={request.is_verified} />
          </div>
          <h3 className="font-sans text-[17px] font-bold leading-snug">{request.hospital_name}</h3>
        </div>
      </div>
      <div className="flex flex-col gap-2 text-sm text-ink-muted">
        <span className="flex items-center gap-2">
          <MapPin className="h-4 w-4 flex-none" aria-hidden="true" />
          {request.city}, {request.governorate}
        </span>
        <span className="flex items-center gap-2">
          <Clock className="h-4 w-4 flex-none" aria-hidden="true" />
          {expiresLabel(request.expires_at)}
        </span>
      </div>
      <RequestProgress fulfilled={request.units_fulfilled} needed={request.units_needed} />
      <div className="mt-auto flex flex-wrap items-center gap-2.5">
        {user.role === "donor" &&
          (blocker ? (
            <span
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-[10px] border border-dashed border-line-strong bg-ground px-3 text-center text-[13px] font-semibold text-ink-subtle"
              title={blocker}
            >
              {blocker}
            </span>
          ) : (
            <Link to={`/requests/${request.id}`} className={buttonClasses("primary", "sm", "flex-1")}>
              I can donate
            </Link>
          ))}
        <Link
          to={`/requests/${request.id}`}
          className={buttonClasses("outline", "sm", user.role === "donor" ? undefined : "flex-1")}
          aria-label={`Details of the ${request.blood_type_needed} request at ${request.hospital_name}`}
        >
          Details
        </Link>
      </div>
    </article>
  );
}
