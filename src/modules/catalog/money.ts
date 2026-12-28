import { site } from "@/config/site";

const formatter = new Intl.NumberFormat(site.locale, {
  style: "currency", currency: site.currency, minimumFractionDigits: 3, maximumFractionDigits: 3,
});

export function formatMillimes(millimes: number) {
  return formatter.format(millimes / 1_000);
}
