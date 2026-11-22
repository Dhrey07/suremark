import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { QrCheck } from "./qr-check";

export const metadata: Metadata = { title: "Checking product", robots: { index: false, follow: false } };

export default async function QrLanding({ params }: { params: Promise<{ payload: string }> }) {
  const { payload } = await params;
  return (
    <div className="relative min-h-[calc(100dvh-4.25rem)] bg-paper">
      <div className="relative mx-auto max-w-md px-4 pb-14 pt-8 sm:pt-12">
        <div className="mb-5 flex items-center gap-2 text-[14px] text-ink-soft">
          <Icon name="qr" className="size-4" /> Product verification
        </div>
        <QrCheck payload={payload} />
      </div>
    </div>
  );
}
