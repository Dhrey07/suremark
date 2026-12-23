import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Scene } from "@/components/illustrations/scenes";
import { CAPABILITY_ART } from "@/components/illustrations/story";
import { Reveal } from "@/components/marketing/reveal";
import { ArrowLink, Body, CheckList, Container, DemoBand, H2, H3, Kicker, NumberedList, PageIntro, PrimaryLink, Section, SecondaryLink } from "@/components/site/ui";
import { SOLUTIONS } from "@/content/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = SOLUTIONS.find((x) => x.slug === slug);
  return s ? { title: s.name, description: s.short } : {};
}

export default async function SolutionPage({ params }: Props) {
  const { slug } = await params;
  const s = SOLUTIONS.find((x) => x.slug === slug);
  if (!s) notFound();
  const Art = CAPABILITY_ART[s.slug];
  const others = SOLUTIONS.filter((x) => x.slug !== s.slug).slice(0, 3);
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { href: "/solutions", label: "Solutions" }, { label: s.name }]}
        kicker={s.name}
        title={s.headline}
        short={s.short}
        phoneVisual={Art && <div className="overflow-hidden rounded-2xl border border-line bg-white p-4"><Art /></div>}
        lead={s.intro}
        actions={<><PrimaryLink href="/book-a-demo">Book a demo</PrimaryLink><SecondaryLink href="/platform">See the platform</SecondaryLink></>}
        visual={<div className="overflow-hidden rounded-lg border border-line bg-white"><Scene name={s.scene} className="h-auto w-full" /></div>}
      />
      <Section tone="white">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <Reveal>
              <Kicker>The problem</Kicker>
              <H2 className="mt-4">{s.problem.title}</H2>
            </Reveal>
            <Reveal delay={80}>
              <Body className="text-[1.1rem] leading-8">{s.problem.body}</Body>
            </Reveal>
          </div>
        </Container>
      </Section>
      <Section tone="paper" border>
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <Reveal>
              <Kicker>How Suremark addresses it</Kicker>
              <H2 className="mt-4">What changes with Suremark.</H2>
            </Reveal>
            <Reveal delay={80}><NumberedList items={s.approach} /></Reveal>
          </div>
        </Container>
      </Section>
      <Section tone="sand">
        <Container>
          <div className="grid gap-12 md:grid-cols-2 md:gap-20">
            <Reveal>
              <Kicker>What the business gains</Kicker>
              <H3 className="mt-4 text-[1.6rem] font-light">Outcomes you can work with.</H3>
              <div className="mt-6"><CheckList items={s.gains} /></div>
            </Reveal>
            <Reveal delay={80}>
              <Kicker>Where it lives in Suremark</Kicker>
              <H3 className="mt-4 text-[1.6rem] font-light">Available in the platform today.</H3>
              <div className="mt-6"><CheckList items={s.inPlatform} /></div>
            </Reveal>
          </div>
        </Container>
      </Section>
      <Section tone="white">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <H2>Related solutions</H2>
            <ArrowLink href="/solutions">All solutions</ArrowLink>
          </div>
          <ul className="mt-10 grid gap-8 border-t border-line pt-8 md:grid-cols-3">
            {others.map((o) => (
              <li key={o.slug}>
                <Link href={`/solutions/${o.slug}`} className="group block">
                  <H3 className="transition-colors group-hover:text-brand-600">{o.name}</H3>
                  <Body className="mt-2">{o.short}</Body>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </Section>
      <DemoBand />
    </>
  );
}
