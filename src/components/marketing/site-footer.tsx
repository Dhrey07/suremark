import Link from "next/link";
import { PrototypeNotice, BrandMark, Wordmark } from "@/components/brand";
import { Icon } from "@/components/icons";
import { INDUSTRIES, SOLUTIONS } from "@/content/site";

export function SiteFooter({ demoMode }: { demoMode: boolean }) {
  const columns: { title: string; links: { href: string; label: string }[] }[] = [
    {
      title: "Platform",
      links: [
        { href: "/platform", label: "Platform overview" },
        { href: "/technology", label: "Technology" },
        { href: "/sign-in", label: "Sign in" },
        { href: "/book-a-demo", label: "Book a demo" },
      ],
    },
    { title: "Solutions", links: SOLUTIONS.map((s) => ({ href: `/solutions/${s.slug}`, label: s.name })) },
    { title: "Industries", links: INDUSTRIES.map((i) => ({ href: `/industries/${i.slug}`, label: i.name })) },
    {
      title: "Resources",
      links: [
        { href: "/resources", label: "Resource centre" },
        { href: "/verify", label: "Verify a product" },
        { href: "/ussd", label: "Check without data" },
        { href: "/report", label: "Report a suspected fake" },
        ...(demoMode ? [{ href: "/demo", label: "Sample packs" }] : []),
      ],
    },
    {
      title: "Company",
      links: [
        { href: "/about", label: "About Suremark" },
        { href: "/book-a-demo", label: "Contact" },
        { href: "/privacy", label: "Privacy" },
        { href: "/admin/login", label: "Platform administration" },
      ],
    },
  ];
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto max-w-[76rem] px-5 pb-10 pt-10 sm:px-8 sm:pt-16 lg:pt-20">
        <div className="grid gap-6 sm:gap-12 lg:grid-cols-[1fr_2.6fr]">
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2.5" aria-label="Suremark home">
              <BrandMark className="size-8" />
              <Wordmark className="text-[15px]" />
            </Link>
            <p className="mt-3 text-[15px] sm:mt-5 leading-7 text-ink-soft">Product identity, authentication and traceability.</p>
          </div>
          <div className="divide-y divide-line border-y border-line sm:hidden">
            {columns.map((c) => (
              <details key={c.title} className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[15.5px] text-navy-900 [&::-webkit-details-marker]:hidden">
                  {c.title}
                  <Icon name="chevronDown" className="size-4 text-navy-400 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <ul className="pb-3">
                  {c.links.map((l) => (
                    <li key={l.label}><Link href={l.href} className="flex min-h-11 items-center text-[15px] text-ink-soft">{l.label}</Link></li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
          <div className="hidden gap-x-8 gap-y-10 sm:grid sm:grid-cols-3 lg:grid-cols-5">
            {columns.map((c) => (
              <div key={c.title}>
                <div className="text-sm text-navy-900">{c.title}</div>
                <ul className="mt-3 space-y-0.5 sm:mt-2 lg:mt-4 lg:space-y-2.5">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} className="inline-flex min-h-9 items-center text-[14px] leading-5 text-ink-soft transition-colors hover:text-navy-900 sm:min-h-10 lg:min-h-0">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:mt-16 sm:gap-4 sm:border-t sm:border-line sm:pt-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="text-[13px] text-ink-soft">© {new Date().getFullYear()} Suremark</div>
          <div className="max-w-xl sm:text-right">
            <PrototypeNotice />
          </div>
        </div>
      </div>
    </footer>
  );
}
