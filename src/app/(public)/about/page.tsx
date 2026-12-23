import type { Metadata } from "next";
import { Scene } from "@/components/illustrations/scenes";
import { Reveal } from "@/components/marketing/reveal";
import { Body, CheckList, Container, DemoBand, H2, H3, Kicker, PageIntro, Section, Statement, TopicDisclosure } from "@/components/site/ui";

export const metadata: Metadata = { title: "About", description: "Why Suremark exists and how we approach product trust and transparency." };

const PRINCIPLES = [
  { title: "Identity, not certification", body: "A verified identity means a code was issued by the manufacturer and released for sale. We never present it as a statement about quality, safety or regulatory approval." },
  { title: "Evidence, not verdicts", body: "Unusual verification patterns open cases for people to investigate. Suremark does not label a product as fake on its own, and system failures never accuse anyone." },
  { title: "Private by default", body: "Checking a product needs no account, name or phone number. We keep location at state level and store device identifiers in a form that cannot be read back." },
  { title: "Accountable people", body: "Sensitive decisions need two people, and every decision is recorded. Trust in a product starts with trust in the process that made its identity." },
];

export default function AboutPage() {
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { label: "About" }]}
        kicker="About Suremark"
        title="We help manufacturers make trust part of the product."
        short="Buyers should know what they are holding. Makers should know where it went."
        lead="Suremark exists because buyers deserve a reliable way to know what they are holding, and manufacturers deserve to know what happens to their products after they leave the factory."
        visual={<div className="overflow-hidden rounded-lg border border-line bg-white"><Scene name="warehouse" className="h-auto w-full" /></div>}
      />
      <Section tone="white">
        <Container>
          <Reveal>
            <Kicker>Our view</Kicker>
            <Statement className="mt-6">Packaging can be copied. A well-governed identity cannot. We build the infrastructure that turns <em>each physical product into a verifiable record</em>, and we keep that record honest.</Statement>
          </Reveal>
        </Container>
      </Section>
      <Section tone="paper" border>
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>How we work</Kicker>
            <H2 className="mt-4">Principles we design by.</H2>
          </Reveal>
          <TopicDisclosure items={PRINCIPLES} className="mt-8 md:hidden" />
          <div className="mt-12 hidden gap-x-12 gap-y-10 border-t border-line pt-10 md:grid md:grid-cols-2">
            {PRINCIPLES.map((p, i) => (
              <Reveal key={p.title} delay={(i % 2) * 70}>
                <H3>{p.title}</H3>
                <Body className="mt-3 max-w-lg">{p.body}</Body>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>
      <Section tone="sand">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <Reveal>
              <Kicker>Working with Suremark</Kicker>
              <H2 className="mt-4">Onboarding is deliberate.</H2>
            </Reveal>
            <Reveal delay={80}>
              <Body className="text-[1.05rem]">Suremark is available to verified organizations by invitation. That is intentional: the value of a verification depends on knowing who issued the identity.</Body>
              <div className="mt-8">
                <CheckList items={["You book a demo and tell us about your products", "We verify your organization's legal and regulatory details", "We provision your workspace and invite your first administrator", "Your administrator sets up roles, structure and team members"]} />
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>
      <DemoBand title="Start with a conversation." />
    </>
  );
}
