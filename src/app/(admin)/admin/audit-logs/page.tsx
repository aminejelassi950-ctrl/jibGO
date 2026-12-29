import { getT } from "@/modules/i18n/server";
import { AdminLayout } from "@/components/layouts/admin";
import { NoAccess, PageTitle } from "@/components/layouts/workspace";
import { paginationSchema } from "@/modules/admin/schema";
import { listAudit } from "@/modules/admin/service";
import { AuditTable, Pagination } from "@/modules/admin/views";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";

export async function generateMetadata() { const t=await getT(); return { title: t("Journal d’audit") }; }

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t=await getT();
  const user = await pageUser();
  if (!hasRole(user, "ADMIN")) return <NoAccess user={user} />;
  const parsed = paginationSchema.safeParse(await searchParams);
  const audit = await listAudit(parsed.success ? parsed.data : { page: 1, size: 20 });
  return <AdminLayout user={user}>
    <PageTitle title={t("Journal d’audit")} description={t("Consultez l’historique des candidatures et des décisions administratives.")} />
    <AuditTable items={audit.items} />
    <Pagination page={audit.page} size={audit.size} total={audit.total} path="/admin/audit-logs" />
  </AdminLayout>;
}
