import { z } from "zod";

const optional = z.string().trim().transform((value) => value || undefined).optional();
const loopback = ["localhost", "127.0.0.1", "[::1]"];

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  AUTH_URL: z.url({ protocol: /^https?$/ }).transform((value) => new URL(value)),
  AUTH_SECRET: z.string().min(32),
  APP_ENV: z.enum(["local", "production"]).default("production"),
  AUTH_GOOGLE_ID: optional,
  AUTH_GOOGLE_SECRET: optional,
  GOOGLE_MAPS_BROWSER_KEY: optional,
  GOOGLE_MAPS_MAP_ID: optional,
  JIBGO_PREVIEW: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  MAIL_TRANSPORT: z.enum(["file", "smtp", "disabled"]).default("smtp"),
  MAIL_FROM: z.string().trim().min(1),
  MAIL_DIRECTORY: optional,
  SMTP_HOST: optional,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  SMTP_USER: optional,
  SMTP_PASSWORD: optional,
  CLIENT_IP_HEADER: z.enum(["x-real-ip", "cf-connecting-ip", "x-forwarded-for"]).or(z.literal("")).optional(),
}).superRefine((env, ctx) => {
  const invalid = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (env.AUTH_URL.href !== `${env.AUTH_URL.origin}/`) invalid("AUTH_URL", "Expected an origin");
  if (env.APP_ENV === "local" && !loopback.includes(env.AUTH_URL.hostname)) invalid("AUTH_URL", "Local mode requires loopback");
  if (env.APP_ENV === "production" && env.AUTH_URL.protocol !== "https:") invalid("AUTH_URL", "Production requires HTTPS");
  if (Boolean(env.AUTH_GOOGLE_ID) !== Boolean(env.AUTH_GOOGLE_SECRET)) invalid("AUTH_GOOGLE_ID", "Configure both Google values");
  if (env.APP_ENV === "production" && env.GOOGLE_MAPS_BROWSER_KEY && !env.GOOGLE_MAPS_MAP_ID) invalid("GOOGLE_MAPS_MAP_ID", "Required for Google Maps in production");
  if (env.MAIL_TRANSPORT === "file" && env.APP_ENV !== "local") invalid("MAIL_TRANSPORT", "SMTP is required in production");
  if (env.MAIL_TRANSPORT === "disabled" && !env.JIBGO_PREVIEW) invalid("MAIL_TRANSPORT", "Disabled mail is only available in an explicit preview");
  if (env.MAIL_TRANSPORT === "smtp" && !env.SMTP_HOST) invalid("SMTP_HOST", "Required for SMTP");
  if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) invalid("SMTP_USER", "Configure both SMTP values");
});

let validated: z.infer<typeof schema> | undefined;
export function getEnv() {
  if (!validated) {
    const result = schema.safeParse(process.env);
    if (!result.success) {
      throw new Error(`Invalid environment variables: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
    }
    validated = result.data;
  }
  return validated;
}
