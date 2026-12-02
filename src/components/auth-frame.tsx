import Link from "next/link";
import type { ReactNode } from "react";
import { AuthHeading, AuthLayout, type AuthPanelPreset } from "./auth-layout";

/** Account recovery, invitation and activation pages: same shell as sign-in, different panel. */
export function AuthFrame({ eyebrow, title, description, children, aside, wide = false, panel = "recovery" }: { eyebrow: string; title: string; description: ReactNode; children: ReactNode; aside?: ReactNode; wide?: boolean; panel?: AuthPanelPreset }) {
  return (
    <AuthLayout panel={panel} width={wide ? "wide" : "narrow"} topRight={aside ?? <Link href="/sign-in" className="-my-3 inline-block py-3 text-[13.5px] text-navy-500 hover:text-navy-900">Sign in</Link>}>
      <AuthHeading eyebrow={eyebrow} title={title} description={description} />
      {children}
    </AuthLayout>
  );
}
