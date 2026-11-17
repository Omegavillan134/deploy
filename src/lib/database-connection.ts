 
export function databaseConnectionUrl(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.hostname.endsWith(".neon.tech")) {
      if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "15");
      if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "15");
    }
    return url.toString();
  } catch { return undefined; }
}

const reads = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"]);
export function retryableDatabaseRead(operation: string, error: unknown) {
  return reads.has(operation) && !!error && typeof error === "object" &&
    "code" in error && ["P1001", "P1002", "P1017"].includes(String(error.code));
}
export function safeDatabaseError(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "DATABASE_ERROR";
  const safe = new Error("The service is temporarily unavailable. Please try again in a moment.");
  safe.name = "DatabaseError";
  return Object.assign(safe, { code: /^P\d{4}$/.test(code) ? code : "DATABASE_ERROR" });
}
