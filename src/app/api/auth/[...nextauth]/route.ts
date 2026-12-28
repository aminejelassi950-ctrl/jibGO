import { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { assertBrowserOrigin, limitedBody, respond } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { limit } from "@/modules/auth/rate-limit";
import { normalizedEmail } from "@/modules/users/schema";

export const { GET } = handlers;

export function POST(request: NextRequest) {
  return respond(async () => {
    assertBrowserOrigin(request);
    const pathname = request.nextUrl.pathname;
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType !== "application/x-www-form-urlencoded") {
      throw new AppError(415, "VALIDATION", "Format de requête invalide.");
    }
    const body = await limitedBody(request);
    if (pathname === "/api/auth/callback/credentials") {
      const email = normalizedEmail.safeParse(new URLSearchParams(body).get("email"));
      await limit("login", request, email.success ? email.data : undefined);
    }
    if (pathname === "/api/auth/signin/google") await limit("google", request);
    return handlers.POST(new NextRequest(request.url, { method: "POST", headers: request.headers, body }));
  });
}
