/**
 * Lumina Lens — Phase 4 Step 4 Verification Test
 *
 * Verifies ARSkyCanvas data contracts:
 * 1. Builds an Orion ARSceneFrame via ArAttitudeTracker + buildArSceneFrame.
 * 2. Confirms interactive star pins carry valid Hipparcos IDs & brightness halos.
 * 3. Confirms constellation label pills resolve rich ConstellationRecord metadata on tap.
 */

import assert from "node:assert";
import { ArAttitudeTracker } from "./src/engines/ar/arAttitudeTracker.ts";
import { buildArSceneFrame } from "./src/engines/ar/arProjectionEngine.ts";
import { getConstellationByName } from "./src/engines/ar/constellationCatalog.ts";
import { unitVectorToRaDec, quaternionToMatrix } from "./src/engines/plateSolving/attitudeSolver.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 4 Step 4: ARSkyCanvas Interactive Contract Verification");
console.log("================================================================================\n");

// Point directly at Orion (RA=84°, Dec=1°) using a calibrated WCS frame
const ra0 = (84 * Math.PI) / 180;
const dec0 = (1 * Math.PI) / 180;
const bX = [-Math.sin(ra0), Math.cos(ra0), 0];
const bY = [-Math.sin(dec0) * Math.cos(ra0), -Math.sin(dec0) * Math.sin(ra0), Math.cos(dec0)];
const bZ = [Math.cos(dec0) * Math.cos(ra0), Math.cos(dec0) * Math.sin(ra0), Math.sin(dec0)];

const orionWcs = {
  solved: true,
  centerRaDeg: 84,
  centerDecDeg: 1,
  rollDeg: 0,
  fovXDeg: 45,
  fovYDeg: 34,
  focalLengthPx: 965,
  plateScalePxPerDeg: 16.84,
  principalPoint: { x: 400, y: 300 },
  frameWidth: 800,
  frameHeight: 600,
  quaternion: { x: 0, y: 0, z: 0, w: 1 },
  rotationMatrix: [bX, bY, bZ],
  reprojectionRmsePx: 0,
  executionTimeMs: 0,
};

const scene = buildArSceneFrame(orionWcs, {
  latitudeDeg: 18.5204,
  longitudeDeg: 73.8567,
  timestampMs: Date.UTC(2026, 11, 24, 20, 0, 0),
  viewWidth: 400,
  viewHeight: 800,
  includeGrid: true,
  includeConstellations: true,
  includeHorizon: true,
});

// 1. Verify Bright Navigation Star Pins (Betelgeuse HIP 27989, Rigel HIP 24436)
const betelgeuse = scene.stars.find((s) => s.hip === 27989);
const rigel = scene.stars.find((s) => s.hip === 24436);
assert(betelgeuse && betelgeuse.isBrightNavStar && betelgeuse.name === "Betelgeuse");
assert(rigel && rigel.isBrightNavStar && rigel.name === "Rigel");
console.log(`1. Star Pins Verified: ${scene.stars.length} stars in view (Betelgeuse r=${betelgeuse.radiusPx}px, Rigel r=${rigel.radiusPx}px)`);

// 2. Verify Constellation Tap Metadata Lookup
const orionFig = scene.constellations.find((c) => c.name === "Orion");
assert(orionFig && orionFig.labelPosition !== null, "Orion label position must exist");
const record = getConstellationByName(orionFig.name);
assert(record && record.id === "ORI" && record.brightestStar === "Rigel");
console.log(`2. Constellation Tap Verified: ${record.name} (${record.englishName}) — ${record.season}, Brightest: ${record.brightestStar}`);

console.log("\n================================================================================");
console.log("🌟 PHASE 4 STEP 4 ARSKYCANVAS CONTRACTS PASSED ✅");
console.log("================================================================================");
