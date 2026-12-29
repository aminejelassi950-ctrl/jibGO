"use client";
import { useT } from "@/modules/i18n/client";


import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";

const sectionGap = 12;

export function MenuCategoryNav({ categories, stickyHeader }: { categories: string[]; stickyHeader: boolean }) {
  const t=useT();
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const navRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const count = categories.length;

  const center = useCallback((index: number, smooth: boolean) => {
    const rail = railRef.current;
    const item = rail?.querySelector<HTMLElement>(`[data-category-index="${index}"]`);
    if (!rail || !item) return;
    const target = rail.scrollLeft + item.getBoundingClientRect().left - rail.getBoundingClientRect().left
      - (rail.clientWidth - item.getBoundingClientRect().width) / 2;
    rail.scrollTo({ left: target, behavior: smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    const rail = railRef.current;
    const container = nav?.parentElement;
    if (!nav || !rail || !container || !count) return;
    const header = stickyHeader ? document.querySelector<HTMLElement>("[data-jibgo-public-header]") : null;
    let frame = 0;

    function updateActive() {
      const offset = (header?.getBoundingClientRect().height ?? (stickyHeader ? 78 : 0))
        + nav!.getBoundingClientRect().height + sectionGap + 2;
      let next = 0;
      for (let index = 0; index < count; index++) {
        const section = document.getElementById(`menu-${index}`);
        if (section && section.getBoundingClientRect().top <= offset) next = index;
      }
      const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
      if (atBottom) next = count - 1;
      if (next !== activeRef.current) {
        activeRef.current = next;
        setActive(next);
        center(next, true);
      }
    }

    function schedule() {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        updateActive();
      });
    }

    function measure() {
      const top = header?.getBoundingClientRect().height ?? (stickyHeader ? 78 : 0);
      container!.style.setProperty("--menu-sticky-top", `${top}px`);
      container!.style.setProperty("--menu-navigation-height", `${nav!.getBoundingClientRect().height}px`);
      const first = rail!.querySelector<HTMLElement>('[data-category-index="0"]');
      const last = rail!.querySelector<HTMLElement>(`[data-category-index="${count - 1}"]`);
      if (first && last) {
        rail!.style.paddingLeft = `${Math.max(8, (rail!.clientWidth - first.getBoundingClientRect().width) / 2)}px`;
        rail!.style.paddingRight = `${Math.max(8, (rail!.clientWidth - last.getBoundingClientRect().width) / 2)}px`;
      }
      center(activeRef.current, false);
      schedule();
    }

    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    if (header) observer.observe(header);
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [count, stickyHeader, center]);

  function select(event: MouseEvent<HTMLAnchorElement>, index: number) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(`menu-${index}`);
    if (!target) return;
    event.preventDefault();
    activeRef.current = index;
    setActive(index);
    center(index, true);
    const top = (stickyHeader ? document.querySelector<HTMLElement>("[data-jibgo-public-header]")?.getBoundingClientRect().height ?? 78 : 0)
      + (navRef.current?.getBoundingClientRect().height ?? 60) + sectionGap;
    window.history.replaceState(window.history.state, "", `#menu-${index}`);
    window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - top), behavior: "instant" });
  }

  return <nav ref={navRef} aria-label={t("Catégories du menu")}
    className="sticky z-[15] mb-5 overflow-hidden rounded-2xl border bg-white/95 shadow-sm backdrop-blur"
    style={{ top: `var(--menu-sticky-top, ${stickyHeader ? 78 : 0}px)` }}>
    <div ref={railRef} className="flex gap-2 overflow-x-auto overscroll-x-contain px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {categories.map((category, index) => <Button key={category} asChild variant={index === active ? "default" : "outline"}
        className={index === active ? "min-h-11 shrink-0 rounded-full border border-transparent px-4 font-bold" : "min-h-11 shrink-0 rounded-full px-4 font-bold"}>
        <a href={`#menu-${index}`} data-category-index={index}
          aria-current={index === active ? "location" : undefined} onClick={(event) => select(event, index)}>{category}</a>
      </Button>)}
    </div>
  </nav>;
}
