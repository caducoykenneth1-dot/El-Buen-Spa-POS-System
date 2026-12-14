import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clearSensitiveSessionData } from '../lib/sessionCleanup';

interface User {
  id: string;
  email: string;
  fullName: string;
  branchId: string;
  roles: string[];
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  logout: () => Promise<void>;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      setAuth: (user, accessToken, refreshToken) =>
        set({ user, accessToken, refreshToken, isAuthenticated: true, isLoading: false }),
      setTokens: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken }),
      logout: async () => {
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, isLoading: false });
        await clearSensitiveSessionData();
      },
      setLoading: (isLoading) => set({ isLoading }),
    }),
    { name: 'spa-pos-auth', partialize: (state) => ({ user: state.user, accessToken: state.accessToken, refreshToken: state.refreshToken, isAuthenticated: state.isAuthenticated }) }
  )
);