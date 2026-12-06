/** Shown instantly while a page loads: the shape of what is coming, not a spinner. */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6" aria-busy="true" aria-live="polite">
      <div className="skeleton h-5 w-40" />
      <div className="skeleton h-9 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]"><div className="skeleton h-72" /><div className="skeleton h-72" /></div>
    </div>
  );
}
