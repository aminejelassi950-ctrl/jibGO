import { TokenForm } from "@/modules/auth/form";
export const metadata = { title: "Vérification de l’adresse e-mail" };
export default function VerifyEmail() { return <TokenForm mode="verify-email" />; }
