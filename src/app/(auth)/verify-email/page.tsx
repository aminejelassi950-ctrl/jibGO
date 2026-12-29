import { getT } from "@/modules/i18n/server";
import { TokenForm } from "@/modules/auth/form";
export async function generateMetadata() { const t=await getT(); return { title: t("Vérification de l’adresse e-mail") }; }
export default function VerifyEmail() { return <TokenForm mode="verify-email" />; }
