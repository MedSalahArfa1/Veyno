import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { HealthCheckStatusBadge } from "@/components/common/badges";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { healthChecksApi } from "@/lib/api";
import type { HealthCheck, HealthCheckStatus } from "@/lib/types";
import { cn, errorMessage, formatDateTime } from "@/lib/utils";

const FILTERS: { id: HealthCheckStatus | "all"; label: string }[] = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];

function answers(hc: HealthCheck): { text: string; yes: boolean; detail?: string | null }[] {
  return [
    { text: "Ill in the last 14 days", yes: hc.had_recent_illness },
    { text: "Travelled abroad (3 months)", yes: hc.recent_travel, detail: hc.travel_destination },
    { text: "Taking medication", yes: hc.on_medication, detail: hc.medication_details },
    { text: "Tattoo or piercing (4 months)", yes: hc.recent_tattoo_or_piercing },
    { text: "Alcohol in the last 24 hours", yes: hc.alcohol_last_24h },
  ];
}

export default function AdminHealthChecksPage() {
  const [status, setStatus] = useState<HealthCheckStatus | "all">("pending");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState<HealthCheck | null>(null);
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["health-checks", "admin", status, page],
    queryFn: () => healthChecksApi.list(status === "all" ? undefined : status, page),
    placeholderData: keepPreviousData,
  });
  const review = useMutation({
    mutationFn: ({ id, approved, reason }: { id: number; approved: boolean; reason?: string }) =>
      healthChecksApi.review(id, approved, reason),
    onSuccess: (hc) => {
      toast.success(hc.status === "approved" ? `${hc.donor_name} can now respond to requests` : "Health check rejected");
      setRejecting(null);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: ["health-checks"] });
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader title="Health checks" subtitle="Review donor pre-screening forms. Oldest pending first." />
      <div role="tablist" aria-label="Status" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={status === f.id}
            onClick={() => {
              setStatus(f.id);
              setPage(1);
            }}
            className={cn(
              "min-h-[44px] rounded-[10px] border px-4 text-[15px] font-semibold",
              status === f.id ? "border-ink bg-ink text-white" : "border-line-strong bg-white hover:bg-ground",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      {query.isLoading && <LoadingState rows={3} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.items.length === 0 && <EmptyState title="No health checks in this view" />}
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(400px,100%),1fr))]">
        {query.data?.items.map((hc) => (
          <article key={hc.id} className="card flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-line bg-ground font-display text-[17px] font-extrabold">
                  {hc.donor_blood_type ?? "?"}
                </span>
                <div className="flex flex-col">
                  <span className="font-semibold">{hc.donor_name}</span>
                  <span className="text-[13px] text-ink-subtle">Submitted {formatDateTime(hc.submitted_at)}</span>
                </div>
              </div>
              <HealthCheckStatusBadge status={hc.status} />
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              {answers(hc).map((a) => (
                <li key={a.text} className="flex justify-between gap-3 border-t border-line-soft pt-2">
                  <span className="text-ink-muted">
                    {a.text}
                    {a.yes && a.detail && <span className="block text-ink">{a.detail}</span>}
                  </span>
                  <span className={cn("font-bold", a.yes ? "text-critical-fg" : "text-ok-fg")}>{a.yes ? "Yes" : "No"}</span>
                </li>
              ))}
            </ul>
            {hc.notes && <p className="rounded-[10px] bg-ground p-3 text-sm">Note: {hc.notes}</p>}
            {hc.status === "rejected" && <p className="text-sm text-critical-fg">Reason: {hc.rejection_reason}</p>}
            {hc.status !== "pending" && hc.reviewed_by_name && (
              <p className="text-[13px] text-ink-subtle">
                Reviewed by {hc.reviewed_by_name} on {formatDateTime(hc.reviewed_at)}
              </p>
            )}
            {hc.status === "pending" && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="success"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ id: hc.id, approved: true })}
                >
                  Approve
                </Button>
                <Button size="sm" variant="danger" onClick={() => setRejecting(hc)}>
                  Reject
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>
      {query.data && <Pagination page={page} pages={query.data.pages} onChange={setPage} />}

      <Dialog open={rejecting !== null} onClose={() => setRejecting(null)} title="Reject health check">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (rejecting && reason.trim()) review.mutate({ id: rejecting.id, approved: false, reason: reason.trim() });
          }}
        >
          <Field label="Reason shown to the donor" htmlFor="reject-reason">
            <Textarea
              id="reject-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="For example: recent tattoo, wait until the 4-month period is over"
            />
          </Field>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!reason.trim()} loading={review.isPending}>
              Reject
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
