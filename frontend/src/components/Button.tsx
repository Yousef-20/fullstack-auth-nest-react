import type { ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  variant?: 'primary' | 'outline';
}

/** Pill buttons: solid white for primary actions, outlined white for secondary ones. */
export function Button({
  loading,
  variant = 'primary',
  disabled,
  children,
  className,
  ...props
}: ButtonProps) {
  const styles =
    variant === 'primary'
      ? 'bg-white text-ink hover:bg-sky-glow focus-visible:ring-white/50'
      : 'border border-white/80 text-white hover:bg-white hover:text-ink focus-visible:ring-white/50';
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold tracking-[0.18em] uppercase shadow-sm transition outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className ?? ''}`}
      {...props}
    >
      {loading && (
        <span
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
