import { NoAccess, RoleDashboard } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";

export const metadata = { title: "Espace restaurant" };

export default async function Dashboard() {
  const user = await pageUser();
  if (!hasRole(user, "PROVIDER")) return <NoAccess user={user} />;
  return <RoleDashboard user={user} title="Espace restaurant" description="Votre demande a été approuvée. Retrouvez les informations de votre établissement dans votre compte." />;
}
