import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { Badge, ButtonLink, Card, CardHeader, Field, FormSection, inputClass, KeyValueGrid, PageHeader } from "@/components/ui";
import { can } from "@/lib/authz";
import { formatDate } from "@/lib/dates";
import { stateName } from "@/lib/geo";
import { getOrganizationProfile } from "@/lib/services/organization";
import { requireActor } from "@/lib/session";
import { updateProfileAction } from "./actions";

export const metadata: Metadata = { title: "Company profile" };

export default async function CompanyProfilePage() {
  const actor = await requireActor();
  const { manufacturer: m, admins, memberCount } = await getOrganizationProfile(actor);
  const canEdit = can(actor, "org:manage", { manufacturerId: m.id });
  const status = m.operationalStatus === "active" && m.kybStatus === "approved";

  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title={m.tradingName || m.legalName}
        description="Company details are managed once for your whole organization. Every member works under this profile."
        action={can(actor, "team:view") ? <ButtonLink href="/app/organization/members" variant="secondary" icon="users">Team members</ButtonLink> : undefined}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="relative flex flex-wrap items-center gap-5 overflow-hidden bg-navy-900 px-6 py-6 text-white">
              <div className="brand-grid-dark absolute inset-0 opacity-60" aria-hidden />
              <span className="relative flex size-16 items-center justify-center rounded-xl bg-white/10 font-mono text-lg font-bold text-signal-300 ring-1 ring-white/15">{m.alias}</span>
              <div className="relative min-w-0">
                <div className="text-xl font-medium">{m.legalName}</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-navy-200">
                  <span>{m.sector}</span>
                  <span aria-hidden>·</span>
                  <span>{stateName(m.hqState)}, {m.country}</span>
                </div>
              </div>
              <div className="relative ml-auto"><Badge tone={status ? "green" : "amber"}>{status ? "Active" : m.operationalStatus === "suspended" ? "Suspended" : "Under review"}</Badge></div>
            </div>
            <KeyValueGrid
              items={[
                { label: "Manufacturer ID", value: m.alias, mono: true },
                { label: "Registration number", value: m.rcNumber, mono: true },
                { label: "Industry", value: m.sector },
                { label: "Trading name", value: m.tradingName ?? "Not set" },
                { label: "Registered address", value: m.address ?? "Not set" },
                { label: "Official email", value: m.officialEmail ?? "Not set" },
                { label: "Telephone", value: m.phone ?? "Not set" },
                { label: "Website", value: m.website ?? "Not set" },
                { label: "Primary contact", value: m.contactName ? `${m.contactName}${m.contactTitle ? `, ${m.contactTitle}` : ""}` : "Not set" },
                { label: "Account created", value: formatDate(m.createdAt) },
              ]}
            />
          </Card>

          {canEdit && (
            <Card>
              <CardHeader icon="settings" title="Edit company details" description="Legal name, registration number and manufacturer ID are verified by Truora and cannot be changed here." />
              <ActionForm action={updateProfileAction} className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                <Field label="Trading name"><input name="tradingName" defaultValue={m.tradingName ?? ""} maxLength={180} className={inputClass} /></Field>
                <Field label="Official email"><input name="officialEmail" type="email" defaultValue={m.officialEmail ?? ""} maxLength={254} className={inputClass} /></Field>
                <div className="sm:col-span-2"><Field label="Registered address"><textarea name="address" rows={2} defaultValue={m.address ?? ""} maxLength={400} className={inputClass} /></Field></div>
                <Field label="Telephone"><input name="phone" type="tel" defaultValue={m.phone ?? ""} maxLength={40} className={inputClass} /></Field>
                <Field label="Website"><input name="website" defaultValue={m.website ?? ""} maxLength={200} className={inputClass} /></Field>
                <FormSection title="Primary contact">{null}</FormSection>
                <Field label="Name"><input name="contactName" defaultValue={m.contactName ?? ""} maxLength={140} className={inputClass} /></Field>
                <Field label="Designation"><input name="contactTitle" defaultValue={m.contactTitle ?? ""} maxLength={120} className={inputClass} /></Field>
                <Field label="Email"><input name="contactEmail" type="email" defaultValue={m.contactEmail ?? ""} maxLength={254} className={inputClass} /></Field>
                <Field label="Phone"><input name="contactPhone" type="tel" defaultValue={m.contactPhone ?? ""} maxLength={40} className={inputClass} /></Field>
                <FormSection title="Approved email domains" description="Separate several domains with commas. Every invited employee still has to accept their own invitation.">{null}</FormSection>
                <div className="sm:col-span-2"><Field label="Domains"><input name="emailDomains" defaultValue={m.emailDomains.join(", ")} className={inputClass} placeholder="company.com, company-group.com" /></Field></div>
                <label className="flex items-start gap-3 text-sm text-navy-600 sm:col-span-2">
                  <input type="checkbox" name="enforceEmailDomains" defaultChecked={m.enforceEmailDomains} className="mt-0.5 size-4 rounded border-line-strong" />
                  Only allow invitations to these company domains
                </label>
                <div className="flex justify-end border-t border-line pt-5 sm:col-span-2"><SubmitButton pendingText="Saving…">Save company details</SubmitButton></div>
              </ActionForm>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader icon="key" title="Administrators" description="Members who can manage people and roles" />
            <ul className="divide-y divide-line">
              {admins.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white">{a.name.split(/\s+/).slice(0, 2).map((p) => p[0]).join("")}</span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-navy-900">{a.name}</div>
                    <div className="truncate text-xs text-navy-400">{a.email}</div>
                  </div>
                </li>
              ))}
              {admins.length === 0 && <li className="px-5 py-4 text-sm text-navy-400">No administrators found.</li>}
            </ul>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-900"><Icon name="users" className="size-4 text-brand-600" /> {memberCount} active member{memberCount === 1 ? "" : "s"}</div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {m.emailDomains.length ? m.emailDomains.map((d) => <span key={d} className="rounded-md bg-navy-50 px-2 py-0.5 font-mono text-xs text-navy-600 ring-1 ring-inset ring-line">@{d}</span>) : <span className="text-xs text-navy-400">No approved email domains set.</span>}
            </div>
            {m.enforceEmailDomains && <p className="mt-2 text-xs text-navy-500">Invitations are limited to approved domains.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
