import { getT } from "@/modules/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminLayout } from "@/components/layouts/admin";
import { NoAccess, PageTitle } from "@/components/layouts/workspace";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/config/site";
import { userId } from "@/modules/admin/schema";
import { listAudit } from "@/modules/admin/service";
import { UserActions } from "@/modules/admin/user-actions";
import { AuditTable, Status } from "@/modules/admin/views";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { profileDto } from "@/modules/users/dto";
import { getProfile } from "@/modules/users/repository";

export async function generateMetadata() { const t=await getT(); return { title: t("Fiche utilisateur") }; }

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const t=await getT();
  const user = await pageUser();
  if (!hasRole(user, "ADMIN")) return <NoAccess user={user} />;
  const id = userId.safeParse((await params).id);
  if (!id.success) notFound();
  const profile = await getProfile(id.data);
  if (!profile) notFound();
  const target = profileDto(profile);
  const audit = await listAudit({ page: 1, size: 8 }, target.id);
  return <AdminLayout user={user}>
    <Button variant="ghost" asChild className="mb-5 min-h-11 rounded-full"><Link href="/admin/users"><ArrowLeft aria-hidden />{" "}{t("Utilisateurs")}</Link></Button>
    <PageTitle title={[target.firstName, target.lastName].filter(Boolean).join(" ") || t("Profil à compléter")} description={target.email} />
    <div className="grid items-start gap-4 md:grid-cols-2">
      <section className="rounded-3xl border bg-white p-6">
        <h2 className="mb-4 text-xl font-extrabold">{t("Fiche utilisateur")}</h2>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 text-sm">
          <dt className="font-bold">{t("Téléphone")}</dt><dd>{target.phone || "—"}</dd>
          <dt className="font-bold">{t("E-mail")}</dt><dd>{target.emailVerified ? t("Vérifié") : t("En attente de vérification")}</dd>
          <dt className="font-bold">{t("Compte")}</dt><dd><Status status={target.status} /></dd>
          <dt className="font-bold">{t("Inscription")}</dt><dd>{formatDate(new Date(target.createdAt),t.locale)}</dd>
        </dl>
      </section>
      <section className="rounded-3xl border bg-white p-6">
        <h2 className="mb-4 text-xl font-extrabold">{t("Compte et rôles")}</h2>
        <UserActions user={target} />
      </section>
    </div>
    <section className="mt-7">
      <h2 className="mb-4 text-xl font-extrabold">{t("Activité récente")}</h2>
      <AuditTable items={audit.items} />
    </section>
  </AdminLayout>;
}
