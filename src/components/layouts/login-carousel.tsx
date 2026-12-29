"use client";
import { useT } from "@/modules/i18n/client";


import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, MapPin, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const slides = [
  {
    src: "/livraison-client-la-marsa.webp",
    alt: "Une cliente reçoit un repas à sa porte",
    title: "Les bonnes adresses, à\u00a0votre porte.",
    crop: "object-[center_35%] md:object-center",
  },
  {
    src: "/les-saveurs-de-la-marsa.webp",
    alt: "Une brik dorée, du citron et une salade méchouia",
    title: "Les saveurs de La Marsa.",
    crop: "object-[center_55%]",
  },
  {
    src: "/restaurant-la-marsa.webp",
    alt: "Un cuisinier termine une assiette dans un restaurant de La Marsa",
    title: "Les cuisines de votre quartier.",
    crop: "object-[center_42%] md:object-center",
  },
] as const;

const motionQuery = "(prefers-reduced-motion: reduce)";
const delay = 7_000;
const controlClass = "grid size-11 shrink-0 place-items-center rounded-full border border-white/45 bg-[#082c23]/45 text-white transition-colors hover:bg-white hover:text-foreground focus-visible:outline-white";

const prefersReducedMotion = () => window.matchMedia(motionQuery).matches;
function subscribeToMotion(callback: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export function AuthVisual({ fallback }: { fallback: ReactNode }) {
  return usePathname() === "/login" ? <LoginCarousel /> : fallback;
}

function LoginCarousel() {
  const t=useT();
  const [active, setActive] = useState(0);
  const [rotation, setRotation] = useState<boolean | null>(null);
  const [hovered, setHovered] = useState(false);
  const reduceMotion = useSyncExternalStore(subscribeToMotion, prefersReducedMotion, () => true);
  const rotating = rotation ?? !reduceMotion;

  useEffect(() => {
    if (!rotating || hovered) return;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % slides.length), delay);
    return () => window.clearTimeout(timer);
  }, [rotating, hovered, active]);

  function choose(index: number) {
    setRotation(false);
    setActive((index + slides.length) % slides.length);
  }

  return <section aria-label={t("Photos de JIBGO à La Marsa")} aria-roledescription={t("carrousel")}
    className="relative isolate col-start-1 row-start-2 mx-5 mb-5 h-[215px] min-w-0 overflow-hidden rounded-[24px] bg-[#075847] sm:h-[270px] md:row-span-2 md:row-start-1 md:m-4 md:h-auto md:min-h-[calc(100dvh-32px)] md:rounded-[28px]"
    onMouseEnter={() => setHovered(true)}
    onMouseLeave={() => setHovered(false)}
    onFocusCapture={(event) => {
      if (event.target.matches(":focus-visible")) setRotation(false);
    }}>
    {slides.map((slide, index) => <Image key={slide.src}
      src={slide.src}
      alt={t(slide.alt)}
      aria-hidden={index !== active}
      fill
      sizes="(max-width: 767px) calc(100vw - 40px), (max-width: 1550px) 46vw, 695px"
      loading={index === 0 ? "eager" : "lazy"}
      fetchPriority={index === 0 ? "high" : "auto"}
      className={cn("object-cover transition-opacity duration-500 motion-reduce:transition-none", slide.crop, index === active ? "opacity-100" : "opacity-0")}
    />)}
    <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-[#082c23] via-[#082c23]/35 via-45% to-transparent to-80%" />

    <div className="absolute inset-x-0 bottom-0 p-3.5 text-white sm:p-5 md:p-7 lg:p-9">
      <div aria-live={rotating ? "off" : "polite"} aria-atomic="true">
        <div role="group" aria-roledescription={t("diapositive")} aria-label={t("{0} sur {1}", active + 1, slides.length)}>
          <p className="hidden items-center gap-2 text-sm font-bold text-[#ffe39a] md:inline-flex">
            <MapPin size={16} aria-hidden />{" "}{t("La Marsa, Tunisie")}</p>
          <p className="max-w-lg font-display text-[1.35rem] leading-tight font-extrabold tracking-tight sm:text-[1.75rem] md:mt-2 md:text-4xl lg:text-[2.75rem]">
            {t(slides[active].title)}
          </p>
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 md:mt-4">
        <div className="flex items-center" role="group" aria-label={t("Choisir une photo")}>
          {slides.map((slide, index) => <button key={slide.src} type="button"
            aria-label={t(slide.title)} aria-current={index === active ? "true" : undefined}
            className="grid h-11 min-w-7 place-items-center rounded-full focus-visible:outline-white"
            onClick={() => choose(index)}>
            <span aria-hidden
              className={cn("h-1.5 rounded-full transition-[width,background-color] motion-reduce:transition-none",
                index === active ? "w-5 bg-accent" : "w-1.5 bg-white/70 hover:bg-white")} />
          </button>)}
        </div>

        <div className="flex gap-1.5 sm:gap-2">
          <button type="button" className={controlClass} aria-label={t("Photo précédente")} onClick={() => choose(active - 1)}>
            <ArrowLeft size={18} aria-hidden />
          </button>
          <button type="button" className={controlClass} aria-label={t("Photo suivante")} onClick={() => choose(active + 1)}>
            <ArrowRight size={18} aria-hidden />
          </button>
          <button type="button" className={controlClass}
            aria-label={rotating ? t("Mettre le carrousel en pause") : t("Lancer le carrousel")}
            onClick={() => setRotation(!rotating)}>
            {rotating ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
          </button>
        </div>
      </div>
    </div>
  </section>;
}
