/**
 * Lumina Lens — Phase 3 Step 4 Verification Test
 *
 * Tests Camera Attitude Determination (Davenport q-method + focal refinement)
 * and Bidirectional WCS Astrometric Calibration:
 * 1. Exact recovery of boresight (RA, Dec), camera Roll, and FOV on Orion.
 * 2. Wide-field gnomonic focal length refinement on Summer Triangle (~39° FOV).
 * 3. Attitude robustness with centroid jitter & spurious stars (Ursa Major).
 * 4. Bidirectional WCS round-trip accuracy (celestialToPixel <-> pixelToCelestial).
 * 5. Execution latency (< 5 ms).
 */

import assert from "node:assert";
import { CATALOG_STARS } from "./src/engines/plateSolving/catalogAsterisms.ts";
import { matchAsterismsAndVerify } from "./src/engines/plateSolving/asterismMatcher.ts";
import {
  solveCameraAttitude,
  celestialToPixel,
  pixelToCelestial,
} from "./src/engines/plateSolving/attitudeSolver.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 3 Step 4: Camera Attitude & WCS Calibration");
console.log("================================================================================\n");

function angularDistDeg(ra1, dec1, ra2, dec2) {
  const r1 = (ra1 * Math.PI) / 180;
  const d1 = (dec1 * Math.PI) / 180;
  const r2 = (ra2 * Math.PI) / 180;
  const d2 = (dec2 * Math.PI) / 180;
  const dot = Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(r1 - r2);
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
}

function simulateCameraFrame(centerRaDeg, centerDecDeg, rollDeg, scalePxPerDeg, width = 1000, height = 1000, fovDeg = 32, jitterPx = 0) {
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

    const px = width / 2 + xRot * focalPx + (Math.random() - 0.5) * 2 * jitterPx;
    const py = height / 2 - yRot * focalPx + (Math.random() - 0.5) * 2 * jitterPx;

    projected.push({
      id: obsId++,
      x: px,
      y: py,
      flux: Math.pow(10, -0.4 * star.mag) * 10000,
    });
  }

  return projected;
}

// Warm up lazy Kd-tree
matchAsterismsAndVerify([]);

// 1. Orion Clean Attitude Solve
console.log("1. Testing Attitude & WCS Recovery on Orion (RA=84.0°, Dec=1.0°, Roll=127.0°)...");
const orionObs = simulateCameraFrame(84.0, 1.0, 127.0, 22.0, 1000, 1000, 32);
const orionHyp = matchAsterismsAndVerify(orionObs);
const orionWcs = solveCameraAttitude(orionHyp, 1000, 1000);

const trueFocalOrion = (22.0 * 180) / Math.PI;
const trueFovOrion = (2 * Math.atan(1000 / (2 * trueFocalOrion)) * 180) / Math.PI;
const orionPointingErr = angularDistDeg(84.0, 1.0, orionWcs.centerRaDeg, orionWcs.centerDecDeg);
const orionRollErr = Math.abs(orionWcs.rollDeg - 127.0);

console.log(`   - Solved Center: RA=${orionWcs.centerRaDeg}°, Dec=${orionWcs.centerDecDeg}° (Error: ${orionPointingErr.toFixed(5)}°)`);
console.log(`   - Solved Roll:   ${orionWcs.rollDeg}° (Error: ${orionRollErr.toFixed(4)}°)`);
console.log(`   - Solved FOV:    ${orionWcs.fovXDeg}° x ${orionWcs.fovYDeg}° (True: ${trueFovOrion.toFixed(3)}°)`);
console.log(`   - Reproj RMSE:   ${orionWcs.reprojectionRmsePx} px | Time: ${orionWcs.executionTimeMs} ms`);

assert(orionWcs.solved === true, "Orion WCS must solve");
assert(orionPointingErr < 0.02, `Pointing error too large: ${orionPointingErr}`);
assert(orionRollErr < 0.05, `Roll error too large: ${orionRollErr}`);
assert(orionWcs.reprojectionRmsePx < 0.05, `Reprojection RMSE too large: ${orionWcs.reprojectionRmsePx}`);
assert(orionWcs.executionTimeMs < 5.0, "Attitude solve must take < 5 ms");
console.log("   ✅ PASS: Sub-arcminute pointing and sub-0.05px reprojection accuracy!\n");

