import type { Metadata } from "next";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, buttonClass, Card, CardHeader, EmptyState, Field, inputClass, Notice, PageHeader, Table, Td } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { can, memberPermissions, type Permission } from "@/lib/authz";
import { formatDateTime } from "@/lib/dates";
import { PERMISSION_LABEL } from "@/lib/permissions";
import { stockBalance } from "@/lib/services/governance";
import { getPolicy } from "@/lib/services/support";
import { requireActor } from "@/lib/session";
import { archiveProfileAction, createDelegationAction, createProfileAction, revokeDelegationAction, stockMovementAction, updatePolicyAction } from "./actions";

export const metadata: Metadata = { title: "Governance" };
export const dynamic = "force-dynamic";

const NON_DELEGABLE = new Set(["delegation:manage", "roles:manage", "team:manage", "team:invite", "policy:manage", "org:manage"]);

export default async function GovernancePage() {
  const actor = await requireActor();
  const m = actor.membership;
  if (!m) redirect("/app");
  const org = { manufacturerId: m.manufacturerId };
  const canPolicy = can(actor, "policy:manage", org);
  const canDelegate = can(actor, "delegation:manage", org);
  const canStock = can(actor, "label_stock:manage");
  if (!canPolicy && !canDelegate && !canStock) redirect("/app/organization");

  const db = getDb();
  const [policy, profiles, delegations, members, factories] = await Promise.all([
    db.transaction((tx) => getPolicy(tx, m.manufacturerId)),
    db.select().from(s.inspectionProfiles).where(and(eq(s.inspectionProfiles.manufacturerId, m.manufacturerId), eq(s.inspectionProfiles.active, true))).orderBy(asc(s.inspectionProfiles.name)),
    db.select().from(s.delegations).where(eq(s.delegations.manufacturerId, m.manufacturerId)).orderBy(desc(s.delegations.createdAt)).limit(50),
    db
      .select({ id: s.users.id, name: s.users.name })
      .from(s.organizationMemberships)
      .innerJoin(s.users, eq(s.users.id, s.organizationMemberships.userId))
      .where(and(eq(s.organizationMemberships.manufacturerId, m.manufacturerId), eq(s.organizationMemberships.active, true)))
      .orderBy(asc(s.users.name)),
    db.select().from(s.factories).where(eq(s.factories.manufacturerId, m.manufacturerId)).orderBy(asc(s.factories.name)),
  ]);
  const stockFactories = factories.filter((f) => can(actor, "label_stock:manage", { ...org, factoryId: f.id }));
  const balances = canStock ? await Promise.all(stockFactories.map(async (f) => ({ f, balance: await db.transaction((tx) => stockBalance(tx, f.id)) }))) : [];
  const movements = canStock && stockFactories.length
    ? await db.select().from(s.labelStockMovements).where(inArray(s.labelStockMovements.factoryId, stockFactories.map((f) => f.id))).orderBy(desc(s.labelStockMovements.createdAt)).limit(30)
    : [];
  const name = Object.fromEntries(members.map((u) => [u.id, u.name]));
  const delegable = [...memberPermissions(m)].filter((p) => !NON_DELEGABLE.has(p)) as Permission[];
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 16);
  const inAWeek = new Date(now + 7 * 86_400_000).toISOString().slice(0, 16);

  return (
    <>
      <PageHeader eyebrow="Organization" title="Governance" description="Operating policy, inspection profiles, temporary delegations and physical label stock. Every change is recorded in the audit log." />
      <div className="grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        {canPolicy && (
          <Card>
            <CardHeader title="Operating policy" description="Your thresholds. Suremark does not assume universal values." />
            <ActionForm action={updatePolicyAction} className="grid gap-4 p-5 sm:grid-cols-2 sm:px-6">
              <Field label="Spare identity allowance (%)" hint="Extra identities a batch may request for spoilage and reprints. 0 to 10."><input name="spareAllowancePercent" type="number" step="0.5" min={0} max={10} defaultValue={policy.spareAllowancePercent} className={inputClass} /></Field>
              <Field label="Camera failure threshold (%)" hint="Above this rate, printing is held until someone decides."><input name="cameraFailureThresholdPercent" type="number" step="0.1" min={0.1} max={100} defaultValue={policy.cameraFailureThresholdPercent} className={inputClass} /></Field>
              <Field label="Minimum labels before the threshold applies"><input name="cameraMinSample" type="number" min={1} defaultValue={policy.cameraMinSample} className={inputClass} /></Field>
              <Field label="Identity approval SLA (hours)"><input name="approvalSlaHours" type="number" min={1} max={720} defaultValue={policy.approvalSlaHours} className={inputClass} /></Field>
              <Field label="QA inspection SLA (hours)"><input name="qaSlaHours" type="number" min={1} max={720} defaultValue={policy.qaSlaHours} className={inputClass} /></Field>
              <Field label="Discrepancy hold SLA (hours)"><input name="holdSlaHours" type="number" min={1} max={720} defaultValue={policy.holdSlaHours} className={inputClass} /></Field>
              <label className="flex items-start gap-2.5 text-sm leading-6 text-navy-700 sm:col-span-2">
                <input type="checkbox" name="requireDestructionRecord" defaultChecked={policy.requireDestructionRecord} className="mt-1 size-4 shrink-0 rounded border-line-strong" />
                Require a destruction record for every rejected label before a batch can be reconciled.
              </label>
              <p className="text-[13px] leading-5 text-navy-500 sm:col-span-2">Overdue items are escalated by notification only. A timeout never approves, releases or changes anything.</p>
              <div className="sm:col-span-2"><SubmitButton>Save policy</SubmitButton></div>
            </ActionForm>
          </Card>
        )}

        {canPolicy && (
          <Card>
            <CardHeader title="Inspection profiles" description="Sampling plans QA can apply. Define them from your own quality policy." />
            {profiles.length ? (
              <ul className="divide-y divide-line">
                {profiles.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 sm:px-6">
                    <div className="min-w-0">
                      <div className="text-sm text-navy-900">{p.name} <Badge tone={p.riskLevel === "high" ? "red" : p.riskLevel === "low" ? "neutral" : "amber"}>{p.riskLevel} risk</Badge></div>
                      <div className="mt-0.5 text-[13px] leading-5 text-navy-500">Sample {p.sampleSize}, accept up to {p.acceptanceDefects} defect(s){p.appliesTo ? ` · ${p.appliesTo}` : ""}. {p.samplingMethod}</div>
                    </div>
                    <ActionForm action={archiveProfileAction}>
                      <input type="hidden" name="profileId" value={p.id} />
                      <SubmitButton size="sm" variant="ghost">Archive</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon="shield">No profiles yet. Inspectors can still record the sampling method on each inspection.</EmptyState>
            )}
            <details className="border-t border-line px-5 py-4 text-sm sm:px-6">
              <summary className="cursor-pointer text-navy-700">Add a profile</summary>
              <ActionForm action={createProfileAction} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2"><Field label="Name"><input name="name" required className={inputClass} placeholder="e.g. Tablets, standard risk" /></Field></div>
                <div className="sm:col-span-2"><Field label="Sampling method and policy reference"><input name="samplingMethod" required className={inputClass} placeholder="e.g. Random sample per SOP QA-07" /></Field></div>
                <Field label="Sample size"><input name="sampleSize" type="number" min={1} required className={inputClass} /></Field>
                <Field label="Acceptance number (max defects)"><input name="acceptanceDefects" type="number" min={0} defaultValue={0} required className={inputClass} /></Field>
                <Field label="Applies to (optional)"><input name="appliesTo" className={inputClass} placeholder="e.g. Oral solids" /></Field>
                <Field label="Risk level"><select name="riskLevel" defaultValue="medium" className={inputClass}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></Field>
                <div className="sm:col-span-2"><SubmitButton size="sm">Create profile</SubmitButton></div>
              </ActionForm>
            </details>
          </Card>
        )}

        {canDelegate && (
          <Card className="xl:col-span-2">
            <CardHeader title="Delegations" description="Named, time-limited cover when a site lacks people for every control. Delegations never bypass independence: nobody can approve their own work." />
            {delegations.length ? (
              <Table head={["Delegate", "Permissions", "Window", "Authorised by", "Status", ""]}>
                {delegations.map((d) => {
                  const active = !d.revokedAt && d.expiresAt.getTime() > now && d.startsAt.getTime() <= now;
                  return (
                    <tr key={d.id}>
                      <Td><div className="text-navy-900">{name[d.delegateUserId] ?? "Former member"}</div><div className="text-xs text-navy-400">{d.reason}</div></Td>
                      <Td className="text-navy-600">{d.permissions.map((p) => PERMISSION_LABEL[p] ?? p).join(", ")}</Td>
                      <Td className="whitespace-nowrap text-navy-500">{formatDateTime(d.startsAt)} to {formatDateTime(d.expiresAt)}</Td>
                      <Td className="text-navy-500">{name[d.authorisedBy] ?? "Unknown"}</Td>
                      <Td><Badge tone={active ? "green" : "neutral"}>{d.revokedAt ? "Revoked" : d.expiresAt.getTime() <= now ? "Expired" : active ? "Active" : "Scheduled"}</Badge></Td>
                      <Td>{!d.revokedAt && d.expiresAt.getTime() > now && (
                        <ActionForm action={revokeDelegationAction}><input type="hidden" name="delegationId" value={d.id} /><SubmitButton size="sm" variant="secondary">Revoke</SubmitButton></ActionForm>
                      )}</Td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <EmptyState icon="users">No delegations have been granted.</EmptyState>
            )}
            <details className="border-t border-line px-5 py-4 text-sm sm:px-6">
              <summary className="cursor-pointer text-navy-700">Grant a delegation</summary>
              {delegable.length === 0 ? (
                <div className="mt-3"><Notice>Your role holds no delegable permissions.</Notice></div>
              ) : (
                <ActionForm action={createDelegationAction} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Delegate">
                    <select name="delegateUserId" required defaultValue="" className={inputClass}>
                      <option value="" disabled>Choose a member</option>
                      {members.filter((u) => u.id !== actor.userId).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Limit to factory (optional)">
                    <select name="factoryId" defaultValue="" className={inputClass}><option value="">All sites</option>{factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
                  </Field>
                  <fieldset className="sm:col-span-2">
                    <legend className="mb-1.5 text-[13px] font-medium text-navy-700">Permissions (only ones your role holds)</legend>
                    <div className="grid gap-1 sm:grid-cols-2">
                      {delegable.map((p) => (
                        <label key={p} className="flex min-h-10 items-center gap-2.5 text-sm text-navy-700"><input type="checkbox" name="permissions" value={p} className="size-4 rounded border-line-strong" />{PERMISSION_LABEL[p] ?? p}</label>
                      ))}
                    </div>
                  </fieldset>
                  <Field label="Starts"><input name="startsAt" type="datetime-local" defaultValue={today} required className={inputClass} /></Field>
                  <Field label="Ends (max 30 days)"><input name="expiresAt" type="datetime-local" defaultValue={inAWeek} required className={inputClass} /></Field>
                  <div className="sm:col-span-2"><Field label="Reason"><input name="reason" required minLength={15} className={inputClass} placeholder="e.g. Factory manager on leave; covering identity approvals" /></Field></div>
                  <div className="sm:col-span-2"><SubmitButton size="sm">Grant delegation</SubmitButton></div>
                </ActionForm>
              )}
            </details>
          </Card>
        )}

        {canStock && (
          <Card className="xl:col-span-2">
            <CardHeader title="Label stock" description="Physical blank labels by site. Destruction needs a second person as witness; stock can never go below zero." />
            {balances.length ? (
              <div className="grid gap-px border-b border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
                {balances.map(({ f, balance }) => (
                  <div key={f.id} className="bg-white px-5 py-4">
                    <div className="text-[13px] text-navy-500">{f.name}</div>
                    <div className="tabular mt-1.5 text-2xl font-light text-navy-900">{balance.toLocaleString()}</div>
                  </div>
                ))}
              </div>
            ) : null}
            <ActionForm action={stockMovementAction} resetOnSuccess className="grid gap-3 border-b border-line p-5 sm:grid-cols-3 sm:px-6">
              <Field label="Site"><select name="factoryId" required className={inputClass}>{stockFactories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
              <Field label="Movement">
                <select name="kind" required className={inputClass}>
                  <option value="received">Received from supplier</option>
                  <option value="issued">Issued to production</option>
                  <option value="returned">Returned from production</option>
                  <option value="destroyed">Destroyed (needs witness)</option>
                  <option value="adjusted">Count adjustment (+/-)</option>
                </select>
              </Field>
              <Field label="Quantity"><input name="quantity" type="number" required className={inputClass} /></Field>
              <Field label="Reference"><input name="reference" className={inputClass} placeholder="e.g. GRN-0042" /></Field>
              <Field label="Witness (for destruction)">
                <select name="witnessUserId" defaultValue="" className={inputClass}><option value="">None</option>{members.filter((u) => u.id !== actor.userId).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
              </Field>
              <Field label="Note"><input name="note" className={inputClass} /></Field>
              <div className="sm:col-span-3"><SubmitButton size="sm">Record movement</SubmitButton></div>
            </ActionForm>
            {movements.length ? (
              <Table head={["When", "Site", "Movement", "Quantity", "Recorded by", "Reference"]}>
                {movements.map((mv) => (
                  <tr key={mv.id}>
                    <Td className="whitespace-nowrap text-navy-500">{formatDateTime(mv.createdAt)}</Td>
                    <Td>{factories.find((f) => f.id === mv.factoryId)?.name ?? "Site"}</Td>
                    <Td>{mv.kind.charAt(0).toUpperCase() + mv.kind.slice(1)}</Td>
                    <Td className="tabular">{mv.quantity.toLocaleString()}</Td>
                    <Td className="text-navy-500">{name[mv.recordedBy] ?? "Unknown"}{mv.witnessedBy ? `, witnessed by ${name[mv.witnessedBy] ?? "unknown"}` : ""}</Td>
                    <Td className="text-navy-500">{mv.reference ?? ""}</Td>
                  </tr>
                ))}
              </Table>
            ) : (
              <EmptyState icon="layers">No stock movements recorded yet.</EmptyState>
            )}
          </Card>
        )}
      </div>
      <p className="mt-6 text-[13px] leading-6 text-navy-500">There is no emergency override of these controls. Any such procedure must first be agreed in writing with your compliance team. <a className={buttonClass("ghost", "sm")} href="/app/audit">Open audit log</a></p>
    </>
  );
}
