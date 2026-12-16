import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, MapPin, Phone, ShieldCheck } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { BloodTypeTile, DonationStatusBadge, RequestStatusBadge, UrgencyBadge, VerifiedBadge } from "@/components/common/badges";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { requestKeys } from "@/hooks/useBloodRequests";
import { donationsApi, requestsApi } from "@/lib/api";
import { canDonateTo } from "@/lib/compatibility";
import type { BloodRequestDetail, DonationAction, ResponseSummary, User } from "@/lib/types";
import { cn, errorMessage, expiresLabel, formatDateTime } from "@/lib/utils";
import { RequestProgress } from "./RequestProgress";

const ACTIVE = new Set(["open", "partially_fulfilled"]);

export function RequestDetail({ request, user }: { request: BloodRequestDetail; user: User }) {
  const active = ACTIVE.has(request.status) && new Date(request.expires_at) > new Date();
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-center gap-5">
        <BloodTypeTile type={request.blood_type_needed} urgency={request.urgency} size="lg" />
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-2.5">
          <div className="flex flex-wrap gap-2">
            <UrgencyBadge urgency={request.urgency} />
            <VerifiedBadge verified={request.is_verified} />
            {request.status !== "open" && <RequestStatusBadge status={request.status} />}
          </div>
          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {request.hospital_name}
          </h1>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-ink-muted">
            <span className="flex items-center gap-2">
              <MapPin className="h-[17px] w-[17px]" aria-hidden="true" />
              {request.city}, {request.governorate}
            </span>
            <span className="flex items-center gap-2">
              <Clock className="h-[17px] w-[17px]" aria-hidden="true" />
              Needed before {formatDateTime(request.expires_at)} ({expiresLabel(request.expires_at).toLowerCase()})
            </span>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-5">
          <section className="card flex flex-col gap-4 p-6">
            <h2 className="text-xl font-bold">About this request</h2>
            <p className="whitespace-pre-line text-base leading-relaxed text-ink-soft">{request.description}</p>
            <dl className="grid gap-3.5 border-t border-line-soft pt-4 [grid-template-columns:repeat(auto-fit,minmax(min(160px,100%),1fr))]">
              {[
                ["Units needed", request.units_needed],
                ["Units collected", request.units_fulfilled],
                ["Posted", formatDateTime(request.created_at)],
                ["Reference", `#REQ-${String(request.id).padStart(4, "0")}`],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col gap-1">
                  <dt className="text-[13px] text-ink-subtle">{label}</dt>
                  <dd className="text-lg font-bold">{value}</dd>
                </div>
              ))}
            </dl>
            <RequestProgress fulfilled={request.units_fulfilled} needed={request.units_needed} />
          </section>

          <section className="card flex flex-col gap-4 p-6">
            <h2 className="text-xl font-bold">Who can donate</h2>
            <p className="text-[15px] text-ink-muted">{request.blood_type_needed} patients can receive blood from:</p>
            <ul className="flex flex-wrap gap-2.5">
              {request.compatible_types.map((t) => {
                const mine = user.blood_type === t;
                return (
                  <li
                    key={t}
                    className={cn(
                      "flex h-[52px] items-center justify-center gap-2 rounded-xl px-4 font-display text-xl font-extrabold",
                      mine ? "border-2 border-blood bg-blood-tint text-blood" : "min-w-[64px] border border-line-strong",
                    )}
                  >
                    {t}
                    {mine && <span className="font-sans text-[13px] font-bold">Your type</span>}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card flex flex-col gap-3 p-6">
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-xl",
                  request.is_verified ? "bg-ok-bg text-ok-fg" : "bg-neutral-bg text-neutral-fg",
                )}
              >
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-xl font-bold">Verification</h2>
            </div>
            <p className="text-[15px] leading-relaxed text-ink-soft">
              {request.is_verified
                ? `Verified by ${request.verified_by_name ?? "a hospital admin"} on ${formatDateTime(request.verified_at)}.`
                : `Posted by ${request.requester_name}. A hospital admin has not confirmed this request yet.`}
            </p>
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
          {user.role === "donor" && <DonorPanel request={request} user={user} active={active} />}
          {request.is_owner && <OwnerPanel request={request} active={active} />}
          {!request.is_owner && user.role !== "donor" && (
            <section className="card p-6 text-[15px] text-ink-muted">
              Only donors can respond to blood requests. Posted by {request.requester_name}.
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function useRequestMutation<TArgs>(requestId: number, fn: (args: TArgs) => Promise<unknown>, success: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success);
      void queryClient.invalidateQueries({ queryKey: requestKeys.detail(requestId) });
      void queryClient.invalidateQueries({ queryKey: requestKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["donations"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

function DonorPanel({ request, user, active }: { request: BloodRequestDetail; user: User; active: boolean }) {
  const respond = useRequestMutation(request.id, () => donationsApi.respond(request.id), "Response sent to the hospital");
  const cancel = useRequestMutation(
    request.id,
    (id: number) => donationsApi.act(id, "cancel"),
    "Your response was cancelled",
  );
  const checks = [
    { ok: user.is_eligible, text: user.is_eligible ? "Eligible to donate" : `Not eligible yet (${user.days_until_eligible} days left)` },
    { ok: user.is_available, text: user.is_available ? "Available to donate" : "Marked as not available" },
    {
      ok: user.has_approved_health_check,
      text: user.has_approved_health_check ? "Health check approved" : "Health check not approved yet",
    },
  ];
  const compatible = canDonateTo(user.blood_type, request.blood_type_needed);
  checks.push({
    ok: compatible,
    text: `${user.blood_type} ${compatible ? "is" : "is not"} compatible with ${request.blood_type_needed}`,
  });
  const mine = request.my_response;

  return (
    <section className="card flex flex-col gap-4 p-6">
      <h2 className="text-xl font-bold">Your response</h2>
      <ul className="flex flex-col gap-3">
        {checks.map((c) => (
          <li key={c.text} className="flex items-center gap-3 text-[15px]">
            <span
              className={cn(
                "flex h-7 w-7 flex-none items-center justify-center rounded-full",
                c.ok ? "bg-ok-bg text-ok-fg" : "bg-critical-bg text-critical-fg",
              )}
              aria-hidden="true"
            >
              {c.ok ? <Check className="h-4 w-4" strokeWidth={2.6} /> : "!"}
            </span>
            <span>
              <span className="sr-only">{c.ok ? "Done: " : "Missing: "}</span>
              {c.text}
            </span>
          </li>
        ))}
      </ul>
      {mine ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 rounded-xl bg-warn-bg p-4 text-warn-fg">
            <DonationStatusBadge status={mine.status} />
            <span className="text-sm leading-relaxed">
              {mine.status === "pending" && "Response sent. Waiting for the hospital to confirm. You will be notified."}
              {mine.status === "confirmed" && "Confirmed. Please go to the blood bank before the deadline."}
              {mine.status === "donated" && "Thank you, your donation has been recorded."}
            </span>
          </div>
          {(mine.status === "pending" || mine.status === "confirmed") && (
            <Button variant="outline" loading={cancel.isPending} onClick={() => cancel.mutate(mine.id)}>
              Cancel my response
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Button
            size="lg"
            disabled={!request.can_respond || !active}
            loading={respond.isPending}
            onClick={() => respond.mutate(undefined)}
          >
            I can donate
          </Button>
          {request.cannot_respond_reason && (
            <p className="text-sm font-medium text-critical-fg">{request.cannot_respond_reason}</p>
          )}
          {!user.has_approved_health_check && (
            <ButtonLink to="/health-check" variant="outline" size="sm">
              Go to health check
            </ButtonLink>
          )}
          <p className="text-[13px] leading-relaxed text-ink-subtle">
            The hospital will confirm your response. Final eligibility is decided by medical staff at the blood bank.
          </p>
        </div>
      )}
    </section>
  );
}

function OwnerPanel({ request, active }: { request: BloodRequestDetail; active: boolean }) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const act = useRequestMutation(
    request.id,
    ({ id, action }: { id: number; action: DonationAction }) => donationsApi.act(id, action),
    "Response updated",
  );
  const cancelRequest = useRequestMutation(request.id, () => requestsApi.cancel(request.id), "Request cancelled");
  const responses = request.responses ?? [];

  return (
    <section className="card flex flex-col gap-4 p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">Donor responses</h2>
        <span className="text-sm text-ink-subtle">{responses.filter((r) => r.status !== "cancelled").length} active</span>
      </div>
      {responses.length === 0 && (
        <p className="text-[15px] text-ink-muted">No donor has responded yet. Matching donors were notified.</p>
      )}
      <ul className="flex flex-col gap-3">
        {responses.map((r) => (
          <ResponseRow
            key={r.id}
            response={r}
            busy={act.isPending && act.variables?.id === r.id}
            onAction={(action) => act.mutate({ id: r.id, action })}
          />
        ))}
      </ul>
      {active && (
        <>
          <Button variant="danger" onClick={() => setConfirmCancel(true)}>
            Cancel this request
          </Button>
          <Dialog open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Cancel this request?">
            <p className="text-[15px] text-ink-muted">
              Donors will no longer see it. This cannot be undone; you can post a new request later.
            </p>
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={() => setConfirmCancel(false)}>
                Keep request
              </Button>
              <Button
                variant="primary"
                loading={cancelRequest.isPending}
                onClick={() => cancelRequest.mutate(undefined, { onSettled: () => setConfirmCancel(false) })}
              >
                Cancel request
              </Button>
            </div>
          </Dialog>
        </>
      )}
    </section>
  );
}

function ResponseRow({
  response,
  busy,
  onAction,
}: {
  response: ResponseSummary;
  busy: boolean;
  onAction: (action: DonationAction) => void;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {response.donor_blood_type && (
            <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-line bg-ground font-display text-base font-extrabold">
              {response.donor_blood_type}
            </span>
          )}
          <div className="flex min-w-0 flex-col">
            <span className="font-semibold">{response.donor_name}</span>
            {response.donor_phone && (
              <a href={`tel:${response.donor_phone}`} className="flex items-center gap-1.5 text-sm">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {response.donor_phone}
              </a>
            )}
          </div>
        </div>
        <DonationStatusBadge status={response.status} />
      </div>
      {(response.status === "pending" || response.status === "confirmed") && (
        <div className="flex flex-wrap gap-2">
          {response.status === "pending" && (
            <Button size="sm" variant="dark" disabled={busy} onClick={() => onAction("confirm")}>
              Confirm donor
            </Button>
          )}
          {response.status === "confirmed" && (
            <Button size="sm" variant="success" disabled={busy} onClick={() => onAction("mark_donated")}>
              Mark donated
            </Button>
          )}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onAction("cancel")}>
            Cancel
          </Button>
        </div>
      )}
    </li>
  );
}
