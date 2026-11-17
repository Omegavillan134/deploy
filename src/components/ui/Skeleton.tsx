export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`min-w-0 max-w-full motion-safe:animate-pulse rounded-xl bg-mint-100 ${className}`} />;
}
