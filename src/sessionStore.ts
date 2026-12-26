import { create } from 'zustand';
import type { User } from './model';

type SessionState = {
  user: User | null | undefined;
  setUser: (user: User | null) => void;
};

export const useSessionStore = create<SessionState>((set) => ({
  user: undefined,
  setUser: (user) => set({ user }),
}));
