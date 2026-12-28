import { PublicFooter, PublicHeader } from "@/components/layouts/public-frame";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <><PublicHeader />{children}<PublicFooter /></>;
}
