import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { PlatformArchitectureDiagram, ProductHierarchyDiagram } from "@/components/illustrations/diagrams";
import { JourneyCarousel, LogisticsJourney } from "@/components/illustrations/logistics-journey";
import { Scene } from "@/components/illustrations/scenes";
import { Reveal } from "@/components/marketing/reveal";
import { ArrowLink, Body, Container, DemoBand, H2, H3, Kicker, Lead, PrimaryLink, SecondaryLink, Section, SplitRow, Statement } from "@/components/site/ui";
import { INDUSTRIES, SOLUTIONS } from "@/content/site";

const STEPS = [
  { title: "Register the product", body: "Add the product family, variant, packaging and regulatory reference. Suremark assigns a permanent product code." },
  { title: "Plan the batch", body: "Production plans a batch against approved packaging, on a specific site and line, with its dates and quantities." },
  { title: "Issue identities", body: "One person requests unit identities and another approves. Only then are unique identities generated." },
  { title: "Print and reconcile", body: "Labels are printed on the assigned line, damaged ones are retired, and counts must balance before release." },
  { title: "Release to market", body: "Quality assurance releases the batch. From that moment, its units verify as genuine on every channel." },
  { title: "Verify and learn", body: "Buyers check products by QR, code or USSD. Each check is recorded and unusual patterns open a case." },
];

const TRUST: { icon: IconName; title: string; body: string }[] = [
  { icon: "building", title: "Isolated workspaces", body: "Each manufacturer works in its own workspace. Data from one organization is never visible to another." },
  { icon: "users", title: "Independent approvals", body: "Identity issuance, quality release and recalls each require a second, independent person." },
  { icon: "audit", title: "A complete decision history", body: "Every action, including refusals, is recorded with who took it and when, in a history that cannot be edited." },
  { icon: "lock", title: "Privacy for buyers", body: "Checking a product never requires an account, a name or a phone number. Location is kept at state level." },
];

