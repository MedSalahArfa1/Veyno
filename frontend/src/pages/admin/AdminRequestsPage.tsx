import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { UrgencyBadge, VerifiedBadge } from "@/components/common/badges";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/form";
import { adminApi } from "@/lib/api";
import { TUNISIAN_GOVERNORATES, type Governorate } from "@/lib/constants";
import type { BloodRequest } from "@/lib/types";
import { cn, errorMessage, formatDateTime } from "@/lib/utils";

type Tab = "unverified" | "verified" | "all";
const TABS: { id: Tab; label: string }[] = [
  { id: "unverified", label: "Unverified" },
  { id: "verified", label: "Verified" },
  { id: "all", label: "All active" },
];
const TH = "whitespace-nowrap border-b border-line px-4 py-3.5 text-left text-[13px] font-bold uppercase tracking-[0.6px] text-ink-subtle";
const TD = "border-b border-line-soft px-4 py-4 align-middle text-[15px]";

export default function AdminRequestsPage() {
  const [tab, setTab] = useState<Tab>("unverified");
  const [governorate, setGovernorate] = useState<Governorate | "">("");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<BloodRequest | null>(null);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["admin", "requests", tab, governorate, page],
    queryFn: () =>
      adminApi.requests({
        is_verified: tab === "all" ? undefined : tab === "verified",
        governorate: governorate || undefined,
        page,
      }),
    placeholderData: keepPreviousData,
  });
  const verify = useMutation({
    mutationFn: ({ id, verified }: { id: number; verified: boolean }) => adminApi.verify(id, verified),
    onSuccess: (req) => {
      toast.success(req.is_verified ? "Request verified. The requester was notified." : "Verification removed");
      setPending(null);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      void queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader
        title="Verify requests"
        subtitle="Confirm requests posted by recipients so donors know they are genuine."
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" aria-label="Verification status" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setPage(1);
              }}
              className={cn(
                "min-h-[44px] rounded-[10px] border px-4 text-[15px] font-semibold",
                tab === t.id ? "border-ink bg-ink text-white" : "border-line-strong bg-white hover:bg-ground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-60">
          <label htmlFor="a-gov" className="sr-only">
            Governorate
          </label>
          <Select
            id="a-gov"
            value={governorate}
            onChange={(e) => {
              setGovernorate(e.target.value as Governorate | "");
              setPage(1);
            }}
          >
            <option value="">All governorates</option>
            {TUNISIAN_GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {query.isLoading && <LoadingState rows={3} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.items.length === 0 && <EmptyState title="Nothing to review in this view" />}
      {query.data && query.data.items.length > 0 && (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse">
              <thead>
                <tr>
                  <th scope="col" className={TH}>Request</th>
                  <th scope="col" className={TH}>Location</th>
                  <th scope="col" className={TH}>Urgency</th>
                  <th scope="col" className={TH}>Posted by</th>
                  <th scope="col" className={TH}>Units</th>
                  <th scope="col" className={TH}>Status</th>
                  <th scope="col" className={cn(TH, "text-right")}>Action</th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((r) => (
                  <tr key={r.id} className={r.is_verified ? undefined : "bg-[#FFFCF5]"}>
                    <td className={TD}>
                      <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-line bg-ground font-display text-[17px] font-extrabold">
                          {r.blood_type_needed}
                        </span>
                        <div className="flex flex-col">
                          <Link to={`/requests/${r.id}`} className="font-semibold text-ink hover:underline">
                            {r.hospital_name}
                          </Link>
                          <span className="text-[13px] text-ink-subtle">
                            #REQ-{String(r.id).padStart(4, "0")} · {formatDateTime(r.created_at)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className={TD}>{r.governorate}</td>
                    <td className={TD}>
                      <UrgencyBadge urgency={r.urgency} />
                    </td>
                    <td className={TD}>{r.requester_name}</td>
                    <td className={cn(TD, "whitespace-nowrap")}>
                      {r.units_fulfilled} of {r.units_needed}
                    </td>
                    <td className={TD}>
                      <VerifiedBadge verified={r.is_verified} />
                    </td>
                    <td className={cn(TD, "text-right")}>
                      <Button size="sm" variant={r.is_verified ? "outline" : "success"} onClick={() => setPending(r)}>
                        {r.is_verified ? "Remove verification" : "Verify"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {query.data && <Pagination page={page} pages={query.data.pages} onChange={setPage} />}

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending?.is_verified ? "Remove verification?" : "Verify this request?"}
      >
        {pending && (
          <>
            <p className="text-[15px] leading-relaxed text-ink-muted">
              {pending.is_verified
                ? `Donors will see the ${pending.blood_type_needed} request at ${pending.hospital_name} as unverified again.`
                : `Confirm that the ${pending.blood_type_needed} request at ${pending.hospital_name} (${pending.units_needed} unit(s), posted by ${pending.requester_name}) is genuine. The requester will be notified.`}
            </p>
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button
                variant={pending.is_verified ? "dark" : "success"}
                loading={verify.isPending}
                onClick={() => verify.mutate({ id: pending.id, verified: !pending.is_verified })}
              >
                {pending.is_verified ? "Remove verification" : "Verify request"}
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
