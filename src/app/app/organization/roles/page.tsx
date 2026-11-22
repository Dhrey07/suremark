import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Drawer } from "@/components/drawer";
import { Icon } from "@/components/icons";
import { PermissionPicker } from "@/components/permission-picker";
import { Badge, ButtonLink, buttonClass, Card, EmptyState, Field, FormSection, inputClass, Notice, PageHeader } from "@/components/ui";
import { can, memberPermissions } from "@/lib/authz";
import { formatDate } from "@/lib/dates";
import { PERMISSION_LABEL } from "@/lib/permissions";
import { listRoles } from "@/lib/services/organization";
import { requireActor } from "@/lib/session";
import { archiveRoleAction, createRoleAction, updateRoleAction } from "../actions";

export const metadata: Metadata = { title: "Roles & responsibilities" };

type Role = Awaited<ReturnType<typeof listRoles>>[number];

function RoleForm({ role, roles, grantable, defaultParent }: { role?: Role; roles: Role[]; grantable: Set<string>; defaultParent?: string }) {
  // A role cannot report to itself or to anything beneath it.
  const below = new Set<string>();
  if (role) {
    const walk = (id: string) => roles.filter((r) => r.parentRoleId === id).forEach((c) => (below.add(c.id), walk(c.id)));
    walk(role.id);
  }
  const parents = roles.filter((r) => r.id !== role?.id && !below.has(r.id));
  return (
    <ActionForm action={role ? updateRoleAction : createRoleAction} resetOnSuccess={!role} className="space-y-6">
      {role && <input type="hidden" name="roleId" value={role.id} />}
      <FormSection title="Role information">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Role name"><input name="name" required minLength={2} maxLength={80} defaultValue={role?.name} className={inputClass} placeholder="Quality Assurance Manager" /></Field></div>
          <Field label="Department or unit"><input name="department" maxLength={80} defaultValue={role?.department ?? ""} className={inputClass} placeholder="Quality Assurance" /></Field>
          <Field label="Designation"><input name="designation" maxLength={80} defaultValue={role?.designation ?? ""} className={inputClass} placeholder="Manager" /></Field>
          <div className="sm:col-span-2"><Field label="Responsibilities"><textarea name="description" rows={3} maxLength={600} defaultValue={role?.description} className={inputClass} placeholder="What this role is accountable for" /></Field></div>
        </div>
      </FormSection>
      <FormSection title="Reporting relationship" description="Reporting lines describe your structure. They never grant access on their own.">
        {role?.isRoot ? (
          <Notice tone="blue">This is your organization&apos;s top role. Change the top role from the hierarchy view.</Notice>
        ) : (
          <Field label="Reports to">
            <select name="parentRoleId" defaultValue={role ? role.parentRoleId ?? "" : defaultParent ?? roles.find((r) => r.isRoot)?.id ?? ""} className={inputClass}>
              <option value="">Not yet placed in the hierarchy</option>
              {parents.map((p) => <option key={p.id} value={p.id}>{p.name}{p.isRoot ? " (top role)" : ""}</option>)}
            </select>
          </Field>
        )}
      </FormSection>
      <FormSection title="Permissions" description="Choose exactly what people in this role can do in Truora.">
        <PermissionPicker selected={role?.permissions ?? []} grantable={grantable} />
      </FormSection>
      <div className="sticky bottom-0 -mx-6 -mb-6 flex justify-end gap-2 border-t border-line bg-white/95 px-6 py-4 backdrop-blur">
        <Link href="/app/organization/roles" scroll={false} className={buttonClass("secondary")}>Cancel</Link>
        <SubmitButton pendingText="Saving…">{role ? "Save role" : "Create role"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ new?: string; edit?: string; parent?: string }> }) {
  const [actor, sp] = await Promise.all([requireActor(), searchParams]);
  const canManage = can(actor, "roles:manage", { manufacturerId: actor.membership!.manufacturerId });
  if (!canManage && !can(actor, "team:view")) return <Notice tone="amber" title="Not permitted">Your role cannot view organization roles.</Notice>;
  const roles = await listRoles(actor);
  const byId = new Map(roles.map((r) => [r.id, r]));
  const grantable = memberPermissions(actor.membership) as Set<string>;
  const editing = canManage && sp.edit ? byId.get(sp.edit) : undefined;
  const creating = canManage && sp.new === "1";

  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title="Roles & responsibilities"
        description="Define how your organization operates. Create roles, assign responsibilities, and structure access across your workforce."
        action={
          <>
            <ButtonLink href="/app/organization/hierarchy" variant="secondary" icon="network">View hierarchy</ButtonLink>
            {canManage && <ButtonLink href="?new=1" scroll={false} icon="plus">Create new role</ButtonLink>}
          </>
        }
      />
      {roles.length === 0 ? (
        <Card>
          <EmptyState icon="users" title="No roles yet">{canManage ? "Create your first role. It becomes the top of your organizational structure." : "Your administrator has not created roles yet."}</EmptyState>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {roles.map((r) => {
            const parent = r.parentRoleId ? byId.get(r.parentRoleId) : null;
            const activeMembers = r.members.filter((m) => m.status === "active").length;
            return (
              <Card key={r.id} className="group flex flex-col p-5 transition hover:border-brand-200 hover:shadow-raised">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${r.isRoot ? "bg-navy-900 text-signal-300" : "bg-brand-50 text-brand-600"}`}>
                      <Icon name={r.isRoot ? "building" : "users"} className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-medium text-navy-900">{r.name}</h2>
                      <div className="mt-0.5 text-xs text-navy-400">{[r.department, r.designation].filter(Boolean).join(" · ") || "No department set"}</div>
                    </div>
                  </div>
                  <Badge tone={r.isRoot ? "blue" : "green"}>{r.isRoot ? "Top role" : "Active"}</Badge>
                </div>
                {r.description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-navy-500">{r.description}</p>}
                <div className="mb-5" />
                <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-navy-50/60 p-3 text-xs">
                  <div><dt className="text-navy-400">Members</dt><dd className="tabular mt-0.5 font-semibold text-navy-900">{activeMembers}{r.pendingInvites ? <span className="font-normal text-navy-400"> +{r.pendingInvites} invited</span> : null}</dd></div>
                  <div className="col-span-2 min-w-0"><dt className="text-navy-400">Reports to</dt><dd className="mt-0.5 truncate font-semibold text-navy-900">{r.isRoot ? "Top of organization" : parent?.name ?? "Not placed yet"}</dd></div>
                </dl>
                <div className="mt-4">
                  <div className="text-xs font-medium text-navy-400">Permissions · {r.permissions.length}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {r.permissions.length === 0 && <span className="text-xs text-navy-400">Dashboard and product catalog only</span>}
                    {r.permissions.slice(0, 6).map((p) => <span key={p} className="rounded-md bg-white px-2 py-0.5 text-[11px] text-navy-600 ring-1 ring-inset ring-line">{PERMISSION_LABEL[p] ?? p}</span>)}
                    {r.permissions.length > 6 && <span className="rounded-md px-2 py-0.5 text-[11px] text-navy-400">+{r.permissions.length - 6} more</span>}
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-4">
                  <span className="text-xs text-navy-400">Created {formatDate(r.createdAt)}</span>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <Link href={`?edit=${r.id}`} scroll={false} className={buttonClass("secondary", "sm")}>Edit</Link>
                      {!r.isRoot && (
                        <details className="relative">
                          <summary className={`${buttonClass("ghost", "sm")} cursor-pointer list-none`}>Archive</summary>
                          <div className="absolute right-0 z-20 mt-2 w-72 rounded-xl border border-line bg-white p-4 shadow-float">
                            <p className="text-sm leading-6 text-navy-700">Archive <b>{r.name}</b>? Roles that report to it move up to {parent?.name ?? "the unplaced list"}. Members must be reassigned first.</p>
                            <ActionForm action={archiveRoleAction} className="mt-3">
                              <input type="hidden" name="roleId" value={r.id} />
                              <SubmitButton variant="danger" size="sm" pendingText="Archiving…">Archive role</SubmitButton>
                            </ActionForm>
                          </div>
                        </details>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {(creating || editing) && (
        <Drawer
          wide
          closeHref="/app/organization/roles"
          title={editing ? `Edit ${editing.name}` : "Create new role"}
          description={editing ? "Changes apply to everyone with this role on their next page load." : "Roles are yours to define. Name them the way your organization works."}
        >
          <RoleForm key={editing?.id ?? "new"} role={editing} roles={roles} grantable={grantable} defaultParent={sp.parent} />
        </Drawer>
      )}
    </>
  );
}
