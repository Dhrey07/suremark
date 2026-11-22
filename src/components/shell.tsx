import { signOutAction } from "@/app/login/actions";
import type { Actor } from "@/lib/authz";
import { AppShell, type NavItem } from "./nav";

export function Shell({
  actor,
  items,
  context,
  children,
  notifications,
}: {
  actor: Actor;
  items: NavItem[];
  context: string;
  children: React.ReactNode;
  notifications?: { href: string; unread: number };
}) {
  return (
    <AppShell items={items} context={context} user={{ name: actor.name, detail: actor.title ?? actor.email }} signOut={signOutAction} notifications={notifications}>
      {children}
    </AppShell>
  );
}
