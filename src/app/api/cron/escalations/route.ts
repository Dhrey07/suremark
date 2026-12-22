import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runEscalations } from "@/lib/services/governance";

export const dynamic = "force-dynamic";

/**
 * Escalation sweep for a scheduler (for example Vercel Cron) to call. Requires CRON_SECRET as a
 * bearer token. It only sends notifications; it never approves, releases or changes state.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Escalations are not configured (CRON_SECRET is not set)." }, { status: 503 });
  const given = Buffer.from(request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  const expected = Buffer.from(secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await runEscalations();
  return NextResponse.json(result);
}
