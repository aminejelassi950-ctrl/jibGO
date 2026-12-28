import { getEnv } from "@/config/env";
import { SignupForm } from "@/modules/auth/form";
import { redirectSignedInUser } from "@/modules/authorization/pages";
import { accountType } from "@/modules/users/schema";

export const metadata = { title: "Inscription" };

export default async function Register({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  await redirectSignedInUser();
  const role = accountType.safeParse((await searchParams).role);
  return <SignupForm google={Boolean(getEnv().AUTH_GOOGLE_ID)} initialRole={role.success ? role.data : "CLIENT"} />;
}
