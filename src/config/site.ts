export const site = {
  name: "JIBGO",
  locale: "fr-TN",
  language: "fr",
  direction: "ltr",
  country: "TN",
  timezone: "Africa/Tunis",
  currency: "TND",
} as const;

export const formatDate = new Intl.DateTimeFormat(site.locale, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: site.timezone,
}).format;
