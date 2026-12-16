import { Menu, X } from "lucide-react";
import { useCallback, useState } from "react";
import toast from "react-hot-toast";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "@/components/common/states";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useNotificationStream } from "@/hooks/useNotifications";
import type { AppNotification } from "@/lib/types";
import { Sidebar } from "./Sidebar";

/** Shell for every signed-in page: sidebar (drawer on phones), top bar with the bell, and the page. */
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const onNotification = useCallback(
    (n: AppNotification) => {
      toast(
        (t) => (
          <button
            type="button"
            className="flex flex-col gap-1 text-left"
            onClick={() => {
              toast.dismiss(t.id);
              if (n.blood_request_id) navigate(`/requests/${n.blood_request_id}`);
            }}
          >
            <span className="text-sm font-bold">{n.title}</span>
            <span className="text-sm text-ink-muted">{n.message}</span>
          </button>
        ),
        { duration: 7000, id: `notification-${n.id}` },
      );
    },
    [navigate],
  );
  useNotificationStream(onNotification);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[264px] flex-none border-r border-line bg-white lg:block">
        <Sidebar />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="absolute left-0 top-0 h-full w-[280px] overflow-y-auto bg-white">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-5 flex h-11 w-11 items-center justify-center rounded-[10px] hover:bg-ground"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-ground/95 px-4 py-3 backdrop-blur sm:px-6 lg:justify-end lg:border-none lg:bg-transparent lg:px-10 lg:pt-6 lg:backdrop-blur-none">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMenuOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-line bg-white"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Logo />
          </div>
          <NotificationBell />
        </div>
        <main key={location.pathname} className="flex w-full max-w-[1200px] flex-col gap-7 px-4 pb-14 pt-4 sm:px-6 lg:px-10 lg:pt-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
