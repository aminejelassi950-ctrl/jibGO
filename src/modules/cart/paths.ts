import { storeSlugSchema } from "@/modules/catalog/schema";

export function basketPath(slug: string) {
  return `/paniers/${slug}`;
}

export function checkoutPath(slug: string) {
  return `${basketPath(slug)}?checkout=1`;
}

export function validCheckoutPath(value: unknown) {
  if (typeof value !== "string") return undefined;
  const match = /^\/paniers\/([^/?]+)\?checkout=1$/.exec(value);
  const slug = storeSlugSchema.safeParse(match?.[1]);
  return slug.success ? checkoutPath(slug.data) : undefined;
}
