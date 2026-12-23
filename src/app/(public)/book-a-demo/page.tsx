import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Breadcrumbs, Container, H1, Kicker, Lead } from "@/components/site/ui";
import { Field, inputClass } from "@/components/ui";
import { INDUSTRIES } from "@/content/site";
import { COMPANY_SIZES, DEMO_OBJECTIVES } from "@/lib/services/organization";
import { submitDemoRequestAction } from "./actions";

export const metadata: Metadata = { title: "Book a demo", description: "Talk to the Suremark team about product authentication, serialization and traceability for your products." };

const STEPS = [
  { title: "We get in touch", body: "A member of our team contacts you to understand your products, markets and goals." },
  { title: "A tailored demo", body: "We walk through serialization, verification and traceability using examples close to your products." },
  { title: "Organization verification", body: "If you decide to proceed, we confirm your organization's legal and regulatory details." },
  { title: "Your workspace", body: "We provision your workspace and invite your first administrator to set up roles and invite your team." },
];

export default function BookADemoPage() {
  return (
    <section className="bg-paper pb-14 pt-6 sm:pb-24 sm:pt-16">
      <Container>
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "Book a demo" }]} />
        <div className="grid gap-x-20 gap-y-7 lg:grid-cols-[0.85fr_1.15fr] lg:grid-rows-[auto_1fr] lg:gap-y-0">
          <div>
            <Kicker>Book a demo</Kicker>
            <H1 className="mt-5">Let&apos;s talk about your products.</H1>
            <p className="mt-4 text-[17px] leading-7 text-ink-soft lg:hidden">Tell us what you make. We will show you how it fits.</p>
            <Lead className="mt-6 hidden lg:block">Suremark is available to verified organizations by invitation. Tell us a little about your organization and what you want to achieve, and we will arrange a demo.</Lead>
          </div>
          <div className="max-lg:order-3">
            <h2 className="mb-4 text-[1.35rem] font-light tracking-[-0.02em] text-navy-900 lg:sr-only">What happens next</h2>
            <ol className="divide-y divide-line border-y border-line lg:mt-12">
              {STEPS.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-4 py-5">
                  <span className="font-mono text-[13px] text-navy-400">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="text-[16px] text-navy-900">{s.title}</div>
                    <p className="mt-1 text-[14.5px] leading-6 text-ink-soft">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-[13.5px] leading-6 text-ink-soft">Already a Suremark customer? Sign in with your company account, or ask your administrator for an invitation.</p>
          </div>
          <div className="rounded-xl border border-line bg-white p-5 sm:p-9 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <ActionForm action={submitDemoRequestAction} resetOnSuccess className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name"><input name="name" required minLength={2} maxLength={140} autoComplete="name" className={inputClass} /></Field>
              <Field label="Work email"><input name="email" type="email" required maxLength={254} autoComplete="email" className={inputClass} placeholder="name@yourcompany.com" /></Field>
              <Field label="Company name"><input name="company" required minLength={2} maxLength={180} autoComplete="organization" className={inputClass} /></Field>
              <Field label="Job title"><input name="jobTitle" required minLength={2} maxLength={120} autoComplete="organization-title" className={inputClass} /></Field>
              <Field label="Industry">
                <select name="industry" required defaultValue="" className={inputClass}>
                  <option value="" disabled>Select an industry</option>
                  {INDUSTRIES.map((i) => <option key={i.slug}>{i.name}</option>)}
                  <option>Other</option>
                </select>
              </Field>
              <Field label="Company size">
                <select name="companySize" required defaultValue="" className={inputClass}>
                  <option value="" disabled>Select a size</option>
                  {COMPANY_SIZES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Country"><input name="country" required minLength={2} maxLength={80} autoComplete="country-name" className={inputClass} /></Field>
              <Field label="Phone (optional)"><input name="phone" type="tel" maxLength={40} autoComplete="tel" className={inputClass} /></Field>
              <div className="sm:col-span-2">
                <Field label="What does your organization want to achieve?">
                  <select name="objective" required defaultValue="" className={inputClass}>
                    <option value="" disabled>Select the main goal</option>
                    {DEMO_OBJECTIVES.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </Field>
              </div>
              <div className="sm:col-span-2"><Field label="Anything else we should know? (optional)"><textarea name="message" rows={4} maxLength={2000} className={inputClass} placeholder="Products, volumes or markets you have in mind" /></Field></div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5 sm:col-span-2">
                <p className="max-w-sm text-[13px] leading-5 text-ink-soft">We use these details only to respond to your request.</p>
                <SubmitButton size="lg" pendingText="Sending…">Request a demo</SubmitButton>
              </div>
            </ActionForm>
          </div>
        </div>
      </Container>
    </section>
  );
}
