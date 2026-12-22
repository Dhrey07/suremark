import { recordDenial } from "./audit";
import { forbidden } from "./errors";
import { PERMISSION_KEYS, type PermissionKey } from "./permissions";

export const PERMISSIONS = PERMISSION_KEYS;
export type Permission = PermissionKey;

export const PLATFORM_PERMISSIONS = ["manufacturers:review", "manufacturers:govern", "products:review", "demo:reset", "regulator:read"] as const;
export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];

type RoleTemplate = { label: string; scope: string; permissions: Permission[] };

/** Role templates. Effective access = template permissions ∩ membership resource grants ∩ workflow rules. */
export const ROLES: Record<string, RoleTemplate> = {
  owner: {
    label: "Organization Owner",
    scope: "Organization",
    permissions: ["batch:view", "batch:create", "identity:allocate:request", "identity:allocate:approve", "print_job:export", "recall:approve", "risk:manage", "audit:read", "team:view", "catalog:manage", "team:invite", "team:manage", "roles:manage", "org:manage", "batch:hold_resolve", "batch:suspend", "delegation:manage", "policy:manage"],
  },
  admin: {
    label: "Organization Admin",
    scope: "Organization",
    permissions: ["batch:view", "catalog:manage", "team:view", "team:invite", "team:manage", "roles:manage", "org:manage", "delegation:manage", "policy:manage"],
  },
  factory_manager: {
    label: "Factory Manager",
    scope: "Assigned factories",
    permissions: ["batch:view", "batch:create", "identity:allocate:approve", "batch:hold_resolve", "production:resume", "label_stock:manage"],
  },
  production_manager: {
    label: "Production Manager",
    scope: "Assigned factories/lines",
    permissions: ["batch:view", "batch:create", "identity:allocate:request", "print_job:export", "batch:reconcile", "carton:aggregate", "distribution:record", "label_stock:manage"],
  },
  line_operator: {
    label: "Line Operator",
    scope: "Assigned lines",
    permissions: ["batch:view", "print_job:execute", "print_job:export", "unit:report_printed", "unit:report_rejected", "carton:aggregate"],
  },
  qa_officer: {
    label: "Quality Assurance Officer",
    scope: "Assigned factories",
    permissions: ["batch:view", "print_job:export", "unit:report_rejected", "batch:reconcile", "qa:inspect", "batch:release"],
  },
  compliance_officer: {
    label: "Compliance Officer",
    scope: "Organization",
    permissions: ["batch:view", "recall:initiate", "risk:manage", "audit:read", "batch:suspend"],
  },
  auditor: {
    label: "Auditor",
    scope: "Explicitly granted",
    permissions: ["batch:view", "audit:read", "team:view"],
  },
};

export const PLATFORM_ROLES: Record<string, { label: string; permissions: PlatformPermission[] }> = {
  platform_admin: { label: "Platform Administrator", permissions: ["manufacturers:review", "manufacturers:govern", "products:review", "demo:reset"] },
  regulator_analyst: { label: "Regulator Analyst", permissions: ["regulator:read"] },
};

export type Grant = { type: "organization" | "factory" | "line"; id: string };

export type Membership = {
  id: string;
  manufacturerId: string;
  manufacturerName: string;
  manufacturerAlias: string;
  roles: string[];
  grants: Grant[];
  /** Custom organization role. When present, its permissions replace the legacy role templates. */
  orgRole?: { id: string; name: string; permissions: Permission[] } | null;
  /** Active, time-bound delegations granted to this member (named authoriser, audited). */
  delegations?: { id: string; permissions: Permission[]; factoryId: string | null; expiresAt: Date }[];
};

export type Actor = {
  userId: string;
  name: string;
  email: string;
  title: string | null;
  domain: "platform" | "regulator" | "manufacturer";
  platformRoles: string[];
  membership: Membership | null;
};

export type Scope = { manufacturerId: string; factoryId?: string | null; lineId?: string | null };

