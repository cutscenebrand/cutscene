/** An empty stage until the products arrive. */
export function ProductSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-brand-card" aria-hidden>
      <div className="store-stage"><div className="store-wait" /></div>
      <div className="space-y-4 px-3 pb-6 md:px-5">
        <div className="h-5 w-3/4 rounded-md bg-brand-dark/10" />
        <div className="h-6 w-1/3 rounded-md bg-brand-dark/10" />
      </div>
    </div>
  );
}
