import { redirect } from "next/navigation";
import { pageUser } from "@/modules/authorization/pages";
import { destination } from "@/modules/authorization/policy";

export default async function Continue() {
  redirect(destination(await pageUser(true)));
}
