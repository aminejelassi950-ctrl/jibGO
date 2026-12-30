import { redirect } from "next/navigation";
import { pageUser } from "@/modules/authorization/pages";
import { destination } from "@/modules/authorization/policy";

import { accountType } from "@/modules/users/schema";

export default async function Continue({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const user = await pageUser(true);
  const role = accountType.safeParse((await searchParams).role);
  if (!user.onboardingComplete && role.success) redirect(`/onboarding?role=${role.data}`);
  redirect(destination(user));
}