/**
 * Effective permissions. A member's assigned custom role is authoritative; members not yet
 * mapped to a custom role keep their legacy template permissions. Hierarchy never grants access.
 */
export function memberPermissions(m: Membership | null): Set<Permission> {
  const set = new Set<Permission>(m?.orgRole ? m.orgRole.permissions : []);
  if (!m?.orgRole) for (const role of m?.roles ?? []) for (const p of ROLES[role]?.permissions ?? []) set.add(p);
  return set;
}

/** A delegation covers a permission within its factory (or organization-wide when no factory is set). */
function delegationCovers(m: Membership, permission: Permission, scope?: Scope) {
  const now = Date.now();
  return (m.delegations ?? []).some(
    (d) => d.permissions.includes(permission) && d.expiresAt.getTime() > now && (!scope || (scope.manufacturerId === m.manufacturerId && (!d.factoryId || d.factoryId === scope.factoryId))),
  );
}

export function templatePermissions(roleKeys: string[]): Set<Permission> {
  const set = new Set<Permission>();
  for (const role of roleKeys) for (const p of ROLES[role]?.permissions ?? []) set.add(p);
  return set;
}

export function covers(m: Membership, scope: Scope): boolean {
  if (m.manufacturerId !== scope.manufacturerId) return false;
  return m.grants.some(
    (g) =>
      (g.type === "organization" && g.id === scope.manufacturerId) ||
      (g.type === "factory" && !!scope.factoryId && g.id === scope.factoryId) ||
      (g.type === "line" && !!scope.lineId && g.id === scope.lineId),
  );
}

/** Synchronous check for UI composition. Server mutations must call `authorize`. */
export function can(actor: Actor | null, permission: Permission, scope?: Scope): boolean {
  const m = actor?.membership;
  if (!m) return false;
  if (memberPermissions(m).has(permission) && (!scope || covers(m, scope))) return true;
  // Delegation adds a named, time-bound permission. It never bypasses separation of duties:
  // `requireIndependent` compares user ids regardless of how a permission was obtained.
  return delegationCovers(m, permission, scope);
}

export function canPlatform(actor: Actor | null, permission: PlatformPermission): boolean {
  if (!actor) return false;
  return actor.platformRoles.some((r) => PLATFORM_ROLES[r]?.permissions.includes(permission));
}

/** Server-side authorization: permission + tenant + resource scope. Denials are audited. */
export async function authorize(actor: Actor, permission: Permission, scope: Scope, resource?: { type: string; id: string }) {
  if (can(actor, permission, scope)) return;
  await recordDenial({
    manufacturerId: scope.manufacturerId,
    actorType: "user",
    actorId: actor.userId,
    action: permission,
    resourceType: resource?.type ?? null,
    resourceId: resource?.id ?? null,
    detail: { reason: actor.membership?.manufacturerId === scope.manufacturerId ? "missing_permission_or_scope" : "tenant_mismatch" },
  });
  throw forbidden();
}

export async function authorizePlatform(actor: Actor, permission: PlatformPermission) {
  if (canPlatform(actor, permission)) return;
  await recordDenial({ actorType: "user", actorId: actor.userId, action: permission });
  throw forbidden();
}

/** Maker-checker: compares immutable user ids, never role names. */
export async function requireIndependent(
  actor: Actor,
  action: string,
  scope: Scope,
  conflicting: { userId: string | null | undefined; why: string }[],
  resource?: { type: string; id: string },
) {
  const hit = conflicting.find((c) => c.userId && c.userId === actor.userId);
  if (!hit) return;
  await recordDenial({
    manufacturerId: scope.manufacturerId,
    actorType: "user",
    actorId: actor.userId,
    action,
    resourceType: resource?.type ?? null,
    resourceId: resource?.id ?? null,
    detail: { reason: "separation_of_duties", conflict: hit.why },
  });
  throw forbidden(`Independent approver required: you ${hit.why}.`);
}
