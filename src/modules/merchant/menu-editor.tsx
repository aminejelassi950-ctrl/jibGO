"use client";
import { useT } from "@/modules/i18n/client";


import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUp, Camera, Layers, Plus, Settings, Utensils, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import { formatMillimes } from "@/modules/catalog/money";
import type { MerchantMenu } from "./service";
import type { MenuCommand, MenuSupplement } from "./schema";
import { BrandingEditor } from "./branding-editor";
import { AiImport } from "./ai-import";
import { LocationPicker, useLocationPicker, type MapConfiguration } from "@/modules/location/picker";

const field = "w-full rounded-xl border bg-white px-3 py-2.5 text-sm";
const panel = "rounded-3xl border bg-white p-4 sm:p-6";
const heading = "text-xl font-extrabold tracking-tight";
const dt = (value: number | null) => value === null ? "" : (value / 1000).toFixed(3);
function millimes(value: FormDataEntryValue | null) {
  const str = String(value ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(str)) throw new Error("Entrez un prix valide en DT, avec 3 décimales maximum.");
  return Math.round(Number(str) * 1000);
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-bold">{label}{children}</label>;
}
type Options = { ingredients: string[]; harissaDefault: number | null; supplements: MenuSupplement[] };
type Product = MerchantMenu["products"][number];
type Template = MerchantMenu["optionTemplates"][number];
type Send = (command: MenuCommand) => Promise<boolean>;

