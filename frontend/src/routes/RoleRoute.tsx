import { ShieldOff } from "lucide-react";
import { Outlet } from "react-router-dom";
import { ButtonLink } from "@/components/ui/button";
import type { Role } from "@/lib/types";
import { useAuthStore } from "@/store/authStore";

export function RoleRoute({ roles }: { roles: Role[] }) {
  const user = useAuthStore((s) => s.user);
  if (user && roles.includes(user.role)) return <Outlet />;
  return (
    <div className="card mx-auto mt-10 flex max-w-lg flex-col items-center gap-4 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-neutral-bg text-neutral-fg">
        <ShieldOff className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="font-display text-2xl font-bold">You do not have access to this page</h1>
      <p className="text-[15px] text-ink-subtle">This section is for a different account type.</p>
      <ButtonLink to="/dashboard" variant="dark">
        Back to dashboard
      </ButtonLink>
    </div>
  );
}
