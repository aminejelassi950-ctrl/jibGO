import { json, respond, reply } from "@/lib/api";
import { limit } from "@/modules/auth/rate-limit";
import { verifySchema } from "@/modules/auth/schema";
import { verifyEmail } from "@/modules/auth/service";

export function POST(request: Request) {
  return respond(async () => {
    const input = await json(request, verifySchema);
    await limit("verify", request, input.token);
    await verifyEmail(input);
    return reply({ message: "Votre adresse e-mail est vérifiée." });
  });
}
