import { LocalizedText } from "@/modules/i18n/client";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const inputClass = "h-11 w-full rounded-[12px] border-input bg-white text-base shadow-none";
export const selectClass = "h-11 w-full rounded-[12px] border border-input bg-white px-3 text-base";

export function Field({ id, label, error, className, ...props }: ComponentProps<typeof Input> & { id: string; label: string; error?: string }) {
  return <div className="grid gap-1.5">
    <Label htmlFor={id} className="font-bold">{label}</Label>
    <Input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-erreur` : undefined}
      className={cn(inputClass, className)} {...props} />
    {error && <p id={`${id}-erreur`} className="text-sm text-destructive"><LocalizedText value={error}/></p>}
  </div>;
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="rounded-xl border border-[#efcbd0] bg-[#fff4f5] px-4 py-3 text-sm text-destructive"><LocalizedText value={message}/></p>;
}

export function Submit({ busy, disabled, children, className }: { busy: boolean; disabled?: boolean; children: ReactNode; className?: string }) {
  return <Button type="submit" disabled={busy || disabled} className={cn("min-h-11 rounded-full px-5 font-bold", className)}>
    {busy && <LoaderCircle className="animate-spin" aria-hidden />}{children}
  </Button>;
}

export function FormTitle({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mb-6">
    <h1 className="text-[2.15rem] leading-tight font-extrabold tracking-[-.06em] lg:text-[2.75rem]">{title}</h1>
    <p className="mt-2 leading-relaxed text-muted-foreground">{children}</p>
  </div>;
}
