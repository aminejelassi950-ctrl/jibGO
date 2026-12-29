import { getT } from "@/modules/i18n/server";
export async function generateMetadata() { const t=await getT(); return { title: t("Conditions d’utilisation") }; }

export default async function Conditions() {
  const t=await getT();
  return <main id="contenu" className="mx-auto min-h-[55vh] max-w-3xl px-5 py-14">
    <h1 className="text-4xl font-extrabold tracking-tight">{t("Conditions d’utilisation")}</h1>
    <div className="mt-7 space-y-4 text-lg leading-relaxed text-muted-foreground">
      <p>{t("L’espace JIBGO permet de créer un compte et de déposer une demande de rôle professionnel avant le lancement du service à La Marsa.")}</p>
      <p>{t("Utilisez des informations à jour et gardez vos identifiants confidentiels. Les demandes des restaurants et des livreurs sont examinées avant l’activation des permissions.")}</p>
    </div>
  </main>;
}