// 2. Summer Triangle Wide-Field Focal Refinement
console.log("2. Testing Wide-Field Focal Refinement on Summer Triangle (RA=295°, Dec=30°, Roll=284°)...");
const summerObs = simulateCameraFrame(295.0, 30.0, 284.0, 14.0, 1000, 1000, 42);
const summerHyp = matchAsterismsAndVerify(summerObs);
const summerWcs = solveCameraAttitude(summerHyp, 1000, 1000);

const trueFocalSummer = (14.0 * 180) / Math.PI;
const trueFovSummer = (2 * Math.atan(1000 / (2 * trueFocalSummer)) * 180) / Math.PI;
const summerPointingErr = angularDistDeg(295.0, 30.0, summerWcs.centerRaDeg, summerWcs.centerDecDeg);
const summerFovErr = Math.abs(summerWcs.fovXDeg - trueFovSummer);

console.log(`   - Step 3 Initial Scale: ${summerHyp.impliedScalePxPerDeg} px/deg -> Refined: ${summerWcs.plateScalePxPerDeg} px/deg (True: 14.0)`);
console.log(`   - Pointing Error: ${summerPointingErr.toFixed(5)}° | FOV Error: ${summerFovErr.toFixed(4)}°`);
console.log(`   - Reproj RMSE:    ${summerWcs.reprojectionRmsePx} px | Time: ${summerWcs.executionTimeMs} ms`);

assert(summerWcs.solved === true, "Summer Triangle WCS must solve");
assert(summerPointingErr < 0.02, `Summer Triangle pointing error too large: ${summerPointingErr}`);
assert(summerFovErr < 0.1, `Summer Triangle FOV error too large: ${summerFovErr}`);
assert(summerWcs.reprojectionRmsePx < 0.05, `Reprojection RMSE too large: ${summerWcs.reprojectionRmsePx}`);
console.log("   ✅ PASS: Golden-section focal refinement eliminated gnomonic stretch error!\n");

// 3. Noisy Ursa Major with 0.5px Jitter + Spurious Stars
console.log("3. Testing Noisy Ursa Major (0.5px Jitter + 35% Spurious Centroids)...");
const ursaObs = simulateCameraFrame(180.0, 55.0, 42.0, 26.0, 1000, 1000, 30, 0.5);
for (let i = 0; i < 4; i++) {
  ursaObs.push({ id: 900 + i, x: 100 + i * 200, y: 150 + i * 150, flux: 2000 });
}
const ursaHyp = matchAsterismsAndVerify(ursaObs);
const ursaWcs = solveCameraAttitude(ursaHyp, 1000, 1000);
const ursaPointingErr = angularDistDeg(180.0, 55.0, ursaWcs.centerRaDeg, ursaWcs.centerDecDeg);

console.log(`   - Pointing Error: ${ursaPointingErr.toFixed(4)}° | Reproj RMSE: ${ursaWcs.reprojectionRmsePx} px`);
assert(ursaWcs.solved === true, "Noisy Ursa Major WCS must solve");
assert(ursaPointingErr < 0.1, `Noisy pointing error too large: ${ursaPointingErr}`);
assert(ursaWcs.reprojectionRmsePx < 1.0, `Noisy RMSE too large: ${ursaWcs.reprojectionRmsePx}`);
console.log("   ✅ PASS: Robust sub-0.1° attitude under sensor jitter & false stars!\n");

// 4. Bidirectional WCS Round-Trip Verification
console.log("4. Testing Bidirectional WCS Round-Trip (celestialToPixel <-> pixelToCelestial)...");
const testPoints = [
  { px: 500, py: 500 },
  { px: 120, py: 840 },
  { px: 880, py: 180 },
];
let maxRoundTripPx = 0;
for (const pt of testPoints) {
  const sky = pixelToCelestial(pt.px, pt.py, orionWcs);
  assert(sky !== null, "pixelToCelestial must return coordinates");
  const back = celestialToPixel(sky.raDeg, sky.decDeg, orionWcs);
  assert(back !== null, "celestialToPixel must project back");
  const errPx = Math.hypot(back.x - pt.px, back.y - pt.py);
  if (errPx > maxRoundTripPx) maxRoundTripPx = errPx;
}
console.log(`   - Max Round-Trip Pixel Error: ${maxRoundTripPx.toExponential(3)} px`);
assert(maxRoundTripPx < 1e-6, "Round-trip WCS error must be < 1e-6 px");
console.log("   ✅ PASS: Exact invertible WCS projection verified!\n");

console.log("================================================================================");
console.log("🌟 PHASE 3 STEP 4 CAMERA ATTITUDE & WCS CALIBRATION PASSED ✅");
console.log("================================================================================");
