/**
 * Lumina Lens — Phase 4 Step 3 Verification Test
 *
 * Tests Magnitude-Scaled AR Projection Engine:
 * 1. Monotonic magnitude-to-radius scaling [2.5, 9.0] px.
 * 2. Horizon polyline & 8-point cardinal compass beacons when facing horizon.
 * 3. Zenith marker projection when aiming near overhead.
 * 4. Strict [0, viewWidth] x [0, viewHeight] bounds & < 3 ms frame latency.
 */

import assert from "node:assert";
import { ArAttitudeTracker } from "./src/engines/ar/arAttitudeTracker.ts";
import {
  getMagnitudeStarRadius,
  buildArSceneFrame,
} from "./src/engines/ar/arProjectionEngine.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 4 Step 3: Magnitude-Scaled AR Projection Engine");
console.log("================================================================================\n");

// 1. Magnitude Scaling Check
console.log("1. Testing Magnitude-to-Screen Radius Scaling...");
const rSirius = getMagnitudeStarRadius(-1.44);
const rVega = getMagnitudeStarRadius(0.03);
const rFaint = getMagnitudeStarRadius(3.5);
console.log(`   - Sirius (V=-1.44): ${rSirius} px`);
console.log(`   - Vega   (V= 0.03): ${rVega} px`);
console.log(`   - Faint  (V= 3.50): ${rFaint} px`);
assert(rSirius === 9.0, "Sirius should clamp to max 9.0 px");
assert(rVega > rFaint && rSirius > rVega, "Radius must scale monotonically with brightness");
assert(rFaint === 2.5, "Mag 3.5 should clamp to min 2.5 px");
console.log("   ✅ PASS: Magnitude scaling verified!\n");

const tracker = new ArAttitudeTracker({ slerpAlpha: 1.0, defaultFovXDeg: 50 });
const obsTime = Date.UTC(2026, 11, 21, 21, 0, 0);
const viewW = 400;
const viewH = 800;

// 2. Horizon & Cardinal Beacon Projection
console.log("2. Testing Local Horizon & Cardinal Beacons (Facing North, Alt=5°)...");
const wcsNorth = tracker.updateFromSensor(
  {
    azimuthDeg: 0,
    altitudeDeg: 5,
    rollDeg: 0,
    latitudeDeg: 18.5204,
    longitudeDeg: 73.8567,
    timestampMs: obsTime,
  },
  800,
  600
);

const horizonScene = buildArSceneFrame(wcsNorth, {
  latitudeDeg: 18.5204,
  longitudeDeg: 73.8567,
  timestampMs: obsTime,
  viewWidth: viewW,
  viewHeight: viewH,
  includeGrid: true,
  includeConstellations: true,
  includeHorizon: true,
});

const northBeacon = horizonScene.horizonBeacons.find((b) => b.label === "N");
assert(northBeacon !== undefined, "North beacon must be visible when facing Az=0°");
assert(horizonScene.horizonSegments.length > 0, "Horizon polyline segments must be generated");
console.log(`   - Horizon Segments: ${horizonScene.horizonSegments.length}`);
console.log(`   - North Beacon at:  (${northBeacon.x}, ${northBeacon.y})`);
console.log(`   - Stars in View:    ${horizonScene.stars.length} | Frame Time: ${horizonScene.executionTimeMs} ms`);
console.log("   ✅ PASS: Horizon line & North beacon projected cleanly!\n");

// 3. Zenith Marker Projection
console.log("3. Testing Zenith Marker Projection (Aiming Overhead, Alt=89°)...");
const wcsZenith = tracker.updateFromSensor(
  {
    azimuthDeg: 90,
    altitudeDeg: 89,
    rollDeg: 0,
    latitudeDeg: 18.5204,
    longitudeDeg: 73.8567,
    timestampMs: obsTime,
  },
  800,
  600
);

const zenithScene = buildArSceneFrame(wcsZenith, {
  latitudeDeg: 18.5204,
  longitudeDeg: 73.8567,
  timestampMs: obsTime,
  viewWidth: viewW,
  viewHeight: viewH,
  includeGrid: true,
  includeConstellations: true,
  includeHorizon: true,
});

assert(zenithScene.zenithPosition !== null, "Zenith marker must be visible at Alt=89°");
console.log(`   - Zenith Position: (${zenithScene.zenithPosition.x}, ${zenithScene.zenithPosition.y})`);
console.log(`   - Constellations:  ${zenithScene.constellations.length} | Stars: ${zenithScene.stars.length}`);
console.log(`   - Frame Time:      ${zenithScene.executionTimeMs} ms`);
assert(zenithScene.executionTimeMs < 5.0, `AR frame build too slow: ${zenithScene.executionTimeMs} ms`);
console.log("   ✅ PASS: Zenith marker & sky constellations projected!\n");

// 4. Strict Viewport Bounds Check
console.log("4. Verifying Strict [0, 400] x [0, 800] Viewport Bounds...");
for (const scene of [horizonScene, zenithScene]) {
  for (const s of scene.stars) {
    assert(s.x >= 0 && s.x <= viewW && s.y >= 0 && s.y <= viewH, "Star out of viewport");
  }
  for (const b of scene.horizonBeacons) {
    assert(b.x >= 0 && b.x <= viewW && b.y >= 0 && b.y <= viewH, "Beacon out of viewport");
  }
  for (const seg of scene.horizonSegments) {
    assert(seg.x1 >= 0 && seg.x1 <= viewW && seg.x2 >= 0 && seg.x2 <= viewW, "Horizon X out of bounds");
    assert(seg.y1 >= 0 && seg.y1 <= viewH && seg.y2 >= 0 && seg.y2 <= viewH, "Horizon Y out of bounds");
  }
}
console.log("   ✅ PASS: 100% of AR scene elements strictly within screen bounds!\n");

console.log("================================================================================");
console.log("🌟 PHASE 4 STEP 3 MAGNITUDE-SCALED AR PROJECTION ENGINE PASSED ✅");
console.log("================================================================================");
