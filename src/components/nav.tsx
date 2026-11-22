"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TruoraMark, Wordmark } from "./brand";
import { Icon, type IconName } from "./icons";
import { cx } from "./ui";

export type NavItem = { href: string; label: string; badge?: number; section?: string; icon?: IconName; external?: boolean };

const ROOTS = new Set(["/app", "/admin", "/regulator"]);

function isActive(item: NavItem, path: string) {
  if (item.external) return false;
  if (ROOTS.has(item.href) && path === `${item.href}/dashboard`) return true;
  return item.href === path || (!ROOTS.has(item.href) && path.startsWith(item.href + "/")) || (!ROOTS.has(item.href) && path === item.href);
}

/** Longest-prefix match so /app/batches/new highlights "Batches" rather than nothing. */
function activeItem(items: NavItem[], path: string) {
  return [...items].filter((i) => isActive(i, path)).sort((a, b) => b.href.length - a.href.length)[0];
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
                index > 0 && <div className="mx-3 my-3 h-px bg-white/10" aria-hidden />
              ) : (
                <div className="px-3 pb-2 pt-6 text-[10px] font-semibold text-navy-300/70 first:pt-2">{item.section}</div>
              ))}
            <Link
              href={item.href}
              onClick={onNavigate}
              target={item.external ? "_blank" : undefined}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cx(
                "group/nav relative flex min-h-10 items-center gap-3 rounded-xl text-[13.5px] font-medium transition-all duration-200",
                collapsed ? "justify-center px-0" : "px-3",
                active ? "bg-white/[0.08] text-white" : "text-navy-200 hover:bg-white/[0.05] hover:text-white",
              )}
            >
              {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-signal-400" aria-hidden />}
              <Icon name={item.icon ?? "layers"} className={cx("size-[18px] shrink-0 transition-colors", active ? "text-signal-300" : "text-navy-300 group-hover/nav:text-white")} />
              {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
              {!collapsed && item.external && <Icon name="arrowUpRight" className="size-3.5 text-navy-300" />}
              {!!item.badge && (
                <span
                  className={cx(
                    "tabular rounded-full text-center text-[10.5px] font-semibold",
                    collapsed ? "absolute right-2 top-1.5 size-2 bg-signal-400 text-[0px]" : "min-w-5 px-1.5 py-px",
                    !collapsed && (active ? "bg-signal-400 text-navy-950" : "bg-white/10 text-white"),
                  )}
                >
                  {item.badge}
                </span>
              )}
              {collapsed && (
                <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-lg bg-navy-950 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-raised ring-1 ring-white/10 transition duration-150 group-hover/nav:translate-x-0 group-hover/nav:opacity-100 group-focus-visible/nav:opacity-100" role="tooltip">
                  {item.label}
                  {!!item.badge && <span className="ml-1.5 text-signal-300">{item.badge}</span>}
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
        className="flex items-center gap-2.5 rounded-xl p-1 pr-2 text-left transition hover:bg-navy-50"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white ring-2 ring-white">{initials(user.name)}</span>
        {!compact && (
          <span className="hidden min-w-0 md:block">
            <span className="block max-w-40 truncate text-[13px] font-semibold text-navy-900">{user.name}</span>
            <span className="block max-w-40 truncate text-[11px] text-navy-400">{user.detail}</span>
          </span>
        )}
        <Icon name="chevronDown" className="hidden size-4 text-navy-400 md:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right animate-fade-in rounded-xl border border-line bg-white p-1.5 shadow-float">
          <div className="border-b border-line px-3 pb-3 pt-2">
            <div className="truncate text-sm font-semibold text-navy-900">{user.name}</div>
            <div className="mt-0.5 text-xs leading-5 text-navy-400">{user.detail}</div>
          </div>
          <Link role="menuitem" href="/" className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-navy-700 hover:bg-navy-50" onClick={() => setOpen(false)}>
            <Icon name="globe" className="size-4 text-navy-400" /> Truora website
          </Link>
          <form action={signOut}>
            <button role="menuitem" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-navy-700 hover:bg-navy-50">
              <Icon name="logout" className="size-4 text-navy-400" /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Sidebar({ items, context, collapsed, onToggle, onNavigate, mobile }: { items: NavItem[]; context: string; collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; mobile?: boolean }) {
  return (
    <div className="flex h-full flex-col bg-navy-950 text-white">
      <div className={cx("flex h-16 shrink-0 items-center border-b border-white/[0.06]", collapsed ? "justify-center px-2" : "justify-between px-5")}>
        <Link href="/" aria-label="Truora home" className="flex items-center gap-2.5">
          <TruoraMark inverse className="size-8" />
          {!collapsed && <Wordmark inverse className="text-[15px]" />}
        </Link>
        {mobile && (
          <button type="button" onClick={onNavigate} className="rounded-lg p-2 text-navy-200 hover:bg-white/10" aria-label="Close navigation">
            <Icon name="close" className="size-5" />
          </button>
        )}
      </div>
      {!collapsed && (
        <div className="mx-4 mt-4 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-600/30 text-signal-300">
            <Icon name="building" className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold text-navy-300">Organization</div>
            <div className="truncate text-[13px] font-medium text-white">{context}</div>
          </div>
        </div>
      )}
      <div className={cx("scrollbar-thin flex-1 overflow-y-auto pb-6", collapsed ? "px-2 pt-4" : "px-3 pt-1")}>
        <NavList items={items} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      {onToggle && (
        <div className="border-t border-white/[0.06] p-3">
          <button
            type="button"
            onClick={onToggle}
            className={cx("flex w-full items-center gap-3 rounded-xl py-2 text-[13px] font-medium text-navy-300 transition hover:bg-white/5 hover:text-white", collapsed ? "justify-center" : "px-3")}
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

  return (
    <div className="min-h-dvh bg-paper">
      <aside className={cx("fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-300 ease-out lg:block", collapsed ? "w-[4.5rem]" : "w-[16.5rem]")}>
        <Sidebar items={items} context={context} collapsed={collapsed} onToggle={toggle} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" className="absolute inset-0 animate-fade-in bg-navy-950/50 backdrop-blur-sm" onClick={() => setDrawer(false)} aria-label="Close navigation" />
          <div className="absolute inset-y-0 left-0 w-[min(19rem,86vw)] animate-[fade-up_0.35s_var(--ease-out-soft)_both] shadow-float">
            <Sidebar items={items} context={context} collapsed={false} mobile onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className={cx("min-w-0 transition-[padding] duration-300 ease-out", collapsed ? "lg:pl-[4.5rem]" : "lg:pl-[16.5rem]")}>
        <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-xl no-print">
          <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-3 px-4 sm:px-6 lg:px-10">
            <button type="button" onClick={() => setDrawer(true)} className="-ml-1 rounded-lg p-2 text-navy-700 hover:bg-navy-50 lg:hidden" aria-label="Open navigation">
              <Icon name="menu" className="size-5" />
            </button>
            <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
              <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <li className="hidden shrink-0 text-navy-400 sm:block">{context}</li>
                {current?.section && (
                  <li className="hidden shrink-0 items-center gap-1.5 text-navy-400 md:flex">
                    <Icon name="chevronRight" className="size-3.5 text-navy-200" />
                    {current.section}
                  </li>
                )}
                {current && (
                  <li className="flex min-w-0 items-center gap-1.5 font-semibold text-navy-900">
                    <Icon name="chevronRight" className="hidden size-3.5 shrink-0 text-navy-200 sm:block" />
                    <Link href={current.href} className="truncate hover:text-brand-700">{current.label}</Link>
                  </li>
                )}
              </ol>
            </nav>
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <Link href="/verify" target="_blank" className="hidden items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-navy-600 transition hover:bg-navy-50 hover:text-navy-900 md:inline-flex">
                <Icon name="scan" className="size-4" /> Verify a product
              </Link>
              <Link href="/#how-it-works" className="rounded-xl p-2 text-navy-500 transition hover:bg-navy-50 hover:text-navy-900" aria-label="How Truora works" title="How Truora works">
                <Icon name="help" className="size-5" />
              </Link>
              {notifications && (
                <Link href={notifications.href} className="relative rounded-xl p-2 text-navy-500 transition hover:bg-navy-50 hover:text-navy-900" aria-label={`Notifications${notifications.unread ? `, ${notifications.unread} unread` : ""}`} title="Notifications">
                  <Icon name="bell" className="size-5" />
                  {notifications.unread > 0 && (
                    <span className="tabular absolute right-0.5 top-0.5 flex min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-white">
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
        <main id="main" className="mx-auto max-w-[90rem] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
