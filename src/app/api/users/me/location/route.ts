import { assertBrowserOrigin, json, reply, respond } from "@/lib/api";
import { forbidden } from "@/lib/errors";
import { requireUser } from "@/modules/authorization/server";
import { locationSchema } from "@/modules/location/schema";
import { getLocation, setLocation } from "@/modules/location/service";

async function locationOwner() {
  const user = await requireUser();
  if (!user.onboardingComplete) throw forbidden();
  return user.id;
}

export function GET() {
  return respond(async () => reply(await getLocation(await locationOwner())));
}

export function PUT(request: Request) {
  return respond(async () => {
    const userId = await locationOwner();
    const point = await json(request, locationSchema);
    return reply(await setLocation(userId, point));
  });
}

export function DELETE(request: Request) {
  return respond(async () => {
    assertBrowserOrigin(request);
    return reply(await setLocation(await locationOwner(), null));
  });
}
