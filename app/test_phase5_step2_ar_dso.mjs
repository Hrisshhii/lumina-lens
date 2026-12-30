/**
 * Lumina Lens — Phase 5 Step 2 Verification Test
 *
 * Verifies AR Deep-Sky Object Projection & Markers:
 * 1. M42 (Orion Nebula) projects cleanly inside Orion AR scene.
 * 2. M31 (Andromeda Galaxy) projects cleanly inside Andromeda AR scene.
 * 3. All projected DSOs fall strictly within [0, viewWidth] x [0, viewHeight].
 * 4. includeDsos: false cleanly suppresses DSO markers.
 */

import assert from "node:assert";
import { buildArSceneFrame } from "./src/engines/ar/arProjectionEngine.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 5 Step 2: AR Deep-Sky Object Projection Verification");
console.log("================================================================================\n");

function makeWcs(raDeg, decDeg) {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const bX = [-Math.sin(ra), Math.cos(ra), 0];
  const bY = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)];
  const bZ = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  return {
    solved: true,
    centerRaDeg: raDeg,
    centerDecDeg: decDeg,
    rollDeg: 0,
    fovXDeg: 48,
    fovYDeg: 36,
    focalLengthPx: 900,
    plateScalePxPerDeg: 15.708,
    principalPoint: { x: 400, y: 300 },
    frameWidth: 800,
    frameHeight: 600,
    quaternion: { x: 0, y: 0, z: 0, w: 1 },
    rotationMatrix: [bX, bY, bZ],
    reprojectionRmsePx: 0,
    executionTimeMs: 0,
  };
}

// 1. Orion Nebula (M42) inside Orion Frame
const orionScene = buildArSceneFrame(makeWcs(84, 1), {
  latitudeDeg: 18.5204,
  longitudeDeg: 73.8567,
  viewWidth: 400,
  viewHeight: 800,
  includeDsos: true,
});

const m42 = orionScene.dsos.find((d) => d.id === "M42");
assert(m42 !== undefined, "M42 (Orion Nebula) must project inside Orion frame");
console.log(`1. Orion Frame DSOs: ${orionScene.dsos.length} (M42 at x=${m42.x}, y=${m42.y}, type=${m42.objectType})`);

// 2. Andromeda Galaxy (M31) inside Andromeda Frame
const andScene = buildArSceneFrame(makeWcs(11, 41), {
  latitudeDeg: 18.5204,
  longitudeDeg: 73.8567,
  viewWidth: 400,
  viewHeight: 800,
  includeDsos: true,
});

const m31 = andScene.dsos.find((d) => d.id === "M31");
assert(m31 !== undefined, "M31 (Andromeda Galaxy) must project inside Andromeda frame");
console.log(`2. Andromeda Frame DSOs: ${andScene.dsos.length} (M31 at x=${m31.x}, y=${m31.y}, type=${m31.objectType})`);

// 3. Bounds & Toggle Check
for (const d of [...orionScene.dsos, ...andScene.dsos]) {
  assert(d.x >= 0 && d.x <= 400 && d.y >= 0 && d.y <= 800, "DSO marker out of viewport bounds");
}
const suppressedScene = buildArSceneFrame(makeWcs(84, 1), {
  latitudeDeg: 18.5204,
  longitudeDeg: 73.8567,
  viewWidth: 400,
  viewHeight: 800,
  includeDsos: false,
});
assert(suppressedScene.dsos.length === 0, "includeDsos: false must suppress DSO markers");
console.log("3. Viewport bounds & includeDsos toggle verified!");

console.log("\n================================================================================");
console.log("🌟 PHASE 5 STEP 2 AR DSO PROJECTION & MARKERS PASSED ✅");
console.log("================================================================================");
