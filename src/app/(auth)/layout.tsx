import { getT } from "@/modules/i18n/server";
import { LanguageSwitcher } from "@/modules/i18n/client";
import Image from "next/image";
import { Brand } from "@/components/shared/brand";
import { AuthVisual } from "@/components/layouts/login-carousel";
import { MapPin } from "lucide-react";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t=await getT();
  return <div className="mx-auto grid min-h-dvh max-w-[1550px] grid-cols-1 grid-rows-[auto_auto_1fr] md:grid-cols-[minmax(290px,.85fr)_minmax(440px,1fr)] md:grid-rows-[auto_1fr]">
    <div className="col-start-1 row-start-1 mx-auto w-full max-w-[570px] px-5 pt-6 pb-7 sm:px-11 md:col-start-2 md:pt-9 md:pb-11">
      <div className="flex items-center justify-between gap-3"><Brand /><LanguageSwitcher/></div>
    </div>
    <AuthVisual fallback={
      <aside className="relative isolate col-start-1 row-span-2 row-start-1 m-4 hidden min-h-[calc(100dvh-32px)] overflow-hidden rounded-[28px] bg-[#075847] md:block" aria-label={t("JIBGO à La Marsa")}>
        <Image src="/les-saveurs-de-la-marsa.webp" alt="" fill sizes="45vw" className="object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-[#082f25] via-[#082f25]/85 to-transparent px-7 pt-36 pb-9 text-white lg:px-10">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-[#ffe39a]"><MapPin size={16} aria-hidden />{" "}{t("La Marsa, Tunisie")}</span>
          <p className="mt-3 max-w-sm font-display text-4xl leading-[1.1] font-extrabold tracking-tight lg:text-5xl">{t("Les bonnes adresses, à votre porte.")}</p>
        </div>
      </aside>
    } />
    <main id="contenu" className="col-start-1 row-start-3 mx-auto w-full max-w-[570px] px-5 pb-[60px] sm:px-11 md:col-start-2 md:row-start-2 md:pb-[72px]">
      {children}
    </main>
  </div>;
}
