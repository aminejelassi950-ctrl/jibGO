import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { NoAccess, PageTitle, Workspace } from "@/components/layouts/workspace";
import { Button } from "@/components/ui/button";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";

export const metadata = { title: "Espace livreur" };

export default async function Dashboard() {
  const user = await pageUser();
  if (!hasRole(user, "LIVREUR")) return <NoAccess user={user} />;
  return <Workspace user={user}>
    <PageTitle title="Espace livreur" description={`Bonjour ${user.firstName}.`} />
    <section className="max-w-2xl rounded-[24px] border bg-white p-6">
      <h2 className="text-xl font-extrabold">Commandes</h2>
      <Button asChild className="mt-4 min-h-11 rounded-full">
        <Link href="/livreur/commandes"><ClipboardList aria-hidden /> Voir les commandes à livrer</Link>
      </Button>
    </section>
  </Workspace>;
}
