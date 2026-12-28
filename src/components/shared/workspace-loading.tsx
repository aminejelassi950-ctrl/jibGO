import { Skeleton } from "@/components/ui/skeleton";

export function WorkspaceLoading() {
  return <div role="status" className="grid gap-3">
    <span className="sr-only">Chargement…</span>
    <Skeleton className="h-12 w-full rounded-2xl bg-muted" />
    <div className="grid gap-4 md:grid-cols-3">
      {[1, 2, 3].map((item) => <Skeleton key={item} className="h-36 rounded-3xl bg-muted" />)}
    </div>
  </div>;
}
