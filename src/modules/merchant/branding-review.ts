import { createHash,createHmac,timingSafeEqual } from "node:crypto";
import { getEnv } from "@/config/env";
import { AppError } from "@/lib/errors";
import type { BrandingInput } from "./branding-schema";

const hash=(s:string)=>createHash("sha256").update(s).digest("base64url");
const sign=(payload:string,secret=getEnv().AUTH_SECRET)=>createHmac("sha256",secret).update("merchant-brand-review:"+payload).digest("base64url");
const fingerprint=(input:BrandingInput)=>hash(JSON.stringify([input.name.trim(),hash(input.logo),hash(input.cover)]));
export function brandBytes(value:string){
  const bytes=Buffer.from(value,"base64");
  if(bytes.length<20||bytes.length>315000||bytes.toString("ascii",0,4)!=="RIFF"||bytes.toString("ascii",8,12)!=="WEBP")
    throw new AppError(400,"VALIDATION","Photo WebP invalide ou trop volumineuse.");
  return bytes;
}
export function issueBrandReview(userId:string,input:BrandingInput,improved:string,secret?:string){
  const payload=Buffer.from(JSON.stringify({userId,images:fingerprint(input),descriptions:[hash(input.description.trim()),hash(improved.trim())],expires:Date.now()+30*60_000})).toString("base64url");
  return payload+"."+sign(payload,secret);
}
export function verifyBrandReview(userId:string,input:BrandingInput,token:string){
  try{
    const [payload,signature,extra]=token.split(".");
    if(!payload||!signature||extra)throw Error();
    const a=Buffer.from(signature,"base64url"),b=Buffer.from(sign(payload),"base64url");
    if(a.length!==b.length||!timingSafeEqual(a,b))throw Error();
    const claims=JSON.parse(Buffer.from(payload,"base64url").toString());
    if(claims.userId!==userId||typeof claims.expires!=="number"||claims.expires<Date.now()||claims.images!==fingerprint(input)||!Array.isArray(claims.descriptions)||!claims.descriptions.includes(hash(input.description.trim())))throw Error();
  }catch{throw new AppError(400,"VALIDATION","Vérifiez votre présentation avec l’IA avant de l’enregistrer.");}
}
