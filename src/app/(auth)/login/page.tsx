import { getEnv } from "@/config/env";
import { LoginForm } from "@/modules/auth/form";
import { redirectSignedInUser } from "@/modules/authorization/pages";
import { validCheckoutPath } from "@/modules/cart/paths";

export const metadata = { title: "Connexion" };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; retour?: string }> }) {
  await redirectSignedInUser();
  const { error, retour } = await searchParams;
  return <LoginForm google={Boolean(getEnv().AUTH_GOOGLE_ID)} error={Boolean(error)} returnTo={validCheckoutPath(retour)} />;
}
