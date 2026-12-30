import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { api } from './api.ts';
import type { Role, User } from './types.ts';

interface Auth {
  user: User | null;
  loading: boolean;
  signIn: (path: '/auth/login' | '/auth/signup' | '/auth/demo', body: object) => Promise<User>;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api.get<{ user: User | null }>('/auth/me')).user, // null = not logged in
    staleTime: Infinity,
  });

  /** Changes who is logged in and forgets the old account's data, so it never shows to someone else. */
  function switchUser(user: User | null) {
    queryClient.setQueryData(['me'], user);
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
  }

  const value: Auth = {
    user: data ?? null,
    loading: isPending,
    async signIn(path, body) {
      const { user } = await api.post<{ user: User }>(path, body);
      switchUser(user);
      return user;
    },
    async signOut() {
      await api.post('/auth/logout');
      switchUser(null);
    },
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}

/** Wraps pages that need a login. The API checks access again, so this is only for a smooth experience. */
export function Protected({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="grid min-h-dvh place-items-center text-muted" role="status">Loading your workspace…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/app/tickets" replace />;
  return children;
}
