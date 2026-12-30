import { getT } from "@/modules/i18n/server";
import { LanguageSwitcher } from "@/modules/i18n/client";
import Link from "next/link";
import { ArrowLeft, Bike, LayoutDashboard, ShieldCheck, ShoppingBag, Store, Wallet } from "lucide-react";
import { AccountHeader } from "@/components/shared/account-header";
import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";
import { hasRole, canManageRestaurant } from "@/modules/authorization/policy";
import type { UserDto } from "@/modules/users/dto";

const navigation = [
  { role: "CLIENT", label: "Commerces", href: "/", icon: ShoppingBag },
  { role: "PROVIDER", label: "Restaurant", href: "/provider/dashboard", icon: Store },
  { role: "LIVREUR", label: "Livreur", href: "/livreur/commandes", icon: Bike },
  { role: "LIVREUR", label: "Revenus", href: "/livreur/revenus", icon: Wallet },
  { role: "ADMIN", label: "Administration", href: "/admin", icon: ShieldCheck },
] as const;

export async function Workspace({ user, children }: { user: UserDto; children: React.ReactNode }) {
  const t=await getT();
  return <div className="min-h-dvh bg-[#f8faf8]">
    <header className="sticky top-0 z-20 border-b bg-white">
      <div className="mx-auto flex min-h-18 flex-wrap max-w-[1280px] items-center justify-between gap-3 px-5 md:px-12">
        <Brand compact />
        <div className="flex min-w-0 items-center gap-2"><LanguageSwitcher/><AccountHeader id={user.id} firstName={user.firstName} lastName={user.lastName} image={user.image} onboardingComplete={user.onboardingComplete} /></div>
      </div>
      {user.onboardingComplete && <nav aria-label={t("Mes espaces")} className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-1.5 px-5 pb-2 md:px-12">
        {navigation.filter(({ role }) => role==="PROVIDER"?canManageRestaurant(user):hasRole(user, role)).map(({ label, href, icon: Icon }) =>
          <Button key={href} variant="ghost" asChild className="min-h-11 rounded-full px-3 text-sm font-bold">{href === "/" ? <a href={href}><Icon aria-hidden /> {t(label)}</a> : <Link href={href}><Icon aria-hidden /> {t(label)}</Link>}</Button>)}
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

export async function NoAccess({ user }: { user: UserDto }) {
  const t=await getT();
  return <Workspace user={user}>
    <PageTitle title={t("Accès réservé")} description={t("Votre compte ne dispose pas des permissions pour accéder à cet espace.")} />
    <Button asChild className="min-h-11 rounded-full"><Link href="/account"><ArrowLeft aria-hidden />{" "}{t("Mon compte")}</Link></Button>
  </Workspace>;
}

export async function RoleDashboard({ user, title, description }: { user: UserDto; title: string; description: string }) {
  const t=await getT();
  return <Workspace user={user}>
    <PageTitle title={title} description={t("Bonjour {0}.", user.firstName)} />
    <section className="max-w-[680px] rounded-[24px] border bg-white p-6 md:p-8">
      <div className="mb-4 grid size-12 place-items-center rounded-[16px] bg-[#e1f4ea] text-primary"><LayoutDashboard aria-hidden /></div>
      <h2 className="text-xl font-extrabold tracking-tight">{t("Votre espace est prêt")}</h2>
      <p className="mt-2 leading-relaxed text-muted-foreground">{description}</p>
      <Button asChild variant="outline" className="mt-5 min-h-11 rounded-full"><Link href="/account">{t("Gérer mon compte")}</Link></Button>
    </section>
  </Workspace>;
}
