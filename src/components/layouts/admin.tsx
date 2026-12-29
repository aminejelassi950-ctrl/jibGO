import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Workspace } from "@/components/layouts/workspace";
import type { UserDto } from "@/modules/users/dto";

export function AdminLayout({ user, children }: { user: UserDto; children: React.ReactNode }) {
  return <Workspace user={user}>
    <nav className="mb-7 flex flex-wrap gap-2" aria-label="Administration">
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin">Vue d’ensemble</Link></Button>
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin/users">Utilisateurs</Link></Button>
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin/audit-logs">Journal d’audit</Link></Button>
      <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href="/admin/pricing">Marges JIBGO</Link></Button>
    </nav>
    {children}
  </Workspace>;
}
