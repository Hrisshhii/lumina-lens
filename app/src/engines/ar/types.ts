/**
 * Lumina Lens — Augmented Reality Engine Types & Contracts (Phase 4)
 */

import type { AttitudeQuaternion, WcsCalibration } from "../plateSolving/types";

export interface SensorAttitudeInput {
  azimuthDeg: number;
  altitudeDeg: number;
  rollDeg?: number;
  latitudeDeg: number;
  longitudeDeg: number;
  timestampMs?: number;
}

export interface ArTrackerState {
  calibrated: boolean;
  /** Bias quaternion mapping raw sensor attitude -> true optical attitude */
  biasQuaternion: AttitudeQuaternion;
  /** Current smoothed camera attitude quaternion */
  currentQuaternion: AttitudeQuaternion;
  /** Calibrated focal length in pixels (from WCS lock or default FOV) */
  focalLengthPx: number;
  lastLockTimestampMs: number | null;
}

export interface ArTrackerOptions {
  /** Smoothing factor in [0, 1] for SLERP between frames (default: 0.35) */
  slerpAlpha?: number;
  /** Default horizontal FOV in degrees before any plate-solve lock (default: 45) */
  defaultFovXDeg?: number;
}

export type ArWcsFrame = WcsCalibration;

/**
 * Step 2: Expanded Constellation Catalog Contracts
 */

export type ConstellationHemisphere = "Northern" | "Southern" | "Equatorial";
export type ViewingSeason = "Spring" | "Summer" | "Autumn" | "Winter" | "Circumpolar";

export interface ConstellationRecord {
  id: string;
  name: string;
  englishName: string;
  hemisphere: ConstellationHemisphere;
  season: ViewingSeason;
  brightestStar: string;
  edges: Array<[number, number]>;
  description: string;
}
