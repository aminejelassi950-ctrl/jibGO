import { getT } from "@/modules/i18n/server";
import { localeLanguages } from "@/modules/i18n/locale";
import type { MetadataRoute } from "next";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t=await getT();
  return {
    id: "/", name: "JIBGO", short_name: "JIBGO", description: t("Votre espace de livraison à La Marsa."),
    lang: t.locale==="fr"?"fr":localeLanguages[t.locale], dir: "ltr", start_url: "/", scope: "/", display: "standalone",
    theme_color: "#008f72", background_color: "#ffffff",
    icons: [
      { src: "/jibgo-192.png", sizes: "192x192", type: "image/png" },
      { src: "/jibgo-512.png", sizes: "512x512", type: "image/png" },
      { src: "/jibgo-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
