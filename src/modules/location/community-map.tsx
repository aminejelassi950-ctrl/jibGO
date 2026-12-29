"use client";
import { useT } from "@/modules/i18n/client";


import { useEffect, useRef, useState } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import { Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LocationPoint } from "./schema";
import "leaflet/dist/leaflet.css";

const laMarsa = { lat: 36.8782, lng: 10.3247 };

export function CommunityMap({ point, center = laMarsa, onPick, focusZoom }: {
  point: LocationPoint | null;
  center?: LocationPoint;
  focusZoom?: number;
  onPick: (point: LocationPoint) => void;
}) {
  const t=useT();
  const host = useRef<HTMLDivElement>(null);
  const selection = useRef<{ map: LeafletMap; marker: CircleMarker }>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const { lat, lng } = center;

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let map: LeafletMap | undefined;
    let active = true;
    void import("leaflet").then((leaflet) => {
      if (!active) return;
      const loaded = leaflet.map(element, { scrollWheelZoom: false }).setView([lat, lng], 15);
      map = loaded;
      loaded.attributionControl.setPrefix(false);
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
        referrerPolicy: "strict-origin",
      }).addTo(loaded);
      loaded.on("click", ({ latlng }) => onPick({ lat: latlng.lat, lng: latlng.lng }));
      const marker = leaflet.circleMarker([lat, lng], { radius: 10, color: "white", weight: 3, fillColor: "#00775f", fillOpacity: 1 });
      selection.current = { map: loaded, marker };
      setReady(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      selection.current = null;
      map?.remove();
    };
  }, [lat, lng, onPick]);

  useEffect(() => {
    if (!selection.current) return;
    const { map, marker } = selection.current;
    if (!point) {
      marker.remove();
      return;
    }
    marker.setLatLng(point).addTo(map);
    if (focusZoom !== undefined) map.setView(point, focusZoom, { animate: false });
    else map.panTo(point);
  }, [ready, point, focusZoom]);

  return <div className="grid gap-3">
    <div className="relative isolate overflow-hidden rounded-2xl border bg-muted">
      <div ref={host} role="region" aria-label={t("Carte de livraison")} className="h-[340px] w-full sm:h-[410px]" />
      {!ready && <p role="status" className="absolute inset-0 grid place-content-center p-6 text-center text-sm text-muted-foreground">
        {failed ? t("La carte est indisponible. Utilisez le GPS ou saisissez les coordonnées.") : t("Chargement de la carte…")}
      </p>}
    </div>
    {ready && <Button type="button" variant="outline" className="min-h-11 justify-self-start rounded-full" onClick={() => {
      const centerPoint = selection.current?.map.getCenter();
      if (centerPoint) onPick({ lat: centerPoint.lat, lng: centerPoint.lng });
    }}><Crosshair aria-hidden />{" "}{t("Choisir le centre de la carte")}</Button>}
  </div>;
}
