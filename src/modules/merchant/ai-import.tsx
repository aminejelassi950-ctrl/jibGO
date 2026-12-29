"use client";
import { useState } from "react";
import Image from "next/image";
import { Sparkles, Upload, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import type { ParsedMenu } from "./ai";
import type { MenuCommand } from "./schema";

const field="w-full rounded-xl border px-3 py-2 text-sm";
type Row={key:string;selected:boolean;name:string;category:string;description:string;price:string;ingredients:string;harissaDefault:number|null;photo:string|null;imageGenerated:boolean};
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
async function pagesFrom(file:File){
  if(file.size>15*1024*1024)throw new Error("Fichier trop volumineux (15 Mo maximum).");
  if(file.type==="application/pdf"){
    const pdfjs=await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc="/pdf.worker.min.mjs";
    const task=pdfjs.getDocument({data:await file.arrayBuffer(),disableFontFace:false,useSystemFonts:true});
    try{
      const pdf=await task.promise;
      if(pdf.numPages>4)throw new Error("Importez 4 pages maximum à la fois (divisez les longs PDF).");
      const pages:HTMLCanvasElement[]=[];
      for(let i=1;i<=pdf.numPages;i++){
        const page=await pdf.getPage(i);const size=page.getViewport({scale:1});const viewport=page.getViewport({scale:Math.min(3,1800/Math.max(size.width,size.height))});
        const canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await page.render({canvas,viewport}).promise;pages.push(canvas);
      }
      return pages;
    }finally{await task.destroy();}
  }
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choisissez un PDF ou une photo JPG, PNG ou WebP.");
  const image=await createImageBitmap(file);
  try{return [canvasFor(image,1800)];}finally{image.close();}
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
  const [file,setFile]=useState<File|null>(null),[loading,setLoading]=useState(false),[rows,setRows]=useState<Row[]>([]),[warnings,setWarnings]=useState<string[]>([]),[error,setError]=useState(""),[generating,setGenerating]=useState<string|null>(null);
  const patch=(key:string,change:Partial<Row>)=>setRows(current=>current.map(row=>row.key===key?{...row,...change}:row));
  async function analyse(){
    if(!file)return;
    setError("");setLoading(true);setRows([]);setWarnings([]);
    try{
      const pages=await pagesFrom(file);
      const result=await api<ParsedMenu>("/api/provider/menu/extract",{pages:pages.map(page=>page.toDataURL("image/jpeg",.8))});
      setWarnings(result.warnings);
      setRows(result.products.map(p=>({key:crypto.randomUUID(),selected:true,name:p.name,category:p.category,description:p.description,price:p.priceMillimes===null?"":(p.priceMillimes/1000).toFixed(3),ingredients:[...new Set(p.ingredients)].join("\n"),harissaDefault:p.harissaDefault,photo:cropPhoto(pages,p.photo),imageGenerated:false})));
      if(!result.products.length)setError("Aucun article reconnu. Essayez une image plus nette.");
    }catch(e){setError((e as Error).message);}finally{setLoading(false);}
  }
  async function generate(row:Row){
    setGenerating(row.key);setError("");
    try{
      const {image}=await api<{image:string}>("/api/provider/menu/generate-image",{name:row.name,description:row.description});
      const response=await fetch("data:image/webp;base64,"+image);const blob=await response.blob();const bitmap=await createImageBitmap(blob);
      try{const photo=webp(canvasFor(bitmap,720));if(!photo)throw new Error("Image trop volumineuse.");patch(row.key,{photo,imageGenerated:true});}finally{bitmap.close();}
    }catch(e){setError((e as Error).message);}finally{setGenerating(null);}
  }
  async function save(){
    setError("");
    try{
      const selected=rows.filter(row=>row.selected);
      if(!selected.length)throw new Error("Sélectionnez au moins un article.");
      const products=selected.map(row=>{
        if(!row.name.trim()||!row.category.trim())throw new Error("Chaque article doit avoir un nom et une catégorie.");
        const str=row.price.trim().replace(",",".");
        if(!/^\d+(\.\d{1,3})?$/.test(str)||Number(str)<=0)throw new Error("Vérifiez le prix de "+row.name+".");
        return {name:row.name,category:row.category,description:row.description,cost:Math.round(Number(str)*1000),ingredients:[...new Set(row.ingredients.split("\n").map(s=>s.trim()).filter(Boolean))],harissaDefault:row.harissaDefault,photo:row.photo,imageGenerated:row.imageGenerated};
      });
      if(await send({action:"importProducts",products})){setRows([]);setWarnings([]);setFile(null);}
    }catch(e){setError((e as Error).message);}
  }
  return <section className="rounded-3xl border bg-white p-4 sm:p-6 grid gap-4">
    <div className="flex gap-3 items-center"><div className="grid size-12 place-items-center rounded-xl bg-[#e5f5ed] text-primary"><Sparkles/></div><div><h2 className="text-xl font-extrabold">Importer un menu avec l’IA</h2><p className="text-sm text-muted-foreground">Photo, scan ou PDF jusqu’à 4 pages.</p></div></div>
    <p className="text-sm text-muted-foreground">Le document est envoyé à OpenAI pour extraire les articles, prix restaurant et photos. Vérifiez les résultats avant d’ajouter les produits. Aucun menu n’est publié automatiquement.</p>
    <label className="grid gap-2 font-bold text-sm rounded-xl border-2 border-dashed p-4"><Upload size={20}/> Choisir une photo ou un PDF<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)} className="text-sm"/></label>
    <Button onClick={()=>void analyse()} disabled={!file||loading||busy||!!generating}><Sparkles/>{loading?"Analyse du menu en cours…":"Analyser mon menu"}</Button>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
    {warnings.map((warning,index)=><p key={index} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{warning}</p>)}
    {!!rows.length&&<><h3 className="font-extrabold">{rows.length} article(s) détecté(s), à vérifier</h3>
      {rows.map(row=><article key={row.key} className={"grid gap-3 rounded-2xl border p-3 "+(!row.selected?"opacity-60":"")}>
        <label className="flex gap-2 items-center text-sm font-bold"><input type="checkbox" checked={row.selected} onChange={e=>patch(row.key,{selected:e.target.checked})}/> Importer cet article</label>
        <div className="flex flex-wrap items-center gap-3">{row.photo?<Image unoptimized src={"data:image/webp;base64,"+row.photo} width={92} height={92} alt="Photo proposée" className="size-24 rounded-xl object-cover"/>:<div className="grid size-24 place-items-center rounded-xl bg-muted"><ImageIcon/></div>}
          <div className="grid gap-2"><Button size="sm" variant="outline" disabled={!!generating||busy||!row.name.trim()} onClick={()=>void generate(row)}><Sparkles size={16}/>{generating===row.key?"Génération…":"Générer une illustration"}</Button>{row.photo&&<Button size="sm" variant="outline" onClick={()=>patch(row.key,{photo:null,imageGenerated:false})}>Retirer la photo</Button>}{row.imageGenerated&&<span className="text-xs text-muted-foreground">Illustration IA</span>}</div></div>
        <div className="grid gap-2 sm:grid-cols-2"><label className="grid gap-1 text-sm font-bold">Nom<input className={field} value={row.name} onChange={e=>patch(row.key,{name:e.target.value})}/></label><label className="grid gap-1 text-sm font-bold">Catégorie<input className={field} value={row.category} onChange={e=>patch(row.key,{category:e.target.value})}/></label></div>
        <label className="grid gap-1 text-sm font-bold">Prix restaurant (DT)<input className={field+(!row.price?" border-red-500":"")} value={row.price} inputMode="decimal" placeholder="Prix à vérifier" onChange={e=>patch(row.key,{price:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-bold">Description<textarea className={field} value={row.description} onChange={e=>patch(row.key,{description:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-bold">Ingrédients (un par ligne)<textarea className={field} rows={3} value={row.ingredients} onChange={e=>patch(row.key,{ingredients:e.target.value})}/></label>
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={row.harissaDefault!==null} onChange={e=>patch(row.key,{harissaDefault:e.target.checked?50:null})}/> Harissa réglable</label>
      </article>)}
      <Button disabled={busy||!!generating||!rows.some(r=>r.selected)} onClick={()=>void save()}>{published?"Ajouter au menu en ligne":"Ajouter au menu brouillon"} ({rows.filter(r=>r.selected).length})</Button>
      <p className="text-xs text-muted-foreground">Les suppléments réutilisables peuvent être ajoutés après import. Vérifiez les noms, les prix, les ingrédients et les photos.</p>
    </>}
  </section>;
}
