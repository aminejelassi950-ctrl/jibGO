import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AccountHeader } from "@/components/shared/account-header";
import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/modules/authorization/server";

export async function PublicHeader() {
  const user = await currentUser();
  return <header data-jibgo-public-header className={`border-b border-[#eef0eb] bg-white ${user ? "sticky top-0 z-20" : ""}`}>
    <nav aria-label="Navigation principale" className="mx-auto flex min-h-[77px] max-w-[1280px] items-center justify-between gap-2 px-4 min-[360px]:gap-3 min-[360px]:px-5 md:px-12">
      <Brand compact={Boolean(user)} />
      <div className="hidden items-center gap-2 md:flex">
        <Link href="/commerces" className="rounded-md px-3 py-2 text-sm font-bold text-muted-foreground hover:text-primary">Commerces</Link>
        {!user && <Link href="/#espaces" className="rounded-md px-3 py-2 text-sm font-bold text-muted-foreground hover:text-primary">Nos espaces</Link>}
      </div>
      {user ? <AccountHeader id={user.id} firstName={user.firstName} lastName={user.lastName} image={user.image} onboardingComplete={user.onboardingComplete} /> :
        <div className="flex items-center gap-2 sm:gap-4">
          <Button asChild variant="ghost" className="min-h-11 rounded-full px-2 font-bold sm:px-4"><Link href="/login">Connexion</Link></Button>
          <Button asChild className="min-h-11 rounded-full px-3 font-bold min-[360px]:px-4 sm:px-5"><Link href="/register">Inscription <ArrowUpRight className="hidden sm:block" /></Link></Button>
        </div>}
    </nav>
  </header>;
}

export function PublicFooter() {
  return <footer className="border-t bg-[#fbfcf9]">
    <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-5 py-7 md:flex-row md:items-center md:justify-between md:px-12">
      <Brand />
      <span className="text-sm text-muted-foreground">La Marsa, Tunisie</span>
      <div className="flex flex-wrap gap-5 text-sm font-semibold">
        <Link href="/conditions" className="hover:underline">Conditions d’utilisation</Link>
        <Link href="/confidentialite" className="hover:underline">Confidentialité</Link>
      </div>
    </div>
  </footer>;
}
