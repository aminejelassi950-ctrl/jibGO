import { getT } from "@/modules/i18n/server";
import { ForgotForm } from "@/modules/auth/form";
export async function generateMetadata() { const t=await getT(); return { title: t("Mot de passe oublié") }; }
export default function ForgotPassword() { return <ForgotForm />; }
