import { describe, expect, it } from "vitest";
import { translation } from "@/modules/i18n/dictionaries";
import { localeFromCookieHeader, normalizeLocale } from "@/modules/i18n/locale";
describe("JIBGO languages",()=>{
  it("defaults to Tounsi and rejects unsupported language values",()=>{
    expect(normalizeLocale(undefined)).toBe("tn");
    expect(normalizeLocale("fr")).toBe("fr");
    expect(normalizeLocale("ar")).toBe("tn");
    expect(localeFromCookieHeader("other=value; jibgo_locale=tn")).toBe("tn");
    expect(localeFromCookieHeader("jibgo_locale=__proto__")).toBe("tn");
  });
  it("translates labels, placeholders and errors into English and Tunisian Arabizi",()=>{
    expect(translation("fr")("Nom de famille")).toBe("Nom");
    expect(translation("en")("Utiliser ma position actuelle")).toBe("Use my current location");
    expect(translation("tn")("Qu’est-ce qu’on vous livre aujourd’hui ?")).toBe("Chnowa chahit lyoum?");
    expect(translation("en")("Bonjour {0}.","Amine")).toBe("Hello Amine.");
    expect(translation("tn")("Les bonnes adresses, à votre porte.")).toBe("Chahit 7aja? JIBGO yjibhelek lebeb darek!");
    expect(translation("tn")("Bonjour {0}.","Amine")).toBe("3aslema Amine.");
    expect(translation("en")("Le prix du panier a changé. Vérifiez le nouveau total avant de confirmer.")).toContain("basket");
    expect(translation("en")("__proto__")).toBe("__proto__");
  });
});
