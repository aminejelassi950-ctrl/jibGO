"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ShoppingBag, UserRound } from "lucide-react";
import { Logout } from "@/components/shared/logout";
import { Button } from "@/components/ui/button";
import { cartItemCount, useCarts } from "@/modules/cart/browser";
import type { UserDto } from "@/modules/users/dto";

export function AccountHeader({ firstName, lastName, image, onboardingComplete }: Pick<UserDto, "firstName" | "lastName" | "image" | "onboardingComplete">) {
  const [failedImage, setFailedImage] = useState<string>();
  const carts = useCarts();
  const count = carts.reduce((sum, cart) => sum + cartItemCount(cart), 0);
  const basketHref = carts.length === 1 ? `/commerces/${carts[0].store.slug}#panier` : "/paniers";
  const initials = [firstName, lastName].map((name) => name?.trim().slice(0, 1) ?? "").join("").toLocaleUpperCase("fr-TN");
  const avatar = image && image !== failedImage && /^https:\/\/lh\d+\.googleusercontent\.com\//.test(image) ? image : null;

  return <div className="flex shrink-0 items-center gap-1 sm:gap-2">
    <Button asChild variant="outline" size="icon" className="relative size-11 rounded-full">
      <Link href={basketHref} aria-label={count ? `Panier, ${count} ${count === 1 ? "article" : "articles"}` : "Panier"} title="Panier">
        <ShoppingBag aria-hidden />
        {count > 0 && <span aria-hidden className="absolute -end-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] leading-5 font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>}
      </Link>
    </Button>
    <Button asChild variant="ghost" className="min-h-11 min-w-11 max-w-44 gap-2 rounded-full px-0 sm:px-2">
      <Link href={onboardingComplete ? "/account" : "/onboarding"} aria-label="Mon profil" title="Mon profil">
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
