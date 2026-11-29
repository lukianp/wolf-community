import { create } from "zustand";
import type { NotificationItem, User } from "./lib/types";

interface AuthState {
  token: string | null;
  user: User | null;
  setAuth: (token: string, user: User) => void;
  setUser: (user: User | null) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>((set) => ({
  token: localStorage.getItem("token"),
  user: null,
  setAuth: (token, user) => {
    localStorage.setItem("token", token);
    set({ token, user });
  },
  setUser: (user) => set({ user }),
  logout: () => {
    localStorage.removeItem("token");
    set({ token: null, user: null });
  },
}));

interface PresenceState {
  count: number;
  users: User[];
  setPresence: (count: number, users: User[]) => void;
}

export const usePresence = create<PresenceState>((set) => ({
  count: 0,
  users: [],
  setPresence: (count, users) => set({ count, users }),
}));

interface NotificationState {
  items: NotificationItem[];
  unread: number;
  setItems: (items: NotificationItem[]) => void;
  push: (item: NotificationItem) => void;
  markAllRead: () => void;
}

export const useNotifications = create<NotificationState>((set) => ({
  items: [],
  unread: 0,
  setItems: (items) => set({ items }),
  push: (item) =>
    set((s) => ({
      items: [item, ...s.items].slice(0, 30),
      unread: s.unread + 1,
    })),
  markAllRead: () => set({ unread: 0 }),
}));
