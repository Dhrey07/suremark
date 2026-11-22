import { redirect } from "next/navigation";
import { getActor } from "@/lib/session";

export default async function ManufacturerDashboardEntry() {
  const actor = await getActor();
  if (!actor) redirect("/sign-in");
  if (actor.domain !== "manufacturer") redirect(actor.domain === "platform" ? "/admin" : "/regulator");
  redirect("/app");
}
