import { HealthCheckStatusBadge } from "@/components/common/badges";
import type { HealthCheck } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function HealthCheckHistory({ items }: { items: HealthCheck[] }) {
  return (
    <section className="card flex flex-col gap-3.5 p-6">
      <h2 className="text-xl font-bold">History</h2>
      {items.length === 0 && <p className="text-[15px] text-ink-subtle">You have not submitted a health check yet.</p>}
      <ul className="flex flex-col">
        {items.map((hc) => (
          <li key={hc.id} className="flex flex-col gap-2 border-t border-line-soft py-3.5 first:border-t-0 first:pt-0">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-semibold">{formatDate(hc.submitted_at)}</span>
              <HealthCheckStatusBadge status={hc.status} />
            </div>
            <span className="text-sm leading-relaxed text-ink-muted">
              {hc.status === "pending" && "Waiting for a hospital admin to review it."}
              {hc.status === "approved" && `Reviewed by ${hc.reviewed_by_name ?? "a hospital admin"}.`}
              {hc.status === "rejected" &&
                `Reason: ${hc.rejection_reason ?? "not given"}. You can submit a new health check when this no longer applies.`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
