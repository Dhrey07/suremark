import "server-only";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { Actor } from "./authz";

export const DASHBOARD_RANGES = [7, 30, 90] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

export function parseRange(value: string | undefined): DashboardRange {
  const n = Number(value);
  return (DASHBOARD_RANGES as readonly number[]).includes(n) ? (n as DashboardRange) : 30;
}

/**
 * Read-only presentation model for the manufacturer dashboard.
 * Scoped to the actor's own organization exactly like `tenantOverview`; it reads recorded
 * verification events and never derives or alters an outcome.
 */
export async function verificationActivity(actor: Actor, days: DashboardRange) {
  const m = actor.membership;
  if (!m) return { daily: [], regions: [], totals: { authenticated: 0, warnings: 0 } };
  const db = getDb();
  const since = new Date(Date.now() - days * 86400_000);
  const [daily, regions] = await Promise.all([
    db.execute<{ day: string; ok: number; warn: number }>(sql`
      select to_char(d.day, 'YYYY-MM-DD') as day,
        coalesce(count(v.id) filter (where v.outcome = 'issued_no_known_alerts'), 0)::int as ok,
        coalesce(count(v.id) filter (where v.outcome <> 'issued_no_known_alerts'), 0)::int as warn
      from generate_series((now() at time zone 'Africa/Lagos')::date - ${days - 1}::int, (now() at time zone 'Africa/Lagos')::date, interval '1 day') as d(day)
      left join verification_events v
        on (v.created_at at time zone 'Africa/Lagos')::date = d.day::date
        and v.manufacturer_id = ${m.manufacturerId}
      group by d.day order by d.day`),
    db
      .select({ region: s.verificationEvents.region, n: count() })
      .from(s.verificationEvents)
      .where(and(eq(s.verificationEvents.manufacturerId, m.manufacturerId), gte(s.verificationEvents.createdAt, since)))
      .groupBy(s.verificationEvents.region)
      .orderBy(desc(count()))
      .limit(8),
  ]);
  const rows = daily.rows.map((r) => ({ day: r.day, ok: Number(r.ok), warn: Number(r.warn) }));
  return {
    daily: rows,
    regions: regions.map((r) => ({ region: r.region, n: Number(r.n) })),
    totals: { authenticated: rows.reduce((a, r) => a + r.ok, 0), warnings: rows.reduce((a, r) => a + r.warn, 0) },
  };
}
