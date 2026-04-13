import { create } from "zustand";
import { persist } from "zustand/middleware";
import api from "@/lib/api";

interface AuthUser {
  id: string;
  walletAddress: string;
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
  email?: string;
  role: string;
  githubUsername?: string;
  reputationScore: number;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;

  setAuth: (user: AuthUser, token: string) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,

      setAuth: (user, token) => {
        localStorage.setItem("proofos_token", token);
        set({ user, token });
      },

      logout: () => {
        localStorage.removeItem("proofos_token");
        set({ user: null, token: null });
      },

      refreshUser: async () => {
        try {
          const response = await api.get("/api/auth/me");
          set({ user: response.data.data });
        } catch {
          get().logout();
        }
      },
    }),
    {
      name: "proofos-auth",
      partialize: (state) => ({ token: state.token }),
    }
  )
);
