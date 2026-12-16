import { create } from "zustand";

interface NotificationState {
  unreadCount: number;
  connected: boolean;
  setUnreadCount: (count: number) => void;
  increment: () => void;
  setConnected: (connected: boolean) => void;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  unreadCount: 0,
  connected: false,
  setUnreadCount: (unreadCount) => set({ unreadCount }),
  increment: () => set((state) => ({ unreadCount: state.unreadCount + 1 })),
  setConnected: (connected) => set({ connected }),
  reset: () => set({ unreadCount: 0, connected: false }),
}));
