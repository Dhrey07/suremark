import Link from "next/link";
import { PrototypeNotice, BrandMark, Wordmark } from "@/components/brand";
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
      <div className="mx-auto max-w-[76rem] px-5 pb-10 pt-16 sm:px-8 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_2.6fr]">
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2.5" aria-label="Suremark home">
              <BrandMark className="size-8" />
              <Wordmark className="text-[15px]" />
            </Link>
            <p className="mt-5 text-[15px] leading-7 text-ink-soft">Product identity, authentication and traceability for manufacturers and the people who buy their products.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
            {columns.map((c) => (
              <div key={c.title}>
                <div className="text-sm text-navy-900">{c.title}</div>
                <ul className="mt-3 space-y-0.5 sm:mt-4 sm:space-y-2.5">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} className="inline-flex min-h-9 items-center text-[14px] leading-5 text-ink-soft transition-colors hover:text-navy-900 sm:min-h-0">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="text-[13px] text-ink-soft">© {new Date().getFullYear()} Suremark</div>
          <div className="max-w-xl sm:text-right">
            <PrototypeNotice />
          </div>
        </div>
      </div>
    </footer>
  );
}
