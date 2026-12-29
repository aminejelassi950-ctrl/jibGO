"use client";
import { useT } from "@/modules/i18n/client";


import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocationEditor } from "./form";
import { useLocationPicker, type MapConfiguration } from "./picker";
import type { LocationPoint } from "./schema";

export function HomeLocation({ initialPoint, maps }: { initialPoint: LocationPoint | null; maps: MapConfiguration | null }) {
  const t=useT();
  const [saved, setSaved] = useState(initialPoint);
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const picker = useLocationPicker(initialPoint);

  function toggleLocation() {
    if (expanded) {
      picker.stopLocating();
      setExpanded(false);
      return;
    }
    // Ask for permission in the user's click, not on page load.
    // Keep the saved point until the new point is explicitly confirmed.
    if (saved) picker.choose(saved);
    else picker.clear();
    setExpanded(true);
    picker.locate();
  }
  return <div className="mt-5 grid gap-3">
    <Button type="button" variant="outline" aria-expanded={expanded} aria-controls="home-location-picker"
      className="h-auto min-h-14 w-full justify-start gap-3 rounded-2xl border-[#dce9de] bg-white px-4 py-3 text-left md:max-w-[460px]"
      onClick={toggleLocation}>
      <MapPin className="size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1 whitespace-normal">
        <span className="block text-xs text-muted-foreground">{t("Livrer à")}</span>
        <span className="block font-extrabold text-primary">{saved ? t("Modifier ma localisation") : t("Choisir ma localisation")}</span>
      </span>
      <ChevronDown aria-hidden className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
    </Button>
    <div id="home-location-picker" hidden={!expanded}>
      {expanded && <LocationEditor initialPoint={saved} picker={picker} maps={maps} useCommunityMap onSaved={(point) => {
        setSaved(point);
        setExpanded(false);
        router.refresh();
      }} />}
    </div>
  </div>;
}
