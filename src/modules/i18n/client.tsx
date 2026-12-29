"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { defaultLocale, localeCookie, localeLanguages, localeNames, locales, normalizeLocale, type Locale } from "./locale";
import { translation } from "./dictionaries";

const Context=createContext<{locale:Locale; setLocale:(locale:Locale)=>void}>({locale:defaultLocale,setLocale:()=>{}});
export function LocaleProvider({initialLocale,children}:{initialLocale:Locale;children:ReactNode}){
  const [locale,setLanguage]=useState(initialLocale);
  const router=useRouter();
  useEffect(()=>{document.documentElement.lang=localeLanguages[locale];},[locale]);
  const value=useMemo(()=>({locale,setLocale:(next:Locale)=>{
    document.cookie=localeCookie+"="+next+"; Path=/; Max-Age=31536000; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"");
    setLanguage(next);
    router.refresh();
  }}),[locale,router]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useT(){const {locale}=useContext(Context);return useMemo(()=>translation(locale),[locale]);}
export function LocalizedText({value}:{value:string}){const t=useT();return <>{t(value)}</>;}
export function LanguageSwitcher(){
  const {locale,setLocale}=useContext(Context);
  const t=useT();
  return <label className="inline-flex shrink-0 items-center gap-1 rounded-full border bg-white px-2 py-1 text-xs font-bold text-primary">
    <Languages size={18} aria-hidden/>
    <select className="max-w-[90px] min-w-0 cursor-pointer bg-transparent py-1 focus:outline-none" aria-label={t("Langue")} value={locale} onChange={e=>setLocale(normalizeLocale(e.target.value))}>
      {locales.map(l=><option key={l} value={l}>{localeNames[l]}</option>)}
    </select>
  </label>;
}
