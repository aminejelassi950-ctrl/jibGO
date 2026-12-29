import { getT } from "@/modules/i18n/server";
import { redirect } from "next/navigation";
import { SignupForm } from "@/modules/auth/form";
import { pageUser } from "@/modules/authorization/pages";
import { destination } from "@/modules/authorization/policy";
import { Workspace } from "@/components/layouts/workspace";

export async function generateMetadata() { const t=await getT(); return { title: t("Configurer mon compte") }; }

export default async function Onboarding() {
  const user = await pageUser(true);
  if (user.onboardingComplete) redirect(destination(user));
  return <Workspace user={user}><section className="mx-auto max-w-[550px] rounded-3xl border bg-white p-5 sm:p-9"><SignupForm initialRole="CLIENT" user={user} /></section></Workspace>;
}
