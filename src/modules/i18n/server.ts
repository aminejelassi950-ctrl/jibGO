import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { localeCookie, normalizeLocale } from "./locale";
import { translation } from "./dictionaries";

export const getLocale = cache(async () => normalizeLocale((await cookies()).get(localeCookie)?.value));
export async function getT(){return translation(await getLocale());}
