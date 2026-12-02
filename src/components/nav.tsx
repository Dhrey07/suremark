"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BrandMark, Wordmark } from "./brand";
import { Icon, type IconName } from "./icons";
import { cx } from "./ui";

export type NavItem = {
  href: string;
  label: string;
  /** Shorter label for the mobile tab bar. */
  shortLabel?: string;
  badge?: number;
  section?: string;
  icon?: IconName;
  external?: boolean;
  /** Candidate for the mobile tab bar (up to four are shown, in order). */
  primary?: boolean;
};

const ROOTS = new Set(["/app", "/admin", "/regulator"]);

function isActive(item: NavItem, path: string) {
  if (item.external) return false;
  if (ROOTS.has(item.href) && path === `${item.href}/dashboard`) return true;
  return item.href === path || (!ROOTS.has(item.href) && path.startsWith(item.href + "/")) || (!ROOTS.has(item.href) && path === item.href);
}

/** Detail pages that are not nav items themselves, mapped to the section they belong to. */
const ALIASES: [prefix: string, hrefs: string[]][] = [
  ["/app/units/", ["/app/batches", "/app/line"]],
  ["/app/print-jobs/", ["/app/line", "/app/batches"]],
];

/** Longest-prefix match so /app/batches/new highlights "Batches" rather than nothing. */
function activeItem(items: NavItem[], path: string) {
  const direct = [...items].filter((i) => isActive(i, path)).sort((a, b) => b.href.length - a.href.length)[0];
  if (direct) return direct;
  const alias = ALIASES.find(([prefix]) => path.startsWith(prefix));
  return alias ? alias[1].map((href) => items.find((i) => i.href === href)).find(Boolean) : undefined;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function NavList({ items, collapsed, onNavigate }: { items: NavItem[]; collapsed: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  const current = activeItem(items, path);
  return (
    <nav aria-label="Workspace" className="space-y-0.5">
      {items.map((item, index) => {
        const active = current?.href === item.href;
        const newSection = item.section && (index === 0 || items[index - 1].section !== item.section);
        return (
          <div key={item.href + item.label}>
            {newSection &&
              (collapsed ? (
                index > 0 && <div className="mx-3 my-3 h-px bg-line" aria-hidden />
              ) : (
                <div className="px-3 pb-1.5 pt-5 text-[12px] text-navy-400 first:pt-2">{item.section}</div>
              ))}
            <Link
              href={item.href}
              onClick={onNavigate}
              target={item.external ? "_blank" : undefined}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cx(
                "group/nav relative flex min-h-11 items-center gap-3 rounded-lg text-[14px] transition-colors duration-150 lg:min-h-9 lg:text-[13.5px]",
                collapsed ? "justify-center px-0" : "px-3",
                active ? "bg-paper text-navy-900" : "text-navy-600 hover:bg-paper hover:text-navy-900",
              )}
            >
              {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-r-full bg-navy-900" aria-hidden />}
              <Icon name={item.icon ?? "layers"} className={cx("size-[18px] shrink-0 transition-colors", active ? "text-navy-900" : "text-navy-400 group-hover/nav:text-navy-700")} />
              {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
              {!collapsed && item.external && <Icon name="arrowUpRight" className="size-3.5 text-navy-400" />}
              {!!item.badge && (
                <span
                  className={cx(
                    "tabular rounded-full text-center text-[10.5px] font-semibold",
                    collapsed ? "absolute right-2 top-1.5 size-2 bg-brand-500 text-[0px]" : "min-w-5 px-1.5 py-px",
                    !collapsed && (active ? "bg-navy-900 text-white" : "bg-navy-50 text-navy-700"),
                  )}
                >
                  {item.badge}
                </span>
              )}
              {collapsed && (
                <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-md bg-navy-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-raised transition duration-150 group-hover/nav:translate-x-0 group-hover/nav:opacity-100 group-focus-visible/nav:opacity-100" role="tooltip">
                  {item.label}
                  {!!item.badge && <span className="ml-1.5 text-navy-200">{item.badge}</span>}
                </span>
              )}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

type ShellUser = { name: string; detail: string };

function UserMenu({ user, signOut, compact }: { user: ShellUser; signOut: () => Promise<void>; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex min-h-11 items-center gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-navy-50 sm:pr-2 lg:min-h-10 lg:p-1"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white ring-2 ring-white">{initials(user.name)}</span>
        {!compact && (
          <span className="hidden min-w-0 xl:block">
            <span className="block max-w-40 truncate text-[13px] font-semibold text-navy-900">{user.name}</span>
            <span className="block max-w-40 truncate text-[11px] text-navy-400">{user.detail}</span>
          </span>
        )}
        <Icon name="chevronDown" className="hidden size-4 text-navy-400 xl:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-[min(16rem,calc(100vw-1.5rem))] origin-top-right animate-fade-in rounded-xl border border-line bg-white p-1.5 shadow-float">
          <div className="border-b border-line px-3 pb-3 pt-2">
            <div className="truncate text-sm font-semibold text-navy-900">{user.name}</div>
            <div className="mt-0.5 text-xs leading-5 text-navy-400">{user.detail}</div>
          </div>
          <Link role="menuitem" href="/" className="mt-1 flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm text-navy-700 hover:bg-navy-50 lg:min-h-10" onClick={() => setOpen(false)}>
            <Icon name="globe" className="size-4 text-navy-400" /> Suremark website
          </Link>
          <form action={signOut}>
            <button role="menuitem" className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm text-navy-700 hover:bg-navy-50 lg:min-h-10">
              <Icon name="logout" className="size-4 text-navy-400" /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Sidebar({ items, context, collapsed, onToggle, onNavigate, mobile, footer }: { items: NavItem[]; context: string; collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; mobile?: boolean; footer?: ReactNode }) {
  return (
    <div className="flex h-full flex-col border-r border-line bg-white text-navy-900">
      <div className={cx("flex h-16 shrink-0 items-center", collapsed ? "justify-center px-2" : "justify-between px-5")}>
        <Link href="/" aria-label="Suremark home" className="flex items-center gap-2.5">
          <BrandMark className="size-8" />
          {!collapsed && <Wordmark className="text-[16px]" />}
        </Link>
        {mobile && (
          <button type="button" onClick={onNavigate} className="-mr-2 flex size-11 items-center justify-center rounded-lg text-navy-500 hover:bg-paper" aria-label="Close navigation">
            <Icon name="close" className="size-5" />
          </button>
        )}
      </div>
      {!collapsed && (
        <div className="mx-5 mb-2 border-b border-line pb-4">
          <div className="text-[12px] text-navy-400">Organization</div>
          <div className="mt-0.5 truncate text-[13.5px] font-medium text-navy-900" title={context}>{context}</div>
        </div>
      )}
      <div className={cx("scrollbar-thin flex-1 overflow-y-auto overscroll-contain pb-6", collapsed ? "px-2 pt-4" : "px-3 pt-1")}>
        <NavList items={items} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      {footer}
      {onToggle && (
        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={onToggle}
            className={cx("flex w-full items-center gap-3 rounded-lg py-2 text-[13px] text-navy-500 transition hover:bg-paper hover:text-navy-900", collapsed ? "justify-center" : "px-3")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icon name={collapsed ? "chevronRight" : "chevronLeft"} className="size-4" />
            {!collapsed && "Collapse"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Account block shown at the foot of the mobile drawer. */
function DrawerAccount({ user, signOut }: { user: ShellUser; signOut: () => Promise<void> }) {
  return (
    <div className="border-t border-line px-4 pb-safe pt-3">
      <div className="flex items-center gap-3 px-1 pb-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[12px] font-semibold text-white">{initials(user.name)}</span>
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-medium text-navy-900">{user.name}</div>
          <div className="truncate text-[12px] text-navy-400">{user.detail}</div>
        </div>
      </div>
      <form action={signOut} className="pb-3">
        <button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[14px] text-navy-600 transition hover:bg-paper hover:text-navy-900">
          <Icon name="logout" className="size-[18px] text-navy-400" /> Sign out
        </button>
      </form>
    </div>
  );
}

/** Mobile and tablet tab bar: the most-used destinations plus a Menu button for everything else. */
function TabBar({ items, onMenu, menuOpen }: { items: NavItem[]; onMenu: () => void; menuOpen: boolean }) {
  const path = usePathname();
  const current = activeItem(items, path);
  let tabs = items.filter((i) => i.primary && !i.external).slice(0, 4);
  if (!tabs.length) tabs = items.filter((i) => !i.external).slice(0, 3);
  const elsewhere = !current || !tabs.some((t) => t.href === current.href);
  return (
    <nav aria-label="Quick navigation" className="no-print fixed inset-x-0 bottom-0 z-40 overflow-x-clip border-t border-line bg-white/95 pb-safe backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-xl" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
        {tabs.map((item) => {
          const on = current?.href === item.href;
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={on ? "page" : undefined} className={cx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11.5px] font-medium transition-colors", on ? "text-navy-900" : "text-navy-400 active:text-navy-700")}>
                {on && <span className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-navy-900" aria-hidden />}
                <span className="relative">
                  <Icon name={item.icon ?? "layers"} className="size-5" />
                  {!!item.badge && (
                    <span className="tabular absolute -right-3 -top-1.5 min-w-4 rounded-full bg-brand-600 px-1 text-center text-[10px] font-semibold leading-4 text-white ring-2 ring-white">
                      {item.badge > 99 ? "99+" : item.badge}
                      <span className="sr-only"> waiting</span>
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate px-1">{item.shortLabel ?? item.label}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={onMenu}
            aria-expanded={menuOpen}
            aria-controls="app-drawer"
            className={cx("relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[11.5px] font-medium transition-colors", elsewhere ? "text-navy-900" : "text-navy-400 active:text-navy-700")}
          >
            {elsewhere && <span className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-navy-900" aria-hidden />}
            <Icon name="menu" className="size-5" />
            Menu
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function AppShell({
  items,
  context,
  user,
  signOut,
  notifications,
  children,
}: {
  items: NavItem[];
  context: string;
  user: ShellUser;
  signOut: () => Promise<void>;
  notifications?: { href: string; unread: number };
  children: ReactNode;
}) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("truora.sidebar") === "collapsed");
    } catch {}
  }, []);
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const toggle = () =>
    setCollapsed((v) => {
      try {
        localStorage.setItem("truora.sidebar", v ? "expanded" : "collapsed");
      } catch {}
      return !v;
    });

  const current = activeItem(items, path);
  const iconButton = "relative flex size-11 items-center justify-center rounded-xl text-navy-500 transition hover:bg-navy-50 hover:text-navy-900 lg:size-10";

  return (
    <div className="min-h-dvh bg-paper [--app-bottom-nav:calc(4rem+env(safe-area-inset-bottom))] lg:[--app-bottom-nav:0px]">
      <aside className={cx("fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-300 ease-out lg:block", collapsed ? "w-[4.5rem]" : "w-[16.5rem]")}>
        <Sidebar items={items} context={context} collapsed={collapsed} onToggle={toggle} />
      </aside>

      {drawer && (
        <div id="app-drawer" className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" className="absolute inset-0 animate-fade-in bg-navy-950/50 backdrop-blur-sm" onClick={() => setDrawer(false)} aria-label="Close navigation" tabIndex={-1} />
          <div className="absolute inset-y-0 left-0 w-[min(20rem,86vw)] animate-[slide-in-left_0.3s_var(--ease-out-soft)_both] shadow-float">
            <Sidebar items={items} context={context} collapsed={false} mobile onNavigate={() => setDrawer(false)} footer={<DrawerAccount user={user} signOut={signOut} />} />
          </div>
        </div>
      )}

      <div className={cx("min-w-0 transition-[padding] duration-300 ease-out", collapsed ? "lg:pl-[4.5rem]" : "lg:pl-[16.5rem]")}>
        <header className="no-print sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-10">
            <button type="button" onClick={() => setDrawer(true)} className={cx(iconButton, "text-navy-700 lg:hidden")} aria-label="Open navigation" aria-expanded={drawer} aria-controls="app-drawer">
              <Icon name="menu" className="size-5" />
            </button>
            <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
              <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <li className="hidden min-w-0 shrink truncate text-navy-400 xl:block">{context}</li>
                {current?.section && (
                  <li className="hidden shrink-0 items-center gap-1.5 text-navy-400 xl:flex">
                    <Icon name="chevronRight" className="size-3.5 text-navy-200" />
                    {current.section}
                  </li>
                )}
                {current && (
                  <li className="flex min-w-0 items-center gap-1.5 font-semibold text-navy-900">
                    <Icon name="chevronRight" className="hidden size-3.5 shrink-0 text-navy-200 xl:block" />
                    <Link href={current.href} className="truncate text-[14px] hover:text-brand-700 sm:text-[13px]">{current.label}</Link>
                  </li>
                )}
              </ol>
            </nav>
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
              <Link href="/verify" target="_blank" className="hidden items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-navy-600 transition hover:bg-navy-50 hover:text-navy-900 md:inline-flex">
                <Icon name="scan" className="size-4" /> Verify a product
              </Link>
              <Link href="/#how-it-works" className={cx(iconButton, "hidden sm:flex")} aria-label="How Suremark works" title="How Suremark works">
                <Icon name="help" className="size-5" />
              </Link>
              {notifications && (
                <Link href={notifications.href} className={iconButton} aria-label={`Notifications${notifications.unread ? `, ${notifications.unread} unread` : ""}`} title="Notifications">
                  <Icon name="bell" className="size-5" />
                  {notifications.unread > 0 && (
                    <span className="tabular absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-white">
                      {notifications.unread > 99 ? "99+" : notifications.unread}
                    </span>
                  )}
                </Link>
              )}
              <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
              <UserMenu user={user} signOut={signOut} />
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-[90rem] px-4 pb-[calc(var(--app-bottom-nav)+2rem)] pt-6 sm:px-6 sm:pt-8 lg:px-10 lg:py-10">{children}</main>
      </div>

      <TabBar items={items} onMenu={() => setDrawer(true)} menuOpen={drawer} />
    </div>
  );
}
