import { json, respond, reply } from "@/lib/api";
import { requireUser } from "@/modules/authorization/server";
import { professionalApplication } from "@/modules/users/schema";
import { submitApplication } from "@/modules/users/service";

export function POST(request: Request) {
  return respond(async () => {
    const user = await requireUser();
    const input = await json(request, professionalApplication);
    return reply(await submitApplication(user.id, input), 201);
  });
}
