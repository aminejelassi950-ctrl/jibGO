"use client";
import { useT } from "@/modules/i18n/client";

import { useState } from "react";
import Image from "next/image";
import { Sparkles, Upload, ImageIcon, X, FileText, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import type { ParsedMenu } from "./ai";
import type { MenuCommand } from "./schema";

const field="w-full rounded-xl border px-3 py-2 text-sm";
type Row={key:string;selected:boolean;name:string;category:string;description:string;price:string;ingredients:string;harissaDefault:number|null;photo:string|null;imageGenerated:boolean;source:ParsedMenu["products"][number]["source"];requiresReview:boolean;reviewed:boolean};
function canvasFor(source:ImageBitmap|HTMLCanvasElement,limit:number){
  const canvas=document.createElement("canvas");
  const scale=Math.min(1,limit/Math.max(source.width,source.height));
  canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale));
  const ctx=canvas.getContext("2d")!;ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);
  return canvas;
}
function webp(canvas:HTMLCanvasElement){
  const resized=canvasFor(canvas,720);
  for(const quality of [.8,.6,.4,.2]){
    const value=resized.toDataURL("image/webp",quality);
    if(value.startsWith("data:image/webp;base64,")&&value.length<160000)return value.split(",")[1];
  }
  return null;
}
const maxPages=4;
const maxFileSize=15*1024*1024;
const fileTypes=["application/pdf","image/jpeg","image/png","image/webp"];
const pageLimitMessage="Importez 4 pages au total maximum (photos et pages PDF confondues).";
async function pagesFrom(file:File,remaining:number){
  if(remaining<1)throw new Error(pageLimitMessage);
  if(file.size>maxFileSize)throw new Error("Fichier trop volumineux (15 Mo maximum).");
  if(file.type==="application/pdf"){
    const pdfjs=await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc="/pdf.worker.min.mjs";
    const task=pdfjs.getDocument({data:await file.arrayBuffer(),disableFontFace:false,useSystemFonts:true});
    try{
      const pdf=await task.promise;
      if(pdf.numPages>remaining)throw new Error(pageLimitMessage);
      const pages:HTMLCanvasElement[]=[];
      for(let i=1;i<=pdf.numPages;i++){
        const page=await pdf.getPage(i);const size=page.getViewport({scale:1});const viewport=page.getViewport({scale:Math.min(3,1800/Math.max(size.width,size.height))});
        const canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await page.render({canvas,viewport}).promise;pages.push(canvas);
      }
      return pages;
    }finally{await task.destroy();}
  }
  if(!fileTypes.includes(file.type))throw new Error("Choisissez un PDF ou une photo JPG, PNG ou WebP.");
  const image=await createImageBitmap(file);
  try{return [canvasFor(image,1800)];}finally{image.close();}
}
function jpegPage(page:HTMLCanvasElement){
  for(const quality of [.8,.65,.5,.35]){
    const jpeg=page.toDataURL("image/jpeg",quality);
    if(jpeg.length<=1_400_000)return jpeg;
  }
  throw new Error("Une page est trop volumineuse. Essayez une image moins détaillée.");
}
function cropPhoto(pages:HTMLCanvasElement[],photo:ParsedMenu["products"][number]["photo"]){
  if(!photo||!pages[photo.page]||photo.x+photo.w>1.02||photo.y+photo.h>1.02)return null;
  const page=pages[photo.page];const x=Math.round(photo.x*page.width),y=Math.round(photo.y*page.height);
  const width=Math.min(page.width-x,Math.round(photo.w*page.width)),height=Math.min(page.height-y,Math.round(photo.h*page.height));
  if(width<40||height<40)return null;
  const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;canvas.getContext("2d")!.drawImage(page,x,y,width,height,0,0,width,height);
  return webp(canvas);
}
export function AiImport({send,published,busy}:{send:(command:MenuCommand)=>Promise<boolean>;published:boolean;busy:boolean}){
  const t=useT();
  const [files,setFiles]=useState<File[]>([]),[loading,setLoading]=useState(false),[rows,setRows]=useState<Row[]>([]),[warnings,setWarnings]=useState<string[]>([]),[error,setError]=useState(""),[generating,setGenerating]=useState<string|null>(null);
  const patch=(key:string,change:Partial<Row>)=>setRows(current=>current.map(row=>row.key===key?{...row,...change}:row));
  function addFiles(incoming:File[]){
    if(loading||busy||generating||!incoming.length)return;
    setError("");
    const combined=[...files];
    for(const file of incoming){
      if(!fileTypes.includes(file.type)){setError(t("Choisissez des PDF ou des images JPG, PNG ou WebP."));return;}
      if(file.size>maxFileSize){setError(t("{0} : 15 Mo maximum par fichier.",file.name));return;}
      if(!combined.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))combined.push(file);
    }
    if(combined.length>maxPages){setError(t(pageLimitMessage));return;}
    setFiles(combined);
  }
  async function analyse(){
    if(!files.length||loading||busy||generating)return;
    setError("");setLoading(true);
    try{
      const pages:HTMLCanvasElement[]=[];
      for(const file of files)pages.push(...await pagesFrom(file,maxPages-pages.length));
      const result=await api<ParsedMenu>("/api/provider/menu/extract",{pages:pages.map(jpegPage)});
      setWarnings(result.warnings);
      setRows(result.products.map(p=>{
        const source=p.source??"MENU_TEXT";
        const suggestions=p.suggestedIngredients??[];
        const requiresReview=source==="DISH_PHOTO"||suggestions.length>0;
        return {key:crypto.randomUUID(),selected:true,name:p.name,category:p.category,description:p.description,price:source==="DISH_PHOTO"||p.priceMillimes===null?"":(p.priceMillimes/1000).toFixed(3),ingredients:[...new Set([...p.ingredients,...suggestions])].join("\n"),harissaDefault:p.harissaDefault,photo:cropPhoto(pages,p.photo),imageGenerated:false,source,requiresReview,reviewed:!requiresReview};
      }));
      if(!result.products.length)setError(t("Aucun plat ni article reconnu. Essayez une photo de plat ou un menu plus lisible."));
    }catch(e){setError((e as Error).message);}finally{setLoading(false);}
  }
  async function generate(row:Row){
    setGenerating(row.key);setError("");
    try{
      const {image}=await api<{image:string}>("/api/provider/menu/generate-image",{name:row.name,description:row.description});
      const response=await fetch("data:image/webp;base64,"+image);const blob=await response.blob();const bitmap=await createImageBitmap(blob);
      try{const photo=webp(canvasFor(bitmap,720));if(!photo)throw new Error(t("Image trop volumineuse."));patch(row.key,{photo,imageGenerated:true});}finally{bitmap.close();}
    }catch(e){setError((e as Error).message);}finally{setGenerating(null);}
  }
  async function save(){
    setError("");
    try{
      const selected=rows.filter(row=>row.selected);
      if(!selected.length)throw new Error(t("Sélectionnez au moins un article."));
      const products=selected.map(row=>{
        if(row.requiresReview&&!row.reviewed)throw new Error(t("Vérifiez les ingrédients proposés pour {0}.",row.name));
        if(!row.name.trim()||!row.category.trim())throw new Error(t("Chaque article doit avoir un nom et une catégorie."));
        const str=row.price.trim().replace(",",".");
        if(!/^\d+(\.\d{1,3})?$/.test(str)||Number(str)<=0)throw new Error(t("Vérifiez le prix de {0}.",row.name));
        return {name:row.name,category:row.category,description:row.description,cost:Math.round(Number(str)*1000),ingredients:[...new Set(row.ingredients.split("\n").map(s=>s.trim()).filter(Boolean))],harissaDefault:row.harissaDefault,photo:row.photo,imageGenerated:row.imageGenerated};
      });
      if(await send({action:"importProducts",products})){setRows([]);setWarnings([]);setFiles([]);}
    }catch(e){setError((e as Error).message);}
  }
  return <section className="rounded-3xl border bg-white p-4 sm:p-6 grid gap-4">
    <div className="flex gap-3 items-center"><div className="grid size-12 place-items-center rounded-xl bg-[#e5f5ed] text-primary"><Sparkles/></div><div><h2 className="text-xl font-extrabold">{t("Importer un menu avec l’IA")}</h2><p className="text-sm text-muted-foreground">{t("Menus, photos de plats, scans et PDF : importez-les ensemble.")}</p></div></div>
    <div className="grid gap-4 lg:grid-cols-2 lg:items-center">
      <Image src="/merchant-menu-import.webp" alt={t("Un restaurateur numérise son menu avec l’intelligence artificielle")} width={960} height={640} className="w-full max-h-64 rounded-2xl object-contain bg-[#fbf8ef]" />
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">{t("Photographiez vos plats ou importez votre menu. Les documents sont envoyés à OpenAI pour proposer les articles, catégories, photos et ingrédients. Les prix absents restent à renseigner. Vérifiez et confirmez avant d’ajouter au menu.")}</p>
        <label className="grid cursor-pointer gap-2 font-bold text-sm rounded-xl border-2 border-dashed border-primary/40 bg-[#f6fbf8] p-4" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();addFiles(Array.from(e.dataTransfer.files));}}>
          <Upload size={20}/>{" "}{t("Choisir ou déposer menus, photos de plats et PDF")}<input type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" disabled={loading||busy||!!generating} onChange={e=>{addFiles(Array.from(e.target.files??[]));e.target.value="";}} className="w-full text-sm" />
          <span className="font-normal text-xs text-muted-foreground">{t("4 pages au total · 15 Mo par fichier · 50 articles maximum")}</span>
        </label>
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-sm font-bold text-primary focus-within:ring-2 focus-within:ring-primary/50">
          <Camera size={20}/>{t("Prendre une photo")}
          <input aria-label={t("Prendre une photo")} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={loading||busy||!!generating} className="sr-only" onChange={e=>{addFiles(Array.from(e.target.files??[]));e.target.value="";}}/>
        </label>
        {!!files.length&&<ul aria-label={t("Fichiers sélectionnés")} className="grid gap-2">
          {files.map((file,index)=><li key={file.name+"-"+file.size+"-"+file.lastModified} className="flex items-center gap-2 rounded-xl border p-2 text-sm">
            <FileText size={18} className="shrink-0 text-primary"/><span className="min-w-0 flex-1 break-all">{file.name}</span>
            <Button type="button" size="icon" variant="ghost" aria-label={t("Retirer {0}",file.name)} disabled={loading||busy||!!generating} onClick={()=>{setFiles(current=>current.filter((_,i)=>i!==index));setError("");}}><X size={18}/></Button>
          </li>)}
        </ul>}
        <Button onClick={()=>void analyse()} disabled={!files.length||loading||busy||!!generating}><Sparkles/>{loading?t("Analyse du menu en cours…"):t("Analyser mon menu")}{!loading&&files.length>0?" ("+files.length+")":""}</Button>
      </div>
    </div>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{t(error)}</p>}
    {warnings.map((warning,index)=><p key={index} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{warning}</p>)}
    {!!rows.length&&<><h3 className="font-extrabold">{rows.length}{" "}{t("article(s) détecté(s), à vérifier")}</h3>
      {rows.map(row=><article key={row.key} className={"grid gap-3 rounded-2xl border p-3 "+(!row.selected?"opacity-60":"")}>
        <label className="flex gap-2 items-center text-sm font-bold"><input type="checkbox" checked={row.selected} onChange={e=>patch(row.key,{selected:e.target.checked})}/>{" "}{t("Importer cet article")}</label>
        {row.source==="DISH_PHOTO"&&<span className="w-fit rounded-full bg-[#e5f5ed] px-3 py-1 text-xs font-bold text-primary">{t("Plat reconnu sur photo")}</span>}
        <div className="flex flex-wrap items-center gap-3">{row.photo?<Image unoptimized src={"data:image/webp;base64,"+row.photo} width={92} height={92} alt={t("Photo proposée")} className="size-24 rounded-xl object-cover"/>:<div className="grid size-24 place-items-center rounded-xl bg-muted"><ImageIcon/></div>}
          <div className="grid gap-2"><Button size="sm" variant="outline" disabled={loading||!!generating||busy||!row.name.trim()} onClick={()=>void generate(row)}><Sparkles size={16}/>{generating===row.key?t("Génération…"):t("Générer une illustration")}</Button>{row.photo&&<Button size="sm" variant="outline" onClick={()=>patch(row.key,{photo:null,imageGenerated:false})}>{t("Retirer la photo")}</Button>}{row.imageGenerated&&<span className="text-xs text-muted-foreground">{t("Illustration IA")}</span>}</div></div>
        <div className="grid gap-2 sm:grid-cols-2"><label className="grid gap-1 text-sm font-bold">{t("Nom")}<input className={field} value={row.name} onChange={e=>patch(row.key,{name:e.target.value,...(row.requiresReview?{reviewed:false}:{})})}/></label><label className="grid gap-1 text-sm font-bold">{t("Catégorie")}<input className={field} value={row.category} onChange={e=>patch(row.key,{category:e.target.value})}/></label></div>
        <label className="grid gap-1 text-sm font-bold">{t("Prix restaurant (DT)")}<input className={field+(!row.price?" border-red-500":"")} value={row.price} inputMode="decimal" placeholder={t("Prix à vérifier")} onChange={e=>patch(row.key,{price:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-bold">{t("Description")}<textarea className={field} value={row.description} onChange={e=>patch(row.key,{description:e.target.value,...(row.requiresReview?{reviewed:false}:{})})}/></label>
        {row.requiresReview&&<p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("Ingrédients proposés par IA : une photo ne révèle pas toute la recette. Vérifiez les ingrédients et gardez ici seulement ceux que le client peut retirer. Corrigez aussi le nom et la description.")}</p>}
        <label className="grid gap-1 text-sm font-bold">{t("Ingrédients (un par ligne)")}<textarea className={field} rows={3} value={row.ingredients} onChange={e=>patch(row.key,{ingredients:e.target.value,...(row.requiresReview?{reviewed:false}:{})})}/></label>
        {row.requiresReview&&<label className="flex items-start gap-2 rounded-xl border p-3 text-sm font-bold"><input type="checkbox" className="mt-1" checked={row.reviewed} onChange={e=>patch(row.key,{reviewed:e.target.checked})}/>{t("J’ai vérifié le plat, sa description et les ingrédients amovibles.")}</label>}
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={row.harissaDefault!==null} onChange={e=>patch(row.key,{harissaDefault:e.target.checked?50:null})}/>{" "}{t("Harissa réglable")}</label>
      </article>)}
      <Button disabled={loading||busy||!!generating||!rows.some(r=>r.selected)||rows.some(r=>r.selected&&r.requiresReview&&!r.reviewed)} onClick={()=>void save()}>{published?t("Ajouter au menu en ligne"):t("Ajouter au menu brouillon")} ({rows.filter(r=>r.selected).length})</Button>
      {rows.some(r=>r.selected&&r.requiresReview&&!r.reviewed)&&<p className="text-sm font-semibold text-amber-800">{t("Confirmez les ingrédients proposés avant d’ajouter les plats.")}</p>}
      <p className="text-xs text-muted-foreground">{t("Les suppléments réutilisables peuvent être ajoutés après import. Vérifiez les noms, les prix, les ingrédients et les photos.")}</p>
    </>}
  </section>;
}
