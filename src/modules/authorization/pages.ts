import { redirect } from "next/navigation";
import { currentUser } from "./server";
import { destination } from "./policy";

export async function pageUser(allowIncomplete = false) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!allowIncomplete && !user.onboardingComplete) redirect("/onboarding");
  return user;
}

export async function redirectSignedInUser() {
  const user = await currentUser();
  if (user) redirect(destination(user));
}
