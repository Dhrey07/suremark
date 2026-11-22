import { and, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { loadActor } from "@/lib/actor";
import { can, type Actor } from "@/lib/authz";
import { DomainError } from "@/lib/errors";
import { pgErrorCode } from "@/lib/db-errors";
import {
  acceptInvitation,
  archiveRole,
  backfillOrgRoles,
  changeMemberRole,
  createRole,
  getInvitationByToken,
  inviteMember,
  listMembers,
  listRoles,
  provisionManufacturer,
  revokeInvitation,
  saveHierarchy,
  setMemberStatus,
  submitDemoRequest,
  COMPANY_SIZES,
  DEMO_OBJECTIVES,
  updateOrganizationProfile,
  updateRole,
} from "@/lib/services/organization";
import { makeTenant, platformAdmin, resetDb } from "./fixtures";

const BASE = "http://localhost:3000";
const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => (e instanceof DomainError ? e.code : `db:${pgErrorCode(e) ?? String(e)}`));
const tokenOf = (link?: string) => link!.split("/invite/")[1];
const PASSWORD = "Str0ngPassword!";

async function provision(admin: Actor, suffix: string, extra: Record<string, unknown> = {}) {
  const res = await provisionManufacturer(
    admin,
    { legalName: `${suffix} Foods Limited`, rcNumber: `RC-${suffix}`, industry: "Food & beverages", hqState: "LA", contactName: `${suffix} Admin`, contactEmail: `admin@${suffix.toLowerCase()}.test`, contactTitle: "Managing Director", ...extra },
    BASE,
  );
  const { userId } = await acceptInvitation({ token: tokenOf(res.link), email: `admin@${suffix.toLowerCase()}.test`, name: `${suffix} Admin`, password: PASSWORD, acceptTerms: true });
  const actor = (await loadActor(getDb(), userId, res.manufacturerId))!;
  return { ...res, admin: actor };
}

async function join(inviter: Actor, email: string, roleId: string, scope: { scopeType?: string; scopeId?: string } = {}) {
  const res = await inviteMember(inviter, { name: "Employee", email, roleId, ...scope }, BASE);
  const { userId, manufacturerId } = await acceptInvitation({ token: tokenOf(res.link), email, name: "Employee Person", password: PASSWORD, acceptTerms: true });
  return (await loadActor(getDb(), userId, manufacturerId))!;
}

let platform: Actor;
beforeEach(async () => {
  await resetDb();
  platform = await platformAdmin();
});

