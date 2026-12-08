/**
 * Lumina Lens — Phase 3 Step 6 End-to-End Verification Test
 *
 * Bridges Phase 2 Vision Engine (Raw RGBA -> Preprocess -> Segment -> Centroids)
 * directly into Phase 3 Unified Plate Solver (`solvePlate` -> Match -> Attitude -> Projection)
 * across Orion, Ursa Major, and Cassiopeia.
 */

import assert from "node:assert";
import { preprocessFrame } from "./src/engines/vision/preprocessing.ts";
import { segmentLuminanceFrame } from "./src/engines/vision/background.ts";
import { extractStarCentroids } from "./src/engines/vision/centroidExtraction.ts";
import { CATALOG_STARS } from "./src/engines/plateSolving/catalogAsterisms.ts";
import { solvePlate } from "./src/engines/plateSolving/plateSolver.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 3 Step 6: End-to-End Vision + Plate Solving Benchmark");
console.log("================================================================================\n");

/**
 * Renders a realistic 800x600 RGBA night-sky camera frame from real Hipparcos stars
 * with Gaussian Airy disk PSFs + skyglow background noise.
 */
function renderHipparcosRgbaFrame(centerRaDeg, centerDecDeg, rollDeg, scalePxPerDeg, width = 800, height = 600, fovDeg = 36) {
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

  const rgba = new Uint8ClampedArray(width * height * 4);
  // Subtle night-sky background + gradient
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const bg = 12 + Math.round((x / width) * 10 + (y / height) * 8);
      rgba[idx] = bg;
      rgba[idx + 1] = bg;
      rgba[idx + 2] = bg + 2;
      rgba[idx + 3] = 255;
    }
  }

  for (const star of CATALOG_STARS) {
    const u = star.unitVector;
    const zDot = u[0] * bZ[0] + u[1] * bZ[1] + u[2] * bZ[2];
    if (zDot < cosLimit) continue;

    const xTan = (u[0] * bX[0] + u[1] * bX[1] + u[2] * bX[2]) / zDot;
    const yTan = (u[0] * bY[0] + u[1] * bY[1] + u[2] * bY[2]) / zDot;

    const xRot = xTan * Math.cos(roll) - yTan * Math.sin(roll);
    const yRot = xTan * Math.sin(roll) + yTan * Math.cos(roll);

    const cx = width / 2 + xRot * focalPx;
    const cy = height / 2 - yRot * focalPx;
    if (cx < 8 || cx >= width - 8 || cy < 8 || cy >= height - 8) continue;

    // Render Gaussian PSF
    const peak = Math.min(245, Math.max(80, Math.round(220 - star.mag * 32)));
    const sigma = 1.6;
    const twoSigmaSq = 2 * sigma * sigma;

    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        const px = Math.round(cx) + dx;
        const py = Math.round(cy) + dy;
        const distSq = (px - cx) ** 2 + (py - cy) ** 2;
        const val = Math.round(peak * Math.exp(-distSq / twoSigmaSq));
        if (val <= 0) continue;
        const idx = (py * width + px) * 4;
        rgba[idx] = Math.min(255, rgba[idx] + val);
        rgba[idx + 1] = Math.min(255, rgba[idx + 1] + val);
        rgba[idx + 2] = Math.min(255, rgba[idx + 2] + val);
      }
    }
  }

  return rgba;
}

// Warm up Kd-tree
solvePlate([], 800, 600);

const testFields = [
  { name: "Orion", ra: 84.0, dec: 1.0, roll: 127.0, scale: 18.0 },
  { name: "Ursa Major", ra: 180.0, dec: 55.0, roll: 42.0, scale: 20.0 },
  { name: "Cassiopeia", ra: 15.0, dec: 60.0, roll: 310.0, scale: 19.0 },
];

for (const field of testFields) {
  console.log(`--- End-to-End Vision + Plate Solve: ${field.name} ---`);
  const rgba = renderHipparcosRgbaFrame(field.ra, field.dec, field.roll, field.scale, 800, 600, 36);

  // Phase 2 Vision Pipeline
  const prep = preprocessFrame(rgba, 800, 600, { enableHotPixelRemoval: true, enableGaussianBlur: true });
  const seg = segmentLuminanceFrame(prep.buffer, { tileSize: 32, sigmaMultiplier: 3.2, minNetIntensity: 5 });
  const centroids = extractStarCentroids(seg.starMask, seg.netLuminance, {}, seg.backgroundMesh.globalStdDev);

  // Phase 3 Plate Solver Pipeline
  const solve = solvePlate(centroids.stars, 800, 600);

  console.log(`   - Vision Centroids: ${centroids.stars.length} (${(prep.executionTimeMs + seg.executionTimeMs + centroids.executionTimeMs).toFixed(1)} ms)`);
  console.log(`   - Plate Solved:     ${solve.solved} (${solve.totalTimeMs.toFixed(2)} ms)`);
  assert(solve.solved === true && solve.wcs !== null && solve.projection !== null, `${field.name} must solve end-to-end!`);

  const raErr = Math.abs(solve.wcs.centerRaDeg - field.ra);
  const decErr = Math.abs(solve.wcs.centerDecDeg - field.dec);
  const fig = solve.projection.constellations.find((c) => c.name === field.name);

  console.log(`   - Pointing:         RA=${solve.wcs.centerRaDeg.toFixed(3)}° (Δ${raErr.toFixed(3)}°), Dec=${solve.wcs.centerDecDeg.toFixed(3)}° (Δ${decErr.toFixed(3)}°)`);
  console.log(`   - Inliers & RMSE:   ${solve.hypothesis.inlierCount} stars, ${solve.wcs.reprojectionRmsePx} px`);
  console.log(`   - Constellation:    ${fig ? `${fig.name} (${fig.segments.length} segments)` : "None"}`);

  assert(raErr < 0.1 && decErr < 0.1, `Pointing error too high for ${field.name}`);
  assert(solve.wcs.reprojectionRmsePx < 0.5, `RMSE too high for ${field.name}`);
  assert(fig !== undefined && fig.segments.length > 0, `Expected ${field.name} constellation stick figure`);
  assert(solve.totalTimeMs < 50.0, `Solve latency exceeded 50ms budget: ${solve.totalTimeMs}`);
  console.log(`   ✅ PASS: ${field.name} solved end-to-end from raw RGBA pixels!\n`);
}

console.log("================================================================================");
console.log("🌟 PHASE 3 STEP 6 END-TO-END VISION + PLATE SOLVING SUITE PASSED ✅");
console.log("================================================================================");
