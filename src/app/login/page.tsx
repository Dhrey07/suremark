import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { ActionForm } from "@/components/action-form";
import { AuthPage } from "@/components/auth-page";
import { getDb, isDatabaseConfigured, schema } from "@/db";
import { PLATFORM_ROLES, ROLES } from "@/lib/authz";
import { env } from "@/lib/env";
import { signInAction } from "./actions";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const ROLE_ORDER = ["owner", "admin", "factory_manager", "production_manager", "line_operator", "qa_officer", "compliance_officer", "auditor"];

async function demoAccounts() {
  const db = getDb();
  const rows = await db
    .select({
      email: schema.users.email,
      name: schema.users.name,
      title: schema.users.title,
      domain: schema.users.domain,
      org: schema.manufacturers.legalName,
      kyb: schema.manufacturers.kybStatus,
      role: schema.membershipRoles.roleKey,
      platformRole: schema.platformRoles.roleKey,
    })
    .from(schema.users)
    .leftJoin(schema.organizationMemberships, eq(schema.organizationMemberships.userId, schema.users.id))
    .leftJoin(schema.manufacturers, eq(schema.manufacturers.id, schema.organizationMemberships.manufacturerId))
    .leftJoin(schema.membershipRoles, eq(schema.membershipRoles.membershipId, schema.organizationMemberships.id))
    .leftJoin(schema.platformRoles, eq(schema.platformRoles.userId, schema.users.id))
    .orderBy(asc(schema.users.createdAt));
  const groups = new Map<string, { email: string; name: string; title: string | null; role: string }[]>();
  for (const r of rows) {
    const group = r.domain === "platform" ? "Platform operator" : r.domain === "regulator" ? "Regulator (proposed integration)" : `${r.org}${r.kyb === "pending" ? " (awaiting onboarding review)" : ""}`;
    const role = r.role ? ROLES[r.role]?.label : r.platformRole ? PLATFORM_ROLES[r.platformRole]?.label : "";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push({ email: r.email, name: r.name, title: r.title, role: role ?? "", ...(r.role ? { order: ROLE_ORDER.indexOf(r.role) } : {}) });
  }
  return [...groups.entries()];
}

export default async function LoginPage() {
  const accounts = env.demoMode && process.env.NODE_ENV !== "production" ? await demoAccounts() : [];
  const directory = accounts.length ? (
    <section className="mt-8" aria-labelledby="demo-directory">
      <div className="flex items-center gap-3 text-[12.5px] text-navy-400">
        <span className="h-px flex-1 bg-line" aria-hidden />
        <h2 id="demo-directory" className="font-normal">Demo accounts (development only)</h2>
        <span className="h-px flex-1 bg-line" aria-hidden />
      </div>
      <p className="mt-3 text-[13px] leading-5 text-navy-500">One click signs in as that person. Each account sees only what its role and sites allow.</p>
      <div className="mt-4 space-y-5">
        {accounts.map(([group, people]) => (
          <div key={group}>
            <div className="text-[12.5px] font-medium text-navy-500">{group}</div>
            <ul className="mt-1.5 divide-y divide-line border-y border-line">
              {people.map((p) => (
                <li key={p.email}>
                  <ActionForm action={signInAction}>
                    <input type="hidden" name="email" value={p.email} />
                    <input type="hidden" name="password" value={env.demoPassword} />
                    <button type="submit" className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left transition hover:bg-white">
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-navy-900">{p.name}</span>
                        <span className="block truncate text-xs text-navy-400">{p.title}</span>
                      </span>
                      <span className="shrink-0 text-xs text-navy-500">{p.role}</span>
                    </button>
                  </ActionForm>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  ) : null;
  return <AuthPage kind="general" action={signInAction} databaseConfigured={isDatabaseConfigured()} extra={directory} />;
}