describe("manufacturer provisioning (invitation-only access)", () => {
  it("creates the organization, its top role and a single-use administrator activation", async () => {
    const res = await provisionManufacturer(
      platform,
      { legalName: "ABC Pharmaceuticals Limited", rcNumber: "RC-ABC", industry: "Pharmaceuticals", hqState: "LA", contactName: "Ada Obi", contactEmail: "ada@abcpharma.com", contactTitle: "Managing Director", emailDomains: "abcpharma.com", enforceEmailDomains: true },
      BASE,
    );
    expect(res.delivery).toBe("not_configured");
    expect(res.link).toMatch(/\/invite\//);
    const [m] = await getDb().select().from(schema.manufacturers).where(eq(schema.manufacturers.id, res.manufacturerId));
    expect(m.kybStatus).toBe("approved");
    expect(m.emailDomains).toEqual(["abcpharma.com"]);
    const [inv] = await getDb().select().from(schema.memberInvitations).where(eq(schema.memberInvitations.manufacturerId, m.id));
    expect(inv.kind).toBe("administrator");
    expect(inv.tokenHash.toString("hex")).not.toContain(tokenOf(res.link));

    const preview = await getInvitationByToken(tokenOf(res.link));
    expect(preview.state).toBe("pending");
    expect(await code(acceptInvitation({ token: tokenOf(res.link), email: "someone@else.com", name: "Ada Obi", password: PASSWORD, acceptTerms: true }))).toBe("invalid");
    const { userId } = await acceptInvitation({ token: tokenOf(res.link), email: "ada@abcpharma.com", name: "Ada Obi", password: PASSWORD, acceptTerms: true });
    const admin = (await loadActor(getDb(), userId, m.id))!;
    expect(admin.membership?.manufacturerId).toBe(m.id);
    expect(can(admin, "roles:manage")).toBe(true);
    expect(can(admin, "team:invite")).toBe(true);
    // Single use.
    expect(await code(acceptInvitation({ token: tokenOf(res.link), email: "ada@abcpharma.com", name: "Ada Obi", password: PASSWORD, acceptTerms: true }))).toBe("conflict");
    expect((await getInvitationByToken(tokenOf(res.link))).state).toBe("accepted");
  });

  it("refuses provisioning by anyone other than platform administration", async () => {
    const t = await makeTenant("OKL");
    expect(await code(provisionManufacturer(t.actors.owner, { legalName: "X Ltd", rcNumber: "RC-X", industry: "Food", hqState: "LA", contactName: "X", contactEmail: "x@x.test", contactTitle: "MD" }, BASE))).toBe("forbidden");
  });

  it("records public demo requests for the platform team", async () => {
    const base = { name: "Prospect", email: "p@company.test", company: "Company Ltd", jobTitle: "Head of Quality", country: "Nigeria" };
    expect(await code(submitDemoRequest({ ...base, jobTitle: "" }, "client-1"))).toBe("invalid");
    expect(await code(submitDemoRequest({ ...base, companySize: "About 10" }, "client-1"))).toBe("invalid");
    await submitDemoRequest({ ...base, companySize: COMPANY_SIZES[1], objective: DEMO_OBJECTIVES[0] }, "client-1");
    const rows = await getDb().select().from(schema.demoRequests);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("new");
    expect(rows[0].companySize).toBe(COMPANY_SIZES[1]);
    expect(rows[0].objective).toBe(DEMO_OBJECTIVES[0]);
  });
});

describe("roles and permissions", () => {
  it("creates, lists and edits custom roles; permissions are independent of hierarchy", async () => {
    const { admin } = await provision(platform, "ABC");
    const ops = await createRole(admin, { name: "Operations Director", permissions: ["batch:view", "team:view"] });
    const qa = await createRole(admin, { name: "Quality Assurance Manager", parentRoleId: ops.id, permissions: ["batch:view", "batch:release"] });
    const roles = await listRoles(admin);
    expect(roles.map((r) => r.name)).toEqual(expect.arrayContaining(["Organization Administrator", "Operations Director", "Quality Assurance Manager"]));
    // A role lower in the hierarchy can hold permissions its manager role does not.
    expect(roles.find((r) => r.id === qa.id)!.permissions).toContain("batch:release");
    expect(roles.find((r) => r.id === ops.id)!.permissions).not.toContain("batch:release");
    await updateRole(admin, qa.id, { name: "QA Manager", parentRoleId: ops.id, permissions: ["batch:view"] });
    const [updated] = (await listRoles(admin)).filter((r) => r.id === qa.id);
    expect(updated.name).toBe("QA Manager");
    expect(updated.permissions).toEqual(["batch:view"]);
    expect(await code(createRole(admin, { name: "qa manager", permissions: [] }))).toBe("conflict");
    expect(await code(createRole(admin, { name: "Bad", permissions: ["superuser"] }))).toBe("invalid");
  });

  it("prevents granting permissions the editor does not hold", async () => {
    const { admin } = await provision(platform, "ABC");
    const roleManager = await createRole(admin, { name: "People Lead", permissions: ["roles:manage", "team:view", "batch:view"] });
    const lead = await join(admin, "lead@abc.test", roleManager.id);
    expect(await code(createRole(lead, { name: "Release Officer", permissions: ["batch:release"] }))).toBe("forbidden");
    expect(await code(createRole(lead, { name: "Viewer", permissions: ["batch:view"] }))).toBe("ok");
    // Employees without role management are rejected and the denial is audited.
    const viewer = await join(admin, "viewer@abc.test", (await listRoles(admin)).find((r) => r.name === "Viewer")!.id);
    expect(await code(createRole(viewer, { name: "Anything", permissions: [] }))).toBe("forbidden");
    const denials = await getDb().select().from(schema.auditEvents).where(and(eq(schema.auditEvents.actorId, viewer.userId), eq(schema.auditEvents.decision, "deny")));
    expect(denials.length).toBeGreaterThan(0);
  });

  it("archives roles only when nobody depends on them, moving child roles up", async () => {
    const { admin } = await provision(platform, "ABC");
    const mid = await createRole(admin, { name: "Head of Manufacturing", permissions: ["batch:view"] });
    const child = await createRole(admin, { name: "Production Supervisor", parentRoleId: mid.id, permissions: ["batch:view"] });
    await join(admin, "sup@abc.test", child.id);
    expect(await code(archiveRole(admin, child.id))).toBe("conflict");
    await archiveRole(admin, mid.id);
    const roles = await listRoles(admin);
    expect(roles.find((r) => r.id === mid.id)).toBeUndefined();
    expect(roles.find((r) => r.id === child.id)!.parentRoleId).toBeNull();
    const root = roles.find((r) => r.isRoot)!;
    expect(await code(archiveRole(admin, root.id))).toBe("conflict");
  });
});

describe("organizational hierarchy", () => {
  it("persists drag-and-drop changes and rejects invalid structures", async () => {
    const { admin } = await provision(platform, "ABC");
    const root = (await listRoles(admin)).find((r) => r.isRoot)!;
    const ops = await createRole(admin, { name: "Operations Director", parentRoleId: root.id, permissions: [] });
    const prod = await createRole(admin, { name: "Production Manager", parentRoleId: ops.id, permissions: [] });
    const qa = await createRole(admin, { name: "Quality Manager", parentRoleId: ops.id, permissions: [] });
    const nodes = (overrides: Record<string, string | null>) =>
      [root, ops, prod, qa].map((r, i) => ({ id: r.id, parentId: r.id in overrides ? overrides[r.id] : r.parentRoleId, position: i }));

    // Move Quality Manager to report to Production Manager, then reload from the database.
    expect((await saveHierarchy(admin, root.id, nodes({ [qa.id]: prod.id }))).changed).toBeGreaterThan(0);
    const after = await listRoles(admin);
    expect(after.find((r) => r.id === qa.id)!.parentRoleId).toBe(prod.id);

    expect(await code(saveHierarchy(admin, root.id, nodes({ [qa.id]: prod.id, [ops.id]: qa.id })))).toBe("invalid"); // cycle
    expect(await code(saveHierarchy(admin, root.id, nodes({ [qa.id]: qa.id })))).toBe("invalid"); // self
    expect(await code(saveHierarchy(admin, root.id, nodes({ [root.id]: ops.id })))).toBe("invalid"); // root under child
    expect(await code(saveHierarchy(admin, root.id, nodes({}).slice(0, 3)))).toBe("invalid"); // stale structure
    // Previous valid hierarchy is intact after rejected saves.
    expect((await listRoles(admin)).find((r) => r.id === qa.id)!.parentRoleId).toBe(prod.id);

    // Changing the top role swaps cleanly.
    await saveHierarchy(admin, ops.id, [
      { id: ops.id, parentId: null, position: 0 },
      { id: root.id, parentId: ops.id, position: 0 },
      { id: prod.id, parentId: ops.id, position: 1 },
      { id: qa.id, parentId: prod.id, position: 0 },
    ]);
    const swapped = await listRoles(admin);
    expect(swapped.find((r) => r.isRoot)!.id).toBe(ops.id);
  });

  it("rejects cross-organization parents and cycles at the database level too", async () => {
    const a = await provision(platform, "ABC");
    const b = await provision(platform, "XYZ");
    const roleA = await createRole(a.admin, { name: "Role A", permissions: [] });
    const roleB = await createRole(b.admin, { name: "Role B", permissions: [] });
    expect(await code(createRole(a.admin, { name: "Sneaky", parentRoleId: roleB.id, permissions: [] }))).toBe("not_found");
    const rootA = (await listRoles(a.admin)).find((r) => r.isRoot)!;
    expect(await code(saveHierarchy(a.admin, rootA.id, [{ id: rootA.id, parentId: null, position: 0 }, { id: roleA.id, parentId: roleB.id, position: 0 }]))).toBe("invalid");
    const db = getDb();
    expect(await code(db.update(schema.orgRoles).set({ parentRoleId: roleB.id }).where(eq(schema.orgRoles.id, roleA.id)))).toBe("db:23503");
    await db.update(schema.orgRoles).set({ parentRoleId: rootA.id }).where(eq(schema.orgRoles.id, roleA.id));
    expect(await code(db.update(schema.orgRoles).set({ parentRoleId: roleA.id }).where(eq(schema.orgRoles.id, rootA.id)))).toBe("db:23514");
  });
});

describe("employee invitations and membership", () => {
  it("invites by company email, enforces domains, and activates with the role's permissions", async () => {
    const { admin, manufacturerId } = await provision(platform, "ABC", { emailDomains: "abc.test, abc-group.test", enforceEmailDomains: true });
    const qa = await createRole(admin, { name: "Quality Assurance Manager", department: "Quality Assurance", permissions: ["batch:view", "batch:release"] });
    expect(await code(inviteMember(admin, { name: "Jane", email: "jane@gmail.com", roleId: qa.id }, BASE))).toBe("invalid");
    const res = await inviteMember(admin, { name: "Jane Doe", email: "Jane@ABC-group.test", roleId: qa.id }, BASE);
    expect(res.email).toBe("jane@abc-group.test");
    expect(await code(inviteMember(admin, { name: "Jane", email: "jane@abc-group.test", roleId: qa.id }, BASE))).toBe("conflict");
    const [inv] = await getDb().select().from(schema.memberInvitations).where(eq(schema.memberInvitations.id, res.invitationId));
    expect(inv.manufacturerId).toBe(manufacturerId);
    expect(inv.department).toBe("Quality Assurance");

    const { userId } = await acceptInvitation({ token: tokenOf(res.link), email: "jane@abc-group.test", name: "Jane Doe", password: PASSWORD, acceptTerms: true });
    const jane = (await loadActor(getDb(), userId, manufacturerId))!;
    expect(jane.membership?.manufacturerId).toBe(manufacturerId);
    expect(jane.membership?.orgRole?.name).toBe("Quality Assurance Manager");
    expect(can(jane, "batch:release", { manufacturerId })).toBe(true);
    expect(can(jane, "team:view")).toBe(false);
    expect(await code(listMembers(jane))).toBe("forbidden");
    expect(await code(changeMemberRole(jane, jane.membership!.id, qa.id))).toBe("forbidden");
  });

  it("handles expiry, revocation and one organization per person", async () => {
    const a = await provision(platform, "ABC");
    const b = await provision(platform, "XYZ");
    const role = await createRole(a.admin, { name: "Inventory Officer", permissions: ["batch:view"] });

    const expiring = await inviteMember(a.admin, { name: "Late", email: "late@abc.test", roleId: role.id }, BASE);
    await getDb().update(schema.memberInvitations).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.memberInvitations.id, expiring.invitationId));
    expect(await code(acceptInvitation({ token: tokenOf(expiring.link), email: "late@abc.test", name: "Late", password: PASSWORD, acceptTerms: true }))).toBe("invalid");
    expect((await getDb().select().from(schema.memberInvitations).where(eq(schema.memberInvitations.id, expiring.invitationId)))[0].status).toBe("expired");

    const revoked = await inviteMember(a.admin, { name: "Gone", email: "gone@abc.test", roleId: role.id }, BASE);
    await revokeInvitation(a.admin, revoked.invitationId);
    expect(await code(acceptInvitation({ token: tokenOf(revoked.link), email: "gone@abc.test", name: "Gone", password: PASSWORD, acceptTerms: true }))).toBe("invalid");

    // XYZ's administrator cannot be invited into ABC, and cannot touch ABC's records.
    expect(await code(inviteMember(a.admin, { name: "XYZ admin", email: "admin@xyz.test", roleId: role.id }, BASE))).toBe("conflict");
    expect(await code(revokeInvitation(b.admin, expiring.invitationId))).toBe("not_found");
    expect(await code(inviteMember(b.admin, { name: "Xavier", email: "x@xyz.test", roleId: role.id }, BASE))).toBe("not_found");
    const member = await join(a.admin, "member@abc.test", role.id);
    expect(await code(setMemberStatus(b.admin, member.membership!.id, "suspended"))).toBe("not_found");
    expect(await code(changeMemberRole(b.admin, member.membership!.id, role.id))).toBe("not_found");
  });

  it("suspends, reactivates and removes members, revoking access immediately", async () => {
    const { admin, manufacturerId } = await provision(platform, "ABC");
    const role = await createRole(admin, { name: "Verification Officer", permissions: ["risk:manage"] });
    const other = await createRole(admin, { name: "Auditor", permissions: ["audit:read"] });
    const emp = await join(admin, "emp@abc.test", role.id);
    await changeMemberRole(admin, emp.membership!.id, other.id);
    expect((await loadActor(getDb(), emp.userId, manufacturerId))!.membership?.orgRole?.name).toBe("Auditor");
    await setMemberStatus(admin, emp.membership!.id, "suspended");
    expect((await loadActor(getDb(), emp.userId, manufacturerId))!.membership).toBeNull();
    await setMemberStatus(admin, emp.membership!.id, "active");
    expect((await loadActor(getDb(), emp.userId, manufacturerId))!.membership).not.toBeNull();
    await setMemberStatus(admin, emp.membership!.id, "removed");
    expect(await loadActor(getDb(), emp.userId, manufacturerId)).toBeNull();
    expect(await code(setMemberStatus(admin, admin.membership!.id, "suspended"))).toBe("forbidden");
  });

  it("protects the last active administrator", async () => {
    const { admin } = await provision(platform, "ABC");
    const root = (await listRoles(admin)).find((r) => r.isRoot)!;
    expect(await code(updateRole(admin, root.id, { name: root.name, permissions: root.permissions.filter((p) => p !== "team:manage") }))).toBe("conflict");
    // With a second administrator, the change is allowed.
    const coAdmin = await join(admin, "co@abc.test", root.id);
    expect(coAdmin.membership?.orgRole?.id).toBe(root.id);
    const deputy = await createRole(admin, { name: "Deputy", permissions: ["team:manage", "roles:manage", "team:view"] });
    await changeMemberRole(admin, coAdmin.membership!.id, deputy.id);
    const deputyActor = (await loadActor(getDb(), coAdmin.userId, coAdmin.membership!.manufacturerId))!;
    expect(await code(setMemberStatus(deputyActor, admin.membership!.id, "removed"))).toBe("forbidden"); // deputy lacks the admin's permissions
  });
});