function OptionsEditor({ options, setOptions, templates }: { options: Options; setOptions: (options: Options) => void; templates?: Template[] }) {
  const t=useT();
  const [ingredientsText,setText] = useState(options.ingredients.join("\n"));
  const [templateId,setTemplateId] = useState("");
  const [supplement, setSupplement] = useState("");
  const [price,setPrice] = useState("");
  const [error,setError] = useState("");
  function copyTemplate() {
    const t = templates?.find(t=>t.id===templateId);
    if (!t) return;
    const ingredients = [...new Set([...options.ingredients, ...t.ingredients])];
    setText(ingredients.join("\n"));
    setOptions({ ingredients, harissaDefault: t.harissaDefault ?? options.harissaDefault, supplements: [...new Map([...options.supplements,...t.supplements].map(s=>[s.slug,s])).values()] });
  }
  function addSupplement() {
    try {
      const value = millimes(price);
      if (!supplement.trim() || value < 1) throw new Error(t("Renseignez le nom et le prix du supplément."));
      if (options.supplements.length >= 30) throw new Error(t("Maximum 30 suppléments."));
      setOptions({...options,supplements:[...options.supplements,{name:supplement.trim(), slug:"option-"+crypto.randomUUID(), storePriceMillimes:value}]});
      setSupplement(""); setPrice(""); setError("");
    } catch(e) { setError((e as Error).message); }
  }
  return <div className="grid gap-4 rounded-2xl border bg-[#f8faf8] p-4">
    {templates?.length ? <div className="flex flex-wrap items-end gap-2"><div className="flex-1 min-w-40"><Field label={t("Copier un modèle d’options")}><select className={field} value={templateId} onChange={e=>setTemplateId(e.target.value)}><option value="">{t("Choisir un modèle")}</option>{templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></Field></div><Button type="button" variant="outline" disabled={!templateId} onClick={copyTemplate}>{t("Appliquer")}</Button></div> : null}
    <Field label={t("Sauces et ingrédients amovibles (un par ligne)")}><textarea className={field} rows={4} value={ingredientsText} placeholder={"Mayonnaise\nSalade méchouia\nOlives"} onChange={e=>{setText(e.target.value);setOptions({...options,ingredients:[...new Set(e.target.value.split("\n").map(s=>s.trim()).filter(Boolean))]});}} /></Field>
    <p className="text-xs text-muted-foreground">{t("Ces ingrédients sont inclus par défaut. Le client peut les retirer gratuitement.")}</p>
    <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={options.harissaDefault!==null} onChange={e=>setOptions({...options,harissaDefault:e.target.checked?50:null})}/>{" "}{t("Harissa réglable")}</label>
    {options.harissaDefault!==null&&<Field label={t("Intensité par défaut : {0}%", options.harissaDefault)}><input type="range" min={0} max={100} value={options.harissaDefault} onChange={e=>setOptions({...options,harissaDefault:Number(e.target.value)})}/></Field>}
    <h4 className="font-bold">{t("Suppléments payants")}</h4>
    {options.supplements.map((s,i)=><div key={s.slug} className="grid gap-2 sm:grid-cols-[1fr_100px_auto]"><input aria-label={t("Nom du supplément")} className={field} value={s.name} onChange={e=>setOptions({...options,supplements:options.supplements.map((x,j)=>j===i?{...x,name:e.target.value}:x)})}/><input aria-label={t("Prix du supplément (DT)")} type="number" step="0.001" min={0.001} max={9900} className={field} value={s.storePriceMillimes/1000} onChange={e=>setOptions({...options,supplements:options.supplements.map((x,j)=>j===i?{...x,storePriceMillimes:Math.round(Number(e.target.value)*1000)}:x)})}/><Button type="button" variant="outline" onClick={()=>setOptions({...options,supplements:options.supplements.filter((_,j)=>j!==i)})}>{t("Retirer")}</Button></div>)}
    {options.supplements.length>0&&<p className="text-xs text-muted-foreground">{t("Prix restaurant des suppléments en DT.")}</p>}
    <div className="grid gap-2 sm:grid-cols-[1fr_110px_auto]"><input className={field} aria-label={t("Nouveau supplément")} placeholder={t("Fromage")} value={supplement} onChange={e=>setSupplement(e.target.value)}/><input className={field} aria-label={t("Prix du nouveau supplément en DT")} inputMode="decimal" placeholder="2.000 DT" value={price} onChange={e=>setPrice(e.target.value)}/><Button type="button" variant="outline" onClick={addSupplement}><Plus size={16}/>{" "}{t("Ajouter")}</Button></div>
    {error&&<p role="alert" className="text-sm text-red-700">{t(error)}</p>}
  </div>;
}
function optionsOf(item?: Product|Template): Options {
  return {ingredients:item?.ingredients??[],harissaDefault:item?.harissaDefault??null,supplements:item?.supplements.filter(s=>s.storePriceMillimes!==null).map(s=>({...s,storePriceMillimes:s.storePriceMillimes!}))??[]};
}
async function compressPhoto(file: File) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024) throw new Error("Choisissez une image JPG, PNG ou WebP de moins de 10 Mo.");
  const image=await createImageBitmap(file);
  try {
    const canvas=document.createElement("canvas");const scale=Math.min(1,720/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Image non prise en charge.");
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    for (const quality of [.82,.65,.45,.25]) {
      const data=canvas.toDataURL("image/webp",quality);
      if(data.startsWith("data:image/webp;base64,")&&data.length<160000)return data.split(",")[1];
    }
    throw new Error("Cette image est trop volumineuse.");
  } finally { image.close(); }
}
function ProductEditor({ product, categoryId, menu, send, close, busy }: { product?: Product; categoryId: string; menu: MerchantMenu; send: Send; close: ()=>void; busy: boolean }) {
  const t=useT();
  const [opts,setOpts]=useState(optionsOf(product));
  const [photo,setPhoto]=useState<string|null|undefined>();
  const [uploading,setUploading]=useState(false);
  const [error,setError]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");
    try{
      const f=new FormData(e.currentTarget);
      if(await send({action:"saveProduct",id:product?.id,name:String(f.get("name")),categoryId:String(f.get("category")),description:String(f.get("description")),cost:millimes(f.get("price")),available:f.get("available")==="on",photo,...opts}))close();
    }catch(e){setError((e as Error).message);}
  }
  return <form onSubmit={submit} className="grid gap-4 rounded-2xl border-2 border-primary/25 bg-white p-4">
    <h3 className="text-lg font-extrabold">{product?t("Modifier le produit"):t("Nouveau produit")}</h3>
    <div className="grid gap-3 sm:grid-cols-2"><Field label={t("Nom")}><input name="name" required maxLength={120} defaultValue={product?.name} className={field}/></Field><Field label={t("Catégorie")}><select required name="category" defaultValue={categoryId} className={field}>{menu.menuCategories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></Field></div>
    <Field label={t("Votre prix en DT")}><input name="price" required inputMode="decimal" placeholder="8.500" defaultValue={dt(product?.storePriceMillimes??null)} className={field}/></Field>
    <Field label={t("Description")}><textarea name="description" rows={2} maxLength={1000} defaultValue={product?.description??""} className={field}/></Field>
    <div className="flex flex-wrap items-center gap-3">{(photo===undefined?product?.image:photo?"data:image/webp;base64,"+photo:null)&&<Image unoptimized src={(photo===undefined?product?.image:"data:image/webp;base64,"+photo)!} alt={t("Photo du produit")} width={90} height={90} className="size-24 rounded-xl object-cover"/>}
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm font-bold"><ImagePlus size={18}/>{" "}{t("Photo du produit")}{" "}<input type="file" accept="image/jpeg,image/png,image/webp" className="max-w-40 text-xs" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setUploading(true);try{setPhoto(await compressPhoto(file));setError("");}catch(e){setError((e as Error).message);}finally{setUploading(false);}}}/></label>
      <Button type="button" variant="ghost" onClick={()=>setPhoto(null)}>{t("Supprimer la photo")}</Button>
    </div>
    <OptionsEditor options={opts} setOptions={setOpts} templates={menu.optionTemplates}/>
    <label className="flex gap-2 text-sm font-bold"><input type="checkbox" name="available" defaultChecked={product?.available??true}/>{" "}{t("Disponible à la vente")}</label>
    {error&&<p role="alert" className="text-red-700">{t(error)}</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={busy||uploading}>{busy?t("Enregistrement…"):t("Enregistrer le produit")}</Button><Button type="button" variant="outline" onClick={close}>{t("Annuler")}</Button></div>
  </form>;
}
function TemplateEditor({ template, send, close, busy }: {template?:Template;send:Send;close:()=>void;busy:boolean}){
  const t=useT();
  const [opts,setOpts]=useState(optionsOf(template));
  return <form className="grid gap-3" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(await send({action:"saveTemplate",id:template?.id,name:String(f.get("name")),...opts}))close();}}>
    <Field label={t("Nom du modèle")}><input className={field} name="name" defaultValue={template?.name} placeholder={t("Sauces pour sandwichs")} maxLength={120} required/></Field>
    <OptionsEditor options={opts} setOptions={setOpts}/>
    <div className="flex gap-2"><Button disabled={busy}>{t("Enregistrer le modèle")}</Button><Button type="button" variant="outline" onClick={close}>{t("Annuler")}</Button></div>
  </form>;
}

