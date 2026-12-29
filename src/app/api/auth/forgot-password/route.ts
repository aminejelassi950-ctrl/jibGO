import { localeFromCookieHeader } from "@/modules/i18n/locale";
import { after } from "next/server";
import { getEnv } from "@/config/env";
import { AppError } from "@/lib/errors";
import { json, respond, reply } from "@/lib/api";
import { deliverAuthMail } from "@/modules/auth/mail";
import { limit } from "@/modules/auth/rate-limit";
import { forgotSchema } from "@/modules/auth/schema";
import { issuePasswordReset } from "@/modules/auth/service";

export function POST(request: Request) {
  return respond(async () => {
    if (getEnv().MAIL_TRANSPORT === "disabled") throw new AppError(503, "INTERNAL", "E-mails désactivés pour cet aperçu. Utilisez la connexion Google.");
    const { email } = await json(request, forgotSchema);
    await limit("forgot", request, email);
    after(async () => {
      try {
        const token = await issuePasswordReset(email);
        if (token) await deliverAuthMail(email, "reset-password", token, localeFromCookieHeader(request.headers.get("cookie")));
      } catch {
        console.error("[auth] reset_request_failed");
      }
    });
    return reply({ message: "Si un compte éligible correspond à cette adresse, vous recevrez un e-mail." }, 202);
  });
}
