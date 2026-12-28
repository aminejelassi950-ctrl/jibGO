import { getEnv } from "@/config/env";
import { LoginForm } from "@/modules/auth/form";
import { redirectSignedInUser } from "@/modules/authorization/pages";

export const metadata = { title: "Connexion" };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await redirectSignedInUser();
  return <LoginForm google={Boolean(getEnv().AUTH_GOOGLE_ID)} error={Boolean((await searchParams).error)} />;
}
