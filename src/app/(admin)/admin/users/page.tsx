import { getT } from "@/modules/i18n/server";
import { Suspense } from "react";
import { AdminLayout } from "@/components/layouts/admin";
import { NoAccess, PageTitle } from "@/components/layouts/workspace";
import { FormError } from "@/components/shared/form";
import { WorkspaceLoading } from "@/components/shared/workspace-loading";
import { userFilters, type UserFilters } from "@/modules/admin/schema";
import { listUsers } from "@/modules/admin/service";
import { Pagination, UsersFilter, UsersTable } from "@/modules/admin/views";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";

export async function generateMetadata() { const t=await getT(); return { title: t("Utilisateurs") }; }

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t=await getT();
  const user = await pageUser();
  if (!hasRole(user, "ADMIN")) return <NoAccess user={user} />;
  const values = await searchParams;
  const parsed = userFilters.safeParse(Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "")));
  const filters = parsed.success ? parsed.data : userFilters.parse({});
  return <AdminLayout user={user}>
    <PageTitle title={t("Utilisateurs")} description={t("Parcourez les comptes et ouvrez un profil pour le gérer.")} />
    <div className="grid gap-4">
      {!parsed.success && <FormError message="Certains filtres sont invalides." />}
      <UsersFilter filters={filters} />
      <Suspense key={JSON.stringify(filters)} fallback={<WorkspaceLoading />}>
        <UserResults filters={filters} />
      </Suspense>
    </div>
  </AdminLayout>;
}

async function UserResults({ filters }: { filters: UserFilters }) {
  const results = await listUsers(filters);
  return <>
    <UsersTable users={results.items} />
    <Pagination page={results.page} size={results.size} total={results.total} path="/admin/users"
      query={{ q: filters.q, role: filters.role, status: filters.status, approval: filters.approval }} />
  </>;
}
