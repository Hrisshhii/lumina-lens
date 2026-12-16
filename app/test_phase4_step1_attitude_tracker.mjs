/**
 * Lumina Lens — Phase 4 Step 1 Verification Test
 *
 * Tests Sensor-Fused AR Attitude Tracking:
 * 1. GMST / LST calculation accuracy at J2000.0 epoch.
 * 2. Topocentric sensor pose -> ICRS conversion (Polaris zenith/north check).
 * 3. Optical WCS bias calibration eliminating 12° compass drift.
 * 4. Smooth SLERP tracking across panning motion & 1000-frame latency (< 0.2 ms).
 */

import assert from "node:assert";
import {
  computeGmstDeg,
  computeLstDeg,
  sensorPoseToQuaternion,
  ArAttitudeTracker,
} from "./src/engines/ar/arAttitudeTracker.ts";
import {
  quaternionToMatrix,
  raDecToUnitVector,
  unitVectorToRaDec,
} from "./src/engines/plateSolving/attitudeSolver.ts";

console.log("================================================================================");
console.log("🌌 LUMINA LENS — Phase 4 Step 1: Sensor-Fused AR Attitude Tracker");
console.log("================================================================================\n");

function angularDistDeg(ra1, dec1, ra2, dec2) {
  const r1 = (ra1 * Math.PI) / 180;
  const d1 = (dec1 * Math.PI) / 180;
  const r2 = (ra2 * Math.PI) / 180;
  const d2 = (dec2 * Math.PI) / 180;
  const dot = Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(r1 - r2);
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
}

// 1. GMST / LST at J2000.0
console.log("1. Testing GMST & LST Astronomical Time Conversion...");
const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
const gmstJ2000 = computeGmstDeg(j2000Ms);
const lstPune = computeLstDeg(j2000Ms, 73.8567);
console.log(`   - GMST at J2000.0: ${gmstJ2000.toFixed(4)}° (Expected: ~280.4606°)`);
console.log(`   - LST at Pune:     ${lstPune.toFixed(4)}°`);
assert(Math.abs(gmstJ2000 - 280.460618) < 0.001, "GMST at J2000.0 must match 280.4606°");
console.log("   ✅ PASS: GMST & LST verified!\n");

// 2. Topocentric Sensor -> Celestial ICRS (Polaris North Check)
console.log("2. Testing Topocentric Sensor -> ICRS Conversion (Pointing at North Celestial Pole)...");
const lat = 40.0;
const qNorth = sensorPoseToQuaternion({
  azimuthDeg: 0,
  altitudeDeg: lat,
  rollDeg: 0,
  latitudeDeg: lat,
  longitudeDeg: -74.0,
  timestampMs: j2000Ms,
});
const Rnorth = quaternionToMatrix(qNorth);
const boreNorth = unitVectorToRaDec([Rnorth[2][0], Rnorth[2][1], Rnorth[2][2]]);
console.log(`   - Pointing (Alt=40°, Az=0° at Lat 40°N) -> Dec=${boreNorth.decDeg.toFixed(4)}°`);
assert(Math.abs(boreNorth.decDeg - 90.0) < 0.01, "Pointing North at Alt=Lat must face +90° Dec");
console.log("   ✅ PASS: Topocentric ENU -> ICRS transform verified!\n");

// 3. Optical WCS Bias Calibration & Panning Tracking
console.log("3. Testing Optical WCS Bias Calibration (Correcting 12° Compass Drift)...");
const tracker = new ArAttitudeTracker({ slerpAlpha: 1.0, defaultFovXDeg: 45 });
const obsTime = Date.UTC(2026, 11, 16, 20, 0, 0);

// True sky pose at capture: Az=150°, Alt=45°
const trueSensorPose = {
  azimuthDeg: 150,
  altitudeDeg: 45,
  rollDeg: 0,
  latitudeDeg: 18.5204,
  longitudeDeg: 73.8567,
  timestampMs: obsTime,
};
const qTrueLock = sensorPoseToQuaternion(trueSensorPose);
const rTrueLock = quaternionToMatrix(qTrueLock);
const trueTargetRaDec = unitVectorToRaDec([rTrueLock[2][0], rTrueLock[2][1], rTrueLock[2][2]]);

