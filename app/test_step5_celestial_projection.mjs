/**
 * Lumina Lens — Phase 3 Step 5 Verification Test
 *
 * Tests Dynamic Celestial Grid & Constellation Projection:
 * 1. Cohen-Sutherland viewport line clipping accuracy.
 * 2. End-to-end Orion solve -> celestial grid, constellation lines, & catalog stars.
 * 3. Cassiopeia ('W') and Ursa Major (Big Dipper) stick-figure projection.
 * 4. Strict [0, W] x [0, H] bounds guarantee on all projected segments.
 * 5. Execution latency (< 5 ms).
 */

import assert from "node:assert";
import { CATALOG_STARS } from "./src/engines/plateSolving/catalogAsterisms.ts";
import { matchAsterismsAndVerify } from "./src/engines/plateSolving/asterismMatcher.ts";
import { solveCameraAttitude } from "./src/engines/plateSolving/attitudeSolver.ts";
import {
  clipSegmentToViewport,
  projectCelestialOverlay,
} from "./src/engines/plateSolving/celestialProjection.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 3 Step 5: Celestial Grid & Constellation Projection");
console.log("================================================================================\n");

function simulateCameraFrame(centerRaDeg, centerDecDeg, rollDeg, scalePxPerDeg, width = 1000, height = 1000, fovDeg = 34) {
  const ra0 = (centerRaDeg * Math.PI) / 180;
  const dec0 = (centerDecDeg * Math.PI) / 180;
  const roll = (rollDeg * Math.PI) / 180;

  const bX = [-Math.sin(ra0), Math.cos(ra0), 0];
  const bY = [
    -Math.sin(dec0) * Math.cos(ra0),
    -Math.sin(dec0) * Math.sin(ra0),
    Math.cos(dec0),
  ];
  const bZ = [
    Math.cos(dec0) * Math.cos(ra0),
    Math.cos(dec0) * Math.sin(ra0),
    Math.sin(dec0),
  ];

  const focalPx = (scalePxPerDeg * 180) / Math.PI;
  const cosLimit = Math.cos(((fovDeg / 2) * Math.PI) / 180);

  const projected = [];
  let obsId = 1;

  for (const star of CATALOG_STARS) {
    const u = star.unitVector;
    const zDot = u[0] * bZ[0] + u[1] * bZ[1] + u[2] * bZ[2];
    if (zDot < cosLimit) continue;

    const xTan = (u[0] * bX[0] + u[1] * bX[1] + u[2] * bX[2]) / zDot;
    const yTan = (u[0] * bY[0] + u[1] * bY[1] + u[2] * bY[2]) / zDot;

    const xRot = xTan * Math.cos(roll) - yTan * Math.sin(roll);
    const yRot = xTan * Math.sin(roll) + yTan * Math.cos(roll);

    projected.push({
      id: obsId++,
      x: width / 2 + xRot * focalPx,
      y: height / 2 - yRot * focalPx,
      flux: Math.pow(10, -0.4 * star.mag) * 10000,
      trueHip: star.hip,
    });
  }
  return projected;
}

// 1. Cohen-Sutherland Clipping Unit Tests
console.log("1. Testing Cohen-Sutherland Viewport Clipping...");
const segOutside = clipSegmentToViewport(-100, -50, -20, 400, 1000, 1000);
assert(segOutside === null, "Completely off-screen segment must return null");

const segCrossing = clipSegmentToViewport(-500, 500, 1500, 500, 1000, 1000);
assert(segCrossing !== null, "Horizontal crossing segment must clip");
assert.strictEqual(segCrossing.x1, 0);
assert.strictEqual(segCrossing.x2, 1000);
console.log("   ✅ PASS: Off-screen & crossing segments clipped accurately!\n");

// Warm up lazy Kd-tree
matchAsterismsAndVerify([]);

// 2. Orion Full Pipeline (Steps 1 -> 5)
console.log("2. Testing Orion Full Pipeline Projection (RA=84°, Dec=1°, Roll=127°)...");
const orionObs = simulateCameraFrame(84.0, 1.0, 127.0, 22.0, 1000, 1000, 34);
const orionHyp = matchAsterismsAndVerify(orionObs);
const orionWcs = solveCameraAttitude(orionHyp, 1000, 1000);
const orionOverlay = projectCelestialOverlay(orionWcs);

