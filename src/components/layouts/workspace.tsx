import Link from "next/link";
import { ArrowLeft, Bike, LayoutDashboard, ShieldCheck, ShoppingBag, Store, UserRound } from "lucide-react";
import { Brand } from "@/components/shared/brand";
import { Logout } from "@/components/shared/logout";
import { Button } from "@/components/ui/button";
import { hasRole } from "@/modules/authorization/policy";
import type { UserDto } from "@/modules/users/dto";

const navigation = [
  { role: "CLIENT", label: "Client", href: "/client/dashboard", icon: ShoppingBag },
  { role: "PROVIDER", label: "Restaurant", href: "/provider/dashboard", icon: Store },
  { role: "LIVREUR", label: "Livreur", href: "/livreur/dashboard", icon: Bike },
  { role: "ADMIN", label: "Administration", href: "/admin", icon: ShieldCheck },
] as const;

export function Workspace({ user, children }: { user: UserDto; children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#f8faf8]">
    <header className="border-b bg-white">
      <div className="mx-auto flex min-h-18 max-w-[1280px] items-center justify-between gap-3 px-5 md:px-12">
        <Brand />
        <div className="flex items-center gap-2">
          <span className="hidden text-sm font-semibold text-muted-foreground sm:inline">{user.firstName ?? user.email}</span>
          <Logout />
        </div>
      </div>
      {user.onboardingComplete && <nav aria-label="Mes espaces" className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-1.5 px-5 pb-2 md:px-12">
        <Button variant="ghost" asChild className="min-h-11 rounded-full px-3 text-sm font-bold">
          <Link href="/account"><UserRound aria-hidden /> Mon compte</Link>
        </Button>
        {navigation.filter(({ role }) => hasRole(user, role)).map(({ role, label, href, icon: Icon }) =>
          <Button key={role} variant="ghost" asChild className="min-h-11 rounded-full px-3 text-sm font-bold"><Link href={href}><Icon aria-hidden /> {label}</Link></Button>)}
      </nav>}
    </header>
    <main id="contenu" className="mx-auto max-w-[1280px] px-5 py-9 md:px-12 md:py-12">{children}</main>
  </div>;
}

export function PageTitle({ title, description }: { title: string; description?: string }) {
  return <div className="mb-7">
    <h1 className="text-3xl leading-tight font-extrabold tracking-[-.055em] md:text-5xl">{title}</h1>
    {description && <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">{description}</p>}
  </div>;
}

export function NoAccess({ user }: { user: UserDto }) {
  return <Workspace user={user}>
    <PageTitle title="Accès réservé" description="Votre compte ne dispose pas des permissions pour accéder à cet espace." />
    <Button asChild className="min-h-11 rounded-full"><Link href="/account"><ArrowLeft aria-hidden /> Mon compte</Link></Button>
  </Workspace>;
}

export function RoleDashboard({ user, title, description }: { user: UserDto; title: string; description: string }) {
  return <Workspace user={user}>
    <PageTitle title={title} description={`Bonjour ${user.firstName}.`} />
    <section className="max-w-[680px] rounded-[24px] border bg-white p-6 md:p-8">
      <div className="mb-4 grid size-12 place-items-center rounded-[16px] bg-[#e1f4ea] text-primary"><LayoutDashboard aria-hidden /></div>
      <h2 className="text-xl font-extrabold tracking-tight">Votre espace est prêt</h2>
      <p className="mt-2 leading-relaxed text-muted-foreground">{description}</p>
      <Button asChild variant="outline" className="mt-5 min-h-11 rounded-full"><Link href="/account">Gérer mon compte</Link></Button>
    </section>
  </Workspace>;
}
