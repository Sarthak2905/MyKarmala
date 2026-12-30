/** Grey placeholder shown at once while a page is being prepared, so a tap on a link always feels instant. */
export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-4 py-6 sm:px-6 lg:px-8 lg:py-10" role="status" aria-label="लोड होत आहे">
      <div className="h-8 w-56 rounded-lg bg-gray-200" />
      <div className="mt-3 h-4 w-80 max-w-full rounded bg-gray-200" />
      <div className="mt-6 h-11 w-full max-w-xl rounded-xl bg-gray-200" />
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="aspect-video w-full bg-gray-200" />
            <div className="space-y-2 p-4">
              <div className="h-5 w-3/4 rounded bg-gray-200" />
              <div className="h-4 w-1/2 rounded bg-gray-200" />
            </div>
          </li>
        ))}
      </ul>
      <span className="sr-only">लोड होत आहे…</span>
    </div>
  );
}