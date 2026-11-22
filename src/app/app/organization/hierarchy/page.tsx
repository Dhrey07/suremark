import type { Metadata } from "next";
import { HierarchyBuilder } from "@/components/hierarchy-builder";
import { ButtonLink, Notice, PageHeader } from "@/components/ui";
import { can } from "@/lib/authz";
import { listRoles } from "@/lib/services/organization";
import { requireActor } from "@/lib/session";
import { saveHierarchyAction } from "../actions";

export const metadata: Metadata = { title: "Organizational structure" };

export default async function HierarchyPage() {
  const actor = await requireActor();
  const scope = { manufacturerId: actor.membership!.manufacturerId };
  const canEdit = can(actor, "roles:manage", scope);
  if (!canEdit && !can(actor, "team:view")) return <Notice tone="amber" title="Not permitted">Your role cannot view the organizational structure.</Notice>;
  const roles = await listRoles(actor);
  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title="Organizational structure"
        description="Design your organization's reporting structure. Arrange roles, define reporting relationships, and create a clear chain of responsibility."
        action={<ButtonLink href="/app/organization/roles" variant="secondary" icon="users">Roles & permissions</ButtonLink>}
      />
      <HierarchyBuilder
        canEdit={canEdit}
        save={saveHierarchyAction}
        roles={roles.map((r) => ({
          id: r.id,
          name: r.name,
          department: r.department,
          description: r.description,
          parentId: r.parentRoleId,
          position: r.position,
          isRoot: r.isRoot,
          permissions: r.permissions,
          members: r.members.map((m) => ({ name: m.name, email: m.email, status: m.status })),
        }))}
      />
    </>
  );
}