function RestaurantSettings({menu,maps,send,busy,approved}:{menu:MerchantMenu;maps:MapConfiguration|null;send:Send;busy:boolean;approved:boolean}){
  const t=useT();
  const picker=useLocationPicker(menu.latitude!==null&&menu.longitude!==null?{lat:menu.latitude,lng:menu.longitude}:null);
  return <section className={panel}>
    <h2 className={heading}>{t("Informations et publication")}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t("Le téléphone et les coordonnées de retrait sont réservés à la livraison. Les clients voient votre menu et les prix de vente calculés par JIBGO.")}</p>
    <form className="mt-4 grid gap-3" onSubmit={e=>{
      e.preventDefault();
      if(!picker.point||picker.locating||busy)return;
      const f=new FormData(e.currentTarget);
      void send({action:"settings",name:String(f.get("name")),description:String(f.get("description")),phone:String(f.get("phone")),address:String(f.get("address")),latitude:picker.point.lat,longitude:picker.point.lng,published:f.get("published")==="on"});
    }}>
      <Field label={t("Nom")}><input className={field} name="name" defaultValue={menu.name} required maxLength={120}/></Field>
      <Field label={t("Description")}><textarea className={field} name="description" defaultValue={menu.description??""} maxLength={1000}/></Field>
      <Field label={t("Téléphone (ex. +21612345678)")}><input className={field} name="phone" defaultValue={menu.phone??""} required type="tel"/></Field>
      <Field label={t("Adresse de retrait")}><input className={field} name="address" defaultValue={menu.address??""} required maxLength={300}/></Field>
      <div className="grid gap-3 rounded-2xl border p-3 sm:p-4">
        <h3 className="font-extrabold">{t("Localisation du restaurant")}</h3>
        <p className="text-sm text-muted-foreground">{t("Placez le repère sur l’entrée où les livreurs récupèrent les commandes, ou utilisez votre position actuelle.")}</p>
        <LocationPicker picker={picker} maps={maps} useCommunityMap/>
        <p className="text-sm text-muted-foreground">{picker.point?t("Point de retrait sélectionné. Enregistrez pour confirmer."):t("Sélectionnez un point de retrait avant d’enregistrer.")}</p>
      </div>
      <label className="flex items-center gap-2 font-bold"><input type="checkbox" name="published" defaultChecked={menu.published} disabled={!approved}/>{" "}{t("Publier le menu pour les clients")}</label>
      <Button disabled={busy||picker.locating||!picker.point}>{t("Enregistrer")}</Button>
    </form>
  </section>;
}

