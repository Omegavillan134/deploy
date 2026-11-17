export type LoadingCounts = Readonly<Record<string, number>>;

export function readLoadingLayout(cache: Map<string, LoadingCounts>, path: string): LoadingCounts {
  const saved = cache.get(path);
  if (saved) return saved;
  const classes = cache.get("/dashboard")?.totalClasses;
  return path === "/dashboard/classes" && classes !== undefined ? { classes } : {};
}

export function rememberLoadingLayout(
  cache: Map<string, LoadingCounts>,
  path: string,
  counts: LoadingCounts,
) {
  const safe = Object.fromEntries(
    Object.entries(counts).filter(([, value]) => Number.isSafeInteger(value) && value >= 0),
  );
  cache.delete(path);
  cache.set(path, safe);
  if (cache.size > 64) cache.delete(cache.keys().next().value!);
}

export function placeholderCount(known: number | undefined, capacity: number, fallback = 3) {
  const count = known !== undefined && Number.isSafeInteger(known) && known >= 0 ? known : fallback;
  return Math.min(count, Math.max(1, Math.ceil(capacity)));
}
