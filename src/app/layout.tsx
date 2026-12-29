import { getT } from "@/modules/i18n/server";
import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/shared/providers";
import { site } from "@/config/site";
import { getLocale } from "@/modules/i18n/server";
import { localeLanguages } from "@/modules/i18n/locale";
import "@fontsource-variable/figtree";
import "@fontsource-variable/manrope";
import "@/styles/globals.css";

export async function generateMetadata(): Promise<Metadata> { const t=await getT(); return {
  title: { default: t("JIBGO · La livraison commence à La Marsa"), template: "%s · JIBGO" },
  description: t("Créez votre espace JIBGO, le service de livraison de repas qui se prépare à La Marsa."),
  icons: { icon: "/jibgo.svg", apple: "/jibgo-192.png" },
}; }

export const viewport: Viewport = { themeColor: "#008f72" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const t=await getT();
  const locale = await getLocale();
  return <html lang={localeLanguages[locale]} dir={site.direction}>
    <body className="min-h-dvh font-sans antialiased">
      <a href="#contenu" className="sr-only z-50 rounded-md bg-white p-3 focus:not-sr-only focus:absolute focus:start-4 focus:top-4">{t("Aller au contenu")}</a>
      <Providers locale={locale}>{children}</Providers>
    </body>
  </html>;
}
