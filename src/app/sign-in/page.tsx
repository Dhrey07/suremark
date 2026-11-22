import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { manufacturerSignInAction } from "@/app/login/actions";
import { AuthPage } from "@/components/auth-page";
import { isDatabaseConfigured } from "@/db";
import { env } from "@/lib/env";
import { getActor } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const DEMO_ACCOUNTS = [
  { label: "Organization Owner", email: "manufacturer.owner@demo.test", password: "DemoManufacturer2026!" },
  { label: "Production Manager", email: "production.manager@demo.test", password: "DemoProduction2026!" },
  { label: "QA Officer", email: "qa.officer@demo.test", password: "DemoQuality2026!" },
  { label: "Line Operator", email: "line.operator@demo.test", password: "DemoOperator2026!" },
];

/** Manufacturer sign-in. Access is invitation-only: there is no public registration. */
export default async function SignInPage() {
  const actor = isDatabaseConfigured() ? await getActor().catch(() => null) : null;
  if (actor?.membership) redirect("/app");
  return <AuthPage kind="manufacturer" action={manufacturerSignInAction} databaseConfigured={isDatabaseConfigured()} demoAccounts={env.demoMode && process.env.NODE_ENV !== "production" ? DEMO_ACCOUNTS : []} />;
}
