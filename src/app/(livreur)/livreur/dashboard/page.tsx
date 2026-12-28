import { NoAccess, RoleDashboard } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";

export const metadata = { title: "Espace livreur" };

export default async function Dashboard() {
  const user = await pageUser();
  if (!hasRole(user, "LIVREUR")) return <NoAccess user={user} />;
  return <RoleDashboard user={user} title="Espace livreur" description="Votre demande a été approuvée. Retrouvez les informations de votre candidature dans votre compte." />;
}
