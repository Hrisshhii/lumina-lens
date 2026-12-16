/**
 * Lumina Lens — Sensor-Fused AR Attitude Tracker (Phase 4 Step 1)
 *
 * Bridges Phase 1 hardware orientation sensors (Alt, Az, GPS, UTC time)
 * with Phase 3 optical plate-solving locks (WcsCalibration) using
 * quaternion bias calibration and Spherical Linear Interpolation (SLERP).
 */

import type { AttitudeQuaternion, Matrix3x3, WcsCalibration } from "../plateSolving/types";
import { quaternionToMatrix, unitVectorToRaDec } from "../plateSolving/attitudeSolver.ts";
import type { ArTrackerOptions, ArTrackerState, SensorAttitudeInput } from "./types";

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Computes Greenwich Mean Sidereal Time (GMST) in degrees [0, 360)
 * for a given UTC epoch timestamp in milliseconds.
 */
export function computeGmstDeg(timestampMs: number): number {
  const julianDate = timestampMs / 86400000 + 2440587.5;
  const d = julianDate - 2451545.0;
  let gmst = (280.46061837 + 360.98564736629 * d) % 360;
  if (gmst < 0) gmst += 360;
  return gmst;
}

/**
 * Computes Local Sidereal Time (LST) in degrees [0, 360).
 */
export function computeLstDeg(timestampMs: number, longitudeDeg: number): number {
  let lst = (computeGmstDeg(timestampMs) + longitudeDeg) % 360;
  if (lst < 0) lst += 360;
  return lst;
}

export function normalizeQuaternion(q: AttitudeQuaternion): AttitudeQuaternion {
  const norm = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return {
    x: q.x / norm,
    y: q.y / norm,
    z: q.z / norm,
    w: q.w / norm,
  };
}

export function conjugateQuaternion(q: AttitudeQuaternion): AttitudeQuaternion {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

export function multiplyQuaternions(
  a: AttitudeQuaternion,
  b: AttitudeQuaternion
): AttitudeQuaternion {
  return normalizeQuaternion({
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  });
}

/**
 * Spherical Linear Interpolation (SLERP) between two unit quaternions.
 */
export function slerpQuaternion(
  q1: AttitudeQuaternion,
  q2: AttitudeQuaternion,
  alpha: number
): AttitudeQuaternion {
  const t = Math.max(0, Math.min(1, alpha));
  let dot = q1.x * q2.x + q1.y * q2.y + q1.z * q2.z + q1.w * q2.w;

  let b = q2;
  if (dot < 0) {
    dot = -dot;
    b = { x: -q2.x, y: -q2.y, z: -q2.z, w: -q2.w };
  }

  if (dot > 0.9995) {
    return normalizeQuaternion({
      x: q1.x + t * (b.x - q1.x),
      y: q1.y + t * (b.y - q1.y),
      z: q1.z + t * (b.z - q1.z),
      w: q1.w + t * (b.w - q1.w),
    });
  }

  const theta0 = Math.acos(Math.min(1, dot));
  const theta = theta0 * t;
  const sinTheta0 = Math.sin(theta0);
  const s1 = Math.cos(theta) - (dot * Math.sin(theta)) / sinTheta0;
  const s2 = Math.sin(theta) / sinTheta0;

  return normalizeQuaternion({
    x: s1 * q1.x + s2 * b.x,
    y: s1 * q1.y + s2 * b.y,
    z: s1 * q1.z + s2 * b.z,
    w: s1 * q1.w + s2 * b.w,
  });
}

/**
 * Converts a 3x3 proper rotation matrix (det = +1) to a unit quaternion.
 */
export function matrixToQuaternion(m: Matrix3x3): AttitudeQuaternion {
  const trace = m[0][0] + m[1][1] + m[2][2];
  let x = 0;
  let y = 0;
  let z = 0;
  let w = 1;

  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    w = 0.25 / s;
    x = (m[2][1] - m[1][2]) * s;
    y = (m[0][2] - m[2][0]) * s;
    z = (m[1][0] - m[0][1]) * s;
  } else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
    const s = 2.0 * Math.sqrt(1.0 + m[0][0] - m[1][1] - m[2][2]);
    w = (m[2][1] - m[1][2]) / s;
    x = 0.25 * s;
    y = (m[0][1] + m[1][0]) / s;
    z = (m[0][2] + m[2][0]) / s;
  } else if (m[1][1] > m[2][2]) {
    const s = 2.0 * Math.sqrt(1.0 + m[1][1] - m[0][0] - m[2][2]);
    w = (m[0][2] - m[2][0]) / s;
    x = (m[0][1] + m[1][0]) / s;
    y = 0.25 * s;
    z = (m[1][2] + m[2][1]) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m[2][2] - m[0][0] - m[1][1]);
    w = (m[1][0] - m[0][1]) / s;
    x = (m[0][2] + m[2][0]) / s;
    y = (m[1][2] + m[2][1]) / s;
    z = 0.25 * s;
  }

  return normalizeQuaternion({ x, y, z, w });
}