const orionFig = orionOverlay.constellations.find((c) => c.name === "Orion");
assert(orionFig !== undefined, "Orion constellation must be projected");
assert(orionFig.segments.length === 8, `Expected 8 Orion stick segments, got ${orionFig.segments.length}`);
assert(orionOverlay.gridLines.length > 0, "Equatorial grid lines must be generated");
assert(orionOverlay.catalogStars.length >= 10, "Catalog stars must be projected");
assert(orionOverlay.executionTimeMs < 5.0, `Projection took ${orionOverlay.executionTimeMs} ms (> 5 ms)`);

// Check alignment between projected catalog stars and observed centroids
let maxAlignErr = 0;
for (const obs of orionObs) {
  const proj = orionOverlay.catalogStars.find((c) => c.hip === obs.trueHip);
  if (proj) {
    const err = Math.hypot(proj.x - obs.x, proj.y - obs.y);
    if (err > maxAlignErr) maxAlignErr = err;
  }
}

console.log(`   - Projected Catalog Stars: ${orionOverlay.catalogStars.length}`);
console.log(`   - Grid Lines: ${orionOverlay.gridLines.length} (RA + Dec)`);
console.log(`   - Orion Stick Segments: ${orionFig.segments.length}/8`);
console.log(`   - Max Star Alignment Error: ${maxAlignErr.toFixed(4)} px`);
console.log(`   - Execution Time: ${orionOverlay.executionTimeMs} ms`);
assert(maxAlignErr < 0.05, `Alignment error too large: ${maxAlignErr}`);
console.log("   ✅ PASS: Orion grid, stick-figure, and catalog stars aligned to < 0.05 px!\n");

// 3. Cassiopeia ('W') & Ursa Major Projections
console.log("3. Testing Cassiopeia ('W') & Ursa Major Projections...");
const casObs = simulateCameraFrame(15.0, 60.0, 45.0, 22.0, 1000, 1000, 36);
const casWcs = solveCameraAttitude(matchAsterismsAndVerify(casObs), 1000, 1000);
const casOverlay = projectCelestialOverlay(casWcs);
const casFig = casOverlay.constellations.find((c) => c.name === "Cassiopeia");
assert(casFig && casFig.segments.length === 4, "Cassiopeia must project all 4 'W' segments");

const ursaObs = simulateCameraFrame(180.0, 55.0, 42.0, 22.0, 1000, 1000, 36);
const ursaWcs = solveCameraAttitude(matchAsterismsAndVerify(ursaObs), 1000, 1000);
const ursaOverlay = projectCelestialOverlay(ursaWcs);
const ursaFig = ursaOverlay.constellations.find((c) => c.name === "Ursa Major");
assert(ursaFig && ursaFig.segments.length === 7, "Ursa Major must project all 7 Big Dipper segments");
console.log(`   - Cassiopeia Segments: ${casFig.segments.length}/4 | Time: ${casOverlay.executionTimeMs} ms`);
console.log(`   - Ursa Major Segments: ${ursaFig.segments.length}/7 | Time: ${ursaOverlay.executionTimeMs} ms`);
console.log("   ✅ PASS: Both constellations projected completely!\n");

// 4. Verify Strict Viewport Bounds on All Segments
console.log("4. Verifying Strict [0, 1000] x [0, 1000] Viewport Bounds...");
for (const overlay of [orionOverlay, casOverlay, ursaOverlay]) {
  for (const g of overlay.gridLines) {
    for (const s of g.segments) {
      assert(s.x1 >= 0 && s.x1 <= 1000 && s.x2 >= 0 && s.x2 <= 1000, "Grid X out of bounds");
      assert(s.y1 >= 0 && s.y1 <= 1000 && s.y2 >= 0 && s.y2 <= 1000, "Grid Y out of bounds");
    }
  }
  for (const c of overlay.constellations) {
    for (const s of c.segments) {
      assert(s.x1 >= 0 && s.x1 <= 1000 && s.x2 >= 0 && s.x2 <= 1000, "Constellation X out of bounds");
      assert(s.y1 >= 0 && s.y1 <= 1000 && s.y2 >= 0 && s.y2 <= 1000, "Constellation Y out of bounds");
    }
  }
}
console.log("   ✅ PASS: 100% of grid and constellation segments strictly within viewport bounds!\n");

console.log("================================================================================");
console.log("🌟 PHASE 3 STEP 5 CELESTIAL GRID & CONSTELLATION PROJECTION PASSED ✅");
console.log("================================================================================");
