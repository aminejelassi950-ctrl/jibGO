import { localeFromCookieHeader } from "@/modules/i18n/locale";
import { after } from "next/server";
import { getEnv } from "@/config/env";
import { AppError } from "@/lib/errors";
import { json, respond, reply } from "@/lib/api";
import { conflict } from "@/lib/errors";
import { currentUser } from "@/modules/authorization/server";
import { deliverAuthMail } from "@/modules/auth/mail";
import { limit } from "@/modules/auth/rate-limit";
import { registerSchema } from "@/modules/auth/schema";
import { register } from "@/modules/auth/service";

export function POST(request: Request) {
  return respond(async () => {
    if (getEnv().MAIL_TRANSPORT === "disabled") throw new AppError(503, "INTERNAL", "E-mails désactivés pour cet aperçu. Utilisez la connexion Google.");
    const input = await json(request, registerSchema);
    if (await currentUser()) throw conflict("Déconnectez-vous pour créer un autre compte.");
    await limit("register", request, input.email);
    after(async () => {
      try {
        const token = await register(input);
        if (token) await deliverAuthMail(input.email, "verify-email", token, localeFromCookieHeader(request.headers.get("cookie")));
      } catch {
        console.error("[auth] registration_failed");
      }
    });
    return reply({ message: "Si cette adresse peut être utilisée, vous recevrez un e-mail de vérification." }, 202);
  });
}