function cross(
  a: [number, number, number],
  b: [number, number, number]
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalizeVec(v: [number, number, number]): [number, number, number] {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
}

/**
 * Converts topocentric device orientation (Alt, Az, Roll) + observer GPS/time
 * into a 3D celestial ICRS camera attitude quaternion.
 */
export function sensorPoseToQuaternion(input: SensorAttitudeInput): AttitudeQuaternion {
  const ts = input.timestampMs ?? Date.now();
  const lstRad = computeLstDeg(ts, input.longitudeDeg) * DEG_TO_RAD;
  const latRad = input.latitudeDeg * DEG_TO_RAD;
  const azRad = input.azimuthDeg * DEG_TO_RAD;
  const altRad = Math.min(89.5, Math.max(-89.5, input.altitudeDeg)) * DEG_TO_RAD;
  const rollRad = (input.rollDeg ?? 0) * DEG_TO_RAD;

  // Local ENU basis vectors in celestial ICRS coordinates
  const east: [number, number, number] = [-Math.sin(lstRad), Math.cos(lstRad), 0];
  const north: [number, number, number] = [
    -Math.sin(latRad) * Math.cos(lstRad),
    -Math.sin(latRad) * Math.sin(lstRad),
    Math.cos(latRad),
  ];
  const zenith: [number, number, number] = [
    Math.cos(latRad) * Math.cos(lstRad),
    Math.cos(latRad) * Math.sin(lstRad),
    Math.sin(latRad),
  ];

  // Camera boresight unit vector in ICRS
  const cosAlt = Math.cos(altRad);
  const sinAlt = Math.sin(altRad);
  const sinAz = Math.sin(azRad);
  const cosAz = Math.cos(azRad);

  const uBore = normalizeVec([
    cosAlt * sinAz * east[0] + cosAlt * cosAz * north[0] + sinAlt * zenith[0],
    cosAlt * sinAz * east[1] + cosAlt * cosAz * north[1] + sinAlt * zenith[1],
    cosAlt * sinAz * east[2] + cosAlt * cosAz * north[2] + sinAlt * zenith[2],
  ]);

  // Project local zenith perpendicular to uBore for roll=0 camera up
  const zDotBore =
    zenith[0] * uBore[0] + zenith[1] * uBore[1] + zenith[2] * uBore[2];
  const upZero = normalizeVec([
    zenith[0] - zDotBore * uBore[0],
    zenith[1] - zDotBore * uBore[1],
    zenith[2] - zDotBore * uBore[2],
  ]);
  const rightZero = normalizeVec(cross(upZero, uBore));

  // Apply device roll around boresight
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const uRight: [number, number, number] = [
    rightZero[0] * cosR + upZero[0] * sinR,
    rightZero[1] * cosR + upZero[1] * sinR,
    rightZero[2] * cosR + upZero[2] * sinR,
  ];
  const uUp: [number, number, number] = [
    -rightZero[0] * sinR + upZero[0] * cosR,
    -rightZero[1] * sinR + upZero[1] * cosR,
    -rightZero[2] * sinR + upZero[2] * cosR,
  ];

  const R: Matrix3x3 = [uRight, uUp, uBore];
  return matrixToQuaternion(R);
}

/**
 * Stateful Sensor-Fused AR Attitude Tracker.
 * Combines continuous hardware sensor updates with optical WCS calibration locks.
 */
export class ArAttitudeTracker {
  private state: ArTrackerState;
  private slerpAlpha: number;
  private defaultFovXDeg: number;

  constructor(options: ArTrackerOptions = {}) {
    this.slerpAlpha = options.slerpAlpha ?? 0.35;
    this.defaultFovXDeg = options.defaultFovXDeg ?? 45;
    this.state = {
      calibrated: false,
      biasQuaternion: { x: 0, y: 0, z: 0, w: 1 },
      currentQuaternion: { x: 0, y: 0, z: 0, w: 1 },
      focalLengthPx: 0,
      lastLockTimestampMs: null,
    };
  }

  public getState(): ArTrackerState {
    return { ...this.state };
  }

  public resetCalibration(): void {
    this.state.calibrated = false;
    this.state.biasQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    this.state.lastLockTimestampMs = null;
  }

  /**
   * Calibrates the sensor bias quaternion against a verified Phase 3 WCS solution.
   */
  public lockWcsCalibration(
    wcs: WcsCalibration,
    sensorAtCapture: SensorAttitudeInput
  ): void {
    if (!wcs.solved) return;
    const qSensor = sensorPoseToQuaternion(sensorAtCapture);
    this.state.biasQuaternion = multiplyQuaternions(
      wcs.quaternion,
      conjugateQuaternion(qSensor)
    );
    this.state.focalLengthPx = wcs.focalLengthPx;
    this.state.calibrated = true;
    this.state.lastLockTimestampMs = sensorAtCapture.timestampMs ?? Date.now();
  }

  /**
   * Updates the live AR attitude from current sensor readings and outputs a
   * ready-to-project WcsCalibration frame for the AR projection engine.
   */
  public updateFromSensor(
    sensor: SensorAttitudeInput,
    frameWidth: number,
    frameHeight: number
  ): WcsCalibration {
    const t0 = performance.now();
    const qSensor = sensorPoseToQuaternion(sensor);
    const qTarget = this.state.calibrated
      ? multiplyQuaternions(this.state.biasQuaternion, qSensor)
      : qSensor;

    // Initialize directly on first update, SLERP smoothly thereafter
    const isFirst =
      this.state.currentQuaternion.x === 0 &&
      this.state.currentQuaternion.y === 0 &&
      this.state.currentQuaternion.z === 0 &&
      this.state.currentQuaternion.w === 1;

    const qSmoothed = isFirst
      ? qTarget
      : slerpQuaternion(this.state.currentQuaternion, qTarget, this.slerpAlpha);

    this.state.currentQuaternion = qSmoothed;
    const R = quaternionToMatrix(qSmoothed);

    const focalLengthPx =
      this.state.focalLengthPx > 0
        ? this.state.focalLengthPx
        : frameWidth / (2 * Math.tan((this.defaultFovXDeg * DEG_TO_RAD) / 2));

    const boresight: [number, number, number] = [R[2][0], R[2][1], R[2][2]];
    const { raDeg: centerRaDeg, decDeg: centerDecDeg } = unitVectorToRaDec(boresight);

    const camUp: [number, number, number] = [R[1][0], R[1][1], R[1][2]];
    const raRad = centerRaDeg * DEG_TO_RAD;
    const decRad = centerDecDeg * DEG_TO_RAD;
    const eastVec: [number, number, number] = [-Math.sin(raRad), Math.cos(raRad), 0];
    const northVec: [number, number, number] = [
      -Math.sin(decRad) * Math.cos(raRad),
      -Math.sin(decRad) * Math.sin(raRad),
      Math.cos(decRad),
    ];

    let rollDeg =
      Math.atan2(
        camUp[0] * eastVec[0] + camUp[1] * eastVec[1] + camUp[2] * eastVec[2],
        camUp[0] * northVec[0] + camUp[1] * northVec[1] + camUp[2] * northVec[2]
      ) * RAD_TO_DEG;
    if (rollDeg < 0) rollDeg += 360;

    const fovXDeg = 2 * Math.atan(frameWidth / (2 * focalLengthPx)) * RAD_TO_DEG;
    const fovYDeg = 2 * Math.atan(frameHeight / (2 * focalLengthPx)) * RAD_TO_DEG;

    return {
      solved: true,
      centerRaDeg: Number(centerRaDeg.toFixed(5)),
      centerDecDeg: Number(centerDecDeg.toFixed(5)),
      rollDeg: Number(rollDeg.toFixed(3)),
      fovXDeg: Number(fovXDeg.toFixed(3)),
      fovYDeg: Number(fovYDeg.toFixed(3)),
      focalLengthPx: Number(focalLengthPx.toFixed(2)),
      plateScalePxPerDeg: Number(((focalLengthPx * Math.PI) / 180).toFixed(4)),
      principalPoint: { x: frameWidth / 2, y: frameHeight / 2 },
      frameWidth,
      frameHeight,
      quaternion: qSmoothed,
      rotationMatrix: R,
      reprojectionRmsePx: 0,
      executionTimeMs: Number((performance.now() - t0).toFixed(4)),
    };
  }
}
