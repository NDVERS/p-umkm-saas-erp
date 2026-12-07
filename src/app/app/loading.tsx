export default function AppWorkspaceLoading() {
  return (
    <div className="space-y-6 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Memuat halaman…">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-md bg-zinc-200" />
        <div className="h-4 w-40 rounded-md bg-zinc-100" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-28 rounded-lg border border-zinc-200 bg-white p-5"
          >
            <div className="h-3.5 w-24 rounded bg-zinc-100" />
            <div className="mt-3 h-7 w-32 rounded bg-zinc-200" />
          </div>
        ))}
      </div>

      <div className="h-64 rounded-lg border border-zinc-200 bg-white p-6">
        <div className="h-4 w-48 rounded bg-zinc-200" />
        <div className="mt-4 space-y-3">
          <div className="h-10 rounded bg-zinc-100" />
          <div className="h-10 rounded bg-zinc-100" />
          <div className="h-10 rounded bg-zinc-100" />
        </div>
      </div>
    </div>
  );
}
