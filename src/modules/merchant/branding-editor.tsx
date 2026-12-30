"use client";
import { useState } from "react";
import Image from "next/image";
import { Camera, Sparkles, CircleCheck, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import { useT } from "@/modules/i18n/client";
import type { MerchantMenu } from "./service";
import type { BrandingFeedback, BrandingInput } from "./branding-schema";
import type { MenuCommand } from "./schema";

type Kind="logo"|"cover";
const field="w-full rounded-xl border bg-white px-3 py-2.5 text-sm";
const dataURL=(data:string)=>"data:image/webp;base64,"+data;
async function compress(blob:Blob,kind:Kind){
  const bitmap=await createImageBitmap(blob);
  try{
    const canvas=document.createElement("canvas");
    const max=kind==="logo"?640:1280;
    const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("Image non prise en charge.");
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of [.85,.7,.55,.4,.25]){
      const value=canvas.toDataURL("image/webp",quality);
      if(value.startsWith("data:image/webp;base64,")&&value.length<420000)return value.split(",")[1];
    }
    throw Error("Cette image est trop volumineuse.");
  }finally{bitmap.close();}
}
export function BrandingEditor({initial,businessName,busy,send,onComplete,onboarding}:{initial:MerchantMenu|null;businessName:string;busy:boolean;send:(command:MenuCommand)=>Promise<boolean>;onComplete:()=>void;onboarding:boolean}){
  const t=useT();
  const [name,setName]=useState(initial?.name??businessName);
  const [description,setDescription]=useState((initial?.description??"").slice(0,300));
  const [images,setImages]=useState<Record<Kind,string>>({logo:"",cover:""});
  const [proposed,setProposed]=useState<Partial<Record<Kind,string>>>({});
  const [review,setReview]=useState<BrandingFeedback|null>(null);
  const [accepted,setAccepted]=useState(Boolean(initial?.commissionAcceptedAt));
  const [operation,setOperation]=useState<"logo"|"cover"|"review"|null>(null);
  const [error,setError]=useState("");
  const loading=busy||!!operation;
  const source=(kind:Kind)=>images[kind]?dataURL(images[kind]):initial?.[kind]??null;
  const invalidate=()=>setReview(null);
  async function fileData(kind:Kind){
    if(images[kind])return images[kind];
    const url=initial?.[kind];
    if(!url)throw Error(t("Ajoutez un logo et une photo de couverture."));
    const response=await fetch(url,{cache:"no-store"});
    if(!response.ok)throw Error(t("Impossible de charger la photo."));
    return compress(await response.blob(),kind);
  }
  async function upload(kind:Kind,file:File){
    setOperation(kind);setError("");
    try{
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15*1024*1024)throw Error(t("Choisissez une photo JPG, PNG ou WebP de 15 Mo maximum."));
      const image=await compress(file,kind);setImages(current=>({...current,[kind]:image}));
      setProposed(current=>({...current,[kind]:undefined}));invalidate();
    }catch(e){setError((e as Error).message);}finally{setOperation(null);}
  }
  async function improve(kind:Kind){
    setOperation(kind);setError("");
    try{
      const image=await fileData(kind);
      const result=await api<{image:string}>("/api/provider/branding/improve",{kind,image});
      const blob=await (await fetch(dataURL(result.image))).blob();
      const candidate=await compress(blob,kind);
      setProposed(current=>({...current,[kind]:candidate}));
    }catch(e){setError((e as Error).message);}finally{setOperation(null);}
  }
  async function prepare():Promise<BrandingInput>{
    const [logo,cover]=await Promise.all([fileData("logo"),fileData("cover")]);
    setImages({logo,cover});
    return {name:name.trim(),description:description.trim(),logo,cover};
  }
  async function verify(){
    setOperation("review");setError("");invalidate();
    try{
      if(name.trim().length<2||description.trim().length<5)throw Error(t("Renseignez le nom et une courte description."));
      setReview(await api<BrandingFeedback>("/api/provider/branding/review",await prepare()));
    }catch(e){setError((e as Error).message);}finally{setOperation(null);}
  }
  async function submit(){
    if(!review||!accepted)return;
    setError("");
    try{
      const input=await prepare();
      if(await send({action:"setupStore",...input,reviewToken:review.reviewToken,acceptCommission:true}))onComplete();
    }catch(e){setError((e as Error).message);}
  }
  return <section className="rounded-3xl border bg-white p-4 sm:p-6 grid gap-5">
    {onboarding&&<div className="grid grid-cols-2 gap-2 text-sm font-bold"><div className="rounded-xl bg-primary text-primary-foreground p-3">1. {t("Présentation du restaurant")}</div><div className="rounded-xl border p-3 text-muted-foreground">2. {t("Importer avec IA")}</div></div>}
    <div><h2 className="text-xl font-extrabold">{t("Présentation du restaurant")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("Présentez votre restaurant aux clients. L’IA vous aide à améliorer votre texte et vos photos.")}</p></div>
    <label className="grid gap-1 text-sm font-bold">{t("Nom du restaurant")}<input className={field} maxLength={120} value={name} disabled={loading} onChange={e=>{setName(e.target.value);invalidate();}}/></label>
    <label className="grid gap-1 text-sm font-bold">{t("Courte description")}<textarea rows={3} maxLength={300} className={field} value={description} disabled={loading} placeholder={t("Votre spécialité, votre cuisine, ce qui rend votre restaurant unique…")} onChange={e=>{setDescription(e.target.value);invalidate();}}/><span className="text-xs text-muted-foreground text-right">{description.length}/300</span></label>
    <div className="grid gap-4 sm:grid-cols-2">
      {(["logo","cover"] as const).map(kind=><div key={kind} className="grid gap-3 rounded-2xl border p-3">
        <h3 className="font-extrabold">{kind==="logo"?t("Logo du restaurant"):t("Photo de couverture")}</h3>
        {source(kind)?<Image src={source(kind)!} unoptimized alt={kind==="logo"?t("Logo du restaurant"):t("Photo de couverture")} width={kind==="logo"?256:640} height={kind==="logo"?256:320} className={kind==="logo"?"mx-auto w-full max-w-48 aspect-square rounded-xl border object-contain":"w-full h-40 rounded-xl object-cover"}/>:<div className="grid h-40 place-items-center rounded-xl bg-muted text-muted-foreground"><Camera size={34}/></div>}
        <label className="grid gap-2 rounded-xl border-2 border-dashed p-3 text-sm font-bold cursor-pointer">{kind==="logo"?t("Choisir le logo"):t("Choisir la couverture")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(kind,file);e.target.value="";}} className="w-full text-xs"/></label>
        <Button type="button" variant="outline" disabled={loading||!source(kind)} onClick={()=>void improve(kind)}><Sparkles/>{operation===kind?t("Génération…"):kind==="logo"?t("Améliorer le logo avec IA"):t("Améliorer la couverture avec IA")}</Button>
        {proposed[kind]&&<div className="grid gap-2 rounded-xl border border-primary bg-[#f6fbf8] p-3"><p className="text-sm font-bold">{t("Proposition IA")}</p><Image src={dataURL(proposed[kind]!)} unoptimized alt={t("Proposition IA")} width={480} height={320} className="w-full max-h-56 object-contain rounded-lg"/><div className="flex flex-wrap gap-2"><Button size="sm" type="button" disabled={loading} onClick={()=>{setImages(current=>({...current,[kind]:proposed[kind]!}));setProposed(current=>({...current,[kind]:undefined}));invalidate();}}>{t("Utiliser cette amélioration")}</Button><Button size="sm" type="button" variant="ghost" disabled={loading} onClick={()=>setProposed(current=>({...current,[kind]:undefined}))}>{t("Garder l’original")}</Button></div></div>}
      </div>)}
    </div>
    <p className="text-xs text-muted-foreground">{t("La vérification IA envoie votre description et vos photos à OpenAI. Vous gardez le choix final.")}</p>
    <Button type="button" variant="outline" disabled={loading||!source("logo")||!source("cover")||name.trim().length<2||description.trim().length<5} onClick={()=>void verify()}><Sparkles/>{operation==="review"?t("Vérification IA en cours…"):t("Vérifier la présentation avec IA")}</Button>
    {review&&<div className="grid gap-3 rounded-2xl border border-primary bg-[#f4fbf7] p-4">
      <h3 className="flex gap-2 items-center font-extrabold"><CircleCheck size={18}/>{t("Résultat de la vérification")}</h3>
      <p className="text-sm"><strong>{t("Logo du restaurant")}:</strong> {review.logoFeedback}</p>
      <p className="text-sm"><strong>{t("Photo de couverture")}:</strong> {review.coverFeedback}</p>
      {!!review.warnings.length&&<ul className="grid gap-1 text-sm text-amber-900">{review.warnings.map((w,i)=><li key={i}>• {w}</li>)}</ul>}
      <div className="rounded-xl border bg-white p-3 text-sm"><p className="font-bold">{t("Description proposée par IA")}</p><p className="mt-2">{review.improvedDescription}</p><Button size="sm" type="button" className="mt-3" disabled={loading} onClick={()=>setDescription(review.improvedDescription)}>{t("Utiliser cette description")}</Button></div>
      <p className="text-xs text-muted-foreground">{t("Vérifiez les propositions. Toute modification de vos photos ou de votre texte nécessite une nouvelle vérification.")}</p>
    </div>}
    <div className="rounded-2xl border bg-[#fffae9] p-4 grid gap-3">
      <h3 className="font-extrabold">{t("Commission JIBGO")}</h3>
      <p className="text-sm">{t("JIBGO peut ajouter une petite commission aux prix affichés aux clients. Les prix que vous renseignez restent les montants dus à votre restaurant.")}</p>
      <label className="flex gap-2 items-start text-sm font-bold"><input type="checkbox" className="mt-1 size-4 accent-primary" checked={accepted} disabled={loading} onChange={e=>setAccepted(e.target.checked)}/>{t("J’accepte que JIBGO ajoute une commission aux prix clients.")}</label>
    </div>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{t(error)}</p>}
    <Button type="button" disabled={loading||!accepted||!review} onClick={()=>void submit()}>{onboarding?t("Enregistrer et importer mon menu"):t("Enregistrer la présentation")}<ArrowRight/></Button>
  </section>;
}
