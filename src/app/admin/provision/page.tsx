import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { Card, CardHeader, Field, FormSection, inputClass, Notice, PageHeader } from "@/components/ui";
import { authorizePlatform } from "@/lib/authz";
import { emailConfigured } from "@/lib/email";
import { NG_STATES } from "@/lib/geo";
import { requireActor } from "@/lib/session";
import { provisionManufacturerAction } from "../actions";

export const metadata: Metadata = { title: "Provision a manufacturer" };

export default async function ProvisionPage() {
  const actor = await requireActor("/admin/login");
  await authorizePlatform(actor, "manufacturers:review");
  const states = Object.entries(NG_STATES).sort(([, a], [, b]) => a.name.localeCompare(b.name));
  return (
    <>
      <PageHeader
        eyebrow={<Link href="/admin">Trust network</Link>}
        title="Provision a manufacturer"
        description="Create a verified organization after business verification. Its first administrator receives a secure, single-use activation invitation and can then build roles and invite employees."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_20rem] [&>*]:min-w-0">
        <Card>
          <CardHeader icon="building" title="Organization details" description="The organization becomes the source of truth for company information. Employees inherit it through their membership." />
          <ActionForm action={provisionManufacturerAction} resetOnSuccess className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            <FormSection title="Company information">{null}</FormSection>
            <div className="sm:col-span-2"><Field label="Legal company name"><input name="legalName" required maxLength={180} className={inputClass} /></Field></div>
            <Field label="Trading name (optional)"><input name="tradingName" maxLength={180} className={inputClass} /></Field>
            <Field label="Company registration number"><input name="rcNumber" required maxLength={80} className={inputClass} /></Field>
            <Field label="Industry"><input name="industry" required maxLength={100} className={inputClass} placeholder="Pharmaceuticals" /></Field>
            <Field label="Country"><input name="country" maxLength={80} defaultValue="Nigeria" className={inputClass} /></Field>
            <Field label="State or region">
              <select name="hqState" required defaultValue="" className={inputClass}>
                <option value="" disabled>Select a state</option>
                {states.map(([code, st]) => <option key={code} value={code}>{st.name}</option>)}
              </select>
            </Field>
            <Field label="Official company email (optional)"><input name="officialEmail" type="email" maxLength={254} className={inputClass} /></Field>
            <div className="sm:col-span-2"><Field label="Registered business address (optional)"><textarea name="address" rows={2} maxLength={400} className={inputClass} /></Field></div>
            <Field label="Company website (optional)"><input name="website" maxLength={200} className={inputClass} placeholder="https://" /></Field>
            <Field label="Telephone (optional)"><input name="phone" type="tel" maxLength={40} className={inputClass} /></Field>
            <FormSection title="Approved email domains" description="Employees can be invited only with these domains when restrictions are enforced. Separate several domains with commas.">{null}</FormSection>
            <div className="sm:col-span-2"><Field label="Domains"><input name="emailDomains" className={inputClass} placeholder="company.com, company-group.com" /></Field></div>
            <label className="flex items-start gap-3 text-sm text-navy-600 sm:col-span-2">
              <input type="checkbox" name="enforceEmailDomains" className="mt-0.5 size-4 rounded border-line-strong" />
              Only allow invitations to approved company domains
            </label>
            <FormSection title="First administrator" description="The primary organization contact. They receive the activation invitation and the Organization Administrator role.">{null}</FormSection>
            <Field label="Full name"><input name="contactName" required maxLength={140} className={inputClass} /></Field>
            <Field label="Designation"><input name="contactTitle" required maxLength={120} className={inputClass} placeholder="Managing Director" /></Field>
            <Field label="Official email"><input name="contactEmail" type="email" required maxLength={254} className={inputClass} /></Field>
            <Field label="Phone (optional)"><input name="contactPhone" type="tel" maxLength={40} className={inputClass} /></Field>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 sm:col-span-2">
              <p className="text-xs leading-5 text-navy-400">A permanent manufacturer prefix is assigned automatically and never reused.</p>
              <SubmitButton pendingText="Provisioning…">Provision organization</SubmitButton>
            </div>
          </ActionForm>
        </Card>
        <div className="space-y-4">
          {!emailConfigured() && (
            <Notice tone="amber" title="Email delivery is not configured">
              Activation links will be shown to you once so you can share them securely. Set RESEND_API_KEY and EMAIL_FROM to send invitations by email.
            </Notice>
          )}
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-navy-900"><Icon name="shield" className="size-4 text-brand-600" /> What happens next</div>
            <ol className="mt-3 space-y-2.5 text-[13px] leading-6 text-navy-500">
              <li>1. The administrator opens the invitation and sets a password.</li>
              <li>2. They sign in to their own isolated workspace.</li>
              <li>3. They create roles, arrange the hierarchy and invite employees.</li>
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
