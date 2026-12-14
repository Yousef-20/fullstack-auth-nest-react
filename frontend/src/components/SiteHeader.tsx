import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** Top bar: square logo mark + uppercase nav, as on the landing-page theme. */
export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
      <Link to="/" className="flex items-center gap-2.5 text-white">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-xs font-bold text-ink">
          A
        </span>
        <span className="text-sm font-bold tracking-[0.2em] uppercase">Auth&nbsp;App</span>
      </Link>
      <nav className="flex items-center gap-6 text-xs font-medium tracking-[0.15em] text-white uppercase">
        {children}
      </nav>
    </header>
  );
}

export const navLinkClass = 'transition hover:text-sky-glow';
export const pillLinkClass =
  'rounded-full border border-white/80 px-4 py-1.5 normal-case tracking-normal transition hover:bg-white hover:text-ink';
