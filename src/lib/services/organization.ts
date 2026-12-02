import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, max, ne, sql } from "drizzle-orm";
import { getDb, schema as s, type DbOrTx, type Tx } from "@/db";
import { appendAudit } from "@/lib/audit";
import { authorize, authorizePlatform, memberPermissions, templatePermissions, type Actor, type Permission } from "@/lib/authz";
import { isUniqueViolation, pgErrorCode } from "@/lib/db-errors";
import { invitationEmail, sendEmail, type DeliveryResult } from "@/lib/email";
import { conflict, forbidden, invalid, notFound } from "@/lib/errors";
import { isState } from "@/lib/geo";
import { hashPassword, sha256 } from "@/lib/password";
import { ADMIN_PERMISSIONS, isPermissionKey, PERMISSION_KEYS, type PermissionKey } from "@/lib/permissions";
import { hit } from "@/lib/ratelimit";
import { nextManufacturerPrefix } from "./onboarding";

export const INVITATION_TTL_DAYS = 7;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------- helpers

function text(value: unknown, label: string, { min = 0, max: maxLen = 200 }: { min?: number; max?: number } = {}) {
  const v = String(value ?? "").trim();
  if (v.length < min) throw invalid(min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`);
  if (v.length > maxLen) throw invalid(`${label} is too long.`);
  return v;
}
const optional = (value: unknown, label: string, maxLen = 200) => {
  const v = text(value, label, { max: maxLen });
  return v ? v : null;
};

export function normalizeEmail(value: string) {
  const email = String(value ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) throw invalid("Enter a valid email address.");
  return email;
}

export function normalizeDomains(value: string | string[]) {
  const list = (Array.isArray(value) ? value : value.split(/[\s,;]+/))
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
  for (const d of list) if (!/^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) throw invalid(`"${d}" is not a valid email domain.`);
  return [...new Set(list)];
}

const domainOf = (email: string) => email.slice(email.lastIndexOf("@") + 1);

function tenantOf(actor: Actor) {
  if (!actor.membership) throw forbidden();
  return actor.membership.manufacturerId;
}

/** Organization-level permission check (requires an organization-wide grant), audited on denial. */
async function requireOrg(actor: Actor, permission: Permission, resource?: { type: string; id: string }) {
  const manufacturerId = tenantOf(actor);
  await authorize(actor, permission, { manufacturerId }, resource);
  return manufacturerId;
}

function assertUuid(id: string) {
  if (!UUID_RE.test(id)) throw notFound();
}

function sanitizePermissions(keys: string[]): PermissionKey[] {
  const out = [...new Set(keys)];
  for (const k of out) if (!isPermissionKey(k)) throw invalid(`Unknown permission "${k}".`);
  return out as PermissionKey[];
}

const isAdmin = (perms: Set<string>) => ADMIN_PERMISSIONS.every((p) => perms.has(p));

/** Effective permissions of every active member of a manufacturer, computed from database state. */
async function activeMemberPermissions(db: DbOrTx, manufacturerId: string, overrides: { roles?: Map<string, Set<string>> } = {}) {
  const members = await db
    .select({ id: s.organizationMemberships.id, userId: s.organizationMemberships.userId, orgRoleId: s.organizationMemberships.orgRoleId })
    .from(s.organizationMemberships)
    .where(and(eq(s.organizationMemberships.manufacturerId, manufacturerId), eq(s.organizationMemberships.status, "active")));
  const roleIds = [...new Set(members.map((m) => m.orgRoleId).filter((x): x is string => !!x))];
  const [rolePerms, roleRows, legacy] = await Promise.all([
    roleIds.length ? db.select().from(s.orgRolePermissions).where(inArray(s.orgRolePermissions.roleId, roleIds)) : [],
    roleIds.length ? db.select({ id: s.orgRoles.id, status: s.orgRoles.status }).from(s.orgRoles).where(inArray(s.orgRoles.id, roleIds)) : [],
    members.length ? db.select().from(s.membershipRoles).where(inArray(s.membershipRoles.membershipId, members.map((m) => m.id))) : [],
  ]);
  const byRole = new Map<string, Set<string>>();
  for (const r of roleRows) byRole.set(r.id, new Set());
  for (const p of rolePerms) if (roleRows.find((r) => r.id === p.roleId)?.status === "active") byRole.get(p.roleId)?.add(p.permissionKey);
  for (const [id, set] of overrides.roles ?? []) byRole.set(id, set);
  return members.map((m) => ({
    ...m,
    perms: m.orgRoleId ? byRole.get(m.orgRoleId) ?? new Set<string>() : (templatePermissions(legacy.filter((l) => l.membershipId === m.id).map((l) => l.roleKey)) as Set<string>),
  }));
}

function assertWithinActor(actor: Actor, perms: Iterable<string>, message: string) {
  const mine = memberPermissions(actor.membership) as Set<string>;
  for (const p of perms) if (!mine.has(p)) throw forbidden(message);
}

async function lockTenant(tx: Tx, manufacturerId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`org:${manufacturerId}`}))`);
}

const audit = (tx: Tx, actor: Actor, manufacturerId: string, action: string, resourceType: string, resourceId: string | null, detail: Record<string, unknown> = {}) =>
  appendAudit(tx, { manufacturerId, actorType: "user", actorId: actor.userId, action, resourceType, resourceId, decision: "allow", detail });

// ---------------------------------------------------------------- profile

export async function getOrganizationProfile(actor: Actor) {
  const manufacturerId = tenantOf(actor);
  const db = getDb();
  const [m] = await db.select().from(s.manufacturers).where(eq(s.manufacturers.id, manufacturerId));
  if (!m) throw notFound();
  const perms = await activeMemberPermissions(db, manufacturerId);
  const adminUserIds = perms.filter((p) => isAdmin(p.perms)).map((p) => p.userId);
  const admins = adminUserIds.length ? await db.select({ id: s.users.id, name: s.users.name, email: s.users.email, title: s.users.title }).from(s.users).where(inArray(s.users.id, adminUserIds)) : [];
  return { manufacturer: m, admins, memberCount: perms.length };
}

export type ProfileInput = {
  tradingName?: string; address?: string; officialEmail?: string; phone?: string; website?: string;
  contactName?: string; contactEmail?: string; contactPhone?: string; contactTitle?: string;
  emailDomains?: string; enforceEmailDomains?: boolean;
};

