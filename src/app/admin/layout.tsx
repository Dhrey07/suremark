import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { canPlatform } from "@/lib/authz";
import { requireActor } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Platform operations" };
export const maxDuration = 120;

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor("/admin/login");
  if (!canPlatform(actor, "manufacturers:review")) redirect(actor.domain === "regulator" ? "/regulator" : "/app");
  return (
    <Shell
      actor={actor}
      items={[
        { href: "/admin", label: "Network overview", section: "Trust network", icon: "network" },
        { href: "/admin/provision", label: "Provision manufacturer", section: "Trust network", icon: "building" },
        { href: "/verify", label: "Verify product", section: "Authentication", icon: "scan", external: true },
      ]}
      context="Platform operations"
    >
      {children}
    </Shell>
  );
}
