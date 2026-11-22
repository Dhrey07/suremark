import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-raised">
        Skip to content
      </a>
      <SiteHeader />
      <main id="content" className="flex-1 pt-[4.25rem]">{children}</main>
      <SiteFooter demoMode={env.demoMode} />
    </div>
  );
}
