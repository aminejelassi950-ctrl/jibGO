import type { Translation } from "@/modules/i18n/dictionaries";
import { getT } from "@/modules/i18n/server";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/config/site";
import { approvalLabels, roleLabels, statusLabels } from "@/modules/users/labels";
import type { UserDto } from "@/modules/users/dto";
import type { listAudit } from "./service";
import type { UserFilters } from "./schema";
import { selectClass } from "@/components/shared/form";
import { Field } from "@/components/shared/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Audit = Awaited<ReturnType<typeof listAudit>>["items"][number];

export async function Status({ status }: { status: UserDto["status"] }) {
  const t=await getT();
  const colors = { ACTIVE: "bg-[#e5f5ed] text-[#005b47]", SUSPENDED: "bg-[#fff0cc] text-[#694700]", DISABLED: "bg-muted text-muted-foreground" };
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-bold", colors[status])}>{t(statusLabels[status])}</span>;
}

const actions = {
  ADMIN_BOOTSTRAPPED: "Administrateur créé",
  ACCOUNT_STATUS_CHANGED: "Statut du compte modifié",
  ROLE_APPLIED: "Candidature déposée",
  ROLE_APPROVAL_CHANGED: "Décision sur un rôle",
};

function selectOptions(labels: Record<string, string>, t: Translation) {
  return Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>);
}

async function FilterSelect({ name, label, value, labels }: { name: string; label: string; value?: string; labels: Record<string, string> }) {
  const t=await getT();
  return <label className="grid gap-1.5 text-sm font-bold">
    {label}
    <select className={`${selectClass} font-normal`} name={name} defaultValue={value ?? ""}>
      <option value="">{t("Tous")}</option>{selectOptions(labels,t)}
    </select>
  </label>;
}

export async function UsersFilter({ filters }: { filters: UserFilters }) {
  const t=await getT();
  return <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-4 md:p-5">
    <div className="min-w-52 flex-1">
      <Field id="q" label={t("Rechercher")} name="q" defaultValue={filters.q} placeholder={t("Nom, e-mail ou téléphone")} />
    </div>
    <FilterSelect name="role" label={t("Rôle")} value={filters.role} labels={roleLabels} />
    <FilterSelect name="status" label={t("Compte")} value={filters.status} labels={statusLabels} />
    <FilterSelect name="approval" label={t("Approbation")} value={filters.approval} labels={approvalLabels} />
    <Input type="hidden" name="size" value={filters.size} />
    <Button type="submit" className="min-h-11 rounded-full px-5">{t("Rechercher")}</Button>
    <Button asChild variant="ghost" className="min-h-11 rounded-full"><Link href="/admin/users">{t("Réinitialiser")}</Link></Button>
  </form>;
}

export async function Pagination({ page, size, total, path, query }: { page: number; size: number; total: number; path: string; query?: Record<string, string | undefined> }) {
  const t=await getT();
  const last = Math.max(1, Math.ceil(total / size));
  const link = (index: number) => {
    const params = new URLSearchParams({ page: String(index), size: String(size) });
    Object.entries(query ?? {}).forEach(([key, value]) => { if (value) params.set(key, value); });
    return `${path}?${params}`;
  };
  return <nav aria-label={t("Pagination")} className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
    <span className="font-semibold text-muted-foreground">{total}{" "}{t("résultat")}{total > 1 ? "s" : ""}{" "}{t("· page")}{" "}{page}{" "}{t("sur")}{" "}{last}</span>
    <div className="flex gap-2">
      {page > 1 && <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href={link(Math.min(last, page - 1))}><ArrowLeft aria-hidden />{" "}{t("Précédente")}</Link></Button>}
      {page < last && <Button variant="outline" asChild className="min-h-11 rounded-full"><Link href={link(page + 1)}>{t("Suivante")}{" "}<ArrowRight aria-hidden /></Link></Button>}
    </div>
  </nav>;
}

export const tableHeading = "px-4 py-3.5 text-left text-xs font-extrabold uppercase tracking-wide text-muted-foreground";
export const tableCell = "px-4 py-3.5 align-top";

export async function UsersTable({ users }: { users: UserDto[] }) {
  const t=await getT();
  if (!users.length) return <p className="rounded-2xl border bg-white p-6 text-muted-foreground">{t("Aucun compte ne correspond à cette recherche.")}</p>;
  return <div className="overflow-x-auto rounded-2xl border bg-white">
    <table className="w-full min-w-[660px] text-sm">
      <caption className="sr-only">{t("Comptes JIBGO")}</caption>
      <thead className="bg-muted">
        <tr>{[t("Utilisateur"), t("Téléphone"), t("Rôles"), t("Compte"), t("Inscription")].map((name) => <th key={name} scope="col" className={tableHeading}>{name}</th>)}</tr>
      </thead>
      <tbody>{users.map((user) => <tr key={user.id} className="border-t hover:bg-[#fafcfb]">
        <td className={tableCell}>
          <Link href={`/admin/users/${user.id}`} className="inline-flex min-h-8 items-center font-extrabold text-primary hover:underline">
            {[user.firstName, user.lastName].filter(Boolean).join(" ") || t("Profil à compléter")}
          </Link>
          <p className="text-muted-foreground">{user.email}</p>
        </td>
        <td className={tableCell}>{user.phone || "—"}</td>
        <td className={tableCell}>{user.roles.length ? user.roles.map(({ role, approval }) => <div key={role}>{t(roleLabels[role])} · {t(approvalLabels[approval])}</div>) : "—"}</td>
        <td className={tableCell}><Status status={user.status} /></td>
        <td className={`${tableCell} whitespace-nowrap`}>{formatDate(new Date(user.createdAt),t.locale)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function auditDetails(changes: Audit["changes"], t: Translation) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return "—";
  const display = (value: unknown) => {
    if (typeof value !== "string") return null;
    const labels = { ...roleLabels, ...approvalLabels, ...statusLabels };
    const label=labels[value as keyof typeof labels];return label?t(label):null;
  };
  const role = display(changes.role);
  const from = display(changes.from);
  const to = display(changes.to);
  return [role, from && to ? `${from} → ${to}` : to].filter(Boolean).join(" · ") || "—";
}

export async function AuditTable({ items }: { items: Audit[] }) {
  const t=await getT();
  if (!items.length) return <p className="rounded-2xl border bg-white p-6 text-muted-foreground">{t("Aucune activité à afficher.")}</p>;
  return <div className="overflow-x-auto rounded-2xl border bg-white">
    <table className="w-full min-w-[620px] text-sm">
      <caption className="sr-only">{t("Historique administratif")}</caption>
      <thead className="bg-muted"><tr>{[t("Date"), t("Événement"), t("Auteur"), t("Compte concerné"), t("Détail")].map((name) =>
        <th key={name} scope="col" className={tableHeading}>{name}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr key={item.id} className="border-t">
        <td className={`${tableCell} whitespace-nowrap`}>{formatDate(new Date(item.createdAt),t.locale)}</td>
        <td className={`${tableCell} font-bold`}>{t(actions[item.action])}</td>
        <td className={tableCell}>{[item.actor?.firstName, item.actor?.lastName].filter(Boolean).join(" ") || "—"}</td>
        <td className={tableCell}>{item.target ? <Link className="font-bold text-primary hover:underline" href={`/admin/users/${item.target.id}`}>
          {[item.target.firstName, item.target.lastName].filter(Boolean).join(" ") || t("Profil à compléter")}
        </Link> : "—"}</td>
        <td className={tableCell}>{auditDetails(item.changes,t)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
