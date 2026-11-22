import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Logo, PrototypeNotice } from "@/components/brand";
import { Field, inputClass } from "@/components/ui";
import { getDb, schema } from "@/db";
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
  return (
    <main className="relative min-h-dvh overflow-hidden bg-paper">
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[25rem_1fr] lg:gap-16 lg:px-8 lg:py-12">
        <div className="space-y-8">
          <Logo subtitle="Manufacturer, platform & regulator access" />
          <div>
            <p className="text-[14px] text-ink-soft">Operations workspace</p>
            <h1 className="mt-2 text-4xl font-light leading-[1.05] tracking-[-0.04em] text-navy-900">Protect every product from line to shelf.</h1>
            <p className="mt-3 text-sm leading-6 text-navy-500">Manage production, quality and trust from one secure workspace.</p>
          </div>
          <ActionForm action={signInAction} className="space-y-4 rounded-2xl border border-line bg-white p-6 shadow-float">
            <h2 className="text-lg font-medium text-navy-900">Sign in to Truora</h2>
            <Field label="Email">
              <input name="email" type="email" required autoComplete="username" className={inputClass} />
            </Field>
            <Field label="Password">
              <input name="password" type="password" required autoComplete="current-password" className={inputClass} />
            </Field>
            <SubmitButton size="lg" className="w-full" pendingText="Signing in…">
              Sign in
            </SubmitButton>
          </ActionForm>
          <PrototypeNotice />
        </div>
        {env.demoMode && (
          <div>
            <h2 className="text-sm font-medium text-navy-900">Demo accounts</h2>
            <p className="mt-1 text-sm text-navy-500">
              One click signs in as that person. Each account only sees and does what its role and assigned sites allow. The server checks every action.
            </p>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              {accounts.map(([group, people]) => (
                <div key={group} className="rounded-xl border border-line bg-white p-4 shadow-card">
                  <div className="text-xs font-medium text-navy-400">{group}</div>
                  <ul className="mt-2 divide-y divide-line">
                    {people.map((p) => (
                      <li key={p.email}>
                        <ActionForm action={signInAction}>
                          <input type="hidden" name="email" value={p.email} />
                          <input type="hidden" name="password" value={env.demoPassword} />
                          <button type="submit" className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2.5 text-left transition hover:bg-navy-50">
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-navy-900">{p.name}</span>
                              <span className="block truncate text-xs text-navy-400">{p.title}</span>
                            </span>
                            <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-100">{p.role}</span>
                          </button>
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
