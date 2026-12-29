"use client";
import { useT } from "@/modules/i18n/client";


import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { useEffect, useRef, useState } from "react";
import { Crosshair, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LocationPoint } from "./schema";

const laMarsa = { lat: 36.8782, lng: 10.3247 };
let configured = false;

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

type MapSelection = {
  map: google.maps.Map;
  marker: google.maps.marker.AdvancedMarkerElement;
};

export function GoogleMap({ apiKey, mapId, point, onPick, center = laMarsa, focusZoom }: {
  apiKey: string;
  mapId: string;
  point: LocationPoint | null;
  onPick: (point: LocationPoint) => void;
  center?: LocationPoint;
  focusZoom?: number;
}) {
  const t=useT();
  const host = useRef<HTMLDivElement>(null);
  const selection = useRef<MapSelection>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const { lat, lng } = center;

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let active = true;
    let listener: google.maps.MapsEventListener | undefined;
    let marker: google.maps.marker.AdvancedMarkerElement | undefined;
    const previousFailure = window.gm_authFailure;
    const onFailure = () => {
      if (active) setFailed(true);
      previousFailure?.();
    };
    window.gm_authFailure = onFailure;

    async function load() {
      if (!configured) {
        setOptions({ key: apiKey, language: t.locale==="en"?"en":"fr", region: "TN", authReferrerPolicy: "origin" });
        configured = true;
      }
      const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([importLibrary("maps"), importLibrary("marker")]);
      if (!active || !element) return;

      const map = new Map(element, {
        center: { lat, lng }, zoom: 15, mapId, clickableIcons: false,
        streetViewControl: false, mapTypeControl: false, fullscreenControl: false,
      });
      marker = new AdvancedMarkerElement({ title: t("Point sélectionné") });
      listener = map.addListener("click", ({ latLng }: google.maps.MapMouseEvent) => {
        if (latLng) onPick(latLng.toJSON());
      });
      selection.current = { map, marker };
      setReady(true);
    }

    void load().catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      listener?.remove();
      if (marker) marker.map = null;
      selection.current = null;
      element.replaceChildren();
      if (window.gm_authFailure === onFailure) window.gm_authFailure = previousFailure;
    };
  }, [apiKey, mapId, onPick, lat, lng, t]);

  useEffect(() => {
    if (!selection.current || failed) return;
    const { map, marker } = selection.current;
    marker.map = point ? map : null;
    if (point) {
      marker.position = point;
      if (focusZoom !== undefined) {
        map.setCenter(point);
        map.setZoom(focusZoom);
      } else map.panTo(point);
    }
  }, [ready, point, failed, focusZoom]);

  return <div className="grid gap-3">
    <div className="relative overflow-hidden rounded-2xl border bg-muted">
      <div ref={host} role="region" aria-label={t("Carte Google Maps")} inert={failed} className="h-[340px] w-full sm:h-[410px]" />
      {failed ? <p role="status" className="absolute inset-0 grid place-content-center p-8 text-center text-sm text-muted-foreground">{t("La carte est indisponible. Utilisez la position de votre appareil ou saisissez vos coordonnées.")}</p> : !ready && <p role="status" className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-5 animate-spin" aria-hidden />{" "}{t("Chargement de Google Maps…")}</p>}
    </div>
    {!failed && ready && <Button type="button" variant="outline" className="min-h-11 justify-self-start rounded-full"
      onClick={() => {
        const center = selection.current?.map.getCenter();
        if (center) onPick(center.toJSON());
      }}>
      <Crosshair aria-hidden />{" "}{t("Choisir le centre de la carte")}</Button>}
  </div>;
}
