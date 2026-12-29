import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Wallet, Banknote, Bike } from "lucide-react";
import { NoAccess, PageTitle, Workspace } from "@/components/layouts/workspace";
import { Button } from "@/components/ui/button";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { formatMillimes } from "@/modules/catalog/money";
import { courierDayReport, shiftDay, tunisDate, validReportDay } from "@/modules/orders/earnings";
import { formatDate } from "@/config/site";

export const metadata = { title: "Mes revenus" };
const fullDate = new Intl.DateTimeFormat("fr-TN", { dateStyle: "full", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("fr-TN", { month: "long", year: "numeric", timeZone: "UTC" });
const href = (day: string) => "/livreur/revenus?date=" + day;

function ReportCalendar({ day, today }: { day: string; today: string }) {
  const first = day.slice(0, 7) + "-01";
  const firstDate = new Date(first + "T12:00:00Z");
  const offset = (firstDate.getUTCDay() + 6) % 7;
  const next = new Date(firstDate);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const nextMonth = next.toISOString().slice(0, 10);
  const prev = shiftDay(first, -1).slice(0, 7) + "-01";
  const days = new Date(next.getTime() - 86400000).getUTCDate();
  return <section aria-label="Calendrier des revenus" className="rounded-[24px] border bg-white p-4 sm:p-5">
    <div className="mb-4 flex items-center justify-between gap-2">
      <Button asChild variant="outline" size="icon" className="rounded-full"><Link href={href(prev)} aria-label="Mois précédent"><ChevronLeft /></Link></Button>
      <p className="flex items-center gap-2 font-extrabold capitalize"><CalendarDays size={18} aria-hidden />{monthLabel.format(firstDate)}</p>
      {nextMonth <= today ? <Button asChild variant="outline" size="icon" className="rounded-full"><Link href={href(nextMonth)} aria-label="Mois suivant"><ChevronRight /></Link></Button>
        : <Button variant="outline" size="icon" disabled className="rounded-full" aria-label="Mois suivant"><ChevronRight /></Button>}
    </div>
    <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
      {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((label) => <span key={label} className="pb-1">{label}</span>)}
      {Array.from({ length: offset }, (_, i) => <span key={"empty-" + i} />)}
      {Array.from({ length: days }, (_, i) => {
        const value = shiftDay(first, i);
        const label = fullDate.format(new Date(value + "T12:00:00Z"));
        return value > today ? <span key={value} className="grid min-h-10 place-items-center rounded-xl text-muted-foreground/40">{i + 1}</span>
          : <Link key={value} href={href(value)} aria-label={label} aria-current={value === day ? "date" : undefined}
            className={"grid min-h-10 place-items-center rounded-xl text-sm font-bold " + (value === day ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary " + (value === today ? "ring-1 ring-primary" : ""))}>{i + 1}</Link>;
      })}
    </div>
    <Button asChild variant="outline" className="mt-4 w-full rounded-full"><Link href="/livreur/revenus">Aujourd’hui</Link></Button>
  </section>;
}

function MoneyRow({ label, amount }: { label: string; amount: number }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{formatMillimes(amount)}</dd></div>;
}

export default async function CourierRevenuePage({ searchParams }: { searchParams: Promise<{ date?: string | string[] }> }) {
  const user = await pageUser();
  if (!hasRole(user, "LIVREUR")) return <NoAccess user={user} />;
  const today = tunisDate();
  const day = validReportDay((await searchParams).date, today);
  const { totals, orders } = await courierDayReport(user.id, day);
  return <Workspace user={user}>
    <div className="mx-auto max-w-5xl grid gap-4">
      <PageTitle title="Mes revenus" description="Suivez vos gains et le montant à reverser à JIBGO, jour par jour." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <ReportCalendar day={day} today={today} />
        <section aria-label="Bilan du jour" className="grid gap-3">
          <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold capitalize">{day === today ? "Aujourd’hui" : fullDate.format(new Date(day + "T12:00:00Z"))}</h2><span className="inline-flex gap-1 text-sm font-semibold text-muted-foreground"><Bike size={18} /> {orders.length} livraison{orders.length !== 1 ? "s" : ""}</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[24px] bg-primary p-5 text-primary-foreground"><Wallet aria-hidden /><p className="mt-2 text-sm">Mes gains</p><p className="mt-1 text-3xl font-extrabold tabular-nums">{formatMillimes(totals.income)}</p><p className="mt-2 text-xs">Livraison + 50 % commission</p></div>
            <div className="rounded-[24px] border bg-white p-5"><Banknote aria-hidden className="text-primary" /><p className="mt-2 text-sm">À reverser à JIBGO</p><p className="mt-1 text-3xl font-extrabold tabular-nums">{formatMillimes(totals.due)}</p><p className="mt-2 text-xs text-muted-foreground">Frais de service + reste commission</p></div>
          </div>
          <dl className="grid gap-2 rounded-[24px] border bg-white p-4 text-sm">
            <MoneyRow label="Total encaissé auprès des clients" amount={totals.cash} />
            <MoneyRow label="Coût des achats au commerce" amount={totals.restaurant} />
            <MoneyRow label="Commission totale sur les produits" amount={totals.commission} />
            <MoneyRow label="Ma part de commission" amount={totals.courierCommission} />
            <MoneyRow label="Mes frais de livraison" amount={totals.delivery} />
            <MoneyRow label="Frais de service JIBGO" amount={totals.service} />
          </dl>
          <p className="text-xs text-muted-foreground">Montants calculés à la livraison, heure de Tunis. Les versements déjà effectués ne sont pas déduits.</p>
        </section>
      </div>
      <section aria-label="Livraisons du jour" className="grid gap-3">
        <h2 className="text-xl font-extrabold">Livraisons du jour</h2>
        {!orders.length && <p className="rounded-2xl border bg-white p-5 text-sm text-muted-foreground">Aucune livraison terminée ce jour.</p>}
        {orders.map((order) => <article key={order.id} className="rounded-[24px] border bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><Link href={"/livreur/commandes/" + order.id} className="font-extrabold text-primary hover:underline">{order.storeName}</Link>
              <p className="text-xs text-muted-foreground">{formatDate(order.deliveredAt)} · {order.id.slice(-8)}</p></div>
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-primary">+ {formatMillimes(order.income)}</span>
          </div>
          <dl className="mt-4 grid gap-2 border-t pt-3 text-sm sm:grid-cols-2 sm:gap-x-8">
            <MoneyRow label="Montant encaissé" amount={order.cash} />
            <MoneyRow label={order.costReported ? "Achat au commerce (déclaré)" : "Achat au commerce"} amount={order.restaurant} />
            <MoneyRow label="Commission totale" amount={order.commission} />
            <MoneyRow label="Ma part de commission" amount={order.courierCommission} />
            <MoneyRow label="Frais de livraison" amount={order.delivery} />
            <MoneyRow label="Frais de service" amount={order.service} />
            <MoneyRow label="À reverser à JIBGO" amount={order.due} />
          </dl>
        </article>)}
      </section>
    </div>
  </Workspace>;
}
