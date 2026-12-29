export const site = {
  name: "JIBGO",
  locale: "fr-TN",
  language: "fr",
  direction: "ltr",
  country: "TN",
  timezone: "Africa/Tunis",
  currency: "TND",
} as const;

import type { Locale } from "@/modules/i18n/locale";
export const dateLocale=(locale:Locale)=>locale==="en"?"en-GB":"fr-TN";
export function formatDate(date:Date,locale:Locale="fr"){return new Intl.DateTimeFormat(dateLocale(locale),{dateStyle:"medium",timeStyle:"short",timeZone:site.timezone}).format(date);}
