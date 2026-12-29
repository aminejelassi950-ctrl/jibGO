export const locales = ["tn", "fr", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "tn";
export const localeCookie = "jibgo_locale";
export const localeNames: Record<Locale, string> = {fr:"Français", en:"English", tn:"Tounsi"};
export const localeLanguages: Record<Locale,string> = {fr:"fr-TN",en:"en",tn:"aeb-Latn-TN"};
export function normalizeLocale(value?: string | null): Locale {
  return locales.includes(value as Locale) ? value as Locale : defaultLocale;
}

export function localeFromCookieHeader(header:string|null):Locale {
  const match=header?.split(";").map(part=>part.trim()).find(part=>part.startsWith(localeCookie+"="));
  return normalizeLocale(match?.slice(localeCookie.length+1));
}
