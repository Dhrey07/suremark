import Link from "next/link";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Container, H1, Lead, PrimaryLink, SecondaryLink } from "@/components/site/ui";
import { env } from "@/lib/env";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <main id="content" className="flex flex-1 items-center pb-20 pt-[calc(4.25rem+3rem)] sm:pt-[calc(4.25rem+5rem)]">
        <Container>
          <p className="font-mono text-[13px] text-navy-400">404</p>
          <H1 className="mt-4 max-w-2xl">This page could not be found.</H1>
          <Lead className="mt-5">The address may be mistyped, or the page may have moved. If you were checking a product, start a new verification instead.</Lead>
          <div className="mt-9 grid gap-3 sm:flex sm:flex-wrap [&>a]:justify-center">
            <PrimaryLink href="/">Go to the homepage</PrimaryLink>
            <SecondaryLink href="/verify">Verify a product</SecondaryLink>
          </div>
          <p className="mt-10 text-[14px] text-ink-soft">
            Looking for your workspace? <Link href="/sign-in" className="-my-3 inline-block py-3 text-navy-900 underline decoration-line-strong underline-offset-4 hover:decoration-navy-900">Sign in</Link>
          </p>
        </Container>
      </main>
      <SiteFooter demoMode={env.demoMode} />
    </div>
  );
}
