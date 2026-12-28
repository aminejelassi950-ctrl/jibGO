import { getEnv } from "@/config/env";
import { SignupForm } from "@/modules/auth/form";
import { redirectSignedInUser } from "@/modules/authorization/pages";
import { validCheckoutPath } from "@/modules/cart/paths";
import { accountType } from "@/modules/users/schema";

export const metadata = { title: "Inscription" };

export default async function Register({ searchParams }: { searchParams: Promise<{ role?: string; retour?: string }> }) {
  await redirectSignedInUser();
  const params = await searchParams;
  const role = accountType.safeParse(params.role);
  return <>{getEnv().MAIL_TRANSPORT === "disabled" && <p className="mb-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">Aperçu de test : utilisez Google pour vous connecter. Les e-mails sont désactivés.</p>}<SignupForm google={Boolean(getEnv().AUTH_GOOGLE_ID)} initialRole={role.success ? role.data : "CLIENT"} returnTo={validCheckoutPath(params.retour)} /></>;
}
