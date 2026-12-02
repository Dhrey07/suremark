import type { Metadata } from "next";
import { IdentityEventsDiagram, PlatformArchitectureDiagram, ProductHierarchyDiagram, VerificationFlowDiagram } from "@/components/illustrations/diagrams";
import { Reveal } from "@/components/marketing/reveal";
import { Body, Container, DemoBand, H2, H3, Kicker, Lead, PageIntro, PrimaryLink, Section, SplitRow } from "@/components/site/ui";

export const metadata: Metadata = { title: "Technology", description: "The foundations of Suremark explained for business and technical teams: identities, secure QR credentials, serialization, verification, integration, event records, access control and auditability." };

const TOPICS = [
  { title: "Unique product identities", body: "Every unit, carton and batch has an identity that is registered once and never reused. Identities are immutable once issued; only their lifecycle state changes." },
  { title: "Secure QR credentials", body: "The QR code on a pack is a credential the platform can check before revealing anything. Altered or forged codes fail that check and reveal no product information." },
  { title: "Serialization architecture", body: "Identities are generated in controlled allocations, only after a separate approval, and every allocation is recorded with who requested it, who approved it and how many identities it produced." },
  { title: "Authentication and verification", body: "A verification combines the credential check with the identity's lifecycle: whether it was released, recalled or has expired, and whether its recent checks look unusual." },
  { title: "API integration", body: "Verification, reporting and USSD callbacks are served through versioned endpoints with rate limiting, so channels and partner systems use the same rules as the public website." },
  { title: "Event records", body: "Production outcomes and verification events are append-only. Retried submissions are handled safely, so a record is never counted twice." },
  { title: "Security and access control", body: "Effective access is a member's role permissions, limited to the sites they are assigned and to workflow rules such as independent approval. It is enforced on the server for every action." },
  { title: "Data integrity", body: "Database rules prevent identities from changing after issuance, keep each organization's records separate and stop reporting structures from forming loops." },
  { title: "System auditability", body: "Every decision, including refused attempts, is written to a tamper-evident history. Each organization can review its own activity at any time." },
];

export default function TechnologyPage() {
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { label: "Technology" }]}
        kicker="Technology"
        title="The foundations of a verifiable product identity."
        lead="Suremark is built so that a genuine result cannot be faked and every decision can be explained. This page describes how, at a level that is useful to business and technical teams alike."
        actions={<PrimaryLink href="/book-a-demo">Discuss your integration</PrimaryLink>}
      />
      <Section tone="white">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Architecture</Kicker>
            <H2 className="mt-4">Three parts, one source of truth.</H2>
            <Lead className="mt-5">Manufacturers manage products and production in their workspace. The identity platform issues and governs identities. Verification channels and dashboards consume the results.</Lead>
          </Reveal>
          <Reveal className="mt-14" delay={80}><PlatformArchitectureDiagram /></Reveal>
        </Container>
      </Section>
      <Section tone="sand">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Product and batch relationships</Kicker>
            <H2 className="mt-4">Context travels with every identity.</H2>
          </Reveal>
          <Reveal className="mt-14" delay={80}><ProductHierarchyDiagram /></Reveal>
        </Container>
      </Section>
      <Section tone="white">
        <Container>
          <SplitRow kicker="Foundations" title="How Suremark is built.">
            <ol className="divide-y divide-line border-y border-line">
              {TOPICS.map((t, i) => (
                <li key={t.title} className="grid gap-2 py-6 sm:grid-cols-[3rem_1fr] sm:gap-6">
                  <span className="font-mono text-[13px] text-navy-400">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <H3>{t.title}</H3>
                    <Body className="mt-2">{t.body}</Body>
                  </div>
                </li>
              ))}
            </ol>
          </SplitRow>
        </Container>
      </Section>
      <Section tone="paper" border>
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Verification flow</Kicker>
            <H2 className="mt-4">What happens when a product is checked.</H2>
          </Reveal>
          <Reveal className="mt-14" delay={80}><VerificationFlowDiagram /></Reveal>
        </Container>
      </Section>
      <Section tone="white" border>
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Event records</Kicker>
            <H2 className="mt-4">A lifecycle you can reconstruct.</H2>
          </Reveal>
          <Reveal className="mt-14" delay={80}><IdentityEventsDiagram /></Reveal>
          <Body className="mt-12 max-w-2xl text-[1.02rem]">Suremark does not claim certifications or compliance with specific standards on your behalf. If your products are subject to particular regulatory requirements, we will discuss them with you directly.</Body>
        </Container>
      </Section>
      <DemoBand title="Planning an integration?" body="Our team can walk your technical stakeholders through identities, verification channels and data flows in detail." />
    </>
  );
}
