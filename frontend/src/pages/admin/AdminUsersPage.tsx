import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { useAuth } from "@/hooks/useAuth";
import { adminApi } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/constants";
import type { Role, User } from "@/lib/types";
import { cn, errorMessage } from "@/lib/utils";

const TH = "whitespace-nowrap border-b border-line px-4 py-3.5 text-left text-[13px] font-bold uppercase tracking-[0.6px] text-ink-subtle";
const TD = "border-b border-line-soft px-4 py-3.5 align-middle text-[15px]";

type OverrideValue = "auto" | "eligible" | "not_eligible";
const toOverride = (v: boolean | null): OverrideValue => (v === null ? "auto" : v ? "eligible" : "not_eligible");
const fromOverride = (v: OverrideValue): boolean | null => (v === "auto" ? null : v === "eligible");

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const query = useQuery({
    queryKey: ["admin", "users", debounced, role, page],
    queryFn: () => adminApi.users({ search: debounced || undefined, role: role || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const update = useMutation({
    mutationFn: ({ id, values }: { id: number; values: Parameters<typeof adminApi.updateUser>[1] }) =>
      adminApi.updateUser(id, values),
    onSuccess: (u) => {
      toast.success(`${u.full_name} updated`);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const change = (u: User, values: Parameters<typeof adminApi.updateUser>[1]) => update.mutate({ id: u.id, values });

  return (
    <>
      <PageHeader title="Users" subtitle="Search accounts, change roles, deactivate accounts and override eligibility." />
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-[1_1_280px]">
          <label htmlFor="u-search" className="sr-only">
            Search by name or email
          </label>
          <Input
            id="u-search"
            type="search"
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-56">
          <label htmlFor="u-role" className="sr-only">
            Role
          </label>
          <Select
            id="u-role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value as Role | "");
              setPage(1);
            }}
          >
            <option value="">All roles</option>
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {query.isLoading && <LoadingState rows={3} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.items.length === 0 && <EmptyState title="No users match this search" />}
      {query.data && query.data.items.length > 0 && (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse">
              <thead>
                <tr>
                  <th scope="col" className={TH}>User</th>
                  <th scope="col" className={TH}>Location</th>
                  <th scope="col" className={TH}>Blood type</th>
                  <th scope="col" className={TH}>Role</th>
                  <th scope="col" className={TH}>Eligibility</th>
                  <th scope="col" className={cn(TH, "text-right")}>Account</th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((u) => {
                  const self = u.id === me?.id;
                  return (
                    <tr key={u.id} className={u.is_active ? undefined : "bg-ground text-ink-subtle"}>
                      <td className={TD}>
                        <div className="flex flex-col">
                          <span className="font-semibold">
                            {u.full_name}
                            {self && <span className="ml-2 text-[13px] text-ink-subtle">(you)</span>}
                          </span>
                          <span className="text-[13px] text-ink-subtle">{u.email}</span>
                        </div>
                      </td>
                      <td className={TD}>
                        {u.city}, {u.governorate}
                      </td>
                      <td className={cn(TD, "font-display font-extrabold")}>{u.blood_type ?? "-"}</td>
                      <td className={TD}>
                        <label htmlFor={`role-${u.id}`} className="sr-only">
                          Role of {u.full_name}
                        </label>
                        <Select
                          id={`role-${u.id}`}
                          className="h-11 w-44"
                          value={u.role}
                          disabled={self || update.isPending}
                          onChange={(e) => change(u, { role: e.target.value as Role })}
                        >
                          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                            <option key={r} value={r} disabled={r === "donor" && !u.blood_type}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className={TD}>
                        {u.role === "donor" ? (
                          <>
                            <label htmlFor={`elig-${u.id}`} className="sr-only">
                              Eligibility of {u.full_name}
                            </label>
                            <Select
                              id={`elig-${u.id}`}
                              className="h-11 w-48"
                              value={toOverride(u.eligibility_override)}
                              disabled={update.isPending}
                              onChange={(e) =>
                                change(u, { eligibility_override: fromOverride(e.target.value as OverrideValue) })
                              }
                            >
                              <option value="auto">
                                Automatic ({u.is_eligible && u.eligibility_override === null ? "eligible" : u.eligibility_override === null ? `${u.days_until_eligible}d left` : "56-day rule"})
                              </option>
                              <option value="eligible">Force eligible</option>
                              <option value="not_eligible">Force not eligible</option>
                            </Select>
                          </>
                        ) : (
                          <span className="text-ink-subtle">-</span>
                        )}
                      </td>
                      <td className={cn(TD, "text-right")}>
                        <Button
                          size="sm"
                          variant={u.is_active ? "danger" : "outline"}
                          disabled={self || update.isPending}
                          onClick={() => change(u, { is_active: !u.is_active })}
                        >
                          {u.is_active ? "Deactivate" : "Reactivate"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {query.data && <Pagination page={page} pages={query.data.pages} onChange={setPage} />}
    </>
  );
}
