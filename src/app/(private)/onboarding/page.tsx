import { getT } from "@/modules/i18n/server";
import { redirect } from "next/navigation";
import { SignupForm } from "@/modules/auth/form";
import { pageUser } from "@/modules/authorization/pages";
import { destination } from "@/modules/authorization/policy";
import { accountType } from "@/modules/users/schema";
import { Workspace } from "@/components/layouts/workspace";

export async function generateMetadata() { const t=await getT(); return { title: t("Configurer mon compte") }; }

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const user = await pageUser(true);
  if (user.onboardingComplete) redirect(destination(user));
  const role = accountType.safeParse((await searchParams).role);
  return <Workspace user={user}><section className="mx-auto max-w-[550px] rounded-3xl border bg-white p-5 sm:p-9"><SignupForm initialRole={role.success ? role.data : "CLIENT"} user={user} /></section></Workspace>;
}
