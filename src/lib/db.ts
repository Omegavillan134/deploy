import { PrismaClient } from "@prisma/client";
import { databaseConnectionUrl, retryableDatabaseRead, safeDatabaseError } from "./database-connection";

function createDatabaseClient() {
  const url = databaseConnectionUrl(process.env.DATABASE_URL);
  return new PrismaClient({ ...(url ? { datasources: { db: { url } } } : {}), log: [] }).$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          try { return await query(args); }
          catch (error) {
             
            if (retryableDatabaseRead(operation, error)) {
              try { return await query(args); }
              catch (retryError) { throw safeDatabaseError(retryError); }
            }
            throw safeDatabaseError(error);
          }
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { lmsDatabase?: ReturnType<typeof createDatabaseClient> };

export const db = globalForPrisma.lmsDatabase ?? createDatabaseClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.lmsDatabase = db;
