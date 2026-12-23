import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Reveal } from "@/components/marketing/reveal";
import { cx } from "@/components/ui";
import { Body, Container, DemoBand, H3, PageIntro, Section } from "@/components/site/ui";
import { ARTICLE_CATEGORIES, ARTICLES } from "@/content/site";

export const metadata: Metadata = { title: "Resources", description: "Guides on product authentication, traceability, counterfeit prevention, serialization and product identity." };

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const active = ARTICLE_CATEGORIES.includes(category ?? "") ? category : undefined;
  const list = active ? ARTICLES.filter((a) => a.category === active) : ARTICLES;
  return (
    <>
      <PageIntro
        crumbs={[{ href: "/", label: "Home" }, { label: "Resources" }]}
        kicker="Resource centre"
        title="Guides to product identity and trust."
        short="Short, practical reads from the Suremark team."
        lead="Practical explanations of how authentication, serialization and traceability work, written by the Suremark team. No jargon for its own sake, and no invented numbers."
      />
      <Section tone="white">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[15rem_1fr] lg:gap-16">
            <aside className="min-w-0">
              <div className="text-sm text-navy-900">Topics</div>
              <ul className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-4 lg:flex-col lg:gap-0.5 lg:px-0 [&_a]:whitespace-nowrap lg:[&_a]:whitespace-normal max-lg:[&_a]:flex max-lg:[&_a]:min-h-11 max-lg:[&_a]:items-center max-lg:[&_a]:ring-1 max-lg:[&_a]:ring-inset max-lg:[&_a]:ring-line">
                <li><Link href="/resources" className={cx("block rounded-md px-3 py-2 text-[14.5px] transition-colors", !active ? "bg-paper text-navy-900" : "text-ink-soft hover:text-navy-900")}>All guides</Link></li>
                {ARTICLE_CATEGORIES.map((c) => (
                  <li key={c}>
                    <Link href={`/resources?category=${encodeURIComponent(c)}`} className={cx("block rounded-md px-3 py-2 text-[14.5px] transition-colors", active === c ? "bg-paper text-navy-900" : "text-ink-soft hover:text-navy-900")}>{c}</Link>
                  </li>
                ))}
              </ul>
              <div className="mt-10 hidden border-t border-line pt-6 lg:block">
                <div className="text-sm text-navy-900">For buyers</div>
                <ul className="mt-3 space-y-2 text-[14.5px]">
                  <li><Link href="/verify" className="text-ink-soft hover:text-navy-900">Verify a product</Link></li>
                  <li><Link href="/ussd" className="text-ink-soft hover:text-navy-900">Check without mobile data</Link></li>
                  <li><Link href="/report" className="text-ink-soft hover:text-navy-900">Report a suspected fake</Link></li>
                </ul>
              </div>
            </aside>
            <div>
              {list.length === 0 ? (
                <Body>No guides in this topic yet.</Body>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {list.map((a, i) => (
                    <Reveal as="li" key={a.slug} delay={(i % 3) * 50}>
                      <Link href={`/resources/${a.slug}`} className="group grid gap-3 py-8 sm:grid-cols-[1fr_auto] sm:gap-10">
                        <div>
                          <div className="flex flex-wrap items-center gap-3 text-[13px] text-ink-soft">
                            <span>{a.category}</span>
                            <span aria-hidden>·</span>
                            <span>{a.minutes} min read</span>
                            <span aria-hidden>·</span>
                            <span>Guide</span>
                          </div>
                          <H3 className="mt-3 text-[1.4rem] font-light transition-colors group-hover:text-brand-600">{a.title}</H3>
                          <Body className="mt-2.5 max-w-2xl">{a.summary}</Body>
                        </div>
                        <Icon name="arrowRight" className="hidden size-5 self-center text-navy-300 transition-transform group-hover:translate-x-1 group-hover:text-navy-900 sm:block" />
                      </Link>
                    </Reveal>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Container>
      </Section>
      <DemoBand />
    </>
  );
}
