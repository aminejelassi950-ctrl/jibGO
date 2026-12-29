import { createHmac, randomInt } from "node:crypto";
import { isIP } from "node:net";
import { getEnv } from "@/config/env";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";

const windowMs = 15 * 60_000;
const limits = {
  login: { global: 180, ip: 40, identity: 10 },
  register: { global: 120, ip: 18, identity: 4 },
  forgot: { global: 120, ip: 24, identity: 4 },
  verify: { global: 180, ip: 40, identity: 10 },
  reset: { global: 180, ip: 36, identity: 8 },
  google: { global: 180, ip: 40, identity: 10 },
};

export async function limit(action: keyof typeof limits, request: Request, identity?: string) {
  const env = getEnv();
  const ip = env.CLIENT_IP_HEADER && request.headers.get(env.CLIENT_IP_HEADER)?.split(",").at(-1)?.trim();
  const bounds = limits[action];
  const keys = [{ value: "global", max: bounds.global }];
  if (ip && isIP(ip)) keys.push({ value: `ip:${ip}`, max: bounds.ip });
  if (identity) keys.push({ value: `identity:${identity}`, max: bounds.identity });
  // Restart the preview login windows once; subsequent restarts keep the same counters.\n  // Production and all other rate-limit actions retain their existing buckets.\n  const namespace = env.JIBGO_PREVIEW && action === "login" ? "preview-login-20261229-v2" : action;\n  const now = new Date();
  const expires = new Date(now.getTime() + windowMs);

  if (randomInt(100) === 0) await db().rateLimit.deleteMany({ where: { expiresAt: { lte: now } } });
  for (const { value, max } of keys) {
    const key = createHmac("sha256", env.AUTH_SECRET).update(`${namespace}:${value}`).digest("hex");
    const [record] = await db().$queryRaw<{ hits: number; expiresAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "hits", "expiresAt") VALUES (${key}, 1, ${expires})
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE LEAST("RateLimit"."hits" + 1, ${max + 1}) END,
        "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expires} ELSE "RateLimit"."expiresAt" END
      RETURNING "hits", "expiresAt"
    `;
    if (record.hits > max) {
      throw new AppError(429, "RATE_LIMITED", "Trop de tentatives. Veuillez réessayer dans quelques minutes.",
        Math.max(1, Math.ceil((record.expiresAt.getTime() - now.getTime()) / 1_000)));
    }
  }
}
