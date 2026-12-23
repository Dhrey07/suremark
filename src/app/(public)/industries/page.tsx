import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Scene } from "@/components/illustrations/scenes";
import { IndustryTiles } from "@/components/marketing/mobile-home";
import { Reveal } from "@/components/marketing/reveal";
import { Body, Container, DemoBand, H3, PageIntro, Section } from "@/components/site/ui";
import { INDUSTRIES } from "@/content/site";

export const metadata: Metadata = { title: "Industries", description: "How product identity, authentication and traceability apply in pharmaceuticals, food and beverages, cosmetics, consumer goods, manufacturing, agriculture and industrial goods." };

export default function IndustriesPage() {
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { label: "Industries" }]}
        kicker="Industries"
        title="Different products. The same need to prove what is genuine."
        short="Find yours. See how it applies."
        lead="Every industry faces its own version of the problem: imitation packaging, diversion, expired stock, unreliable connectivity at the point of sale. Suremark adapts to each one with the same identity platform."
      />
      <Section tone="white">
        <Container>
          <div className="mx-auto max-w-[48rem] lg:hidden"><IndustryTiles /></div>
          <ul className="hidden gap-x-10 gap-y-16 lg:grid lg:grid-cols-2">
            {INDUSTRIES.map((ind, i) => (
              <Reveal as="li" key={ind.slug} delay={(i % 2) * 70}>
                <Link href={`/industries/${ind.slug}`} className="group block">
                  <div className="overflow-hidden rounded-lg border border-line bg-paper">
                    <Scene name={ind.scene} className="h-auto w-full transition-transform duration-700 group-hover:scale-[1.03]" />
                  </div>
                  <H3 className="mt-6 text-[1.45rem] font-light transition-colors group-hover:text-brand-600">{ind.name}</H3>
                  <Body className="mt-2.5 max-w-xl">{ind.intro}</Body>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-medium text-navy-900">Read more <Icon name="arrowRight" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" /></span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </Container>
      </Section>
      <DemoBand title="Talk to us about the products you make." />
    </>
  );
}
