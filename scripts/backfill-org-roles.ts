import "./load-env";

import { closeDb } from "../src/db";
import { backfillOrgRoles } from "../src/lib/services/organization";

/** Maps legacy role templates to custom organization roles. Safe to run repeatedly. */
async function main() {
  const report = await backfillOrgRoles();
  console.log(`Organization roles backfill: ${report.manufacturers} organization(s), ${report.roles} role(s) created, ${report.mapped} member(s) mapped.`);
  if (report.unmapped.length) {
    console.log(`${report.unmapped.length} member(s) hold several legacy roles and kept their existing permissions. Reconcile manually:`);
    for (const u of report.unmapped) console.log(`  membership ${u.membershipId} (manufacturer ${u.manufacturerId}): ${u.roleKeys.join(", ") || "no roles"}`);
  }
  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb();
  process.exit(1);
});
