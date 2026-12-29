"use client";
import { useT } from "@/modules/i18n/client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import type { MenuPricing } from "./pricing";
const labels = { belowFour:"Moins de 4 DT",throughTen:"De 4 à 10 DT inclus",throughFifteen:"Plus de 10 à 15 DT inclus",aboveFifteen:"Plus de 15 DT" };
export function PricingEditor({ initial }: { initial:MenuPricing }) {
  const t=useT();
  const [values,setValues]=useState(initial);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");
  return <form className="max-w-xl rounded-3xl border bg-white p-5 grid gap-4" onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage("");setError("");try{setValues(await api<MenuPricing>("/api/admin/pricing",values));setMessage(t("Règles enregistrées et prix des menus gérés recalculés."));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>
    {Object.entries(labels).map(([k,label])=>{const key=k as keyof MenuPricing;return <label key={key} className="flex flex-wrap gap-2 items-center justify-between font-bold">{t(label)}<span className="flex items-center gap-2"><input className="w-32 rounded-xl border px-3 py-2" aria-label={t(label)+" "+t("(millimes)")} required min={0} max={100000} step={1} type="number" value={values[key]} onChange={e=>setValues({...values,[key]:Number(e.target.value)})}/>{" "}{t("millimes")}</span></label>;})}
    <p className="text-sm text-muted-foreground">{t("1 000 millimes = 1 DT. Le prix client est le prix restaurant + la majoration. Enregistrer recalcule les prix des menus gérés par les restaurants et leurs suppléments, sans modifier l’historique des commandes ni les anciens catalogues importés.")}</p>
    {message&&<p role="status" className="text-primary font-bold">{message}</p>}{error&&<p role="alert" className="text-red-700">{t(error)}</p>}
    <Button disabled={busy}>{t("Enregistrer les majorations")}</Button>
  </form>;
}
