import { getT } from "@/modules/i18n/server";
import { TokenForm } from "@/modules/auth/form";
export async function generateMetadata() { const t=await getT(); return { title: t("Nouveau mot de passe") }; }
export default function ResetPassword() { return <TokenForm mode="reset-password" />; }
