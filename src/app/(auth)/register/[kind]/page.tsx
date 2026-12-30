import { notFound } from "next/navigation";
import { getT } from "@/modules/i18n/server";
import { getEnv } from "@/config/env";
import { SignupForm } from "@/modules/auth/form";
import { roleForSignupKind } from "@/modules/auth/signup-paths";
import { redirectSignedInUser } from "@/modules/authorization/pages";
import { validCheckoutPath } from "@/modules/cart/paths";

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }) {
  const t = await getT();
  const role = roleForSignupKind((await params).kind);
  return { title: t(role === "PROVIDER" ? "Inscription restaurant" : role === "LIVREUR" ? "Inscription livreur" : "Inscription") };
}

export default async function RoleRegistration({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ retour?: string }> }) {
  const t = await getT();
  await redirectSignedInUser();
  const role = roleForSignupKind((await params).kind);
  if (!role) notFound();
  const returnTo = role === "CLIENT" ? validCheckoutPath((await searchParams).retour) : undefined;
  return <>
    {getEnv().MAIL_TRANSPORT === "disabled" && <p className="mb-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">{t("Aperçu de test : utilisez Google pour vous connecter. Les e-mails sont désactivés.")}</p>}
    <SignupForm key={role} dedicatedRole google={Boolean(getEnv().AUTH_GOOGLE_ID)} initialRole={role} returnTo={returnTo} />
  </>;
}
