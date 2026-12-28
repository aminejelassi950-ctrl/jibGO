import { TokenForm } from "@/modules/auth/form";
export const metadata = { title: "Nouveau mot de passe" };
export default function ResetPassword() { return <TokenForm mode="reset-password" />; }
