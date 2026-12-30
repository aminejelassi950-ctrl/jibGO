import { getT } from "@/modules/i18n/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bike, MapPin, ShoppingBag, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/modules/authorization/server";
import { hasRole } from "@/modules/authorization/policy";
import { signupPath } from "@/modules/auth/signup-paths";
import { ShoppingHome } from "@/modules/catalog/shopping-home";

const spaces = [
  { icon: ShoppingBag, tone: "bg-[#e1f4ea] text-[#00634f]", title: "Client", description: "Préparez votre compte pour le lancement de JIBGO.", role: "CLIENT" },
  { icon: Store, tone: "bg-[#fff1cc] text-[#795500]", title: "Restaurant", description: "Présentez votre établissement et déposez votre demande.", role: "PROVIDER" },
  { icon: Bike, tone: "bg-[#e8edfb] text-[#374f87]", title: "Livreur", description: "Indiquez votre véhicule et postulez pour livrer à La Marsa.", role: "LIVREUR" },
] as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const t=await getT();
  const user = await currentUser();
  if (user && hasRole(user, "CLIENT")) return <ShoppingHome user={user} typeParam={(await searchParams).type} />;
  return <main id="contenu" className="mx-auto max-w-[1280px] px-5 md:px-12">
    <section className={`grid gap-3 pt-6 md:grid-cols-[1.06fr_1fr] md:gap-4 md:pt-11 ${user ? "pb-12" : ""}`} aria-labelledby="accueil-titre">
      <div className="flex flex-col items-start justify-center rounded-[28px] bg-[#f6f5ec] px-6 py-10 sm:px-10 md:px-10 lg:px-[52px] lg:py-16">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#dae7d9] bg-[#e7f1e6] px-3.5 py-2 text-xs font-extrabold tracking-[.09em] text-[#065845] uppercase">
          <MapPin size={15} aria-hidden />{" "}{t("Bientôt à La Marsa")}</p>
        <h1 id="accueil-titre" className="mt-6 font-display text-[clamp(2.65rem,6.1vw,5.45rem)] leading-[1.025] font-extrabold tracking-[-.06em] md:tracking-[-.068em]">{t("Les bonnes")}<br className="hidden min-[360px]:block" />{" "}{t("adresses,")}<br />
          <span className="text-primary">{t("à votre porte.")}</span>
        </h1>
        <div aria-hidden className="mt-4 h-[5px] w-20 rounded-full bg-accent md:w-[105px]" />
        <p className="mt-5 max-w-[365px] text-base leading-[1.65] text-muted-foreground md:text-lg">{t("JIBGO prépare la livraison de repas à La Marsa.")}{" "}{!user && t("Créez votre espace pour nous rejoindre dès le lancement.")}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {!user && <Button asChild className="h-12 rounded-full px-5 text-sm font-bold md:h-13 md:px-6">
            <Link href="/register">{t("Créer mon compte")}{" "}<ArrowRight size={18} aria-hidden /></Link>
          </Button>}
          <Button variant={user ? "default" : "ghost"} asChild className="h-12 rounded-full px-4 text-sm font-bold">
            <Link href="/commerces">{t("Voir les commerces")}{" "}<ArrowRight size={16} aria-hidden /></Link>
          </Button>
        </div>
      </div>
      <figure className="relative isolate min-h-[212px] min-w-0 w-full overflow-hidden rounded-[28px] bg-[#075847] max-md:aspect-[1.18]">
        <picture className="absolute inset-0">
          <source media="(prefers-reduced-motion: no-preference)" type="image/gif" srcSet="/livraison-client-la-marsa.gif" />
          <Image src="/livraison-client-la-marsa.webp" alt={t("Une cliente reçoit son repas à sa porte à La Marsa")}
            fill unoptimized fetchPriority="high" loading="eager" className="object-cover object-[center_30%] md:object-[center_52%]" />
        </picture>
      </figure>
    </section>
    {!user && <section id="espaces" className="scroll-mt-8 pt-12 pb-14 md:pt-14 md:pb-20" aria-labelledby="espaces-titre">
      <h2 id="espaces-titre" className="text-[31px] leading-tight font-extrabold tracking-[-.055em] md:text-[40px]">{t("Un espace pour chacun.")}</h2>
      <ul className="mt-5 grid gap-3 md:grid-cols-3 md:gap-4">
        {spaces.map(({ icon: Icon, tone, title, description, role }) => <li key={role}>
          <Link href={signupPath(role)} className="group flex h-full flex-col rounded-[22px] border bg-white p-5 transition-colors hover:border-primary/40 hover:bg-[#f9fcfa] sm:p-6">
            <div className="flex items-start justify-between">
              <span className={`grid size-12 place-items-center rounded-[15px] ${tone}`}><Icon size={23} aria-hidden /></span>
              <ArrowRight aria-hidden size={18} className="mt-1 text-primary transition-transform group-hover:translate-x-1" />
            </div>
            <h3 className="mt-5 text-xl font-extrabold tracking-tight">{t(title)}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(description)}</p>
          </Link>
        </li>)}
      </ul>
    </section>}
  </main>;
}
