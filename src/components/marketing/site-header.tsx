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
  const [pastHero, setPastHero] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onScroll = () => (setScrolled(window.scrollY > 8), setPastHero(window.scrollY > 420));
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
    if (!mobile) return;
    document.body.style.overflow = "hidden";
    const button = toggle.current;
    panel.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    // Keep keyboard focus inside the open menu (the toggle stays reachable to close it).
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !panel.current || !button) return;
      const stops = [button, ...panel.current.querySelectorAll<HTMLElement>("a, button")];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? at - 1 : at + 1;
      if (at === -1 || next < 0 || next >= stops.length) {
        e.preventDefault();
        stops[e.shiftKey ? stops.length - 1 : 0].focus();
      }
    };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setMobile(false);
    document.addEventListener("keydown", trap);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", trap);
      wide.removeEventListener("change", onWide);
      if (panel.current?.contains(document.activeElement) || document.activeElement === document.body) button?.focus({ preventScroll: true });
    };
  }, [mobile]);

  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  const enter = (label: string) => (window.clearTimeout(timer.current), setOpen(label));
  const leave = () => (timer.current = window.setTimeout(() => setOpen(null), 160));

  return (
    <>
    <header className={cx("fixed inset-x-0 top-0 z-50 border-b bg-paper/92 backdrop-blur-md transition-colors duration-300", scrolled || open || mobile ? "border-line" : "border-transparent")}>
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

        {path !== "/book-a-demo" && (
          <Link
            href="/book-a-demo"
            tabIndex={pastHero && !mobile ? undefined : -1}
            aria-hidden={pastHero && !mobile ? undefined : true}
            className={cx("-my-1 -mr-3 ml-auto inline-flex min-h-11 items-center whitespace-nowrap rounded-md bg-navy-900 px-4 text-[14.5px] font-medium text-white transition-opacity duration-300 lg:hidden", pastHero && !mobile ? "opacity-100" : "pointer-events-none opacity-0")}
          >
            Book a demo
          </Link>
        )}
        <button ref={toggle} type="button" onClick={() => setMobile((v) => !v)} className={cx("-mr-2 flex size-11 items-center justify-center rounded-md text-navy-900 lg:hidden", path === "/book-a-demo" && "ml-auto")} aria-expanded={mobile} aria-controls="mobile-menu" aria-label={mobile ? "Close menu" : "Open menu"}>
          <Icon name={mobile ? "close" : "menu"} className="size-6" />
        </button>
      </div>
    </header>

      {mobile && (
        <div className="fixed inset-0 top-[4.25rem] z-40 lg:hidden">
          <button type="button" tabIndex={-1} aria-hidden onClick={() => setMobile(false)} className="absolute inset-0 animate-fade-in bg-navy-950/40" />
          <div id="mobile-menu" ref={panel} className="relative flex max-h-full animate-[menu-drop_0.28s_var(--ease-out-soft)_both] flex-col rounded-b-2xl bg-paper shadow-float">
            <nav aria-label="Mobile" className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4 pt-2 sm:px-8">
              <ul>
                {ITEMS.map((item) => {
                  const expanded = section === item.label;
                  const row = cx("flex min-h-12 w-full items-center gap-3 text-left text-[17px]", active(item.href) ? "font-medium text-navy-900" : "text-navy-800");
                  return (
                    <li key={item.label}>
                      {item.menu ? (
                        <>
                          <button type="button" onClick={() => setSection(expanded ? null : item.label)} aria-expanded={expanded} aria-controls={`mobile-${item.label}`} className={row}>
                            {item.label}
                            <Icon name="chevronDown" className={cx("ml-auto size-5 text-navy-400 transition-transform duration-200", expanded && "rotate-180")} />
                          </button>
                          {expanded && (
                            <ul id={`mobile-${item.label}`} className="mb-2 grid animate-fade-in rounded-xl bg-white px-4 py-1.5 sm:grid-cols-2">
                              {[...(item.overview ? [item.overview] : []), ...item.menu].map((m) => (
                                <li key={m.href}>
                                  <Link onClick={() => setMobile(false)} href={m.href} aria-current={path === m.href ? "page" : undefined} className={cx("flex min-h-11 items-center text-[15.5px]", path === m.href ? "font-medium text-navy-900" : "text-ink-soft")}>{m.label}</Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </>
                      ) : (
                        <Link onClick={() => setMobile(false)} href={item.href} aria-current={active(item.href) ? "page" : undefined} className={row}>{item.label}</Link>
                      )}
                    </li>
                  );
                })}
              </ul>
              <Link onClick={() => setMobile(false)} href="/verify" className="mt-2 flex min-h-12 items-center gap-3 border-t border-line pt-2 text-[15.5px] text-ink-soft">
                <Icon name="scan" className="size-5 text-signal-600" strokeWidth={1.5} /> Verify a product
              </Link>
            </nav>
            <div className="border-t border-line px-5 pb-safe pt-4 sm:px-8">
              <div className="grid grid-cols-2 gap-3 pb-4">
                <Link onClick={() => setMobile(false)} href="/sign-in" className="flex min-h-12 items-center justify-center rounded-md font-medium text-navy-900 ring-1 ring-inset ring-line-strong">Sign in</Link>
                <Link onClick={() => setMobile(false)} href="/book-a-demo" className="flex min-h-12 items-center justify-center rounded-md bg-navy-900 font-medium text-white">Book a demo</Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
