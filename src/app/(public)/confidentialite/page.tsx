import { getT } from "@/modules/i18n/server";
export async function generateMetadata() { const t=await getT(); return { title: t("Confidentialité") }; }

export default async function Confidentialite() {
  const t=await getT();
  return <main id="contenu" className="mx-auto min-h-[55vh] max-w-3xl px-5 py-14">
    <h1 className="text-4xl font-extrabold tracking-tight">{t("Confidentialité")}</h1>
    <div className="mt-7 space-y-4 text-lg leading-relaxed text-muted-foreground">
      <p>{t("JIBGO utilise votre nom, votre adresse e-mail, votre téléphone et les informations de votre candidature pour gérer votre compte et vérifier les demandes professionnelles.")}</p>
      <p>{t("La connexion avec Google transmet les informations nécessaires à l’identification de votre compte. Vous pouvez modifier les coordonnées de votre profil dans votre espace.")}</p>
      <p>{t("La localisation est facultative. Le navigateur demande votre autorisation si vous choisissez la position de votre appareil. Vous pouvez enregistrer, modifier ou supprimer ce point depuis votre compte. La carte interactive est fournie par Google Maps.")}</p>
      <p>{t("Pour une livraison, le numéro de téléphone et le point confirmé sont enregistrés avec la commande. Le livreur qui accepte la commande peut consulter ces informations pour la livrer. La carte de livraison utilise Google Maps ou OpenStreetMap selon la configuration.")}</p>
    </div>
  </main>;
}
