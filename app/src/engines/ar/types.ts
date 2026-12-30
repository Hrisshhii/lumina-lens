/**
 * Lumina Lens — Augmented Reality Engine Types & Contracts (Phase 4)
 */

import type {AttitudeQuaternion,ProjectedConstellation,ProjectedGridLine,ProjectedLineSegment,WcsCalibration,} from "../plateSolving/types";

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

/**
 * Step 3: Magnitude-Scaled AR Projection Engine Contracts
 */

export interface ArStarMarker {
  hip: number;
  name?: string;
  mag: number;
  raDeg: number;
  decDeg: number;
  x: number;
  y: number;
  radiusPx: number;
  isBrightNavStar: boolean;
}

export interface ArHorizonBeacon {
  label: string;
  azimuthDeg: number;
  x: number;
  y: number;
}

export interface ArProjectionOptions {
  latitudeDeg: number;
  longitudeDeg: number;
  timestampMs?: number;
  viewWidth: number;
  viewHeight: number;
  includeGrid?: boolean;
  includeConstellations?: boolean;
  includeHorizon?: boolean;
  includeDsos?: boolean;
  maxStarMagnitude?: number;
}

export interface ArDsoMarker {
  id: string;
  name: string;
  objectType: DsoObjectType;
  constellation: string;
  mag: number;
  x: number;
  y: number;
}

export interface ArSceneFrame {
  stars: ArStarMarker[];
  dsos: ArDsoMarker[];
  constellations: ProjectedConstellation[];
  horizonSegments: ProjectedLineSegment[];
  horizonBeacons: ArHorizonBeacon[];
  zenithPosition: { x: number; y: number } | null;
  gridLines: ProjectedGridLine[];
  executionTimeMs: number;
}

/**
 * Phase 5 Step 1: Deep-Sky Object (DSO) Catalog Contracts
 */

export type DsoObjectType =
  | "Galaxy"
  | "Emission Nebula"
  | "Planetary Nebula"
  | "Supernova Remnant"
  | "Globular Cluster"
  | "Open Cluster";

export interface DsoRecord {
  id: string;
  name: string;
  ngcId?: string;
  objectType: DsoObjectType;
  constellation: string;
  raDeg: number;
  decDeg: number;
  mag: number;
  angularSizeArcmin: number;
  distanceLy: number;
  unitVector: [number, number, number];
  description: string;
}
