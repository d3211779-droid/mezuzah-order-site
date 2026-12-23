const block = "animate-pulse rounded-2xl bg-line/70 motion-reduce:animate-none";

/**
 * Soft placeholder blocks in the shape of what is loading: the model grid, or a list of cart lines.
 * Screen readers hear the label instead.
 */
export default function Skeleton({ label, shape }: { label: string; shape: "grid" | "list" }) {
  return (
    <div role="status" data-skeleton className="mx-auto w-full max-w-3xl px-4 pb-16">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-4">
        {shape === "grid" ? (
          <>
            <div className={`${block} h-20`} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className={`${block} h-56`} />
              ))}
            </div>
          </>
        ) : (
          <>
            <div className={`${block} h-40`} />
            <div className={`${block} h-40`} />
            <div className={`${block} h-14`} />
          </>
        )}
      </div>
    </div>
  );
}
