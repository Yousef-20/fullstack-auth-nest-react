import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { SiteHeader, navLinkClass, pillLinkClass } from './SiteHeader.tsx';

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="bg-glow flex min-h-full flex-col">
      <SiteHeader>
        <NavLink to="/signin" className={navLinkClass}>
          Sign in
        </NavLink>
        <NavLink to="/signup" className={pillLinkClass}>
          Join
        </NavLink>
      </SiteHeader>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-light tracking-[0.25em] text-white uppercase drop-shadow-sm sm:text-4xl">
              {title}
            </h1>
            <p className="mt-3 text-sm text-white/80">{subtitle}</p>
          </div>
          <div className="rounded-3xl border border-white/25 bg-deep/25 p-8 shadow-2xl shadow-deep/30 backdrop-blur-xl">
            {children}
          </div>
          <p className="mt-6 text-center text-sm text-white">{footer}</p>
        </div>
      </main>
    </div>
  );
}
