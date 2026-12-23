import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { PlatformArchitectureDiagram } from "@/components/illustrations/diagrams";
import { LogisticsJourney } from "@/components/illustrations/logistics-journey";
import { Scene } from "@/components/illustrations/scenes";
import { HeroArt } from "@/components/illustrations/story";
import { MobileHome } from "@/components/marketing/mobile-home";
import { Reveal } from "@/components/marketing/reveal";
import { ArrowLink, Body, Container, DemoBand, H2, H3, Kicker, Lead, PrimaryLink, SecondaryLink, Section, SplitRow, Statement } from "@/components/site/ui";
import { INDUSTRIES, SOLUTIONS } from "@/content/site";

const STEPS = [
  { title: "Register the product", body: "Record the product, its packaging and registration once; Suremark assigns a permanent code." },
  { title: "Plan the batch", body: "Plan each production run on a named site and line." },
  { title: "Issue identities", body: "One person requests identities and a second approves before any are created." },
  { title: "Print and reconcile", body: "Every printed, damaged and unused label is accounted for before QA." },
  { title: "Release to market", body: "QA inspects the batch, then a different person releases it for verification." },
  { title: "Verify and learn", body: "Every check is recorded, and unusual patterns open a case for your team." },
];

const TRUST: { icon: IconName; title: string; body: string }[] = [
  { icon: "building", title: "Isolated workspaces", body: "Each manufacturer’s data stays in its own workspace." },
  { icon: "users", title: "Independent approvals", body: "Issuing identities, releasing batches and recalls each need a second person." },
  { icon: "audit", title: "A complete decision history", body: "Every action, including refusals, is recorded and cannot be edited." },
  { icon: "lock", title: "Privacy for buyers", body: "No account, name or phone number is needed to check a product." },
];

export default function Home() {
  return (
    <div className="overflow-x-clip">
      {/* Hero. One heading for every screen: phones get a short line and a product scene, wide screens the full statement and journey. */}
      <section className="relative bg-paper pb-10 pt-8 sm:pt-14 lg:pb-0 lg:pt-20">
        <Container>
          <div className="grid gap-x-10 gap-y-6 md:grid-cols-2 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:gap-10">
            <div className="animate-fade-up md:self-end">
              <Kicker>Product authentication and traceability</Kicker>
              <h1 className="mt-4 max-w-3xl text-[clamp(2.6rem,6vw,4.6rem)] font-light leading-[1.02] tracking-[-0.04em] text-navy-900 lg:mt-6">
                Every product has an identity.<span className="hidden lg:inline"> Every journey leaves a trace.</span>
              </h1>
            </div>
            <div className="animate-fade-up [animation-delay:120ms]">
              <p className="text-[1.2rem] tracking-[-0.01em] text-ink-soft lg:hidden">Authenticate. Trace. Trust.</p>
              <Lead className="hidden lg:block">Suremark gives products unique digital identities and helps businesses authenticate goods, trace movement across the supply chain, and build confidence in every transaction.</Lead>
              <div className="mt-6 grid gap-3 min-[360px]:grid-cols-[auto_1fr] sm:flex sm:flex-wrap lg:mt-8">
                <PrimaryLink href="/book-a-demo" className="justify-center">Book a demo</PrimaryLink>
                <SecondaryLink href="/platform" className="justify-center whitespace-nowrap max-lg:px-3">Explore our platform</SecondaryLink>
              </div>
            </div>
            <div className="mx-auto w-full max-w-[27rem] md:col-start-2 md:row-span-2 md:row-start-1 lg:hidden">
              <HeroArt />
            </div>
          </div>
        </Container>
        {/* Wide connected journey on large screens. */}
        <div className="relative mt-6 hidden lg:block">
          <div className="mx-auto max-w-[90rem] px-2">
            <LogisticsJourney className="h-auto w-full" />
          </div>
        </div>
      </section>

      <div className="lg:hidden"><MobileHome /></div>

      <div className="hidden lg:block">
      {/* Introduction */}
      <Section tone="white" border>
        <Container>
          <Reveal>
            <Kicker>What Suremark does</Kicker>
            <Statement className="mt-6">
              Suremark links each unit to <em>a record only its manufacturer can issue</em>, so it can be checked anywhere and traced from the line to the buyer.
            </Statement>
          </Reveal>
          <div className="mt-16 grid gap-10 border-t border-line pt-10 md:grid-cols-3">
            {[
              ["Identity", "A unique identity for every unit and carton, issued under control and never reused."],
              ["Authentication", "Anyone can check a product by QR scan, 16-digit code or USSD."],
              ["Traceability", "See where products are and where they are being checked."],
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
          <SplitRow kicker="Capabilities" title="One platform for identity, authentication and visibility." aside={<Body>All in one manufacturer workspace.</Body>}>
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

      {/* Industries */}
      <Section tone="paper" border>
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
              <Body className="text-[1.05rem]">Labels, seals and packaging can be copied.</Body>
              <Body className="text-[1.05rem]">When a product can be checked against its manufacturer&rsquo;s own records, copied, unreleased, recalled and expired products show up, for buyers and for the brand, with no app or personal details needed.</Body>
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
              <Lead className="mt-5">Identities are issued and checked inside the platform. People see the result, never the mechanism.</Lead>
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
    </div>
  );
}
