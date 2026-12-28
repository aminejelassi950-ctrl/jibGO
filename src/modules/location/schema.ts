import { z } from "zod";

export const locationSchema = z.strictObject({
  lat: z.number().min(-90, "Latitude hors limites.").max(90, "Latitude hors limites."),
  lng: z.number().min(-180, "Longitude hors limites.").max(180, "Longitude hors limites."),
}).transform(({ lat, lng }) => {
  const round = (value: number) => Number(value.toFixed(6));
  return { lat: round(lat), lng: round(lng) };
});

export type LocationPoint = z.output<typeof locationSchema>;

export function googleMapsLink({ lat, lng }: LocationPoint) {
  const query = new URLSearchParams({ api: "1", query: `${lat},${lng}` });
  return `https://www.google.com/maps/search/?${query}`;
}

export function googleMapsDirectionsLink(destination: string) {
  const query = new URLSearchParams({ api: "1", destination, dir_action: "navigate" });
  return `https://www.google.com/maps/dir/?${query}`;
}
