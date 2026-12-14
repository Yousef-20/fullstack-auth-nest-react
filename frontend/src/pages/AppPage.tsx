import { useEffect, useState } from 'react';
import { authApi, type User } from '../api/client.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { Button } from '../components/Button.tsx';

export default function AppPage() {
  const { user: sessionUser, logout } = useAuth();
  const [profile, setProfile] = useState<User | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Exercise the protected endpoint so the page shows server-verified data.
  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((me) => active && setProfile(me))
      .catch(() => {
        /* a failed refresh already signs the user out via AuthContext */
      });
    return () => {
      active = false;
    };
  }, []);

  const user = profile ?? sessionUser;

  const onLogout = async () => {
    setLoggingOut(true);
    await logout();
  };

  return (
    <div className="min-h-full bg-gradient-to-br from-indigo-50 via-white to-sky-50">
      <header className="border-b border-slate-200 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              A
            </span>
            Auth App
          </div>
          <div className="w-28">
            <Button variant="secondary" onClick={onLogout} loading={loggingOut}>
              Log out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Welcome to the application.
        </h1>
        {user && (
          <p className="mt-4 text-lg text-slate-600">
            Signed in as <span className="font-semibold text-slate-900">{user.name}</span> (
            {user.email})
          </p>
        )}
      </main>
    </div>
  );
}
