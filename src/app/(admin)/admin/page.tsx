import Link from "next/link";
import { ArrowRight, ClipboardList, Users } from "lucide-react";
import { AdminLayout } from "@/components/layouts/admin";
import { NoAccess, PageTitle } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { listUsers } from "@/modules/admin/service";

export const metadata = { title: "Administration" };

export default async function AdminPage() {
  const user = await pageUser();
  if (!hasRole(user, "ADMIN")) return <NoAccess user={user} />;
  const [users, pending] = await Promise.all([
    listUsers({ q: "", page: 1, size: 1 }),
    listUsers({ q: "", page: 1, size: 1, approval: "PENDING" }),
  ]);
  const cards = [
    { title: "Utilisateurs", detail: `${users.total} compte(s)`, icon: Users, href: "/admin/users" },
    { title: "Candidatures", detail: `${pending.total} compte(s) en attente`, icon: Users, href: "/admin/users?approval=PENDING" },
    { title: "Journal d’audit", detail: "Consulter l’historique", icon: ClipboardList, href: "/admin/audit-logs" },
  ] as const;
  return <AdminLayout user={user}>
    <PageTitle title="Administration" description="Gérez les comptes et les candidatures JIBGO." />
    <div className="grid gap-4 md:grid-cols-3">{cards.map(({ title, detail, icon: Icon, href }) => <Link key={href} href={href} className="rounded-3xl border bg-white p-5 hover:border-primary md:p-6">
      <div className="flex items-start justify-between">
        <span className="grid size-12 place-items-center rounded-xl bg-[#e5f5ed] text-primary"><Icon aria-hidden /></span>
        <ArrowRight size={20} aria-hidden className="mt-1 text-primary" />
      </div>
      <h2 className="mt-5 text-xl font-extrabold">{title}</h2>
      <p className="mt-1 text-muted-foreground">{detail}</p>
    </Link>)}</div>
  </AdminLayout>;
}
