import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { requestsApi, type RequestFiltersParams } from "@/lib/api";
import { BLOOD_TYPES, TUNISIAN_GOVERNORATES, URGENCY_LEVELS } from "@/lib/constants";
import type { BloodType, Governorate, Urgency } from "@/lib/constants";

export const requestKeys = {
  all: ["requests"] as const,
  list: (filters: RequestFiltersParams) => ["requests", "list", filters] as const,
  mine: (page: number) => ["requests", "mine", page] as const,
  detail: (id: number) => ["requests", "detail", id] as const,
};

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

/** Filters are kept in the URL so a filtered list can be bookmarked or shared. */
export function useRequestFilters() {
  const [params, setParams] = useSearchParams();

  const filters: RequestFiltersParams = useMemo(
    () => ({
      governorate: oneOf<Governorate>(params.get("governorate"), TUNISIAN_GOVERNORATES),
      blood_type: oneOf<BloodType>(params.get("blood_type"), BLOOD_TYPES),
      urgency: oneOf<Urgency>(params.get("urgency"), URGENCY_LEVELS),
      compatible_with_me: params.get("compatible") === "1" || undefined,
      verified_only: params.get("verified") === "1" || undefined,
      page: Math.max(Number(params.get("page")) || 1, 1),
      size: 12,
    }),
    [params],
  );

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!("page" in changes)) next.delete("page");
    setParams(next, { replace: true });
  };

  return { filters, update, clear: () => setParams(new URLSearchParams(), { replace: true }) };
}

export function useBloodRequests(filters: RequestFiltersParams) {
  return useQuery({
    queryKey: requestKeys.list(filters),
    queryFn: () => requestsApi.list(filters),
    placeholderData: keepPreviousData,
  });
}
