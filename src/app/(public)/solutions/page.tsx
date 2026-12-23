import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Scene } from "@/components/illustrations/scenes";
import { CapabilityTiles } from "@/components/marketing/mobile-home";
import { Reveal } from "@/components/marketing/reveal";
import { Body, Container, DemoBand, H2, H3, PageIntro, Section } from "@/components/site/ui";
import { SOLUTIONS } from "@/content/site";

export const metadata: Metadata = { title: "Solutions", description: "The business problems Suremark addresses: authentication, serialization, traceability, brand protection, batch management and digital product records." };

export default function SolutionsPage() {
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { label: "Solutions" }]}
        kicker="Solutions"
        title="Solve the problems that erode trust in your products."
        short="One identity platform behind every one."
        lead="Counterfeits, diversion, uncontrolled labelling and scattered product information all have the same root cause: products without verifiable identities. Suremark addresses each of them from one platform."
      />
      <Section tone="white">
        <Container>
          <div className="mx-auto max-w-[48rem] lg:hidden"><CapabilityTiles /></div>
          <ul className="hidden divide-y divide-line border-y border-line lg:block">
            {SOLUTIONS.map((s, i) => (
              <Reveal as="li" key={s.slug} delay={(i % 2) * 60}>
                <Link href={`/solutions/${s.slug}`} className="group grid gap-8 py-10 md:grid-cols-[1fr_1.1fr_auto] md:items-center">
                  <div className="overflow-hidden rounded-lg border border-line bg-paper md:max-w-sm">
                    <Scene name={s.scene} className="h-auto w-full transition-transform duration-700 group-hover:scale-[1.03]" />
                  </div>
                  <div>
                    <H3 className="text-[1.5rem] font-light transition-colors group-hover:text-brand-600">{s.name}</H3>
                    <Body className="mt-3 max-w-xl text-[1.02rem]">{s.short}</Body>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-navy-900">
                    Learn more <Icon name="arrowRight" className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </Container>
      </Section>
      <Section tone="paper" border>
        <Container narrow>
          <Reveal>
            <H2>Every solution runs on the same identity platform.</H2>
            <p className="mt-4 text-[16px] leading-6 text-ink-soft lg:hidden">One code carries its batch, its events and its checks.</p>
            <Body className="mt-5 hidden text-[1.05rem] lg:block">You do not need a separate system for authentication, serialization and traceability. A unit identity issued for authentication is the same identity that carries its batch, its lifecycle events and its verification history.</Body>
          </Reveal>
        </Container>
      </Section>
      <DemoBand />
    </>
  );
}