describe("profile, audit and existing organizations", () => {
  it("updates the company profile with validation and audits organization changes", async () => {
    const { admin, manufacturerId } = await provision(platform, "ABC");
    expect(await code(updateOrganizationProfile(admin, { enforceEmailDomains: true }))).toBe("invalid");
    await updateOrganizationProfile(admin, { tradingName: "ABC", emailDomains: "abc.test", enforceEmailDomains: true, website: "abc.test" });
    const [m] = await getDb().select().from(schema.manufacturers).where(eq(schema.manufacturers.id, manufacturerId));
    expect(m.website).toBe("https://abc.test");
    const actions = (await getDb().select({ action: schema.auditEvents.action }).from(schema.auditEvents).where(eq(schema.auditEvents.manufacturerId, manufacturerId))).map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(["manufacturer.provision", "org.invitation_accept", "org.profile_update"]));
  });

  it("maps legacy role templates to custom roles idempotently without changing access", async () => {
    const t = await makeTenant("OKL");
    const before = await loadActor(getDb(), t.actors.qa.userId, t.manufacturer.id);
    const report = await backfillOrgRoles();
    expect(report.manufacturers).toBe(1);
    expect(report.unmapped).toHaveLength(0);
    const after = (await loadActor(getDb(), t.actors.qa.userId, t.manufacturer.id))!;
    expect(after.membership?.orgRole?.name).toBe("Quality Assurance Officer");
    expect([...new Set(after.membership!.orgRole!.permissions)].sort()).toEqual([...(before ? (await import("@/lib/authz")).memberPermissions(before.membership) : new Set())].sort());
    expect((await backfillOrgRoles()).manufacturers).toBe(0);
    const [{ n }] = await getDb().select({ n: sql<number>`count(*)::int` }).from(schema.orgRoles).where(and(eq(schema.orgRoles.manufacturerId, t.manufacturer.id), eq(schema.orgRoles.isRoot, true)));
    expect(n).toBe(1);
  });
});
