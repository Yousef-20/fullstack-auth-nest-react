import { useEffect, useState } from 'react';
import { authApi, type User } from '../api/client.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { Button } from '../components/Button.tsx';
import { SiteHeader } from '../components/SiteHeader.tsx';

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
    <div className="bg-glow flex min-h-full flex-col">
      <SiteHeader>
        <span className="hidden normal-case tracking-normal sm:inline">{user?.email}</span>
        <Button variant="outline" onClick={onLogout} loading={loggingOut} className="!px-4 !py-1.5">
          Log out
        </Button>
      </SiteHeader>

      <main className="flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
        <h1 className="max-w-4xl text-4xl leading-tight font-light tracking-[0.18em] text-white uppercase drop-shadow-sm sm:text-6xl">
          Welcome to the application.
        </h1>
        {user && (
          <p className="mt-6 max-w-md text-sm leading-relaxed text-white/85">
            You are signed in as <span className="font-semibold text-white">{user.name}</span>. Your
            session stays active across reloads and ends when you log out.
          </p>
        )}
      </main>
    </div>
  );
}
