import { Check, ShieldCheck } from "lucide-react";
import { Select } from "@/components/ui/form";
import { useRequestFilters } from "@/hooks/useBloodRequests";
import { BLOOD_TYPES, TUNISIAN_GOVERNORATES, URGENCY_LEVELS, URGENCY_META } from "@/lib/constants";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

const toggle = (on: boolean) =>
  cn(
    "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-sm font-semibold",
    on ? "border-blood bg-blood-tint text-blood" : "border-line-strong bg-white text-ink-muted hover:bg-ground",
  );

export function RequestFilters({ user, total }: { user: User; total?: number }) {
  const { filters, update, clear } = useRequestFilters();
  const chips = [undefined, ...URGENCY_LEVELS] as const;
  const active =
    filters.governorate || filters.blood_type || filters.urgency || filters.compatible_with_me || filters.verified_only;

  return (
    <section aria-label="Filters" className="card flex flex-col gap-4 p-4 sm:p-5">
      <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="f-gov" className="text-[13px] font-semibold text-ink-muted">
            Governorate
          </label>
          <Select
            id="f-gov"
            value={filters.governorate ?? ""}
            onChange={(e) => update({ governorate: e.target.value || null })}
          >
            <option value="">All governorates</option>
            {TUNISIAN_GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="f-type" className="text-[13px] font-semibold text-ink-muted">
            Blood type needed
          </label>
          <Select
            id="f-type"
            value={filters.blood_type ?? ""}
            onChange={(e) => update({ blood_type: e.target.value || null })}
          >
            <option value="">All types</option>
            {BLOOD_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-ink-muted" id="f-urgency">
            Urgency
          </span>
          <div role="group" aria-labelledby="f-urgency" className="flex flex-wrap gap-1.5">
            {chips.map((u) => {
              const on = filters.urgency === u;
              return (
                <button
                  key={u ?? "all"}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ urgency: u ?? null })}
                  className={cn(
                    "min-h-[44px] rounded-[10px] border px-3.5 text-sm font-semibold",
                    on ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-ink hover:bg-ground",
                  )}
                >
                  {u ? URGENCY_META[u].label : "All"}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {user.role === "donor" && user.blood_type && (
          <button
            type="button"
            aria-pressed={!!filters.compatible_with_me}
            onClick={() => update({ compatible: filters.compatible_with_me ? null : "1" })}
            className={toggle(!!filters.compatible_with_me)}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Compatible with my type ({user.blood_type})
          </button>
        )}
        <button
          type="button"
          aria-pressed={!!filters.verified_only}
          onClick={() => update({ verified: filters.verified_only ? null : "1" })}
          className={toggle(!!filters.verified_only)}
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Verified only
        </button>
        {active && (
          <button type="button" onClick={clear} className="min-h-[44px] px-2 text-sm font-semibold text-blood">
            Clear filters
          </button>
        )}
        {total !== undefined && (
          <span className="ml-auto text-sm text-ink-subtle" aria-live="polite">
            {total} {total === 1 ? "request" : "requests"}
          </span>
        )}
      </div>
    </section>
  );
}
