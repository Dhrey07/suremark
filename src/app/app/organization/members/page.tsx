import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Drawer } from "@/components/drawer";
import { Icon } from "@/components/icons";
import { Badge, ButtonLink, buttonClass, Card, CardHeader, EmptyState, Field, inputClass, Notice, PageHeader, Table, Td, type Tone } from "@/components/ui";
import { can, ROLES } from "@/lib/authz";
import { formatDate, formatDateTime } from "@/lib/dates";
import { emailConfigured } from "@/lib/email";
import { listMembers } from "@/lib/services/organization";
import { getOrganizationProfile } from "@/lib/services/organization";
import { requireActor } from "@/lib/session";
import { changeMemberRoleAction, inviteMemberAction, resendInvitationAction, revokeInvitationAction, setMemberStatusAction } from "../actions";

export const metadata: Metadata = { title: "Team members" };

const STATUS: Record<string, [string, Tone]> = {
  active: ["Active", "green"],
  suspended: ["Suspended", "amber"],
  pending: ["Pending", "blue"],
  expired: ["Expired", "neutral"],
  revoked: ["Revoked", "neutral"],
};

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const [actor, sp] = await Promise.all([requireActor(), searchParams]);
  const scope = { manufacturerId: actor.membership!.manufacturerId };
  if (!can(actor, "team:view", scope)) return <Notice tone="amber" title="Not permitted">Your role cannot view team members.</Notice>;
  const [{ members, invitations, roles, factories, lines }, profile] = await Promise.all([listMembers(actor), getOrganizationProfile(actor)]);
  const canInvite = can(actor, "team:invite", scope);
  const canManage = can(actor, "team:manage", scope);
  const open = invitations.filter((i) => i.status === "pending" || i.status === "expired");
  const m = profile.manufacturer;

  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title="Team members"
        description="Bring your organization onto Truora. Invite employees, assign responsibilities, and manage access from one place."
        action={canInvite && <ButtonLink href="?invite=1" scroll={false} icon="plus">Invite member</ButtonLink>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          ["Active members", members.filter((x) => x.status === "active").length, "users"],
          ["Pending invitations", invitations.filter((i) => i.status === "pending").length, "clock"],
          ["Suspended", members.filter((x) => x.status === "suspended").length, "lock"],
        ].map(([label, value, icon]) => (
          <div key={label as string} className="flex items-center gap-4 rounded-xl border border-line bg-white px-5 py-4 shadow-card">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon name={icon as "users"} className="size-5" /></span>
            <div>
              <div className="tabular text-2xl font-medium tracking-[-0.03em] text-navy-900">{value as number}</div>
              <div className="text-xs text-navy-400">{label as string}</div>
            </div>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader icon="users" title="Members" description={`Everyone who belongs to ${m.legalName} on Truora`} />
        {members.length === 0 ? (
          <EmptyState icon="users">No members yet.</EmptyState>
        ) : (
          <Table head={["Member", "Role", "Department", "Site access", "Status", "Last active", ""]}>
            {members.map((mem) => {
              const [label, tone] = STATUS[mem.status] ?? [mem.status, "neutral"];
              return (
                <tr key={mem.id}>
                  <Td>
                    <div className="flex min-w-56 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white">{initials(mem.name)}</span>
                      <div className="min-w-0">
                        <div className="font-medium text-navy-900">{mem.name}{mem.isSelf && <span className="ml-2 rounded-full bg-navy-50 px-2 py-0.5 text-[10px] font-semibold text-navy-500">You</span>}</div>
                        <div className="truncate text-xs text-navy-400">{mem.email}</div>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    {mem.roleName ? <span className="font-medium text-navy-800">{mem.roleName}</span> : <span className="text-navy-500">{mem.legacyRoles.map((r) => ROLES[r]?.label ?? r).join(", ") || "No role"}</span>}
                    {!mem.roleName && <div className="text-[11px] text-amber-700">Legacy role, not yet mapped</div>}
                  </Td>
                  <Td>{mem.department ?? mem.title ?? <span className="text-navy-300">Not set</span>}</Td>
                  <Td className="text-navy-500">{mem.scope.join(", ") || "None"}</Td>
                  <Td><Badge tone={tone}>{label}</Badge></Td>
                  <Td className="whitespace-nowrap text-navy-500">{mem.lastActive ? formatDateTime(new Date(mem.lastActive)) : "Never"}</Td>
                  <Td>
                    {canManage && !mem.isSelf && (
                      <details className="relative">
                        <summary className={`${buttonClass("ghost", "sm")} cursor-pointer list-none`} aria-label={`Manage ${mem.name}`}>
                          Manage <Icon name="chevronDown" className="size-3.5" />
                        </summary>
                        <div className="absolute right-0 z-20 mt-2 w-80 space-y-4 rounded-xl border border-line bg-white p-4 text-left shadow-float">
                          <ActionForm action={changeMemberRoleAction} className="space-y-2">
                            <input type="hidden" name="membershipId" value={mem.id} />
                            <Field label="Change role">
                              <select name="roleId" defaultValue={mem.orgRoleId ?? ""} required className={inputClass}>
                                <option value="" disabled>Select a role</option>
                                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                              </select>
                            </Field>
                            <SubmitButton size="sm" pendingText="Saving…">Save role</SubmitButton>
                          </ActionForm>
                          <div className="border-t border-line pt-4">
                            <ActionForm action={setMemberStatusAction} className="flex flex-wrap gap-2">
                              <input type="hidden" name="membershipId" value={mem.id} />
                              {mem.status === "active" ? (
                                <button name="status" value="suspended" className={buttonClass("secondary", "sm")}>Suspend access</button>
                              ) : (
                                <button name="status" value="active" className={buttonClass("secondary", "sm")}>Reactivate</button>
                              )}
                            </ActionForm>
                          </div>
                          <div className="border-t border-line pt-4">
                            <ActionForm action={setMemberStatusAction} className="space-y-2">
                              <input type="hidden" name="membershipId" value={mem.id} />
                              <input type="hidden" name="status" value="removed" />
                              <label className="flex items-start gap-2 text-xs leading-5 text-navy-600">
                                <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4 rounded border-line-strong" />
                                Remove {mem.name} from the organization. Their history stays in the audit log.
                              </label>
                              <SubmitButton variant="danger" size="sm" pendingText="Removing…">Remove member</SubmitButton>
                            </ActionForm>
                          </div>
                        </div>
                      </details>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader icon="clock" title="Invitations" description="Invitation links are single use and expire after 7 days." />
        {invitations.length === 0 ? (
          <EmptyState icon="clock">No invitations yet.</EmptyState>
        ) : (
          <Table head={["Invited", "Role", "Department", "Status", "Expires", "Invited by", ""]}>
            {invitations.map((i) => {
              const [label, tone] = STATUS[i.status] ?? [i.status, "neutral"];
              const live = i.status === "pending" || i.status === "expired";
              return (
                <tr key={i.id}>
                  <Td><div className="font-medium text-navy-900">{i.name}</div><div className="text-xs text-navy-400">{i.email}</div></Td>
                  <Td>{i.roleName}{i.kind === "administrator" && <div className="text-[11px] text-navy-400">Initial administrator</div>}</Td>
                  <Td>{i.department ?? <span className="text-navy-300">Not set</span>}</Td>
                  <Td>
                    <Badge tone={tone}>{label}</Badge>
                    {live && i.deliveryStatus !== "sent" && <div className="mt-1 text-[11px] text-amber-700">{i.deliveryStatus === "failed" ? "Email failed" : "Link shared manually"}</div>}
                  </Td>
                  <Td className="whitespace-nowrap text-navy-500">{formatDate(i.expiresAt)}</Td>
                  <Td className="text-navy-500">{i.invitedByName ?? "Truora"}</Td>
                  <Td>
                    {canInvite && live && (
                      <div className="flex flex-wrap justify-end gap-1">
                        <ActionForm action={resendInvitationAction}>
                          <input type="hidden" name="invitationId" value={i.id} />
                          <SubmitButton variant="secondary" size="sm" pendingText="Sending…">Resend</SubmitButton>
                        </ActionForm>
                        {i.kind !== "administrator" && (
                          <ActionForm action={revokeInvitationAction}>
                            <input type="hidden" name="invitationId" value={i.id} />
                            <SubmitButton variant="ghost" size="sm" pendingText="Revoking…">Revoke</SubmitButton>
                          </ActionForm>
                        )}
                      </div>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
        {open.length > 0 && !emailConfigured() && (
          <div className="border-t border-line px-6 py-4">
            <Notice tone="amber">Email delivery is not configured, so invitation links are shown once to the person who sends them. Resending creates a new link and disables the old one.</Notice>
          </div>
        )}
      </Card>

      {canInvite && sp.invite === "1" && (
        <Drawer closeHref="/app/organization/members" title="Invite member" description={`New members join ${m.legalName} automatically. They cannot choose another organization.`}>
          {roles.length === 0 ? (
            <Notice tone="amber" title="Create a role first">
              Every member needs a role. <Link className="font-semibold underline" href="/app/organization/roles?new=1">Create a role</Link> before inviting people.
            </Notice>
          ) : (
            <ActionForm action={inviteMemberAction} resetOnSuccess className="space-y-5">
              <Field label="Full name"><input name="name" required minLength={2} maxLength={140} autoComplete="off" className={inputClass} /></Field>
              <Field
                label="Official company email"
                hint={m.enforceEmailDomains && m.emailDomains.length ? `Must end in ${m.emailDomains.map((d) => `@${d}`).join(" or ")}.` : m.emailDomains.length ? `Your approved domains: ${m.emailDomains.map((d) => `@${d}`).join(", ")}.` : "Use the employee's work email address."}
              >
                <input name="email" type="email" required maxLength={254} autoComplete="off" className={inputClass} placeholder={m.emailDomains[0] ? `name@${m.emailDomains[0]}` : "name@yourcompany.com"} />
              </Field>
              <Field label="Role" hint="The member gets exactly this role's permissions.">
                <select name="roleId" required defaultValue="" className={inputClass}>
                  <option value="" disabled>Select a role</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Department (optional)"><input name="department" maxLength={80} className={inputClass} /></Field>
                <Field label="Designation (optional)"><input name="designation" maxLength={80} className={inputClass} /></Field>
              </div>
              <Field label="Site access" hint="Limits batch and production work to these sites. Organization tools need all sites.">
                <select name="scope" defaultValue="organization:" className={inputClass}>
                  <option value="organization:">All sites</option>
                  {factories.length > 0 && <optgroup label="Factory">{factories.map((f) => <option key={f.id} value={`factory:${f.id}`}>{f.name}</option>)}</optgroup>}
                  {lines.length > 0 && <optgroup label="Production line">{lines.map((l) => <option key={l.id} value={`line:${l.id}`}>{factories.find((f) => f.id === l.factoryId)?.name ?? "Factory"} · {l.name}</option>)}</optgroup>}
                </select>
              </Field>
              <div className="rounded-xl bg-navy-50/70 px-4 py-3 text-xs leading-5 text-navy-500">
                The invitation link is single use and expires in 7 days. {emailConfigured() ? "It is emailed to the address above." : "Email delivery is not configured, so you will get a secure link to share."}
              </div>
              <SubmitButton size="lg" className="w-full" pendingText="Sending invitation…">Send invitation</SubmitButton>
            </ActionForm>
          )}
        </Drawer>
      )}
    </>
  );
}
