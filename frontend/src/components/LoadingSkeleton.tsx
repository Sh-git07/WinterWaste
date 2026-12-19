export function LoadingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-3xl border border-[#E5DAC8] bg-white p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="h-5 w-24 rounded-full bg-[#EFE6D8]" />
            <div className="h-5 w-32 rounded-full bg-[#EFE6D8]" />
          </div>
          <div className="mb-2 h-5 w-3/4 rounded bg-[#EFE6D8]" />
          <div className="mb-4 h-4 w-1/2 rounded bg-[#F5EFE5]" />
          <div className="flex gap-2">
            <div className="h-6 w-16 rounded-full bg-[#F5EFE5]" />
            <div className="h-6 w-20 rounded-full bg-[#F5EFE5]" />
          </div>
        </div>
      ))}
    </div>
  );
}
