import { schema, type Tx } from "@/db";
import { conflict } from "@/lib/errors";

/*
 * Manufacturer access is invitation-only. Public self-registration was removed: organizations are
 * created exclusively by platform administration (`provisionManufacturer` in ./organization).
 */

function prefixBase(legalName: string) {
  const words = legalName.toUpperCase().match(/[A-Z]+/g) ?? [];
  const meaningful = words.filter((word) => !["LIMITED", "LTD", "PLC", "INC", "COMPANY", "CO"].includes(word));
  const initials = meaningful.map((word) => word[0]).join("");
  const compact = meaningful.join("");
  return (initials.length >= 2 ? initials : compact.slice(0, 3)).slice(0, 4).padEnd(2, "X");
}

/** Allocates a permanent, never-reused manufacturer prefix. */
export async function nextManufacturerPrefix(tx: Tx, legalName: string) {
  const taken = new Set((await tx.select({ alias: schema.manufacturers.alias }).from(schema.manufacturers)).map((row) => row.alias));
  const base = prefixBase(legalName);
  for (let sequence = 0; sequence < 1296; sequence++) {
    const suffix = sequence === 0 ? "" : sequence.toString(36).toUpperCase();
    const candidate = `${base.slice(0, 6 - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  throw conflict("Unable to allocate a manufacturer prefix. Contact platform support.");
}
