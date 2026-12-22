/**
 * Permission registry for custom organization roles.
 * Every key maps to a capability that the server actually enforces (see `can`/`authorize`).
 * Safe to import from client components: no server dependencies.
 */
export const PERMISSION_KEYS = [
  "batch:view",
  "batch:create",
  "identity:allocate:request",
  "identity:allocate:approve",
  "print_job:execute",
  "print_job:export",
  "unit:report_printed",
  "unit:report_rejected",
  "batch:reconcile",
  "qa:inspect",
  "batch:release",
  "batch:hold_resolve",
  "production:resume",
  "batch:suspend",
  "carton:aggregate",
  "distribution:record",
  "label_stock:manage",
  "recall:initiate",
  "recall:approve",
  "catalog:manage",
  "risk:manage",
  "audit:read",
  "team:view",
  "team:invite",
  "team:manage",
  "roles:manage",
  "org:manage",
  "delegation:manage",
  "policy:manage",
] as const;
export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type PermissionGroup = { key: string; label: string; description: string; items: { key: PermissionKey; label: string; description: string }[] };

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    key: "products",
    label: "Products",
    description: "Every member can view the product catalog.",
    items: [{ key: "catalog:manage", label: "Create and edit products", description: "Register products, packaging and regulatory details." }],
  },
  {
    key: "batches",
    label: "Batches",
    description: "Production batches within the member's assigned sites.",
    items: [
      { key: "batch:view", label: "View batches", description: "See batches, cartons, units and their history." },
      { key: "batch:create", label: "Create batches", description: "Plan new production batches." },
    ],
  },
  {
    key: "serialization",
    label: "Serialization & code generation",
    description: "Unique identities are issued only after an independent approval.",
    items: [
      { key: "identity:allocate:request", label: "Request identities", description: "Ask for unit identities to be generated for a batch." },
      { key: "identity:allocate:approve", label: "Approve identity generation", description: "Approve requests raised by someone else." },
      { key: "print_job:export", label: "Export codes and labels", description: "Download label PDFs, CSV and batch summaries." },
    ],
  },
  {
    key: "printing",
    label: "Printing & reconciliation",
    description: "Running print jobs on assigned production lines.",
    items: [
      { key: "print_job:execute", label: "Run print jobs", description: "Start print jobs and retrieve label data on the line." },
      { key: "unit:report_printed", label: "Report printed labels", description: "Record labels that printed and passed inspection." },
      { key: "unit:report_rejected", label: "Report rejected labels", description: "Retire damaged or unreadable labels." },
      { key: "production:resume", label: "Resume held or interrupted print runs", description: "Decide whether a stopped run resumes or is cancelled, after a physical check." },
      { key: "label_stock:manage", label: "Manage label stock", description: "Record blank label stock received, issued, returned and destroyed." },
    ],
  },
  {
    key: "packing",
    label: "Packing & distribution",
    description: "Cartons and custody after release.",
    items: [
      { key: "carton:aggregate", label: "Pack and seal cartons", description: "Scan units into cartons, seal and unseal cartons." },
      { key: "distribution:record", label: "Record distribution events", description: "Record receipts, dispatches, transfers and returns." },
    ],
  },
  {
    key: "quality",
    label: "Quality assurance",
    description: "Release only after counts balance and an independent inspection passes.",
    items: [
      { key: "batch:reconcile", label: "Reconcile batches", description: "Confirm the physical count against labels issued." },
      { key: "qa:inspect", label: "Inspect batches", description: "Record QA inspections, quarantine failures and decide rework or rejection." },
      { key: "batch:release", label: "Release batches", description: "Activate units so consumers can verify them." },
      { key: "batch:hold_resolve", label: "Resolve count discrepancies", description: "Review a batch on hold and accept or reject its reconciliation." },
    ],
  },
  {
    key: "recalls",
    label: "Recalls",
    description: "Recalls always need two different people.",
    items: [
      { key: "recall:initiate", label: "Propose recalls", description: "Propose a recall with consumer advice." },
      { key: "recall:approve", label: "Approve recalls", description: "Approve a recall proposed by someone else." },
      { key: "batch:suspend", label: "Suspend released batches", description: "Temporarily stop verification, or lift a suspension raised by someone else." },
    ],
  },
  {
    key: "verification",
    label: "Verification activity",
    description: "Every member can see verification results on the dashboard.",
    items: [{ key: "risk:manage", label: "Review suspicious activity", description: "Investigate and close suspicious activity cases." }],
  },
  {
    key: "team",
    label: "Team management",
    description: "People in your organization.",
    items: [
      { key: "team:view", label: "View team members", description: "See members, roles and invitation status." },
      { key: "team:invite", label: "Invite members", description: "Invite employees and resend or revoke invitations." },
      { key: "team:manage", label: "Manage members", description: "Change roles, suspend, reactivate or remove members." },
    ],
  },
  {
    key: "roles",
    label: "Roles & hierarchy",
    description: "How your organization is structured.",
    items: [{ key: "roles:manage", label: "Manage roles and hierarchy", description: "Create, edit and archive roles and change reporting lines." }],
  },
  {
    key: "organization",
    label: "Organization",
    description: "Company-level settings.",
    items: [
      { key: "org:manage", label: "Edit company profile", description: "Update company details and approved email domains." },
      { key: "policy:manage", label: "Manage operating policy", description: "Spare allowance, camera thresholds, SLAs and inspection profiles." },
      { key: "delegation:manage", label: "Delegate permissions", description: "Grant named, time-limited delegations of permissions you hold." },
    ],
  },
  {
    key: "audit",
    label: "Audit",
    description: "Accountability records.",
    items: [{ key: "audit:read", label: "View audit log", description: "Review every decision recorded for your organization." }],
  },
];

export const PERMISSION_LABEL: Record<string, string> = Object.fromEntries(PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label])));

/** A member with both of these can administer the organization; at least one must always remain. */
export const ADMIN_PERMISSIONS: PermissionKey[] = ["team:manage", "roles:manage"];

export function isPermissionKey(value: string): value is PermissionKey {
  return (PERMISSION_KEYS as readonly string[]).includes(value);
}
