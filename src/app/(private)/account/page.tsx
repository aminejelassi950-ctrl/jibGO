import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getLocation } from "@/modules/location/service";
import { PageTitle, Workspace } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { ProfileEditor, RoleApplication } from "@/modules/users/account-form";

export const metadata = { title: "Mon compte" };

export default async function Account() {
  const user = await pageUser();
  const location = await getLocation(user.id);
  return <Workspace user={user}>
    <PageTitle title="Mon compte" description="Gérez vos coordonnées et suivez vos candidatures." />
    <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_.85fr]">
      <div className="grid gap-5">
        <section className="rounded-[24px] border bg-white p-5 md:p-7">
          <h2 className="mb-5 text-xl font-extrabold">Mes coordonnées</h2>
          <ProfileEditor user={user} />
        </section>
        <section className="rounded-[24px] border bg-white p-5 md:p-7">
          <h2 className="text-xl font-extrabold">Ma localisation</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {location ? "Un point est enregistré sur votre compte." : "Choisissez un point sur la carte ou utilisez votre position actuelle."}
          </p>
          <Button asChild variant="outline" className="mt-4 min-h-11 rounded-full">
            {/* A document navigation activates browser geolocation permission for the picker. */}
            <a href="/account/location"><MapPin aria-hidden /> {location ? "Modifier ma localisation" : "Choisir ma localisation"}</a>
          </Button>
        </section>
      </div>
      <section className="rounded-[24px] border bg-white p-5 md:p-7">
        <h2 className="mb-5 text-xl font-extrabold">Mes rôles</h2>
        <RoleApplication user={user} />
      </section>
    </div>
  </Workspace>;
}