export function MenuEditor({ initial, businessName, maps,approved }: { initial: MerchantMenu | null; businessName: string; maps: MapConfiguration | null;approved:boolean }){
  const t=useT();
  const [menu,setMenu]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [tab,setTab]=useState<"menu"|"options"|"settings"|"import"|"branding">("import");
  const [editor,setEditor]=useState<{categoryId:string;product?:Product}>();
  const [template,setTemplate]=useState<Template|undefined>();
  const [editingTemplate,setEditingTemplate]=useState(false);
  async function send(command:MenuCommand){
    setBusy(true);setError("");setMessage("");
    try{setMenu(await api<MerchantMenu>("/api/provider/menu",command));setMessage(t("Modifications enregistrées."));return true;}
    catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}
  }
  if(!menu||menu.brandingRequired)return <div className="grid gap-4">
    {!approved&&<p className="rounded-xl border bg-amber-50 p-3 text-sm">{t("Votre demande restaurant est en cours de validation. Vous pouvez préparer votre menu en brouillon.")}</p>}
    <BrandingEditor initial={menu} businessName={businessName} busy={busy} send={send} onboarding onComplete={()=>setTab("import")}/>
    {error&&<p role="alert" className="text-red-700">{t(error)}</p>}
  </div>;
  return <div className="grid gap-4">
    <section className="flex flex-wrap justify-between gap-3 rounded-3xl bg-primary p-5 text-primary-foreground">
      <div><p className="text-xs font-semibold uppercase tracking-widest opacity-80">{t("Mon établissement")}</p><h2 className="text-2xl font-extrabold">{menu.name}</h2><p className="mt-1 text-sm">{menu.published?t("En ligne"):t("Brouillon · invisible aux clients")}</p></div>
      <div className="flex items-center gap-6"><div><p className="text-2xl font-extrabold">{menu.menuCategories.length}</p><p className="text-xs">{t("Catégories")}</p></div><div><p className="text-2xl font-extrabold">{menu.products.length}</p><p className="text-xs">{t("Produits")}</p></div></div>
    </section>
    {!approved&&<p className="rounded-xl border bg-amber-50 p-3 text-sm">{t("Votre demande restaurant est en cours de validation. Vous pouvez préparer votre menu en brouillon.")}</p>}
    <nav className="flex flex-wrap gap-2" aria-label={t("Gestion du restaurant")}>
      {([{id:"import",label:t("Importer avec IA"),icon:Camera},{id:"menu",label:t("Menu"),icon:Utensils},{id:"options",label:t("Sauces & suppléments"),icon:Layers},{id:"branding",label:t("Présentation du restaurant"),icon:Camera},{id:"settings",label:t("Établissement"),icon:Settings}] as const).map(({id,label,icon:Icon})=><Button key={id} type="button" aria-pressed={tab===id} variant={tab===id?"default":"outline"} onClick={()=>{setTab(id);setEditor(undefined);}}><Icon size={17}/>{label}</Button>)}
      {menu.published&&<Button asChild variant="outline"><Link href={"/commerces/"+menu.slug}>{t("Voir le menu public")}</Link></Button>}
    </nav>
    {error&&<p className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">{t(error)}</p>}
    {message&&<p role="status" className="rounded-xl bg-[#e5f5ed] p-3 text-sm text-primary">{message}</p>}
    {tab==="menu"&&<>
      <section className={panel}><h2 className={heading}>{t("Catégories")}</h2><form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;if(await send({action:"saveCategory",name:String(new FormData(form).get("name"))}))form.reset();}}>
        <div className="flex-1 min-w-40"><Field label={t("Nouvelle catégorie")}><input name="name" required maxLength={80} className={field} placeholder={t("Sandwichs, pizzas, boissons…")}/></Field></div><Button disabled={busy}><Plus/>{" "}{t("Ajouter")}</Button></form></section>
      {menu.menuCategories.map((category,index)=>{const products=menu.products.filter(p=>p.category===category.name);return <section key={category.id} className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className={heading}>{category.name} <span className="text-sm font-normal text-muted-foreground">({products.length})</span></h2>
          <div className="flex gap-2"><Button type="button" size="icon" variant="outline" aria-label={t("Monter la catégorie")} disabled={busy||index===0} onClick={()=>void send({action:"moveCategory",id:category.id,direction:"up"})}><ArrowUp/></Button><Button type="button" size="icon" variant="outline" aria-label={t("Descendre la catégorie")} disabled={busy||index===menu.menuCategories.length-1} onClick={()=>void send({action:"moveCategory",id:category.id,direction:"down"})}><ArrowDown/></Button><Button type="button" disabled={busy} onClick={()=>setEditor({categoryId:category.id})}><Plus/>{" "}{t("Produit")}</Button></div></div>
        <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-muted-foreground">{t("Modifier la catégorie / appliquer un modèle")}</summary><form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void send({action:"saveCategory",id:category.id,name:String(new FormData(e.currentTarget).get("name"))});}}><div className="flex-1"><Field label={t("Nom de catégorie")}><input key={category.name} name="name" defaultValue={category.name} required maxLength={80} className={field}/></Field></div><Button disabled={busy} variant="outline">{t("Renommer")}</Button></form>
          {!!menu.optionTemplates.length&&<form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void send({action:"applyTemplate",categoryId:category.id,templateId:String(new FormData(e.currentTarget).get("template"))});}}><div className="flex-1"><Field label={t("Ajouter les options à tous les produits")}><select name="template" required className={field}>{menu.optionTemplates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></Field></div><Button variant="outline" disabled={busy||!products.length}>{t("Appliquer à la catégorie")}</Button></form>}</details>
        <div className="mt-4 divide-y">{products.map(p=><div key={p.id} className="flex flex-wrap items-center gap-3 py-3"><div className="size-14 shrink-0 rounded-xl bg-muted grid place-items-center overflow-hidden">{p.image?<Image unoptimized src={p.image} alt="" width={56} height={56} className="size-14 object-cover"/>:<Camera size={22} className="text-muted-foreground"/>}</div><div className="min-w-32 flex-1"><p className="font-bold">{p.name}</p><p className="text-sm text-muted-foreground">{p.storePriceMillimes===null?t("Prix à renseigner"):formatMillimes(p.storePriceMillimes)} · {p.available?t("Disponible"):t("Indisponible")}</p></div>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void send({action:"availability",id:p.id,available:!p.available})}>{p.available?t("Épuisé"):t("Disponible")}</Button><Button variant="outline" size="sm" type="button" onClick={()=>setEditor({categoryId:category.id,product:p})}>{t("Modifier")}</Button></div>)}</div>
        {!products.length&&<p className="my-3 text-sm text-muted-foreground">{t("Aucun produit. Ajoutez votre premier article.")}</p>}
        {editor?.categoryId===category.id&&<ProductEditor key={editor.product?.id??category.id} product={editor.product} categoryId={category.id} menu={menu} send={send} close={()=>setEditor(undefined)} busy={busy}/>}
      </section>;})}
    </>}
    {tab==="import"&&<AiImport send={send} published={menu.published} busy={busy}/>}
    {tab==="options"&&<section className={panel}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className={heading}>{t("Modèles réutilisables")}</h2><Button type="button" onClick={()=>{setTemplate(undefined);setEditingTemplate(true);}}><Plus/>{" "}{t("Nouveau modèle")}</Button></div><p className="mt-2 text-sm text-muted-foreground">{t("Créez les sauces, ingrédients et suppléments une fois, puis copiez-les dans un produit ou toute une catégorie. Vous pouvez ensuite personnaliser chaque article.")}</p>
      <div className="my-4 grid gap-2">{menu.optionTemplates.map(template=><div key={template.id} className="rounded-xl border p-3 flex flex-wrap justify-between items-center gap-2"><div><p className="font-bold">{template.name}</p><p className="text-xs text-muted-foreground">{template.ingredients.length}{" "}{t("ingrédients ·")}{" "}{template.supplements.length}{" "}{t("suppléments")}</p></div><Button type="button" size="sm" variant="outline" onClick={()=>{setTemplate(template);setEditingTemplate(true);}}>{t("Modifier")}</Button></div>)}</div>
      {editingTemplate&&<TemplateEditor key={template?.id??"new"} template={template} send={send} close={()=>setEditingTemplate(false)} busy={busy}/>}</section>}
    {tab==="branding"&&<BrandingEditor initial={menu} businessName={businessName} busy={busy} send={send} onboarding={false} onComplete={()=>setTab("import")}/>}
    {tab==="settings"&&<RestaurantSettings menu={menu} maps={maps} send={send} busy={busy} approved={approved}/>}
  </div>;
}
