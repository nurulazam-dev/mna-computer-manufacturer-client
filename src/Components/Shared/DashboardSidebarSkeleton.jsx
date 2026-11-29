export default function DashboardSidebarSkeleton() {
  return (
    <aside className="hidden border-l border-slate-800 bg-slate-950 md:sticky md:top-[72px] md:block md:h-[calc(100vh-72px)] md:w-20 lg:w-64">
      <div className="flex h-full flex-col gap-6 p-4">
        <div className="flex items-center gap-3 border-b border-slate-800 pb-5">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-slate-800" />
          <div className="hidden flex-1 space-y-2 lg:block">
            <div className="h-3 w-28 animate-pulse rounded bg-slate-800" />
            <div className="h-2.5 w-20 animate-pulse rounded bg-slate-800" />
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-3">
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 rounded-lg px-3 py-3"
            >
              <div className="h-5 w-5 shrink-0 animate-pulse rounded-md bg-slate-800" />
              <div
                className="hidden h-3 animate-pulse rounded bg-slate-800 lg:block"
                style={{ width: `${70 + (index % 3) * 20}px` }}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 border-t border-slate-800 pt-4">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-slate-800" />
          <div className="hidden flex-1 space-y-2 lg:block">
            <div className="h-3 w-24 animate-pulse rounded bg-slate-800" />
            <div className="h-2.5 w-16 animate-pulse rounded bg-slate-800" />
          </div>
        </div>
      </div>
    </aside>
  );
}
