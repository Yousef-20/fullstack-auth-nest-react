export function FullPageSpinner() {
  return (
    <div
      className="bg-glow flex h-full items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-white/30 border-t-white" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
