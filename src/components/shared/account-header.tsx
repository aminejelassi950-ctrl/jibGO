"use client";
import { useT } from "@/modules/i18n/client";


import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ClipboardList, ShoppingBag, UserRound } from "lucide-react";
import { Logout } from "@/components/shared/logout";
import { Button } from "@/components/ui/button";
import { cartItemCount, useCarts } from "@/modules/cart/browser";
import { useCustomerOrders } from "@/modules/orders/use-customer-orders";
import type { UserDto } from "@/modules/users/dto";

export function AccountHeader({ id, firstName, lastName, image, onboardingComplete }: Pick<UserDto, "id" | "firstName" | "lastName" | "image" | "onboardingComplete">) {
  const t=useT();
  const [failedImage, setFailedImage] = useState<string>();
  const carts = useCarts();
  const count = carts.reduce((sum, cart) => sum + cartItemCount(cart), 0);
  const orders = useCustomerOrders(id, { enabled: onboardingComplete });
  const pending = orders.data?.filter((order) => order.status === "PENDING").length ?? 0;
  const initials = [firstName, lastName].map((name) => name?.trim().slice(0, 1) ?? "").join("").toLocaleUpperCase("fr-TN");
  const avatar = image && image !== failedImage && /^https:\/\/lh\d+\.googleusercontent\.com\//.test(image) ? image : null;

  return <div className="flex shrink-0 items-center gap-1 sm:gap-2">
    <Button asChild variant="outline" size="icon" className="relative size-11 rounded-full">
      <Link href="/paniers" aria-label={count ? t("Panier, {0} {1}", count, count === 1 ? t("article") : t("articles")) : t("Panier")} title={t("Panier")}>
        <ShoppingBag aria-hidden />
        {count > 0 && <span aria-hidden className="absolute -end-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] leading-5 font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>}
      </Link>
    </Button>
    {onboardingComplete && <Button asChild variant="outline" size="icon" className="relative size-11 rounded-full">
      <Link href="/commandes" aria-label={pending ? t("Mes commandes, {0} en attente", pending) : t("Mes commandes")} title={t("Mes commandes")}>
        <ClipboardList aria-hidden />
        {pending > 0 && <span aria-hidden className="absolute -end-1 -top-1 min-w-5 rounded-full bg-[#ffe29a] px-1 text-center text-[11px] leading-5 font-bold text-[#664700]">
          {pending > 99 ? "99+" : pending}
        </span>}
      </Link>
    </Button>}
    <Button asChild variant="ghost" className="min-h-11 min-w-11 max-w-44 gap-2 rounded-full px-0 sm:px-2">
      <Link href={onboardingComplete ? "/account" : "/onboarding"} aria-label={t("Mon profil")} title={t("Mon profil")}>
        <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border bg-secondary text-sm font-extrabold text-secondary-foreground" aria-hidden>
          {initials || <UserRound />}
          {avatar && <Image src={avatar} alt="" width={40} height={40} unoptimized referrerPolicy="no-referrer"
            className="absolute inset-0 size-full object-cover" onError={() => setFailedImage(avatar)} />}
        </span>
        {firstName && <span className="hidden truncate font-bold sm:inline">{firstName}</span>}
      </Link>
    </Button>
    <Logout />
  </div>;
}