export default function Home() {
  return (
    <div className="overflow-x-clip">
      {/* Hero */}
      <section className="relative bg-paper pt-14 sm:pt-20">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div className="animate-fade-up">
              <Kicker>Product authentication and traceability</Kicker>
              <h1 className="mt-6 max-w-3xl text-[clamp(2.6rem,6vw,4.6rem)] font-light leading-[1.02] tracking-[-0.04em] text-navy-900">
                Every product has an identity. Every journey leaves a trace.
              </h1>
            </div>
            <div className="animate-fade-up [animation-delay:120ms]">
              <Lead>Suremark gives products unique digital identities and helps businesses authenticate goods, trace movement across the supply chain, and build confidence in every transaction.</Lead>
              <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
                <PrimaryLink href="/book-a-demo" className="justify-center">Book a demo</PrimaryLink>
                <SecondaryLink href="/platform" className="justify-center">Explore our platform</SecondaryLink>
              </div>
            </div>
          </div>
        </Container>
        {/* Wide connected journey on large screens; a swipeable stage-by-stage journey below that. */}
        <div className="relative mt-6 hidden lg:block">
          <div className="mx-auto max-w-[90rem] px-2">
            <LogisticsJourney className="h-auto w-full" />
          </div>
        </div>
        <div className="mt-12 pb-12 sm:mt-14 sm:pb-16 lg:hidden">
          <JourneyCarousel />
        </div>
      </section>

      {/* Introduction */}
      <Section tone="white" border>
        <Container>
          <Reveal>
            <Kicker>What Suremark does</Kicker>
            <Statement className="mt-6">
              Suremark connects each physical product to <em>a digital identity it carries for life</em>, so manufacturers know which units left the factory, and buyers can check that what they hold is genuine.
            </Statement>
          </Reveal>
          <div className="mt-16 grid gap-10 border-t border-line pt-10 md:grid-cols-3">
            {[
              ["Identity", "Every unit and carton receives a unique identity, issued under control and never reused."],
              ["Authentication", "Anyone can verify a product by scanning its QR code, typing its 16-digit code or using USSD."],
              ["Traceability", "Lifecycle events and verification activity show where products are and where they are being checked."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={i * 80}>
                <H3>{t}</H3>
                <Body className="mt-3">{b}</Body>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      {/* How it works */}
      <Section tone="paper" border id="how-it-works">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="max-w-2xl">
              <Kicker>How Suremark works</Kicker>
              <H2 className="mt-4">From production to the point of verification.</H2>
            </Reveal>
            <Reveal delay={80}><ArrowLink href="/platform">See the full platform</ArrowLink></Reveal>
          </div>
          <ol className="mt-14 grid gap-x-10 gap-y-12 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={(i % 3) * 70}>
                <span className="font-mono text-[13px] text-navy-400">{String(i + 1).padStart(2, "0")}</span>
                <H3 className="mt-3">{s.title}</H3>
                <Body className="mt-2.5">{s.body}</Body>
              </Reveal>
            ))}
          </ol>
        </Container>
      </Section>

      {/* Capabilities */}
      <Section tone="white" border>
        <Container>
          <SplitRow kicker="Capabilities" title="One platform for identity, authentication and visibility." aside={<Body>Each capability is available in Suremark today, inside a single manufacturer workspace.</Body>}>
            <ul className="divide-y divide-line border-y border-line">
              {SOLUTIONS.map((s) => (
                <li key={s.slug}>
                  <Link href={`/solutions/${s.slug}`} className="group flex items-start justify-between gap-6 py-6">
                    <span>
                      <span className="block text-[1.2rem] tracking-[-0.01em] text-navy-900 transition-colors group-hover:text-brand-600">{s.name}</span>
                      <span className="mt-1.5 block max-w-xl text-[15px] leading-7 text-ink-soft">{s.short}</span>
                    </span>
                    <Icon name="arrowRight" className="mt-1.5 size-5 shrink-0 text-navy-300 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-navy-900" />
                  </Link>
                </li>
              ))}
            </ul>
          </SplitRow>
        </Container>
      </Section>

      {/* Product identity visual */}
      <Section tone="sand">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Product identity</Kicker>
            <H2 className="mt-4">How a single unit connects to everything behind it.</H2>
            <Lead className="mt-5">A unit identity is not a standalone code. It belongs to a carton, a batch, a product and a manufacturer, and it carries that context into every verification.</Lead>
          </Reveal>
          <Reveal className="mt-14" delay={80}>
            <ProductHierarchyDiagram />
          </Reveal>
        </Container>
      </Section>

      {/* Industries */}
      <Section tone="paper">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="max-w-2xl">
              <Kicker>Industries</Kicker>
              <H2 className="mt-4">Built for products where getting it right matters.</H2>
            </Reveal>
            <Reveal delay={80}><ArrowLink href="/industries">All industries</ArrowLink></Reveal>
          </div>
          <ul className="mt-14 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {INDUSTRIES.slice(0, 4).map((ind, i) => (
              <Reveal as="li" key={ind.slug} delay={i * 70}>
                <Link href={`/industries/${ind.slug}`} className="group block">
                  <div className="overflow-hidden rounded-lg border border-line bg-white">
                    <Scene name={ind.scene} className="h-auto w-full transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
                  </div>
                  <H3 className="mt-5 transition-colors group-hover:text-brand-600">{ind.name}</H3>
                  <Body className="mt-2">{ind.short}</Body>
                </Link>
              </Reveal>
            ))}
          </ul>
          <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-6">
            {INDUSTRIES.slice(4).map((ind) => <ArrowLink key={ind.slug} href={`/industries/${ind.slug}`}>{ind.name}</ArrowLink>)}
          </div>
        </Container>
      </Section>

      {/* Why identity matters */}
      <Section tone="white" border>
        <Container>
          <SplitRow kicker="Why it matters" title="Trust should not depend on how convincing a label looks.">
            <div className="space-y-6">
              <Body className="text-[1.05rem]">Packaging tells people what a product claims to be. It cannot tell them whether it was actually made, released and sold by the brand on the label. Labels, seals and print quality can all be imitated.</Body>
              <Body className="text-[1.05rem]">When products carry identities that only their manufacturer can issue, the question changes from &ldquo;does this look right?&rdquo; to &ldquo;does this check out?&rdquo;. Copied, unreleased, recalled and expired products become visible, to buyers and to the brand.</Body>
              <Body className="text-[1.05rem]">That visibility protects customers, supports recalls and gives manufacturers evidence to act on, without asking buyers to download an app or share personal details.</Body>
            </div>
          </SplitRow>
        </Container>
      </Section>

      {/* Technology overview */}
      <Section tone="paper" border>
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="max-w-2xl">
              <Kicker>Technology</Kicker>
              <H2 className="mt-4">A platform designed so a genuine result cannot be faked.</H2>
              <Lead className="mt-5">Identities are issued and verified inside the platform. Workspaces and buyers see the outcome they are entitled to, never the mechanisms behind it.</Lead>
            </Reveal>
            <Reveal delay={80}><ArrowLink href="/technology">How the technology works</ArrowLink></Reveal>
          </div>
          <Reveal className="mt-14" delay={80}>
            <PlatformArchitectureDiagram />
          </Reveal>
        </Container>
      </Section>

      {/* Enterprise trust */}
      <Section tone="white" border>
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>Enterprise trust</Kicker>
            <H2 className="mt-4">Accountability built into every workflow.</H2>
          </Reveal>
          <div className="mt-14 grid gap-x-10 gap-y-10 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST.map((t, i) => (
              <Reveal key={t.title} delay={i * 70}>
                <Icon name={t.icon} className="size-6 text-navy-400" strokeWidth={1.3} />
                <H3 className="mt-5">{t.title}</H3>
                <Body className="mt-2.5">{t.body}</Body>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      <DemoBand />
    </div>
  );
}
