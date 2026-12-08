/**
 * Plate Solving Engine Types & Contracts (Phase 3)
 */

export interface StarPoint {
  id: number;
  x: number;
  y: number;
  flux?: number;
}

/**
 * Geometric Triangle Descriptor (Scale & Rotation Invariant)
 *
 * Side ordering: L1 <= L2 <= L3
 * - L1: Shortest side
 * - L2: Middle side
 * - L3: Longest side
 *
 * Invariant coordinates:
 * - r1 = L1 / L3 (0 < r1 <= r2)
 * - r2 = L2 / L3 (r1 <= r2 <= 1, r1 + r2 > 1)
 */
export interface TriangleDescriptor {
  /** Shortest side / longest side: L1 / L3 (0 < r1 <= r2) */
  r1: number;
  /** Middle side / longest side: L2 / L3 (r1 <= r2 <= 1) */
  r2: number;
  /** Sorted side lengths in pixels [L1, L2, L3] */
  sides: [number, number, number];
  /** Sorted interior angles in degrees [theta1, theta2, theta3] (theta1 <= theta2 <= theta3) */
  angles: [number, number, number];
  /** Normalized moment of inertia invariant */
  momentOfInertia: number;
  /** True if vertices are oriented counter-clockwise */
  isCounterClockwise: boolean;
  /** The 3 constituent star IDs ordered according to vertex correspondence */
  starIds: [number, number, number];
}

export interface AsterismExtractionConfig {
  /** Maximum number of brightest stars to consider (default: 20) */
  maxStars?: number;
  /** Minimum Euclidean side length in pixels to reject sub-pixel doubles (default: 15) */
  minSidePixels?: number;
  /** Maximum Euclidean side length in pixels to reject edge distortion (default: 800) */
  maxSidePixels?: number;
  /** Number of spatial nearest neighbors for asterism graph (default: 5) */
  kNearestNeighbors?: number;
  /** Maximum angle tolerance for collinear degeneracy rejection (default: 172 degrees) */
  maxCollinearAngleDeg?: number;
}

/**
 * Step 2: Catalog Asterism & Spatial Indexing Contracts
 */

export interface CatalogStarRecord {
  hip: number;
  name?: string;
  raDeg: number;
  decDeg: number;
  mag: number;
  unitVector: [number, number, number];
}

export interface CatalogAsterism {
  id: number;
  starIds: [number, number, number]; // [HIP_A, HIP_B, HIP_C]
  r1: number;                        // L1 / L3
  r2: number;                        // L2 / L3
  angularSpanDeg: number;            // Largest angular side length theta_3 in degrees
  momentOfInertia: number;
  constellation?: string;
}

export interface KdTreeNode {
  point: [number, number];           // [r1, r2]
  asterism: CatalogAsterism;
  left: KdTreeNode | null;
  right: KdTreeNode | null;
  axis: 0 | 1;                       // 0 for r1, 1 for r2
}

export interface NearestMatchResult {
  asterism: CatalogAsterism;
  distance: number;
}

/**
 * Step 3: Asterism Matching & Lost-in-Space Hypothesis Verification Contracts
 */

export interface StarCorrespondence {
  obsStarId: number;
  hip: number;
  name?: string;
  obsX: number;
  obsY: number;
  raDeg: number;
  decDeg: number;
  unitVector: [number, number, number];
  votes: number;
  angularErrorDeg?: number;
}

export interface PlateMatchHypothesis {
  matched: boolean;
  confidence: number;
  inlierCount: number;
  totalObservedStars: number;
  impliedScalePxPerDeg: number;
  angularRmseDeg: number;
  correspondences: StarCorrespondence[];
  matchedTriangleCount: number;
  executionTimeMs: number;
}

export interface AsterismMatchOptions {
  /** Search radius in (r1, r2) feature space (default: 0.025) */
  featureTolerance?: number;
  /** Maximum moment-of-inertia difference (default: 0.015) */
  momentTolerance?: number;
  /** Maximum relative scale difference across agreeing triangles (default: 0.08) */
  scaleToleranceRatio?: number;
  /** Maximum pairwise angular separation residual in degrees (default: 0.75) */
  angularErrorThresholdDeg?: number;
  /** Minimum number of verified star correspondences required (default: 3) */
  minInlierStars?: number;
  /** Minimum plausible camera plate scale in px/deg (default: 4.0) */
  minScalePxPerDeg?: number;
  /** Maximum plausible camera plate scale in px/deg (default: 150.0) */
  maxScalePxPerDeg?: number;
  /** Maximum number of brightest stars used to form asterisms (default: 20) */
  maxObservedStars?: number;
}

/**
 * Step 4: Camera Attitude Determination & WCS Astrometric Calibration Contracts
 */

export interface AttitudeQuaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type Matrix3x3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number]
];

export interface WcsCalibration {
  solved: boolean;
  centerRaDeg: number;
  centerDecDeg: number;
  rollDeg: number;
  fovXDeg: number;
  fovYDeg: number;
  focalLengthPx: number;
  plateScalePxPerDeg: number;
  principalPoint: { x: number; y: number };
  frameWidth: number;
  frameHeight: number;
  quaternion: AttitudeQuaternion;
  /** 3x3 row-major rotation matrix mapping celestial unit vector -> camera frame */
  rotationMatrix: Matrix3x3;
  reprojectionRmsePx: number;
  executionTimeMs: number;
}

export interface AttitudeSolveOptions {
  /** Override principal point (defaults to frameWidth / 2, frameHeight / 2) */
  principalPoint?: { x: number; y: number };
  /** Refine focal length via 1D golden-section search (default: true) */
  refineFocalLength?: boolean;
  /** Relative focal length search bounds (default: 0.15 => +/- 15%) */
  focalSearchRangeRatio?: number;
}

/**
 * Step 5: Dynamic Celestial Grid & Constellation Projection Contracts
 */

export interface ProjectedCatalogStar {
  hip: number;
  name?: string;
  mag: number;
  raDeg: number;
  decDeg: number;
  x: number;
  y: number;
}

export interface ProjectedLineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ProjectedGridLine {
  type: "ra" | "dec";
  valueDeg: number;
  label: string;
  segments: ProjectedLineSegment[];
}

export interface ProjectedConstellation {
  name: string;
  segments: ProjectedLineSegment[];
  labelPosition: { x: number; y: number } | null;
}

export interface CelestialProjectionOptions {
  /** Include RA/Dec coordinate grid lines (default: true) */
  includeGrid?: boolean;
  /** Include constellation stick figures (default: true) */
  includeConstellations?: boolean;
  /** Override RA grid spacing in degrees (default: adaptive 10° or 15°) */
  raStepDeg?: number;
  /** Override Dec grid spacing in degrees (default: adaptive 10° or 15°) */
  decStepDeg?: number;
}

export interface CelestialProjectionResult {
  catalogStars: ProjectedCatalogStar[];
  gridLines: ProjectedGridLine[];
  constellations: ProjectedConstellation[];
  executionTimeMs: number;
}

/**
 * Step 6: End-to-End Plate Solver Pipeline Contracts
 */

export interface PlateSolveOptions {
  matchOptions?: AsterismMatchOptions;
  attitudeOptions?: AttitudeSolveOptions;
  projectionOptions?: CelestialProjectionOptions;
}

export interface PlateSolveResult {
  solved: boolean;
  hypothesis: PlateMatchHypothesis;
  wcs: WcsCalibration | null;
  projection: CelestialProjectionResult | null;
  totalTimeMs: number;
}
