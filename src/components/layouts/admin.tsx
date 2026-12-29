import { getT } from "@/modules/i18n/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Workspace } from "@/components/layouts/workspace";
import type { UserDto } from "@/modules/users/dto";

export async function AdminLayout({ user, children }: { user: UserDto; children: React.ReactNode }) {
  const t=await getT();
  return <Workspace user={user}>
    <nav className="mb-7 flex flex-wrap gap-2" aria-label={t("Administration")}>
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin">{t("Vue d’ensemble")}</Link></Button>
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin/users">{t("Utilisateurs")}</Link></Button>
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin/audit-logs">{t("Journal d’audit")}</Link></Button>
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin/pricing">{t("Marges JIBGO")}</Link></Button>
    </nav>
    {children}
  </Workspace>;
}
