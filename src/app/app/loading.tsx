export default function Loading() {
  return (
    <div
      className="min-h-screen w-full bg-surface p-4 sm:p-6 lg:p-8"
      aria-busy="true"
      role="status"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="space-y-2">
          <div className="h-6 w-56 rounded-md bg-surface-container-high animate-pulse motion-reduce:animate-none"></div>
          <p className="text-body-sm text-on-surface-variant">Memuat data…</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="card-obsidian rounded-2xl p-5 space-y-3 animate-pulse motion-reduce:animate-none"
            >
              <div className="h-3 w-24 rounded bg-surface-container-high"></div>
              <div className="h-8 w-20 rounded-md bg-surface-container-high"></div>
              <div className="h-3 w-32 rounded bg-surface-container-high"></div>
            </div>
          ))}
        </div>
        <div className="card-obsidian rounded-2xl p-5 sm:p-6 space-y-4 animate-pulse motion-reduce:animate-none">
          <div className="h-4 w-48 rounded bg-surface-container-high"></div>
          <div className="h-56 w-full rounded-lg bg-surface-container-high"></div>
        </div>
        <div className="card-obsidian rounded-2xl p-5 sm:p-6 space-y-4 animate-pulse motion-reduce:animate-none">
          <div className="h-4 w-40 rounded bg-surface-container-high"></div>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-10 w-full rounded-md bg-surface-container-high"
            ></div>
          ))}
        </div>
      </div>
    </div>
  );
}
