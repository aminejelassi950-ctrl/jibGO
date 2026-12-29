import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { translation } from "@/modules/i18n/dictionaries";
import { defaultLocale, type Locale } from "@/modules/i18n/locale";
import { getEnv } from "@/config/env";

export type AuthMail = "verify-email" | "reset-password";

export async function deliverAuthMail(to: string, type: AuthMail, token: string, locale:Locale=defaultLocale) {
  const t=translation(locale);
  const env = getEnv();
  if (env.MAIL_TRANSPORT === "disabled") throw new Error("Email is disabled in this preview.");
  const link = new URL(`/${type}`, env.AUTH_URL);
  link.hash = new URLSearchParams({ token }).toString();

  const verify = type === "verify-email";
  const subject = verify ? t("Vérifiez votre adresse e-mail JIBGO") : t("Réinitialisez votre mot de passe JIBGO");
  const instruction = verify
    ? t("Ouvrez ce lien dans les 24 heures et indiquez le mot de passe choisi à l’inscription.")
    : t("Ouvrez ce lien dans les 30 minutes pour choisir un nouveau mot de passe.");
  const message = { to, from: env.MAIL_FROM, subject, text: `${instruction}\n\n${link.href}\n\n${t("Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.")}` };

  try {
    if (env.MAIL_TRANSPORT === "file") {
      const dir = path.resolve(/*turbopackIgnore: true*/ env.MAIL_DIRECTORY ?? ".local-mail");
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeFile(path.join(dir, `${randomUUID()}.json`), JSON.stringify(message, null, 2), { flag: "wx", mode: 0o600 });
      return;
    }
    const transport = nodemailer.createTransport({
      host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_SECURE, requireTLS: true,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
      connectionTimeout: 8_000, greetingTimeout: 8_000, socketTimeout: 12_000,
    });
    await transport.sendMail(message);
  } catch {
    console.error("[mail] auth_delivery_failed", type);
  }
}
