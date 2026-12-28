import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/shared/providers";
import { site } from "@/config/site";
import "@fontsource-variable/figtree";
import "@fontsource-variable/manrope";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: { default: "JIBGO · La livraison commence à La Marsa", template: "%s · JIBGO" },
  description: "Créez votre espace JIBGO, le service de livraison de repas qui se prépare à La Marsa.",
  icons: { icon: "/jibgo.svg", apple: "/jibgo-192.png" },
};

export const viewport: Viewport = { themeColor: "#008f72" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang={site.language} dir={site.direction}>
    <body className="min-h-dvh font-sans antialiased">
      <a href="#contenu" className="sr-only z-50 rounded-md bg-white p-3 focus:not-sr-only focus:absolute focus:start-4 focus:top-4">
        Aller au contenu
      </a>
      <Providers>{children}</Providers>
    </body>
  </html>;
}
