/**
 * Lumina Lens — Phase 5 Step 1 Verification Test
 *
 * Verifies On-Device Messier & NGC Deep-Sky Object Catalog:
 * 1. Catalog size (>= 25 multi-hemisphere DSOs covering galaxies, nebulae, & clusters).
 * 2. Valid normalized 3D unit vectors for all entries.
 * 3. Case-insensitive O(1) lookup by ID (M31, m42, NGC5139).
 */

import assert from "node:assert";
import { DSO_CATALOG, getDsoById } from "./src/engines/ar/dsoCatalog.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 5 Step 1: Deep-Sky Object Catalog Verification");
console.log("================================================================================\n");

assert(DSO_CATALOG.length >= 25, `Expected >= 25 DSOs, got ${DSO_CATALOG.length}`);
const types = new Set(DSO_CATALOG.map((d) => d.objectType));
console.log(`1. Catalog Size: ${DSO_CATALOG.length} DSOs across ${types.size} types (${Array.from(types).join(", ")})`);
assert(types.size >= 5, "Must cover galaxies, nebulae, and clusters");

for (const d of DSO_CATALOG) {
  const norm = Math.hypot(d.unitVector[0], d.unitVector[1], d.unitVector[2]);
  assert(Math.abs(norm - 1.0) < 1e-6, `Invalid unit vector for ${d.id}`);
}
console.log("2. All 3D ICRS unit vectors verified (norm = 1.000000)");

const m31 = getDsoById("m31");
const m42 = getDsoById("M42");
const omega = getDsoById("ngc5139");
assert(m31 && m31.name === "Andromeda Galaxy");
assert(m42 && m42.name === "Orion Nebula");
assert(omega && omega.name === "Omega Centauri");
console.log(`3. Lookup Verified: ${m31.id} -> ${m31.name}, ${m42.id} -> ${m42.name}, ${omega.id} -> ${omega.name}`);

console.log("\n================================================================================");
console.log("🌟 PHASE 5 STEP 1 DEEP-SKY OBJECT CATALOG PASSED ✅");
console.log("================================================================================");
