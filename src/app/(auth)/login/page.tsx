import { getT } from "@/modules/i18n/server";
import { getEnv } from "@/config/env";
import { LoginForm } from "@/modules/auth/form";
import { redirectSignedInUser } from "@/modules/authorization/pages";
import { validCheckoutPath } from "@/modules/cart/paths";

export async function generateMetadata() { const t=await getT(); return { title: t("Connexion") }; }

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; retour?: string }> }) {
  const t=await getT();
  await redirectSignedInUser();
  const { error, retour } = await searchParams;
  return <>{getEnv().MAIL_TRANSPORT === "disabled" && <p className="mb-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">{t("Aperçu de test : utilisez Google pour vous connecter. Les e-mails sont désactivés.")}</p>}<LoginForm google={Boolean(getEnv().AUTH_GOOGLE_ID)} error={Boolean(error)} returnTo={validCheckoutPath(retour)} /></>;
}
