import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VerificationFlowDiagram } from "@/components/illustrations/diagrams";
import { Scene } from "@/components/illustrations/scenes";
import { IndustryArt } from "@/components/illustrations/story";
import { Reveal } from "@/components/marketing/reveal";
import { ArrowLink, Body, CheckList, Container, DemoBand, H2, H3, Kicker, Lead, PageIntro, PrimaryLink, Section, SecondaryLink, TopicDisclosure } from "@/components/site/ui";
import { INDUSTRIES, SOLUTIONS } from "@/content/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const ind = INDUSTRIES.find((x) => x.slug === slug);
  return ind ? { title: ind.name, description: ind.short } : {};
}

export default async function IndustryPage({ params }: Props) {
  const { slug } = await params;
  const ind = INDUSTRIES.find((x) => x.slug === slug);
  if (!ind) notFound();
  const others = INDUSTRIES.filter((x) => x.slug !== ind.slug);
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { href: "/industries", label: "Industries" }, { label: ind.name }]}
        kicker={ind.name}
        title={ind.headline}
        short={ind.short}
        phoneVisual={<div className="overflow-hidden rounded-2xl bg-sand px-12 py-4"><IndustryArt slug={ind.slug} className="block h-auto w-full" /></div>}
        lead={ind.intro}
        actions={<><PrimaryLink href="/book-a-demo">Book a demo</PrimaryLink><SecondaryLink href="/solutions">Explore solutions</SecondaryLink></>}
        visual={<div className="overflow-hidden rounded-lg border border-line bg-white"><Scene name={ind.scene} className="h-auto w-full" /></div>}
      />
      <Section tone="white">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>The challenge</Kicker>
            <H2 className="mt-4">What makes trust hard in this industry.</H2>
          </Reveal>
          <TopicDisclosure items={ind.challenges} className="mt-8 md:hidden" />
          <div className="mt-12 hidden gap-10 border-t border-line pt-10 md:grid md:grid-cols-3">
            {ind.challenges.map((c, i) => (
              <Reveal key={c.title} delay={i * 70}>
                <H3>{c.title}</H3>
                <Body className="mt-3">{c.body}</Body>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>
      <Section tone="sand">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <Reveal>
              <Kicker>How Suremark helps</Kicker>
              <H2 className="mt-4">Built around how these products are made, sold and checked.</H2>
              <Lead className="mt-5">Typical products: {ind.products.toLowerCase()}.</Lead>
            </Reveal>
            <Reveal delay={80}>
              <CheckList items={ind.howWeHelp} />
              <div className="mt-10 border-t border-line-strong pt-6">
                <div className="text-sm text-ink-soft">Relevant solutions</div>
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                  {SOLUTIONS.slice(0, 4).map((s) => <ArrowLink key={s.slug} href={`/solutions/${s.slug}`}>{s.name}</ArrowLink>)}
                </div>
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>
      <Section tone="white">
        <Container>
          <Reveal className="max-w-2xl">
            <Kicker>At the point of sale</Kicker>
            <H2 className="mt-4">What a buyer experiences.</H2>
          </Reveal>
          <Reveal className="mt-8 sm:mt-12" delay={80}><VerificationFlowDiagram /></Reveal>
        </Container>
      </Section>
      <Section tone="paper" border>
        <Container>
          <H2>Other industries</H2>
          <ul className="mt-8 grid gap-x-8 gap-y-0 border-t border-line pt-4 lg:gap-y-3 lg:pt-6 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o) => <li key={o.slug}><Link href={`/industries/${o.slug}`} className="flex min-h-11 items-center text-[15px] text-navy-900 hover:text-brand-600 lg:inline lg:min-h-0">{o.name}</Link></li>)}
          </ul>
        </Container>
      </Section>
      <DemoBand />
    </>
  );
}
