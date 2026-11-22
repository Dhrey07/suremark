import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { canPlatform } from "@/lib/authz";
import { requireActor } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Regulator overview" };

export default async function RegulatorLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  if (!canPlatform(actor, "regulator:read")) redirect(actor.domain === "platform" ? "/admin" : "/app");
  return (
    <Shell
      actor={actor}
      items={[
        { href: "/regulator", label: "National overview", section: "Surveillance", icon: "chart" },
        { href: "/verify", label: "Verify product", section: "Authentication", icon: "scan", external: true },
      ]}
      context="Regulator view · read-only"
    >
      {children}
    </Shell>
  );
}
