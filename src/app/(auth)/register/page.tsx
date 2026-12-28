import { connection } from "next/server";
import { getEnv } from "@/config/env";
import { SignupForm } from "@/modules/auth/form";
import { accountType } from "@/modules/users/schema";

export const metadata = { title: "Inscription" };

export default async function Register({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  await connection();
  const role = accountType.safeParse((await searchParams).role);
  return <SignupForm google={Boolean(getEnv().AUTH_GOOGLE_ID)} initialRole={role.success ? role.data : "CLIENT"} />;
}
