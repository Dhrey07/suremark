import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { Icon } from "@/components/icons";
import type { NavItem } from "@/components/nav";
import { Shell } from "@/components/shell";
import { buttonClass } from "@/components/ui";
import { can, ROLES } from "@/lib/authz";
import { pendingApprovals } from "@/lib/queries";
import { unreadNotificationCount } from "@/lib/notifications";
import { requireActor } from "@/lib/session";
import { signOutAction } from "../login/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Workspace" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor("/sign-in");
  if (actor.domain === "platform") redirect("/admin");
  if (actor.domain === "regulator") redirect("/regulator");
  if (!actor.membership) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-16">
        <div className="w-full max-w-lg rounded-xl border border-line bg-white p-8 sm:p-10">
          <Logo />
          <span className="mt-10 flex size-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-200">
            <Icon name="clock" className="size-6" />
          </span>
          <h1 className="mt-5 text-2xl font-medium tracking-[-0.03em] text-navy-900">Your organization is awaiting onboarding review</h1>
          <p className="mt-3 text-sm leading-6 text-navy-500">
            The platform verifies each manufacturer&apos;s legal identity and authorized representatives before any access is granted. You will be able to register products and request identities once the review is approved.
          </p>
          <form action={signOutAction} className="mt-8">
            <button className={buttonClass("secondary")}>
              <Icon name="logout" className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </main>
    );
  }

  const [approvals, unreadNotifications] = await Promise.all([pendingApprovals(actor), unreadNotificationCount(actor)]);

  // Every entry maps to an existing screen; visibility mirrors the server-side permission checks.
  const items: NavItem[] = [{ href: "/app", label: "Dashboard", section: "Overview", icon: "dashboard", primary: true }];
  if (approvals.length || can(actor, "identity:allocate:approve") || can(actor, "recall:approve")) {
    items.push({ href: "/app/approvals", label: "Approvals", badge: approvals.length, section: "Overview", icon: "approvals", primary: true });
  }
  items.push({ href: "/app/products", label: "Products", section: "Product management", icon: "product", primary: true });
  if (can(actor, "batch:view")) items.push({ href: "/app/batches", label: "Batches", section: "Product management", icon: "layers", primary: true });
  if (can(actor, "batch:create")) items.push({ href: "/app/batches/new", label: "Serialization", section: "Operations", icon: "qr" });
  if (can(actor, "print_job:execute")) items.push({ href: "/app/line", label: "Printing & reconciliation", shortLabel: "Printing", section: "Operations", icon: "printer", primary: true });
  items.push({ href: "/verify", label: "Verify product", section: "Authentication", icon: "scan", external: true });
  if (can(actor, "risk:manage")) items.push({ href: "/app/risk", label: "Suspicious activity", section: "Authentication", icon: "alert" });
  if (can(actor, "batch:view")) items.push({ href: "/app/recalls", label: "Recalls", section: "Authentication", icon: "recall" });
  const orgScope = { manufacturerId: actor.membership.manufacturerId };
  items.push({ href: "/app/organization", label: "Company profile", section: "Organization", icon: "building" });
  if (can(actor, "team:view", orgScope)) items.push({ href: "/app/organization/members", label: "Team members", section: "Organization", icon: "users" });
  if (can(actor, "team:view", orgScope) || can(actor, "roles:manage", orgScope)) {
    items.push({ href: "/app/organization/roles", label: "Roles & permissions", section: "Organization", icon: "key" });
    items.push({ href: "/app/organization/hierarchy", label: "Organizational hierarchy", section: "Organization", icon: "network" });
  }
  if (can(actor, "policy:manage", orgScope) || can(actor, "delegation:manage", orgScope) || can(actor, "label_stock:manage")) {
    items.push({ href: "/app/organization/governance", label: "Governance", section: "Organization", icon: "shield" });
  }
  items.push({ href: "/app/notifications", label: "Notifications", badge: unreadNotifications, section: "Organization", icon: "bell" });
  if (can(actor, "audit:read")) items.push({ href: "/app/audit", label: "Audit log", section: "Reporting", icon: "audit" });

  const roleLabel = actor.membership.orgRole?.name ?? actor.membership.roles.map((r) => ROLES[r]?.label ?? r).join(", ");
  return (
    <Shell
      actor={{ ...actor, title: `${actor.title ?? ""}${actor.title ? " · " : ""}${roleLabel}` }}
      items={items}
      context={actor.membership.manufacturerName}
      notifications={{ href: "/app/notifications", unread: unreadNotifications }}
    >
      {children}
    </Shell>
  );
}
