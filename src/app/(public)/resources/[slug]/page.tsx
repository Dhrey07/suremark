import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLink, Breadcrumbs, Container, DemoBand, H3, Section } from "@/components/site/ui";
import { ARTICLES } from "@/content/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = ARTICLES.find((x) => x.slug === slug);
  return a ? { title: a.title, description: a.summary } : {};
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const a = ARTICLES.find((x) => x.slug === slug);
  if (!a) notFound();
  const more = ARTICLES.filter((x) => x.slug !== a.slug).slice(0, 3);
  return (
    <>
      <article className="bg-paper">
        <header className="border-b border-line pb-14 pt-12 sm:pt-16">
          <Container narrow>
            <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/resources", label: "Resources" }, { label: a.category }]} />
            <div className="flex flex-wrap items-center gap-3 text-[13px] text-ink-soft">
              <span>{a.category}</span><span aria-hidden>·</span><span>{a.minutes} min read</span><span aria-hidden>·</span><span>By the Suremark team</span>
            </div>
            <h1 className="mt-5 text-[clamp(2.1rem,4.4vw,3.2rem)] font-light leading-[1.08] tracking-[-0.03em] text-navy-900">{a.title}</h1>
            <p className="mt-6 max-w-2xl text-[1.15rem] leading-8 text-ink-soft">{a.summary}</p>
          </Container>
        </header>
        <div className="bg-white py-16 sm:py-20">
          <Container narrow>
            <div className="max-w-[42rem] space-y-12">
              {a.sections.map((s) => (
                <section key={s.heading}>
                  <h2 className="text-[1.55rem] font-light leading-snug tracking-[-0.02em] text-navy-900">{s.heading}</h2>
                  <div className="mt-4 space-y-5">
                    {s.paragraphs.map((p) => <p key={p.slice(0, 32)} className="text-[17px] leading-[1.8] text-ink">{p}</p>)}
                  </div>
                </section>
              ))}
            </div>
            <div className="mt-16 max-w-[42rem] border-t border-line pt-8">
              <ArrowLink href="/resources">Back to all guides</ArrowLink>
            </div>
          </Container>
        </div>
      </article>
      <Section tone="paper" border>
        <Container>
          <div className="text-sm text-ink-soft">Keep reading</div>
          <ul className="mt-6 grid gap-10 md:grid-cols-3">
            {more.map((m) => (
              <li key={m.slug}>
                <Link href={`/resources/${m.slug}`} className="group block">
                  <div className="text-[13px] text-ink-soft">{m.category}</div>
                  <H3 className="mt-2 transition-colors group-hover:text-brand-600">{m.title}</H3>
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
