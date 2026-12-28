import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "@/config/env";

const runtime = globalThis as typeof globalThis & { jibgoDb?: PrismaClient };

export function db() {
  runtime.jibgoDb ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: getEnv().DATABASE_URL, max: 6, connectionTimeoutMillis: 5_000 }),
  });
  return runtime.jibgoDb;
}
