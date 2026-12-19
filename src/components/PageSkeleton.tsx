export function PageSkeleton() {
  return (
    <div className="min-h-[60vh] w-full max-w-[1360px] mx-auto px-gutter-lg sm:px-page-margin py-gutter-2xl flex flex-col gap-gutter-xl animate-pulse">
      <div className="flex flex-col gap-gutter-sm">
        <div className="h-7 w-64 rounded-md bg-light-surface-container" />
        <div className="h-4 w-96 max-w-full rounded-md bg-light-surface-container-low" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg flex flex-col justify-between"
          >
            <div className="h-4 w-28 rounded-md bg-light-surface-container" />
            <div className="h-8 w-16 rounded-md bg-light-surface-container" />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
        <div className="h-14 border-b border-light-outline-variant bg-light-surface-container-low" />
        <div className="divide-y divide-light-outline-variant">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 px-gutter-lg flex items-center gap-gutter-lg">
              <div className="h-4 w-28 rounded-md bg-light-surface-container" />
              <div className="h-4 flex-1 rounded-md bg-light-surface-container-low" />
              <div className="h-6 w-24 rounded-full bg-light-surface-container" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
