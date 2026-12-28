import { json, respond, reply } from "@/lib/api";
import { limit } from "@/modules/auth/rate-limit";
import { resetSchema } from "@/modules/auth/schema";
import { resetPassword } from "@/modules/auth/service";

export function POST(request: Request) {
  return respond(async () => {
    const { token, password } = await json(request, resetSchema);
    await limit("reset", request, token);
    await resetPassword(token, password);
    return reply({ message: "Votre mot de passe a été modifié." });
  });
}
