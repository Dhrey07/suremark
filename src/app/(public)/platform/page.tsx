import type { Metadata } from "next";
import { IdentityEventsDiagram, OrgHierarchyDiagram, ProductHierarchyDiagram, VerificationFlowDiagram } from "@/components/illustrations/diagrams";
import { Scene } from "@/components/illustrations/scenes";
import { Reveal } from "@/components/marketing/reveal";
import { ArrowLink, Body, CheckList, Container, DemoBand, H2, H3, Kicker, Lead, PageIntro, PrimaryLink, Section, SecondaryLink, SplitRow } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Platform",
  description: "How Suremark connects product identities, batches, serialized units, verification and traceability in one manufacturer workspace.",
};

const CAPABILITIES = [
  { title: "Product identity creation", body: "Register product families and variants with permanent product codes, packaging versions and regulatory references. Codes are assigned automatically and never reused." },
  { title: "Product family and hierarchy", body: "Families group related variants. Variants are what you sell. Batches, cartons and units inherit their context from the variant they belong to." },
  { title: "Batch management", body: "Plan batches against approved packaging on a specific site and line. Follow each one through identity issuance, printing, reconciliation, quality release and, if needed, recall." },
  { title: "Individual unit serialization", body: "After an independent approval, every unit and carton receives a unique identity, recorded with its batch, its carton and its position on the print run." },
  { title: "QR-based authentication", body: "Each unit carries a secure QR credential. Scanning it opens a verification page that checks the credential before showing any product details." },
  { title: "Manual verification", body: "A 16-digit code printed beside the QR lets buyers verify on the web or through USSD on any phone, with the same checks and the same result." },
  { title: "Supply chain traceability", body: "Lifecycle states, verification activity by region and channel, and suspicious activity cases show where products are and where they are being checked." },
  { title: "Product lifecycle events", body: "Issuance, printing, rejection, reconciliation, release and recall are recorded as events against each identity, in order, with the person responsible." },
];

export default function PlatformPage() {
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { label: "Platform" }]}
        kicker="The Suremark platform"
        title="A connected platform for product identity and traceability."
        lead="Suremark links every physical unit to a permanent digital identity, controls how those identities are issued, and records what happens to them from the production line to the moment a buyer checks a pack."
        actions={<><PrimaryLink href="/book-a-demo">Book a demo</PrimaryLink><SecondaryLink href="/technology">How it works technically</SecondaryLink></>}
        visual={<div className="overflow-hidden rounded-lg border border-line bg-white"><Scene name="conveyor" className="h-auto w-full" /></div>}
      />

      <Section tone="white">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Product, batch and unit</Kicker>
            <H2 className="mt-4">The structure behind every identity.</H2>
            <Lead className="mt-5">A product is what you sell. A batch is one production run of that product. A unit is a single physical item from that batch, with its own identity. Suremark keeps these relationships explicit, so a verification always knows exactly what it is looking at.</Lead>
          </Reveal>
          <Reveal className="mt-14" delay={80}><ProductHierarchyDiagram /></Reveal>
        </Container>
      </Section>

      <Section tone="paper" border>
        <Container>
          <SplitRow kicker="Capabilities" title="Everything a manufacturer needs, in one workspace." aside={<ArrowLink href="/solutions">Explore solutions</ArrowLink>}>
            <ol className="divide-y divide-line border-y border-line">
              {CAPABILITIES.map((c, i) => (
                <li key={c.title} className="grid gap-2 py-6 sm:grid-cols-[3rem_1fr] sm:gap-6">
                  <span className="font-mono text-[13px] text-navy-400">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <H3>{c.title}</H3>
                    <Body className="mt-2">{c.body}</Body>
                  </div>
                </li>
              ))}
            </ol>
          </SplitRow>
        </Container>
      </Section>

      <Section tone="sand">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Identity and events</Kicker>
            <H2 className="mt-4">One identity, connected to manufacturing, distribution and verification.</H2>
            <Lead className="mt-5">Each unit identity collects the events that matter over its life. Together they form a record that supports recalls, investigations and audits.</Lead>
          </Reveal>
          <Reveal className="mt-14" delay={80}><IdentityEventsDiagram /></Reveal>
        </Container>
      </Section>

      <Section tone="white">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Verification</Kicker>
            <H2 className="mt-4">From a scan or a typed code to a clear answer.</H2>
          </Reveal>
          <Reveal className="mt-14" delay={80}><VerificationFlowDiagram /></Reveal>
        </Container>
      </Section>

      <Section tone="paper" border>
        <Container>
          <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <Reveal>
              <Kicker>Manufacturer workspace</Kicker>
              <H2 className="mt-4">Your organization, your structure, your rules.</H2>
              <Lead className="mt-5">Each manufacturer has its own isolated workspace. Administrators define roles, arrange them into a reporting structure and invite employees using their company email.</Lead>
              <div className="mt-8">
                <CheckList
                  items={[
                    "Custom roles with permissions chosen one by one",
                    "A drag-and-drop organizational hierarchy",
                    "Invitations by company email, single use and time limited",
                    "Site-level access for factories and production lines",
                    "Independent approvals for identities, release and recalls",
                  ]}
                />
              </div>
            </Reveal>
            <Reveal delay={80} className="rounded-lg border border-line bg-white p-6 sm:p-8"><OrgHierarchyDiagram /></Reveal>
          </div>
        </Container>
      </Section>

      <Section tone="white" border>
        <Container>
          <SplitRow kicker="Auditability and reporting" title="An answer for every question, months later.">
            <div className="space-y-6">
              <Body className="text-[1.05rem]">Every action in Suremark, including refused ones, is written to a history that cannot be edited: who did it, when, and to which record. Batch pages show their full activity, and each organization has its own audit log.</Body>
              <Body className="text-[1.05rem]">Dashboards summarize verification activity over time, the results buyers were shown and where checks happen, so operational and compliance teams work from the same facts.</Body>
            </div>
          </SplitRow>
        </Container>
      </Section>

      <DemoBand />
    </>
  );
}
