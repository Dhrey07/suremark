"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandMark, Wordmark } from "@/components/brand";
import { Icon } from "@/components/icons";
import { cx } from "@/components/ui";
import { NAV } from "@/content/site";

type Item = { label: string; href: string; menu?: { href: string; label: string; description?: string }[]; overview?: { href: string; label: string } };

const ITEMS: Item[] = [
  { label: "Platform", href: "/platform" },
  { label: "Solutions", href: "/solutions", menu: NAV.solutions, overview: { href: "/solutions", label: "All solutions" } },
  { label: "Industries", href: "/industries", menu: NAV.industries, overview: { href: "/industries", label: "All industries" } },
  { label: "Technology", href: "/technology" },
  { label: "Resources", href: "/resources" },
  { label: "About", href: "/about" },
];

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [section, setSection] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setOpen(null);
    setMobile(false);
    setSection(null);
  }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(null), setMobile(false));
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", down);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("mousedown", down);
    };
  }, []);
  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobile]);

  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  const enter = (label: string) => (window.clearTimeout(timer.current), setOpen(label));
  const leave = () => (timer.current = window.setTimeout(() => setOpen(null), 160));

  return (
    <>
    <header className={cx("fixed inset-x-0 top-0 z-50 border-b bg-paper/92 backdrop-blur-md transition-colors duration-300", scrolled || open ? "border-line" : "border-transparent")}>
      <div ref={ref} className="mx-auto flex h-[4.25rem] max-w-[76rem] items-center gap-6 px-5 sm:px-8 xl:gap-8">
        <Link href="/" aria-label="Suremark home" className="flex shrink-0 items-center gap-2.5">
          <BrandMark className="size-8" />
          <Wordmark className="text-[15px]" />
        </Link>

        <nav aria-label="Main" className="hidden flex-1 lg:block">
          <ul className="flex items-center gap-0.5 xl:gap-1">
            {ITEMS.map((item) => (
              <li key={item.label} className="relative" onMouseEnter={() => item.menu && enter(item.label)} onMouseLeave={() => item.menu && leave()}>
                {item.menu ? (
                  <button
                    type="button"
                    aria-expanded={open === item.label}
                    aria-haspopup="true"
                    onClick={() => setOpen(open === item.label ? null : item.label)}
                    className={cx("relative flex items-center gap-1 rounded-md px-3 py-2 text-[15px] transition-colors", active(item.href) || open === item.label ? "text-navy-900" : "text-ink-soft hover:text-navy-900")}
                  >
                    {item.label}
                    <Icon name="chevronDown" className={cx("size-3.5 transition-transform duration-200", open === item.label && "rotate-180")} />
                    {active(item.href) && <span className="absolute inset-x-3 -bottom-[0.95rem] h-px bg-navy-900" aria-hidden />}
                  </button>
                ) : (
                  <Link href={item.href} aria-current={active(item.href) ? "page" : undefined} className={cx("relative block rounded-md px-3 py-2 text-[15px] transition-colors", active(item.href) ? "text-navy-900" : "text-ink-soft hover:text-navy-900")}>
                    {item.label}
                    {active(item.href) && <span className="absolute inset-x-3 -bottom-[0.95rem] h-px bg-navy-900" aria-hidden />}
                  </Link>
                )}
                {item.menu && open === item.label && (
                  <div className="absolute left-0 top-full pt-4">
                    <div className="w-[34rem] animate-[fade-up_0.25s_var(--ease-out-soft)_both] rounded-lg border border-line bg-white p-2 shadow-float">
                      <ul className="grid grid-cols-2 gap-0.5">
                        {item.menu.map((m) => (
                          <li key={m.href}>
                            <Link href={m.href} onClick={() => setOpen(null)} className={cx("block rounded-md px-3.5 py-3 transition-colors hover:bg-paper", active(m.href) && "bg-paper")}>
                              <span className="block text-[14.5px] text-navy-900">{m.label}</span>
                              {m.description && <span className="mt-0.5 block text-[13px] leading-5 text-ink-soft">{m.description}</span>}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      {item.overview && (
                        <Link href={item.overview.href} onClick={() => setOpen(null)} className="mt-1 flex items-center justify-between rounded-md border-t border-line px-3.5 py-3 text-[14px] text-navy-900 hover:bg-paper">
                          {item.overview.label} <Icon name="arrowRight" className="size-4" />
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <Link href="/sign-in" className="whitespace-nowrap rounded-md px-3 py-2 text-[15px] text-ink-soft transition-colors hover:text-navy-900">Sign in</Link>
          <Link href="/book-a-demo" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md bg-navy-900 px-4 text-[15px] font-medium text-white transition-colors hover:bg-navy-700">Book a demo</Link>
        </div>

        <button type="button" onClick={() => setMobile((v) => !v)} className="-mr-2 ml-auto flex size-11 items-center justify-center rounded-md text-navy-900 lg:hidden" aria-expanded={mobile} aria-controls="mobile-menu" aria-label={mobile ? "Close menu" : "Open menu"}>
          <Icon name={mobile ? "close" : "menu"} className="size-6" />
        </button>
      </div>
    </header>

      {mobile && (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-[4.25rem] z-50 flex animate-fade-in flex-col border-t border-line bg-paper lg:hidden">
          <nav aria-label="Mobile" className="flex-1 overflow-y-auto overscroll-contain">
            <ul className="mx-auto max-w-lg divide-y divide-line px-5 pb-6 pt-1">
              {ITEMS.map((item) => {
                const expanded = section === item.label;
                return (
                  <li key={item.label}>
                    {item.menu ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setSection(expanded ? null : item.label)}
                          aria-expanded={expanded}
                          aria-controls={`mobile-${item.label}`}
                          className={cx("flex min-h-14 w-full items-center justify-between text-left text-lg", active(item.href) ? "text-navy-900" : "text-ink-soft")}
                        >
                          {item.label}
                          <Icon name="chevronDown" className={cx("size-5 text-navy-400 transition-transform duration-200", expanded && "rotate-180")} />
                        </button>
                        {expanded && (
                          <ul id={`mobile-${item.label}`} className="mb-3 grid animate-fade-in border-l border-line pl-4">
                            {item.overview && (
                              <li><Link onClick={() => setMobile(false)} href={item.overview.href} className="flex min-h-11 items-center text-[15px] text-navy-900">{item.overview.label}</Link></li>
                            )}
                            {item.menu.map((m) => (
                              <li key={m.href}>
                                <Link onClick={() => setMobile(false)} href={m.href} aria-current={path === m.href ? "page" : undefined} className={cx("flex min-h-11 items-center text-[15px]", path === m.href ? "text-navy-900" : "text-ink-soft")}>{m.label}</Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    ) : (
                      <Link onClick={() => setMobile(false)} href={item.href} aria-current={active(item.href) ? "page" : undefined} className={cx("flex min-h-14 items-center text-lg", active(item.href) ? "text-navy-900" : "text-ink-soft")}>{item.label}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="border-t border-line bg-paper px-5 pb-safe pt-4">
            <div className="mx-auto grid max-w-lg grid-cols-2 gap-3 pb-4">
              <Link onClick={() => setMobile(false)} href="/sign-in" className="flex min-h-12 items-center justify-center rounded-md font-medium text-navy-900 ring-1 ring-inset ring-line-strong">Sign in</Link>
              <Link onClick={() => setMobile(false)} href="/book-a-demo" className="flex min-h-12 items-center justify-center rounded-md bg-navy-900 font-medium text-white">Book a demo</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
