import Image from "next/image";
import Link from "next/link";

export function Brand() {
  return <Link href="/" aria-label="JIBGO, accueil" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg min-[360px]:gap-2.5">
    <Image src="/jibgo.svg" alt="" width={40} height={40} className="size-9 min-[360px]:size-10" unoptimized />
    <span className="font-display text-[24px] leading-none min-[360px]:text-[27px] font-extrabold tracking-[-.075em]">
      JIB<span className="text-brand">GO</span>
    </span>
  </Link>;
}
