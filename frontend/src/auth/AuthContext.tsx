import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  authApi,
  refreshSession,
  tokenStore,
  type AuthResponse,
  type User,
} from '../api/client.ts';
import type { SignInInput, SignUpInput } from './schemas.ts';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: Status;
  user: User | null;
  signIn: (input: SignInInput) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);

  const applySession = useCallback((session: AuthResponse | null) => {
    tokenStore.set(session?.accessToken ?? null);
    setUser(session?.user ?? null);
    setStatus(session ? 'authenticated' : 'anonymous');
  }, []);

  useEffect(() => {
    tokenStore.onChange(applySession);
    // Restore the session after a reload: the httpOnly refresh cookie survives, memory does not.
    void refreshSession();
    return () => tokenStore.onChange(null);
  }, [applySession]);

  const signIn = useCallback(
    async (input: SignInInput) => applySession(await authApi.signIn(input)),
    [applySession],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => applySession(await authApi.signUp(input)),
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // Even if the network call fails, drop the local session.
      applySession(null);
    }
  }, [applySession]);

  const value = useMemo(
    () => ({ status, user, signIn, signUp, logout }),
    [status, user, signIn, signUp, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react/only-export-components -- hook is co-located with its provider
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
