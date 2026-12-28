import { json, respond, reply } from "@/lib/api";
import { requireUser } from "@/modules/authorization/server";
import { onboardingSchema, profileUpdate } from "@/modules/users/schema";
import { updateProfile } from "@/modules/users/service";

export function GET() {
  return respond(async () => reply(await requireUser()));
}

export function PATCH(request: Request) {
  return respond(async () => {
    const user = await requireUser();
    const input = await json(request, user.onboardingComplete ? profileUpdate : onboardingSchema);
    return reply(await updateProfile(user.id, input));
  });
}