export async function updateOrganizationProfile(actor: Actor, input: ProfileInput) {
  const manufacturerId = await requireOrg(actor, "org:manage", { type: "manufacturer", id: tenantOf(actor) });
  const values = {
    tradingName: optional(input.tradingName, "Trading name", 180),
    address: optional(input.address, "Address", 400),
    officialEmail: input.officialEmail?.trim() ? normalizeEmail(input.officialEmail) : null,
    phone: optional(input.phone, "Phone", 40),
    website: optional(input.website, "Website", 200),
    contactName: optional(input.contactName, "Contact name", 140),
    contactEmail: input.contactEmail?.trim() ? normalizeEmail(input.contactEmail) : null,
    contactPhone: optional(input.contactPhone, "Contact phone", 40),
    contactTitle: optional(input.contactTitle, "Contact designation", 120),
    emailDomains: normalizeDomains(input.emailDomains ?? ""),
    enforceEmailDomains: Boolean(input.enforceEmailDomains),
  };
  if (values.website && !/^https?:\/\//i.test(values.website)) values.website = `https://${values.website}`;
  if (values.enforceEmailDomains && !values.emailDomains.length) throw invalid("Add at least one approved email domain before enforcing domain restrictions.");
  await getDb().transaction(async (tx) => {
    const [before] = await tx.select().from(s.manufacturers).where(eq(s.manufacturers.id, manufacturerId)).for("update");
    await tx.update(s.manufacturers).set({ ...values, updatedAt: new Date() }).where(eq(s.manufacturers.id, manufacturerId));
    const changed = Object.keys(values).filter((k) => JSON.stringify((before as Record<string, unknown>)[k] ?? null) !== JSON.stringify((values as Record<string, unknown>)[k] ?? null));
    await audit(tx, actor, manufacturerId, "org.profile_update", "manufacturer", manufacturerId, { changed });
  });
}

// ---------------------------------------------------------------- roles

export type RoleInput = { name: string; description?: string; department?: string; designation?: string; parentRoleId?: string | null; permissions: string[] };

export async function listRoles(actor: Actor) {
  const manufacturerId = tenantOf(actor);
  const db = getDb();
  const roles = await db.select().from(s.orgRoles).where(and(eq(s.orgRoles.manufacturerId, manufacturerId), eq(s.orgRoles.status, "active"))).orderBy(asc(s.orgRoles.position), asc(s.orgRoles.createdAt));
  const ids = roles.map((r) => r.id);
  const [perms, members, invites] = await Promise.all([
    ids.length ? db.select().from(s.orgRolePermissions).where(inArray(s.orgRolePermissions.roleId, ids)) : [],
    ids.length
      ? db
          .select({ roleId: s.organizationMemberships.orgRoleId, membershipId: s.organizationMemberships.id, status: s.organizationMemberships.status, name: s.users.name, email: s.users.email })
          .from(s.organizationMemberships)
          .innerJoin(s.users, eq(s.users.id, s.organizationMemberships.userId))
          .where(and(eq(s.organizationMemberships.manufacturerId, manufacturerId), inArray(s.organizationMemberships.orgRoleId, ids), ne(s.organizationMemberships.status, "removed")))
      : [],
    ids.length
      ? db.select({ roleId: s.memberInvitations.orgRoleId }).from(s.memberInvitations).where(and(eq(s.memberInvitations.manufacturerId, manufacturerId), eq(s.memberInvitations.status, "pending")))
      : [],
  ]);
  return roles.map((r) => ({
    ...r,
    permissions: perms.filter((p) => p.roleId === r.id).map((p) => p.permissionKey).filter(isPermissionKey),
    members: members.filter((m) => m.roleId === r.id),
    pendingInvites: invites.filter((i) => i.roleId === r.id).length,
  }));
}

async function loadRole(db: DbOrTx, manufacturerId: string, roleId: string) {
  assertUuid(roleId);
  const [role] = await db.select().from(s.orgRoles).where(and(eq(s.orgRoles.id, roleId), eq(s.orgRoles.manufacturerId, manufacturerId), eq(s.orgRoles.status, "active")));
  if (!role) throw notFound("Role not found.");
  return role;
}

async function wouldCreateCycle(db: DbOrTx, roleId: string, newParentId: string) {
  if (roleId === newParentId) return true;
  const rows = await db.execute<{ id: string }>(sql`
    with recursive anc(id, parent_role_id, depth) as (
      select id, parent_role_id, 1 from org_roles where id = ${newParentId}
      union all select r.id, r.parent_role_id, a.depth + 1 from org_roles r join anc a on r.id = a.parent_role_id where a.depth < 1000
    ) select id from anc where id = ${roleId} limit 1`);
  return rows.rows.length > 0;
}

async function ensureAdminContinuity(tx: Tx, manufacturerId: string, changes: { roles?: Map<string, Set<string>>; membership?: { id: string; orgRoleId?: string | null; leaving?: boolean } }) {
  // "Before" is the current database state; "after" applies the proposed role or membership change.
  const before = (await activeMemberPermissions(tx, manufacturerId)).filter((m) => isAdmin(m.perms)).length;
  const members = await activeMemberPermissions(tx, manufacturerId, { roles: changes.roles });
  let after = 0;
  for (const m of members) {
    if (changes.membership && m.id === changes.membership.id) {
      if (changes.membership.leaving) continue;
      if (changes.membership.orgRoleId !== undefined) {
        const perms = await rolePermissionSet(tx, changes.membership.orgRoleId, changes.roles);
        if (isAdmin(perms)) after++;
        continue;
      }
    }
    if (isAdmin(m.perms)) after++;
  }
  if (before > 0 && after === 0) throw conflict("This change would leave the organization without an active administrator (someone who can manage members and roles).");
}

async function rolePermissionSet(db: DbOrTx, roleId: string | null, overrides?: Map<string, Set<string>>) {
  if (!roleId) return new Set<string>();
  if (overrides?.has(roleId)) return overrides.get(roleId)!;
  const rows = await db.select({ key: s.orgRolePermissions.permissionKey }).from(s.orgRolePermissions).where(eq(s.orgRolePermissions.roleId, roleId));
  return new Set(rows.map((r) => r.key));
}

export async function createRole(actor: Actor, input: RoleInput) {
  const manufacturerId = await requireOrg(actor, "roles:manage");
  const name = text(input.name, "Role name", { min: 2, max: 80 });
  const permissions = sanitizePermissions(input.permissions);
  assertWithinActor(actor, permissions, "You can only grant permissions that you hold yourself.");
  try {
    return await getDb().transaction(async (tx) => {
      await lockTenant(tx, manufacturerId);
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(s.orgRoles).where(and(eq(s.orgRoles.manufacturerId, manufacturerId), eq(s.orgRoles.status, "active")));
      let parentRoleId: string | null = input.parentRoleId || null;
      if (parentRoleId) await loadRole(tx, manufacturerId, parentRoleId);
      const isRoot = n === 0;
      if (isRoot) parentRoleId = null;
      const [{ pos }] = await tx
        .select({ pos: max(s.orgRoles.position) })
        .from(s.orgRoles)
        .where(and(eq(s.orgRoles.manufacturerId, manufacturerId), parentRoleId ? eq(s.orgRoles.parentRoleId, parentRoleId) : isNull(s.orgRoles.parentRoleId)));
      const [role] = await tx
        .insert(s.orgRoles)
        .values({
          manufacturerId,
          name,
          description: text(input.description, "Description", { max: 600 }),
          department: optional(input.department, "Department", 80),
          designation: optional(input.designation, "Designation", 80),
          parentRoleId,
          isRoot,
          position: (pos ?? -1) + 1,
          createdBy: actor.userId,
        })
        .returning();
      if (permissions.length) await tx.insert(s.orgRolePermissions).values(permissions.map((permissionKey) => ({ roleId: role.id, permissionKey })));
      await audit(tx, actor, manufacturerId, "org.role_create", "org_role", role.id, { name, parentRoleId, isRoot, permissions });
      return role;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("A role with this name already exists.");
    throw error;
  }
}

export async function updateRole(actor: Actor, roleId: string, input: RoleInput) {
  const manufacturerId = await requireOrg(actor, "roles:manage", { type: "org_role", id: roleId });
  const name = text(input.name, "Role name", { min: 2, max: 80 });
  const permissions = sanitizePermissions(input.permissions);
  try {
    await getDb().transaction(async (tx) => {
      await lockTenant(tx, manufacturerId);
      const role = await loadRole(tx, manufacturerId, roleId);
      const current = await rolePermissionSet(tx, roleId);
      const added = permissions.filter((p) => !current.has(p));
      const removed = [...current].filter((p) => !permissions.includes(p as PermissionKey));
      assertWithinActor(actor, added, "You can only grant permissions that you hold yourself.");
      let parentRoleId = role.isRoot ? null : input.parentRoleId === undefined ? role.parentRoleId : input.parentRoleId || null;
      if (parentRoleId) {
        await loadRole(tx, manufacturerId, parentRoleId);
        if (await wouldCreateCycle(tx, roleId, parentRoleId)) throw invalid("A role cannot report to itself or to one of the roles that reports to it.");
      }
      if (removed.length) await ensureAdminContinuity(tx, manufacturerId, { roles: new Map([[roleId, new Set<string>(permissions)]]) });
      await tx
        .update(s.orgRoles)
        .set({
          name,
          description: text(input.description, "Description", { max: 600 }),
          department: optional(input.department, "Department", 80),
          designation: optional(input.designation, "Designation", 80),
          parentRoleId,
          updatedAt: new Date(),
        })
        .where(eq(s.orgRoles.id, roleId));
      if (removed.length) await tx.delete(s.orgRolePermissions).where(and(eq(s.orgRolePermissions.roleId, roleId), inArray(s.orgRolePermissions.permissionKey, removed)));
      if (added.length) await tx.insert(s.orgRolePermissions).values(added.map((permissionKey) => ({ roleId, permissionKey })));
      await audit(tx, actor, manufacturerId, "org.role_update", "org_role", roleId, { name, parentRoleId, added, removed });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("A role with this name already exists.");
    if (pgErrorCode(error) === "23514") throw invalid("That reporting line would create a loop.");
    throw error;
  }
}

/** Archives a role. Members and pending invitations must be moved first; child roles move up to its parent. */
export async function archiveRole(actor: Actor, roleId: string) {
  const manufacturerId = await requireOrg(actor, "roles:manage", { type: "org_role", id: roleId });
  await getDb().transaction(async (tx) => {
    await lockTenant(tx, manufacturerId);
    const role = await loadRole(tx, manufacturerId, roleId);
    if (role.isRoot) throw conflict("The top role of your organization cannot be archived. Make another role the top role first.");
    const [{ members }] = await tx
      .select({ members: sql<number>`count(*)::int` })
      .from(s.organizationMemberships)
      .where(and(eq(s.organizationMemberships.orgRoleId, roleId), ne(s.organizationMemberships.status, "removed")));
    if (members > 0) throw conflict(`This role is assigned to ${members} member${members === 1 ? "" : "s"}. Assign them another role first.`);
    const [{ invites }] = await tx
      .select({ invites: sql<number>`count(*)::int` })
      .from(s.memberInvitations)
      .where(and(eq(s.memberInvitations.orgRoleId, roleId), eq(s.memberInvitations.status, "pending")));
    if (invites > 0) throw conflict("This role has pending invitations. Revoke them or change their role first.");
    const children = await tx.select({ id: s.orgRoles.id }).from(s.orgRoles).where(and(eq(s.orgRoles.parentRoleId, roleId), eq(s.orgRoles.status, "active")));
    if (children.length) await tx.update(s.orgRoles).set({ parentRoleId: role.parentRoleId, updatedAt: new Date() }).where(inArray(s.orgRoles.id, children.map((c) => c.id)));
    await tx.update(s.orgRoles).set({ status: "archived", parentRoleId: null, updatedAt: new Date() }).where(eq(s.orgRoles.id, roleId));
    await audit(tx, actor, manufacturerId, "org.role_archive", "org_role", roleId, { name: role.name, reparentedChildren: children.length, newParent: role.parentRoleId });
  });
}

// ---------------------------------------------------------------- hierarchy

export type HierarchyNode = { id: string; parentId: string | null; position: number };

/**
 * Validates and persists a complete reporting structure atomically.
 * Rules: one root, no self or circular reporting, parents in the same organization,
 * and the submitted structure must describe every active role (so stale edits are rejected).
 */
export async function saveHierarchy(actor: Actor, rootId: string, nodes: HierarchyNode[]) {
  const manufacturerId = await requireOrg(actor, "roles:manage");
  if (!Array.isArray(nodes) || nodes.length > 2000) throw invalid("Invalid hierarchy.");
  return getDb().transaction(async (tx) => {
    await lockTenant(tx, manufacturerId);
    const roles = await tx.select().from(s.orgRoles).where(and(eq(s.orgRoles.manufacturerId, manufacturerId), eq(s.orgRoles.status, "active")));
    const known = new Map(roles.map((r) => [r.id, r]));
    const byId = new Map<string, HierarchyNode>();
    for (const n of nodes) {
      if (!n || typeof n.id !== "string" || !known.has(n.id)) throw invalid("The hierarchy refers to a role that does not exist in your organization. Reload and try again.");
      if (byId.has(n.id)) throw invalid("A role appears twice in the hierarchy.");
      if (n.parentId !== null && (typeof n.parentId !== "string" || !known.has(n.parentId))) throw invalid("A role reports to a role outside your organization.");
      if (n.parentId === n.id) throw invalid("A role cannot report to itself.");
      if (!Number.isInteger(n.position) || n.position < 0) throw invalid("Invalid role position.");
      byId.set(n.id, n);
    }
    if (byId.size !== known.size) throw invalid("Your organization's roles changed while you were editing. Reload to see the latest structure.");
    const root = byId.get(rootId);
    if (!root) throw invalid("Choose a top role for your organization.");
    if (root.parentId !== null) throw invalid("The top role cannot report to another role.");
    for (const n of byId.values()) {
      const seen = new Set<string>([n.id]);
      let p = n.parentId;
      while (p) {
        if (seen.has(p)) throw invalid("These changes would create a circular reporting line.");
        seen.add(p);
        p = byId.get(p)!.parentId;
      }
    }
    const moved = [...byId.values()].filter((n) => {
      const r = known.get(n.id)!;
      return r.parentRoleId !== n.parentId || r.position !== n.position || r.isRoot !== (n.id === rootId);
    });
    if (!moved.length) return { changed: 0 };
    const now = new Date();
    // Two phases keep every intermediate state acyclic and single-rooted for the database guards.
    await tx.update(s.orgRoles).set({ isRoot: false, parentRoleId: null, updatedAt: now }).where(inArray(s.orgRoles.id, moved.map((m) => m.id)));
    if (moved.some((m) => m.id === rootId) || known.get(rootId)?.isRoot !== true) {
      await tx.update(s.orgRoles).set({ isRoot: false }).where(and(eq(s.orgRoles.manufacturerId, manufacturerId), eq(s.orgRoles.isRoot, true)));
    }
    for (const n of moved) {
      await tx.update(s.orgRoles).set({ parentRoleId: n.parentId, position: n.position, isRoot: n.id === rootId, updatedAt: now }).where(eq(s.orgRoles.id, n.id));
    }
    await audit(tx, actor, manufacturerId, "org.hierarchy_update", "manufacturer", manufacturerId, {
      rootId,
      changes: moved.map((n) => ({ role: known.get(n.id)!.name, from: known.get(n.id)!.parentRoleId, to: n.parentId, position: n.position })),
    });
    return { changed: moved.length };
  });
}

// ---------------------------------------------------------------- members & invitations

export async function listMembers(actor: Actor) {
  const manufacturerId = await requireOrg(actor, "team:view");
  const db = getDb();
  const [members, invites, roles, grants, legacy, factories, lines] = await Promise.all([
    db
      .select({
        id: s.organizationMemberships.id,
        userId: s.users.id,
        name: s.users.name,
        email: s.users.email,
        title: s.users.title,
        status: s.organizationMemberships.status,
        orgRoleId: s.organizationMemberships.orgRoleId,
        department: s.organizationMemberships.department,
        designation: s.organizationMemberships.designation,
        joinedAt: s.organizationMemberships.joinedAt,
        createdAt: s.organizationMemberships.createdAt,
        lastActive: sql<Date | null>`(select max(created_at) from sessions where sessions.user_id = ${s.users.id})`,
      })
      .from(s.organizationMemberships)
      .innerJoin(s.users, eq(s.users.id, s.organizationMemberships.userId))
      .where(and(eq(s.organizationMemberships.manufacturerId, manufacturerId), ne(s.organizationMemberships.status, "removed")))
      .orderBy(asc(s.users.name)),
    db
      .select({ i: s.memberInvitations, invitedByName: s.users.name })
      .from(s.memberInvitations)
      .leftJoin(s.users, eq(s.users.id, s.memberInvitations.invitedBy))
      .where(and(eq(s.memberInvitations.manufacturerId, manufacturerId), ne(s.memberInvitations.status, "accepted")))
      .orderBy(desc(s.memberInvitations.createdAt))
      .limit(200),
    db.select({ id: s.orgRoles.id, name: s.orgRoles.name, status: s.orgRoles.status }).from(s.orgRoles).where(eq(s.orgRoles.manufacturerId, manufacturerId)),
    db
      .select({ membershipId: s.resourceGrants.membershipId, type: s.resourceGrants.resourceType, id: s.resourceGrants.resourceId })
      .from(s.resourceGrants)
      .innerJoin(s.organizationMemberships, eq(s.organizationMemberships.id, s.resourceGrants.membershipId))
      .where(eq(s.organizationMemberships.manufacturerId, manufacturerId)),
    db
      .select({ membershipId: s.membershipRoles.membershipId, roleKey: s.membershipRoles.roleKey })
      .from(s.membershipRoles)
      .innerJoin(s.organizationMemberships, eq(s.organizationMemberships.id, s.membershipRoles.membershipId))
      .where(eq(s.organizationMemberships.manufacturerId, manufacturerId)),
    db.select({ id: s.factories.id, name: s.factories.name }).from(s.factories).where(eq(s.factories.manufacturerId, manufacturerId)),
    db.select({ id: s.productionLines.id, name: s.productionLines.name, factoryId: s.productionLines.factoryId }).from(s.productionLines).where(eq(s.productionLines.manufacturerId, manufacturerId)),
  ]);
  const roleName = new Map(roles.map((r) => [r.id, r.name]));
  const siteName = new Map<string, string>([...factories.map((f) => [f.id, f.name] as const), ...lines.map((l) => [l.id, l.name] as const)]);
  const scopeLabel = (type: string, id: string) => (type === "organization" ? "All sites" : siteName.get(id) ?? type);
  const now = Date.now();
  return {
    members: members.map((m) => ({
      ...m,
      roleName: m.orgRoleId ? roleName.get(m.orgRoleId) ?? "Unknown role" : null,
      legacyRoles: legacy.filter((l) => l.membershipId === m.id).map((l) => l.roleKey),
      scope: grants.filter((g) => g.membershipId === m.id).map((g) => scopeLabel(g.type, g.id)),
      isSelf: m.userId === actor.userId,
    })),
    invitations: invites.map(({ i, invitedByName }) => ({
      id: i.id,
      name: i.name,
      email: i.email,
      kind: i.kind,
      roleName: roleName.get(i.orgRoleId) ?? "Unknown role",
      department: i.department,
      designation: i.designation,
      scope: scopeLabel(i.scopeType, i.scopeId),
      status: i.status === "pending" && i.expiresAt.getTime() < now ? "expired" : i.status,
      deliveryStatus: i.deliveryStatus,
      expiresAt: i.expiresAt,
      createdAt: i.createdAt,
      invitedByName,
    })),
    roles: roles.filter((r) => r.status === "active"),
    factories,
    lines,
  };
}

export type InviteInput = { name: string; email: string; roleId: string; department?: string; designation?: string; scopeType?: string; scopeId?: string };
export type InviteResult = { invitationId: string; delivery: DeliveryResult["status"]; link?: string; email: string };

function newToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: sha256(token) };
}

async function deliverInvitation(invitationId: string, token: string, baseUrl: string): Promise<InviteResult> {
  const db = getDb();
  const [row] = await db
    .select({ i: s.memberInvitations, org: s.manufacturers.legalName, trading: s.manufacturers.tradingName, role: s.orgRoles.name })
    .from(s.memberInvitations)
    .innerJoin(s.manufacturers, eq(s.manufacturers.id, s.memberInvitations.manufacturerId))
    .innerJoin(s.orgRoles, eq(s.orgRoles.id, s.memberInvitations.orgRoleId))
    .where(eq(s.memberInvitations.id, invitationId));
  const link = `${baseUrl.replace(/\/$/, "")}/invite/${token}`;
  const message = invitationEmail({ name: row.i.name, organization: row.org, role: row.role, link, administrator: row.i.kind === "administrator", expiresAt: row.i.expiresAt });
  const result = await sendEmail({ to: row.i.email, ...message });
  await db
    .update(s.memberInvitations)
    .set({ deliveryStatus: result.status, deliveryError: result.status === "failed" ? result.error : null, lastSentAt: result.status === "sent" ? new Date() : row.i.lastSentAt })
    .where(eq(s.memberInvitations.id, invitationId));
  // The plaintext link is returned only when it could not be emailed, so an administrator can share it directly.
  return { invitationId, delivery: result.status, email: row.i.email, link: result.status === "sent" ? undefined : link };
}

async function assertEmailAvailable(tx: Tx, email: string) {
  const [existing] = await tx.select({ id: s.users.id, domain: s.users.domain }).from(s.users).where(eq(s.users.email, email));
  if (!existing) return;
  if (existing.domain !== "manufacturer") throw conflict("This email address belongs to a Suremark platform account and cannot join a manufacturer.");
  const [membership] = await tx
    .select({ id: s.organizationMemberships.id })
    .from(s.organizationMemberships)
    .where(and(eq(s.organizationMemberships.userId, existing.id), ne(s.organizationMemberships.status, "removed")))
    .limit(1);
  if (membership) throw conflict("This person already belongs to an organization on Suremark.");
}

export async function inviteMember(actor: Actor, input: InviteInput, baseUrl: string): Promise<InviteResult> {
  const manufacturerId = await requireOrg(actor, "team:invite");
  const name = text(input.name, "Full name", { min: 2, max: 140 });
  const email = normalizeEmail(input.email);
  const scopeType = input.scopeType || "organization";
  if (!["organization", "factory", "line"].includes(scopeType)) throw invalid("Choose a valid site access.");
  const { token, hash } = newToken();
  let invitationId: string;
  try {
    invitationId = await getDb().transaction(async (tx) => {
      await lockTenant(tx, manufacturerId);
      const [m] = await tx.select().from(s.manufacturers).where(eq(s.manufacturers.id, manufacturerId));
      if (!m || m.kybStatus !== "approved" || m.operationalStatus !== "active") throw forbidden("Your organization is not active.");
      if (m.enforceEmailDomains && m.emailDomains.length && !m.emailDomains.includes(domainOf(email))) {
        throw invalid(`Use an official company email address (${m.emailDomains.map((d) => `@${d}`).join(", ")}).`);
      }
      const role = await loadRole(tx, manufacturerId, input.roleId);
      assertWithinActor(actor, await rolePermissionSet(tx, role.id), "You can only invite people into roles whose permissions you hold yourself.");
      let scopeId = manufacturerId;
      if (scopeType !== "organization") {
        assertUuid(input.scopeId ?? "");
        const table = scopeType === "factory" ? s.factories : s.productionLines;
        const [site] = await tx.select({ id: table.id }).from(table).where(and(eq(table.id, input.scopeId!), eq(table.manufacturerId, manufacturerId)));
        if (!site) throw notFound("Site not found.");
        scopeId = site.id;
      }
      await assertEmailAvailable(tx, email);
      const [pending] = await tx.select({ id: s.memberInvitations.id }).from(s.memberInvitations).where(and(eq(s.memberInvitations.email, email), eq(s.memberInvitations.status, "pending")));
      if (pending) throw conflict("This person already has a pending invitation. Resend it instead.");
      const [inv] = await tx
        .insert(s.memberInvitations)
        .values({
          manufacturerId,
          email,
          name,
          orgRoleId: role.id,
          department: optional(input.department, "Department", 80) ?? role.department,
          designation: optional(input.designation, "Designation", 80) ?? role.designation,
          scopeType,
          scopeId,
          invitedBy: actor.userId,
          tokenHash: hash,
          expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * 86400_000),
        })
        .returning({ id: s.memberInvitations.id });
      await audit(tx, actor, manufacturerId, "org.member_invite", "invitation", inv.id, { email, role: role.name, scopeType });
      return inv.id;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("This person already has a pending invitation.");
    throw error;
  }
  return deliverInvitation(invitationId, token, baseUrl);
}

async function loadInvitation(tx: Tx, manufacturerId: string, invitationId: string) {
  assertUuid(invitationId);
  const [inv] = await tx.select().from(s.memberInvitations).where(and(eq(s.memberInvitations.id, invitationId), eq(s.memberInvitations.manufacturerId, manufacturerId))).for("update");
  if (!inv) throw notFound("Invitation not found.");
  return inv;
}

export async function resendInvitation(actor: Actor, invitationId: string, baseUrl: string): Promise<InviteResult> {
  const manufacturerId = await requireOrg(actor, "team:invite", { type: "invitation", id: invitationId });
  const { token, hash } = newToken();
  await getDb().transaction(async (tx) => {
    const inv = await loadInvitation(tx, manufacturerId, invitationId);
    if (inv.status !== "pending" && inv.status !== "expired") throw conflict("Only pending or expired invitations can be resent.");
    await assertEmailAvailable(tx, inv.email);
    // A new token replaces the old one, so earlier links stop working.
    await tx
      .update(s.memberInvitations)
      .set({ tokenHash: hash, status: "pending", expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * 86400_000) })
      .where(eq(s.memberInvitations.id, inv.id));
    await audit(tx, actor, manufacturerId, "org.invitation_resend", "invitation", inv.id, { email: inv.email });
  });
  return deliverInvitation(invitationId, token, baseUrl);
}

export async function revokeInvitation(actor: Actor, invitationId: string) {
  const manufacturerId = await requireOrg(actor, "team:invite", { type: "invitation", id: invitationId });
  await getDb().transaction(async (tx) => {
    const inv = await loadInvitation(tx, manufacturerId, invitationId);
    if (inv.status !== "pending" && inv.status !== "expired") throw conflict("Only pending invitations can be revoked.");
    if (inv.kind === "administrator") throw forbidden("The initial administrator invitation is managed by the Suremark platform team.");
    await tx.update(s.memberInvitations).set({ status: "revoked", revokedAt: new Date(), revokedBy: actor.userId }).where(eq(s.memberInvitations.id, inv.id));
    await audit(tx, actor, manufacturerId, "org.invitation_revoke", "invitation", inv.id, { email: inv.email });
  });
}

/** Public lookup for the activation page. Reveals details only for a valid token. */
export async function getInvitationByToken(token: string) {
  if (!token || token.length > 200) return { state: "invalid" as const };
  const [row] = await getDb()
    .select({ i: s.memberInvitations, org: s.manufacturers.legalName, role: s.orgRoles.name, invitedBy: s.users.name, orgActive: sql<boolean>`${s.manufacturers.operationalStatus} = 'active' and ${s.manufacturers.kybStatus} = 'approved'` })
    .from(s.memberInvitations)
    .innerJoin(s.manufacturers, eq(s.manufacturers.id, s.memberInvitations.manufacturerId))
    .innerJoin(s.orgRoles, eq(s.orgRoles.id, s.memberInvitations.orgRoleId))
    .leftJoin(s.users, eq(s.users.id, s.memberInvitations.invitedBy))
    .where(eq(s.memberInvitations.tokenHash, sha256(token)));
  if (!row) return { state: "invalid" as const };
  if (row.i.status === "accepted") return { state: "accepted" as const, organization: row.org };
  if (row.i.status === "revoked") return { state: "revoked" as const, organization: row.org };
  if (row.i.status === "expired" || row.i.expiresAt.getTime() < Date.now()) return { state: "expired" as const, organization: row.org };
  if (!row.orgActive) return { state: "inactive" as const, organization: row.org };
  return {
    state: "pending" as const,
    organization: row.org,
    role: row.role,
    name: row.i.name,
    email: row.i.email,
    kind: row.i.kind,
    department: row.i.department,
    invitedBy: row.invitedBy,
    expiresAt: row.i.expiresAt,
  };
}

export type AcceptInput = { token: string; email: string; name: string; password: string; acceptTerms: boolean };

function validatePassword(password: string) {
  if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw invalid("Use at least 12 characters with uppercase, lowercase and a number.");
  }
}

/** Single-use acceptance. The organization and role come only from the invitation record. */
export async function acceptInvitation(input: AcceptInput): Promise<{ userId: string; manufacturerId: string }> {
  if (!input.acceptTerms) throw invalid("Accept the Suremark terms to continue.");
  validatePassword(input.password);
  const name = text(input.name, "Full name", { min: 2, max: 140 });
  const confirmEmail = normalizeEmail(input.email);
  const bucket = sha256(`invite-accept:${sha256(input.token).toString("hex")}`).toString("base64url");
  if (!(await hit(bucket, 10))) throw invalid("Too many attempts. Try again later.");
  // Record expiry durably before rejecting (a rejected acceptance rolls back its own transaction).
  const expired = await getDb()
    .update(s.memberInvitations)
    .set({ status: "expired" })
    .where(and(eq(s.memberInvitations.tokenHash, sha256(input.token)), eq(s.memberInvitations.status, "pending"), sql`${s.memberInvitations.expiresAt} < now()`))
    .returning({ id: s.memberInvitations.id });
  if (expired.length) throw invalid("This invitation has expired. Ask your administrator to resend it.");
  const passwordHash = await hashPassword(input.password);
  try {
    return await getDb().transaction(async (tx) => {
      const [inv] = await tx.select().from(s.memberInvitations).where(eq(s.memberInvitations.tokenHash, sha256(input.token))).for("update");
      if (!inv) throw invalid("This invitation link is invalid.");
      if (inv.status === "accepted") throw conflict("This invitation has already been used. Sign in instead.");
      if (inv.status === "revoked") throw invalid("This invitation was revoked. Ask your administrator for a new one.");
      if (inv.status === "expired" || inv.expiresAt.getTime() < Date.now()) throw invalid("This invitation has expired. Ask your administrator to resend it.");
      if (confirmEmail !== inv.email) throw invalid("Enter the email address this invitation was sent to.");
      const [m] = await tx.select().from(s.manufacturers).where(eq(s.manufacturers.id, inv.manufacturerId));
      if (!m || m.kybStatus !== "approved" || m.operationalStatus !== "active") throw forbidden("This organization is not active on Suremark.");
      const [role] = await tx.select().from(s.orgRoles).where(and(eq(s.orgRoles.id, inv.orgRoleId), eq(s.orgRoles.manufacturerId, inv.manufacturerId), eq(s.orgRoles.status, "active")));
      if (!role) throw conflict("The role on this invitation no longer exists. Ask your administrator for a new invitation.");

      const now = new Date();
      let [user] = await tx.select().from(s.users).where(eq(s.users.email, inv.email));
      if (user) {
        if (user.domain !== "manufacturer") throw conflict("This email address belongs to a Suremark platform account.");
        const [other] = await tx.select({ id: s.organizationMemberships.id }).from(s.organizationMemberships).where(and(eq(s.organizationMemberships.userId, user.id), ne(s.organizationMemberships.status, "removed"))).limit(1);
        if (other) throw conflict("This account already belongs to an organization on Suremark.");
        [user] = await tx.update(s.users).set({ name, passwordHash, title: inv.designation, disabledAt: null }).where(eq(s.users.id, user.id)).returning();
        await tx.update(s.sessions).set({ revokedAt: now }).where(and(eq(s.sessions.userId, user.id), isNull(s.sessions.revokedAt)));
      } else {
        [user] = await tx.insert(s.users).values({ email: inv.email, name, title: inv.designation, passwordHash, domain: "manufacturer" }).returning();
      }
      const [existing] = await tx.select().from(s.organizationMemberships).where(and(eq(s.organizationMemberships.userId, user.id), eq(s.organizationMemberships.manufacturerId, inv.manufacturerId)));
      const values = { status: "active", active: true, orgRoleId: role.id, department: inv.department, designation: inv.designation, invitationId: inv.id, joinedAt: now, updatedAt: now };
      const membershipId = existing
        ? (await tx.update(s.organizationMemberships).set(values).where(eq(s.organizationMemberships.id, existing.id)).returning())[0].id
        : (await tx.insert(s.organizationMemberships).values({ userId: user.id, manufacturerId: inv.manufacturerId, ...values }).returning())[0].id;
      await tx.delete(s.resourceGrants).where(eq(s.resourceGrants.membershipId, membershipId));
      await tx.insert(s.resourceGrants).values({ membershipId, resourceType: inv.scopeType, resourceId: inv.scopeId });
      await tx.update(s.memberInvitations).set({ status: "accepted", acceptedAt: now, acceptedUserId: user.id }).where(eq(s.memberInvitations.id, inv.id));
      if (inv.kind === "administrator" && !m.onboardedAt) await tx.update(s.manufacturers).set({ onboardedAt: now }).where(eq(s.manufacturers.id, m.id));
      await appendAudit(tx, {
        manufacturerId: inv.manufacturerId,
        actorType: "user",
        actorId: user.id,
        action: "org.invitation_accept",
        resourceType: "invitation",
        resourceId: inv.id,
        decision: "allow",
        detail: { email: inv.email, role: role.name, kind: inv.kind },
      });
      if (inv.invitedBy) {
        await tx.insert(s.notifications).values({ userId: inv.invitedBy, manufacturerId: inv.manufacturerId, kind: "member_joined", title: `${name} joined your organization`, body: `${name} accepted the invitation as ${role.name}.`, href: "/app/organization/members" });
      }
      return { userId: user.id, manufacturerId: inv.manufacturerId };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("This account already belongs to an organization on Suremark.");
    throw error;
  }
}

async function loadMember(tx: Tx, manufacturerId: string, membershipId: string) {
  assertUuid(membershipId);
  const [m] = await tx.select().from(s.organizationMemberships).where(and(eq(s.organizationMemberships.id, membershipId), eq(s.organizationMemberships.manufacturerId, manufacturerId))).for("update");
  if (!m || m.status === "removed") throw notFound("Member not found.");
  return m;
}

async function memberEffectivePermissions(tx: Tx, member: { id: string; orgRoleId: string | null }) {
  if (member.orgRoleId) return rolePermissionSet(tx, member.orgRoleId);
  const rows = await tx.select({ key: s.membershipRoles.roleKey }).from(s.membershipRoles).where(eq(s.membershipRoles.membershipId, member.id));
  return templatePermissions(rows.map((r) => r.key)) as Set<string>;
}

export async function changeMemberRole(actor: Actor, membershipId: string, roleId: string) {
  const manufacturerId = await requireOrg(actor, "team:manage", { type: "membership", id: membershipId });
  await getDb().transaction(async (tx) => {
    await lockTenant(tx, manufacturerId);
    const member = await loadMember(tx, manufacturerId, membershipId);
    if (member.userId === actor.userId) throw forbidden("You cannot change your own role. Ask another administrator.");
    const role = await loadRole(tx, manufacturerId, roleId);
    assertWithinActor(actor, await memberEffectivePermissions(tx, member), "You cannot change the role of someone with permissions you do not hold.");
    assertWithinActor(actor, await rolePermissionSet(tx, role.id), "You can only assign roles whose permissions you hold yourself.");
    if (member.status === "active") await ensureAdminContinuity(tx, manufacturerId, { membership: { id: member.id, orgRoleId: role.id } });
    await tx.update(s.organizationMemberships).set({ orgRoleId: role.id, updatedAt: new Date() }).where(eq(s.organizationMemberships.id, member.id));
    await audit(tx, actor, manufacturerId, "org.member_role_change", "membership", member.id, { from: member.orgRoleId, to: role.id, role: role.name });
  });
}

export async function setMemberStatus(actor: Actor, membershipId: string, status: "active" | "suspended" | "removed") {
  const permission = "team:manage";
  const manufacturerId = await requireOrg(actor, permission, { type: "membership", id: membershipId });
  if (!["active", "suspended", "removed"].includes(status)) throw invalid("Invalid status.");
  await getDb().transaction(async (tx) => {
    await lockTenant(tx, manufacturerId);
    const member = await loadMember(tx, manufacturerId, membershipId);
    if (member.userId === actor.userId) throw forbidden("You cannot change your own membership. Ask another administrator.");
    if (member.status === status) return;
    assertWithinActor(actor, await memberEffectivePermissions(tx, member), "You cannot manage someone with permissions you do not hold.");
    if (member.status === "active") await ensureAdminContinuity(tx, manufacturerId, { membership: { id: member.id, leaving: true } });
    const now = new Date();
    await tx.update(s.organizationMemberships).set({ status, active: status === "active", updatedAt: now }).where(eq(s.organizationMemberships.id, member.id));
    if (status !== "active") await tx.update(s.sessions).set({ revokedAt: now }).where(and(eq(s.sessions.userId, member.userId), isNull(s.sessions.revokedAt)));
    if (status === "removed") await tx.update(s.users).set({ disabledAt: now }).where(eq(s.users.id, member.userId));
    const action = status === "active" ? "org.member_reactivate" : status === "suspended" ? "org.member_suspend" : "org.member_remove";
    await audit(tx, actor, manufacturerId, action, "membership", member.id, { from: member.status, to: status });
  });
}

// ---------------------------------------------------------------- platform provisioning

export type ProvisionInput = {
  legalName: string; tradingName?: string; rcNumber: string; industry: string; country?: string; hqState: string; address?: string;
  officialEmail?: string; website?: string; phone?: string; emailDomains?: string; enforceEmailDomains?: boolean;
  contactName: string; contactEmail: string; contactPhone?: string; contactTitle: string;
};

/**
 * Creates a verified manufacturer, its top "Organization Administrator" role, and a single-use
 * activation invitation for its first administrator. The only way a manufacturer joins Suremark.
 */
export async function provisionManufacturer(actor: Actor, input: ProvisionInput, baseUrl: string): Promise<InviteResult & { manufacturerId: string }> {
  await authorizePlatform(actor, "manufacturers:review");
  const legalName = text(input.legalName, "Legal company name", { min: 2, max: 180 });
  const rcNumber = text(input.rcNumber, "Registration number", { min: 2, max: 80 });
  const industry = text(input.industry, "Industry", { min: 2, max: 100 });
  const hqState = String(input.hqState ?? "").trim().toUpperCase();
  if (!isState(hqState)) throw invalid("Select a valid state or region.");
  const contactName = text(input.contactName, "Administrator name", { min: 2, max: 140 });
  const contactTitle = text(input.contactTitle, "Administrator designation", { min: 2, max: 120 });
  const contactEmail = normalizeEmail(input.contactEmail);
  const emailDomains = normalizeDomains(input.emailDomains ?? "");
  const enforce = Boolean(input.enforceEmailDomains);
  if (enforce && !emailDomains.length) throw invalid("Add at least one approved email domain to enforce domain restrictions.");
  if (enforce && !emailDomains.includes(domainOf(contactEmail))) throw invalid("The administrator's email must use one of the approved domains.");
  const { token, hash } = newToken();
  let created: { manufacturerId: string; invitationId: string };
  try {
    created = await getDb().transaction(async (tx) => {
      await assertEmailAvailable(tx, contactEmail);
      const alias = await nextManufacturerPrefix(tx, legalName);
      const now = new Date();
      const [m] = await tx
        .insert(s.manufacturers)
        .values({
          legalName,
          alias,
          rcNumber,
          sector: industry,
          hqState,
          tradingName: optional(input.tradingName, "Trading name", 180),
          country: optional(input.country, "Country", 80) ?? "Nigeria",
          address: optional(input.address, "Address", 400),
          officialEmail: input.officialEmail?.trim() ? normalizeEmail(input.officialEmail) : null,
          website: optional(input.website, "Website", 200),
          phone: optional(input.phone, "Phone", 40),
          contactName,
          contactEmail,
          contactPhone: optional(input.contactPhone, "Administrator phone", 40),
          contactTitle,
          emailDomains,
          enforceEmailDomains: enforce,
          kybStatus: "approved",
          kybReviewedBy: actor.userId,
          kybReviewedAt: now,
        })
        .returning();
      const [root] = await tx
        .insert(s.orgRoles)
        .values({ manufacturerId: m.id, name: "Organization Administrator", description: "Manages the organization, its people, roles and Suremark operations.", isRoot: true, createdBy: actor.userId })
        .returning();
      await tx.insert(s.orgRolePermissions).values(PERMISSION_KEYS.map((permissionKey) => ({ roleId: root.id, permissionKey })));
      const [inv] = await tx
        .insert(s.memberInvitations)
        .values({
          manufacturerId: m.id,
          kind: "administrator",
          email: contactEmail,
          name: contactName,
          orgRoleId: root.id,
          designation: contactTitle,
          scopeType: "organization",
          scopeId: m.id,
          invitedBy: actor.userId,
          tokenHash: hash,
          expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * 86400_000),
        })
        .returning({ id: s.memberInvitations.id });
      await tx.insert(s.manufacturerReviewEvents).values({ manufacturerId: m.id, actorId: actor.userId, action: "provision", note: "Provisioned by platform administration" });
      await appendAudit(tx, {
        manufacturerId: m.id,
        actorType: "user",
        actorId: actor.userId,
        action: "manufacturer.provision",
        resourceType: "manufacturer",
        resourceId: m.id,
        decision: "allow",
        detail: { legalName, alias, rcNumber, administrator: contactEmail },
      });
      return { manufacturerId: m.id, invitationId: inv.id };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("A manufacturer or account with these details already exists.");
    throw error;
  }
  return { ...(await deliverInvitation(created.invitationId, token, baseUrl)), manufacturerId: created.manufacturerId };
}

export async function listAdministratorInvitations(actor: Actor) {
  await authorizePlatform(actor, "manufacturers:review");
  return getDb()
    .select({ i: s.memberInvitations, org: s.manufacturers.legalName })
    .from(s.memberInvitations)
    .innerJoin(s.manufacturers, eq(s.manufacturers.id, s.memberInvitations.manufacturerId))
    .where(eq(s.memberInvitations.kind, "administrator"))
    .orderBy(desc(s.memberInvitations.createdAt))
    .limit(50);
}

export async function resendAdministratorInvitation(actor: Actor, invitationId: string, baseUrl: string): Promise<InviteResult> {
  await authorizePlatform(actor, "manufacturers:review");
  assertUuid(invitationId);
  const { token, hash } = newToken();
  await getDb().transaction(async (tx) => {
    const [inv] = await tx.select().from(s.memberInvitations).where(and(eq(s.memberInvitations.id, invitationId), eq(s.memberInvitations.kind, "administrator"))).for("update");
    if (!inv) throw notFound("Invitation not found.");
    if (inv.status !== "pending" && inv.status !== "expired") throw conflict("Only pending or expired invitations can be resent.");
    await tx.update(s.memberInvitations).set({ tokenHash: hash, status: "pending", expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * 86400_000) }).where(eq(s.memberInvitations.id, inv.id));
    await appendAudit(tx, { manufacturerId: inv.manufacturerId, actorType: "user", actorId: actor.userId, action: "org.invitation_resend", resourceType: "invitation", resourceId: inv.id, decision: "allow", detail: { email: inv.email, kind: "administrator" } });
  });
  return deliverInvitation(invitationId, token, baseUrl);
}

// ---------------------------------------------------------------- demo requests

export type DemoRequestInput = { name: string; email: string; company: string; jobTitle?: string; phone?: string; country?: string; industry?: string; companySize?: string; objective?: string; message?: string };

export const COMPANY_SIZES = ["1 to 49 employees", "50 to 249 employees", "250 to 999 employees", "1,000 to 4,999 employees", "5,000 or more employees"];
export const DEMO_OBJECTIVES = ["Protect products from counterfeiting", "Serialize units and cartons", "Trace products through distribution", "Improve recall readiness", "Give consumers a way to verify products", "Something else"];

export async function submitDemoRequest(input: DemoRequestInput, clientKey: string) {
  const values = {
    name: text(input.name, "Your name", { min: 2, max: 140 }),
    email: normalizeEmail(input.email),
    company: text(input.company, "Company", { min: 2, max: 180 }),
    jobTitle: optional(input.jobTitle, "Job title", 120),
    phone: optional(input.phone, "Phone", 40),
    country: optional(input.country, "Country", 80),
    industry: optional(input.industry, "Industry", 80),
    companySize: optional(input.companySize, "Company size", 40),
    objective: optional(input.objective, "Objective", 120),
    message: optional(input.message, "Message", 2000),
  };
  if (values.companySize && !COMPANY_SIZES.includes(values.companySize)) throw invalid("Choose a company size from the list.");
  if (values.objective && !DEMO_OBJECTIVES.includes(values.objective)) throw invalid("Choose what you want to achieve from the list.");
  if (!values.jobTitle) throw invalid("Job title is required.");
  if (!values.country) throw invalid("Country is required.");
  if (!(await hit(sha256(`demo-request:${clientKey}`).toString("base64url"), 5))) throw invalid("Too many requests from this connection. Please try again later.");
  await getDb().transaction(async (tx) => {
    const [req] = await tx.insert(s.demoRequests).values(values).returning({ id: s.demoRequests.id });
    await appendAudit(tx, { actorType: "consumer", action: "demo_request.submit", resourceType: "demo_request", resourceId: req.id, decision: "allow", detail: { company: values.company } });
    const admins = await tx.select({ userId: s.platformRoles.userId }).from(s.platformRoles).where(eq(s.platformRoles.roleKey, "platform_admin"));
    if (admins.length) {
      await tx.insert(s.notifications).values(admins.map(({ userId }) => ({ userId, kind: "demo_request", title: "New demo request", body: `${values.name} from ${values.company} asked for a demo.`, href: "/admin#demo-requests" })));
    }
  });
}

export async function listDemoRequests(actor: Actor) {
  await authorizePlatform(actor, "manufacturers:review");
  return getDb().select().from(s.demoRequests).orderBy(desc(s.demoRequests.createdAt)).limit(100);
}

export async function updateDemoRequest(actor: Actor, id: string, status: "contacted" | "closed") {
  await authorizePlatform(actor, "manufacturers:review");
  assertUuid(id);
  if (!["contacted", "closed"].includes(status)) throw invalid("Invalid status.");
  await getDb().transaction(async (tx) => {
    const [row] = await tx.update(s.demoRequests).set({ status, handledBy: actor.userId, handledAt: new Date() }).where(eq(s.demoRequests.id, id)).returning({ id: s.demoRequests.id });
    if (!row) throw notFound();
    await appendAudit(tx, { actorType: "user", actorId: actor.userId, action: "demo_request.update", resourceType: "demo_request", resourceId: id, decision: "allow", detail: { status } });
  });
}

// ---------------------------------------------------------------- backfill for existing organizations

const TEMPLATE_ORDER = ["owner", "admin", "factory_manager", "production_manager", "qa_officer", "compliance_officer", "line_operator", "auditor"];

/**
 * Idempotent: for each manufacturer without custom roles, mirrors the legacy role templates its
 * members use as custom roles, and assigns members who hold exactly one template. Members with
 * several templates keep their legacy permissions and are reported for manual reconciliation.
 */
export async function backfillOrgRoles(db = getDb()) {
  const { ROLES } = await import("@/lib/authz");
  const report = { manufacturers: 0, roles: 0, mapped: 0, unmapped: [] as { membershipId: string; manufacturerId: string; roleKeys: string[] }[] };
  const manufacturers = await db.select({ id: s.manufacturers.id }).from(s.manufacturers);
  for (const m of manufacturers) {
    await db.transaction(async (tx) => {
      await lockTenant(tx, m.id);
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(s.orgRoles).where(eq(s.orgRoles.manufacturerId, m.id));
      if (n > 0) return;
      const members = await tx.select({ id: s.organizationMemberships.id }).from(s.organizationMemberships).where(and(eq(s.organizationMemberships.manufacturerId, m.id), ne(s.organizationMemberships.status, "removed")));
      if (!members.length) return;
      const legacy = await tx.select().from(s.membershipRoles).where(inArray(s.membershipRoles.membershipId, members.map((x) => x.id)));
      const keys = TEMPLATE_ORDER.filter((k) => legacy.some((l) => l.roleKey === k));
      if (!keys.length) return;
      const rootKey = keys.includes("owner") ? "owner" : keys.includes("admin") ? "admin" : keys[0];
      const ids = new Map<string, string>();
      const [root] = await tx.insert(s.orgRoles).values({ manufacturerId: m.id, name: ROLES[rootKey].label, description: `Mapped from the "${ROLES[rootKey].label}" template.`, isRoot: true }).returning();
      ids.set(rootKey, root.id);
      let position = 0;
      for (const key of keys.filter((k) => k !== rootKey)) {
        const [role] = await tx.insert(s.orgRoles).values({ manufacturerId: m.id, name: ROLES[key].label, description: `Mapped from the "${ROLES[key].label}" template.`, parentRoleId: root.id, position: position++ }).returning();
        ids.set(key, role.id);
      }
      for (const [key, id] of ids) {
        const perms = ROLES[key].permissions;
        if (perms.length) await tx.insert(s.orgRolePermissions).values(perms.map((permissionKey) => ({ roleId: id, permissionKey })));
      }
      for (const member of members) {
        const memberKeys = legacy.filter((l) => l.membershipId === member.id).map((l) => l.roleKey);
        if (memberKeys.length === 1 && ids.has(memberKeys[0])) {
          await tx.update(s.organizationMemberships).set({ orgRoleId: ids.get(memberKeys[0])! }).where(eq(s.organizationMemberships.id, member.id));
          report.mapped++;
        } else {
          report.unmapped.push({ membershipId: member.id, manufacturerId: m.id, roleKeys: memberKeys });
        }
      }
      await appendAudit(tx, { manufacturerId: m.id, actorType: "system", action: "org.roles_backfill", resourceType: "manufacturer", resourceId: m.id, decision: "allow", detail: { roles: keys } });
      report.manufacturers++;
      report.roles += ids.size;
    });
  }
  return report;
}