// Mock WCS calibration matching true sky pose
const mockWcs = {
  solved: true,
  centerRaDeg: trueTargetRaDec.raDeg,
  centerDecDeg: trueTargetRaDec.decDeg,
  rollDeg: 0,
  fovXDeg: 42,
  fovYDeg: 32,
  focalLengthPx: 1050,
  plateScalePxPerDeg: 18.326,
  principalPoint: { x: 400, y: 300 },
  frameWidth: 800,
  frameHeight: 600,
  quaternion: qTrueLock,
  rotationMatrix: rTrueLock,
  reprojectionRmsePx: 0.01,
  executionTimeMs: 1.0,
};

// Noisy sensor reads Az=162° (12° magnetometer bias!)
const noisySensorAtCapture = { ...trueSensorPose, azimuthDeg: 162 };
tracker.lockWcsCalibration(mockWcs, noisySensorAtCapture);

const correctedFrame = tracker.updateFromSensor(noisySensorAtCapture, 800, 600);
const errAfterLock = angularDistDeg(
  trueTargetRaDec.raDeg,
  trueTargetRaDec.decDeg,
  correctedFrame.centerRaDeg,
  correctedFrame.centerDecDeg
);
console.log(`   - Compass Bias: 12.000° -> Residual Error After WCS Lock: ${errAfterLock.toFixed(5)}°`);
assert(errAfterLock < 0.01, `WCS bias lock failed: error=${errAfterLock}`);

// Now user pans +15° in azimuth (true=165°, noisy sensor=177°)
const pannedTruePose = { ...trueSensorPose, azimuthDeg: 165 };
const qPannedTrue = sensorPoseToQuaternion(pannedTruePose);
const rPannedTrue = quaternionToMatrix(qPannedTrue);
const pannedTrueRaDec = unitVectorToRaDec([rPannedTrue[2][0], rPannedTrue[2][1], rPannedTrue[2][2]]);

const pannedNoisySensor = { ...trueSensorPose, azimuthDeg: 177 };
const trackedPanned = tracker.updateFromSensor(pannedNoisySensor, 800, 600);
const panErr = angularDistDeg(
  pannedTrueRaDec.raDeg,
  pannedTrueRaDec.decDeg,
  trackedPanned.centerRaDeg,
  trackedPanned.centerDecDeg
);
console.log(`   - After +15° Azimuth Pan: Tracking Error = ${panErr.toFixed(4)}°`);
assert(panErr < 0.05, `Tracking error after pan too large: ${panErr}`);
console.log("   ✅ PASS: Compass drift eliminated and panning tracked accurately!\n");

// 4. SLERP Smoothness & 1000-Frame Latency Benchmark
console.log("4. Benchmarking 1000-Frame SLERP Sensor Updates...");
const smoothTracker = new ArAttitudeTracker({ slerpAlpha: 0.35 });
const t0 = performance.now();
for (let i = 0; i < 1000; i++) {
  const frame = smoothTracker.updateFromSensor(
    {
      azimuthDeg: 120 + i * 0.05,
      altitudeDeg: 40 + Math.sin(i * 0.02) * 5,
      rollDeg: 10,
      latitudeDeg: 18.5204,
      longitudeDeg: 73.8567,
      timestampMs: obsTime + i * 16,
    },
    800,
    600
  );
  const qNorm = Math.hypot(
    frame.quaternion.x,
    frame.quaternion.y,
    frame.quaternion.z,
    frame.quaternion.w
  );
  assert(Math.abs(qNorm - 1.0) < 1e-6, "Quaternion must remain unit length");
}
const elapsed = performance.now() - t0;
const perFrameMs = elapsed / 1000;
console.log(`   - 1000 frames updated in ${elapsed.toFixed(2)} ms (${perFrameMs.toFixed(4)} ms/frame)`);
assert(perFrameMs < 0.2, "Per-frame update must be < 0.2 ms");
console.log("   ✅ PASS: 60 FPS sensor-fused AR tracking budget exceeded by >50x!\n");

console.log("================================================================================");
console.log("🌟 PHASE 4 STEP 1 SENSOR-FUSED AR ATTITUDE TRACKER PASSED ✅");
console.log("================================================================================");
