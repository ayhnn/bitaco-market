export function StorefrontSkeleton() {
  return (
    <div className="bg-background" aria-busy="true" aria-label="Loading storefront">
      <div className="mx-auto max-w-7xl px-3.5 pt-3 sm:px-6 sm:pt-4">
        <div className="h-36 w-full animate-pulse rounded-2xl bg-muted/60 sm:h-48" />
      </div>

      <section className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6">
        <div className="mb-3 h-5 w-36 animate-pulse rounded-md bg-muted/60" />
        <div className="flex gap-2 overflow-hidden sm:grid sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-24 w-20 shrink-0 animate-pulse rounded-xl bg-muted/50 sm:h-28 sm:w-auto sm:rounded-2xl"
            />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-3.5 pb-8 sm:px-6">
        <div className="mb-3 h-5 w-44 animate-pulse rounded-md bg-muted/60" />
        <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col overflow-hidden rounded-xl border border-border/50 bg-card p-1.5 sm:p-2.5"
            >
              <div className="aspect-square w-full animate-pulse rounded-lg bg-muted/55 sm:aspect-[5/4]" />
              <div className="mt-2 h-3.5 w-4/5 animate-pulse rounded bg-muted/60" />
              <div className="mt-1.5 h-2.5 w-1/3 animate-pulse rounded bg-muted/45" />
              <div className="mt-3 flex items-center justify-between">
                <div className="h-4 w-16 animate-pulse rounded bg-muted/60" />
                <div className="h-7 w-7 animate-pulse rounded-full bg-muted/60" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
