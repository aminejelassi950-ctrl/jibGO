import { getT } from "@/modules/i18n/server";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/layouts/public-frame";
import { PageTitle } from "@/components/layouts/workspace";

export default async function NotFound() {
  const t=await getT();
  return <><PublicHeader /><main id="contenu" className="mx-auto min-h-[55vh] max-w-5xl px-5 py-16">
    <PageTitle title={t("Page introuvable")} />
    <Link href="/" className="font-bold text-primary hover:underline">{t("Retour à l’accueil")}</Link>
  </main><PublicFooter /></>;
}
