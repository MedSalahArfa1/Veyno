import {
  BarChart3,
  Bell,
  ClipboardCheck,
  FolderOpen,
  HeartHandshake,
  Home,
  List,
  LogOut,
  Plus,
  ShieldCheck,
  User as UserIcon,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { Logo } from "@/components/common/states";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABELS } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { cn, initials } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const COMMON_END: NavItem[] = [
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserIcon },
];

export const NAV: Record<Role, NavItem[]> = {
  donor: [
    { to: "/dashboard", label: "Dashboard", icon: Home },
    { to: "/requests", label: "Blood requests", icon: List },
    { to: "/donations/my", label: "My donations", icon: HeartHandshake },
    { to: "/health-check", label: "Health check", icon: ClipboardCheck },
    ...COMMON_END,
  ],
  recipient: [
    { to: "/dashboard", label: "Dashboard", icon: Home },
    { to: "/requests", label: "Blood requests", icon: List },
    { to: "/requests/my", label: "My requests", icon: FolderOpen },
    { to: "/requests/new", label: "New request", icon: Plus },
    ...COMMON_END,
  ],
  hospital_admin: [
    { to: "/dashboard", label: "Dashboard", icon: Home },
    { to: "/admin/requests", label: "Verify requests", icon: ShieldCheck },
    { to: "/admin/health-checks", label: "Health checks", icon: ClipboardCheck },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/stats", label: "Statistics", icon: BarChart3 },
    { to: "/requests", label: "Blood requests", icon: List },
    { to: "/requests/my", label: "My requests", icon: FolderOpen },
    { to: "/requests/new", label: "New request", icon: Plus },
    ...COMMON_END,
  ],
};

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <nav aria-label="Main" className="flex h-full flex-col gap-7 px-4 py-7">
      <Logo className="px-3" />
      <ul className="flex flex-col gap-1">
        {NAV[user.role].map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === "/requests"}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 text-[15px]",
                  isActive ? "bg-blood-tint font-bold text-blood" : "font-medium text-ink-muted hover:bg-ground",
                )
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={1.8} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-2">
        <div className="flex items-center gap-3 rounded-xl border border-line p-3">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
            {initials(user.full_name)}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold">{user.full_name}</span>
            <span className="truncate text-[13px] text-ink-subtle">
              {ROLE_LABELS[user.role]} · {user.governorate}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-ink-muted hover:bg-ground"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" strokeWidth={1.8} />
          Sign out
        </button>
      </div>
    </nav>
  );
}
