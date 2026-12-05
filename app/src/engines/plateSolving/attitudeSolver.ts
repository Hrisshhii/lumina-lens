/**
 * Lumina Lens — Camera Attitude Determination & WCS Calibration (Phase 3 Step 4)
 *
 * Solves Wahba's problem using Davenport's q-method (exact 4x4 symmetric
 * eigensolver via cyclic Jacobi) + 1D golden-section focal length refinement
 * to compute camera attitude quaternion, boresight (RA, Dec), roll, FOV,
 * and bidirectional World Coordinate System (WCS) projections.
 */

import type {
  AttitudeQuaternion,
  AttitudeSolveOptions,
  Matrix3x3,
  PlateMatchHypothesis,
  StarCorrespondence,
  WcsCalibration,
} from "./types";

/**
 * Converts a unit quaternion [x, y, z, w] to a 3x3 row-major rotation matrix
 * mapping celestial unit vectors -> camera frame vectors.
 */
export function quaternionToMatrix(q: AttitudeQuaternion): Matrix3x3 {
  const { x, y, z, w } = q;
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  const xy = x * y;
  const xz = x * z;
  const yz = y * z;
  const wx = w * x;
  const wy = w * y;
  const wz = w * z;

  return [
    [1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy)],
    [2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx)],
    [2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy)],
  ];
}

/**
 * Converts (RA, Dec) in degrees to a 3D ICRS unit vector.
 */
export function raDecToUnitVector(raDeg: number, decDeg: number): [number, number, number] {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const cosDec = Math.cos(dec);
  return [cosDec * Math.cos(ra), cosDec * Math.sin(ra), Math.sin(dec)];
}

/**
 * Converts a 3D ICRS unit vector to (RA, Dec) in degrees.
 */
export function unitVectorToRaDec(u: [number, number, number]): { raDeg: number; decDeg: number } {
  const norm = Math.hypot(u[0], u[1], u[2]) || 1;
  const ux = u[0] / norm;
  const uy = u[1] / norm;
  const uz = Math.max(-1, Math.min(1, u[2] / norm));

  const decDeg = (Math.asin(uz) * 180) / Math.PI;
  let raDeg = (Math.atan2(uy, ux) * 180) / Math.PI;
  if (raDeg < 0) raDeg += 360;
  return { raDeg, decDeg };
}

/**
 * Computes the eigenvector corresponding to the largest eigenvalue of a 4x4
 * symmetric matrix using cyclic Jacobi rotations.
 */
function largestEigenvector4x4(mat: number[][]): [number, number, number, number] {
  const A = mat.map((row) => [...row]);
  const V: number[][] = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];

  const maxSweeps = 25;
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let offDiagSum = 0;
    for (let p = 0; p < 3; p++) {
      for (let q = p + 1; q < 4; q++) {
        offDiagSum += Math.abs(A[p][q]);
      }
    }
    if (offDiagSum < 1e-13) break;

    for (let p = 0; p < 3; p++) {
      for (let q = p + 1; q < 4; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) < 1e-15) continue;

        const tau = (A[q][q] - A[p][p]) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        const app = A[p][p];
        const aqq = A[q][q];
        A[p][p] = app - t * apq;
        A[q][q] = aqq + t * apq;
        A[p][q] = 0;
        A[q][p] = 0;

        for (let r = 0; r < 4; r++) {
          if (r !== p && r !== q) {
            const arp = A[r][p];
            const arq = A[r][q];
            A[r][p] = c * arp - s * arq;
            A[p][r] = A[r][p];
            A[r][q] = s * arp + c * arq;
            A[q][r] = A[r][q];
          }
          const vrp = V[r][p];
          const vrq = V[r][q];
          V[r][p] = c * vrp - s * vrq;
          V[r][q] = s * vrp + c * vrq;
        }
      }
    }
  }

  let bestCol = 0;
  let maxEig = A[0][0];
  for (let i = 1; i < 4; i++) {
    if (A[i][i] > maxEig) {
      maxEig = A[i][i];
      bestCol = i;
    }
  }

  const qx = V[0][bestCol];
  const qy = V[1][bestCol];
  const qz = V[2][bestCol];
  const qw = V[3][bestCol];
  const norm = Math.hypot(qx, qy, qz, qw) || 1;
  return [qx / norm, qy / norm, qz / norm, qw / norm];
}

/**
 * Solves Wahba's problem for a fixed focal length `f` via Davenport's q-method.
 */
function solveDavenportForFocal(
  correspondences: StarCorrespondence[],
  cx: number,
  cy: number,
  focalPx: number
): { quaternion: AttitudeQuaternion; matrix: Matrix3x3; rmsePx: number } {
  // Build 3x3 attitude profile matrix B = sum(b_i * r_i^T)
  const B = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];

  const camVectors: Array<[number, number, number]> = [];

  for (const c of correspondences) {
    const xp = (c.obsX - cx) / focalPx;
    const yp = -(c.obsY - cy) / focalPx;
    const invNorm = 1 / Math.sqrt(xp * xp + yp * yp + 1);
    const b: [number, number, number] = [xp * invNorm, yp * invNorm, invNorm];
    camVectors.push(b);

    const r = c.unitVector;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        B[row][col] += b[row] * r[col];
      }
    }
  }

  const sigma = B[0][0] + B[1][1] + B[2][2];
  const z0 = B[2][1] - B[1][2];
  const z1 = B[0][2] - B[2][0];
  const z2 = B[1][0] - B[0][1];

  const K = [
    [2 * B[0][0] - sigma, B[0][1] + B[1][0], B[0][2] + B[2][0], z0],
    [B[1][0] + B[0][1], 2 * B[1][1] - sigma, B[1][2] + B[2][1], z1],
    [B[2][0] + B[0][2], B[2][1] + B[1][2], 2 * B[2][2] - sigma, z2],
    [z0, z1, z2, sigma],
  ];

  const [qx, qy, qz, qw] = largestEigenvector4x4(K);
  const quaternion: AttitudeQuaternion = { x: qx, y: qy, z: qz, w: qw };
  const matrix = quaternionToMatrix(quaternion);

  // Compute pixel reprojection RMSE
  let sumSqPx = 0;
  for (const c of correspondences) {
    const r = c.unitVector;
    const bx = matrix[0][0] * r[0] + matrix[0][1] * r[1] + matrix[0][2] * r[2];
    const by = matrix[1][0] * r[0] + matrix[1][1] * r[1] + matrix[1][2] * r[2];
    const bz = matrix[2][0] * r[0] + matrix[2][1] * r[1] + matrix[2][2] * r[2];

    if (bz <= 1e-6) {
      sumSqPx += 1e6;
      continue;
    }

    const predX = cx + (bx / bz) * focalPx;
    const predY = cy - (by / bz) * focalPx;
    const dx = predX - c.obsX;
    const dy = predY - c.obsY;
    sumSqPx += dx * dx + dy * dy;
  }

  const rmsePx = Math.sqrt(sumSqPx / correspondences.length);
  return { quaternion, matrix, rmsePx };
}

/**
 * Solves camera attitude quaternion, boresight (RA, Dec), roll, and FOV
 * from matched star correspondences (Step 3 output).
 */
export function solveCameraAttitude(
  hypothesis: PlateMatchHypothesis,
  frameWidth: number,
  frameHeight: number,
  userOptions: AttitudeSolveOptions = {}
): WcsCalibration {
  const t0 = performance.now();
  const cx = userOptions.principalPoint?.x ?? frameWidth / 2;
  const cy = userOptions.principalPoint?.y ?? frameHeight / 2;
  const refineFocal = userOptions.refineFocalLength ?? true;
  const searchRatio = userOptions.focalSearchRangeRatio ?? 0.15;

  const failedResult = (): WcsCalibration => ({
    solved: false,
    centerRaDeg: 0,
    centerDecDeg: 0,
    rollDeg: 0,
    fovXDeg: 0,
    fovYDeg: 0,
    focalLengthPx: 0,
    plateScalePxPerDeg: 0,
    principalPoint: { x: cx, y: cy },
    frameWidth,
    frameHeight,
    quaternion: { x: 0, y: 0, z: 0, w: 1 },
    rotationMatrix: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    reprojectionRmsePx: 0,
    executionTimeMs: performance.now() - t0,
  });

  if (!hypothesis.matched || hypothesis.correspondences.length < 3 || hypothesis.impliedScalePxPerDeg <= 0) {
    return failedResult();
  }

  const initialFocalPx = (hypothesis.impliedScalePxPerDeg * 180) / Math.PI;
  let bestFocal = initialFocalPx;
  let bestSolution = solveDavenportForFocal(hypothesis.correspondences, cx, cy, bestFocal);

  // 1D Golden-Section Search to jointly refine focal length & attitude
  if (refineFocal) {
    const phi = (Math.sqrt(5) - 1) / 2;
    let a = initialFocalPx * (1 - searchRatio);
    let b = initialFocalPx * (1 + searchRatio);
    let c = b - phi * (b - a);
    let d = a + phi * (b - a);
    let fc = solveDavenportForFocal(hypothesis.correspondences, cx, cy, c);
    let fd = solveDavenportForFocal(hypothesis.correspondences, cx, cy, d);

    for (let iter = 0; iter < 22; iter++) {
      if (fc.rmsePx < fd.rmsePx) {
        b = d;
        d = c;
        fd = fc;
        c = b - phi * (b - a);
        fc = solveDavenportForFocal(hypothesis.correspondences, cx, cy, c);
      } else {
        a = c;
        c = d;
        fc = fd;
        d = a + phi * (b - a);
        fd = solveDavenportForFocal(hypothesis.correspondences, cx, cy, d);
      }
      if (b - a < 0.05) break;
    }

    const finalFocal = (a + b) / 2;
    const refined = solveDavenportForFocal(hypothesis.correspondences, cx, cy, finalFocal);
    if (refined.rmsePx <= bestSolution.rmsePx) {
      bestFocal = finalFocal;
      bestSolution = refined;
    }
  }

  const R = bestSolution.matrix;

  // Boresight in celestial ICRS coordinates is 3rd row of R (R^T * [0, 0, 1]^T)
  const boresight: [number, number, number] = [R[2][0], R[2][1], R[2][2]];
  const { raDeg: centerRaDeg, decDeg: centerDecDeg } = unitVectorToRaDec(boresight);

  // Camera +Y axis in celestial space is 2nd row of R
  const camUp: [number, number, number] = [R[1][0], R[1][1], R[1][2]];

  // Local celestial East and North tangent basis vectors at (centerRaDeg, centerDecDeg)
  const raRad = (centerRaDeg * Math.PI) / 180;
  const decRad = (centerDecDeg * Math.PI) / 180;
  const eastVec: [number, number, number] = [-Math.sin(raRad), Math.cos(raRad), 0];
  const northVec: [number, number, number] = [
    -Math.sin(decRad) * Math.cos(raRad),
    -Math.sin(decRad) * Math.sin(raRad),
    Math.cos(decRad),
  ];

  const upDotEast = camUp[0] * eastVec[0] + camUp[1] * eastVec[1] + camUp[2] * eastVec[2];
  const upDotNorth = camUp[0] * northVec[0] + camUp[1] * northVec[1] + camUp[2] * northVec[2];
  let rollDeg = (Math.atan2(upDotEast, upDotNorth) * 180) / Math.PI;
  if (rollDeg < 0) rollDeg += 360;

  const fovXDeg = (2 * Math.atan(frameWidth / (2 * bestFocal)) * 180) / Math.PI;
  const fovYDeg = (2 * Math.atan(frameHeight / (2 * bestFocal)) * 180) / Math.PI;
  const plateScalePxPerDeg = (bestFocal * Math.PI) / 180;

  return {
    solved: true,
    centerRaDeg: Number(centerRaDeg.toFixed(5)),
    centerDecDeg: Number(centerDecDeg.toFixed(5)),
    rollDeg: Number(rollDeg.toFixed(3)),
    fovXDeg: Number(fovXDeg.toFixed(3)),
    fovYDeg: Number(fovYDeg.toFixed(3)),
    focalLengthPx: Number(bestFocal.toFixed(2)),
    plateScalePxPerDeg: Number(plateScalePxPerDeg.toFixed(4)),
    principalPoint: { x: cx, y: cy },
    frameWidth,
    frameHeight,
    quaternion: bestSolution.quaternion,
    rotationMatrix: R,
    reprojectionRmsePx: Number(bestSolution.rmsePx.toFixed(4)),
    executionTimeMs: Number((performance.now() - t0).toFixed(3)),
  };
}

/**
 * Forward WCS Gnomonic Projection: Maps celestial (RA, Dec) in degrees to
 * sensor pixel coordinates (x, y). Returns null if behind the camera hemisphere.
 */
export function celestialToPixel(
  raDeg: number,
  decDeg: number,
  wcs: WcsCalibration
): { x: number; y: number } | null {
  if (!wcs.solved) return null;
  const u = raDecToUnitVector(raDeg, decDeg);
  return unitVectorToPixel(u, wcs);
}

/**
 * Forward WCS Gnomonic Projection from a 3D celestial unit vector.
 */
export function unitVectorToPixel(
  u: [number, number, number],
  wcs: WcsCalibration
): { x: number; y: number } | null {
  if (!wcs.solved) return null;
  const R = wcs.rotationMatrix;
  const bx = R[0][0] * u[0] + R[0][1] * u[1] + R[0][2] * u[2];
  const by = R[1][0] * u[0] + R[1][1] * u[1] + R[1][2] * u[2];
  const bz = R[2][0] * u[0] + R[2][1] * u[1] + R[2][2] * u[2];

  if (bz <= 1e-4) return null;

  return {
    x: wcs.principalPoint.x + (bx / bz) * wcs.focalLengthPx,
    y: wcs.principalPoint.y - (by / bz) * wcs.focalLengthPx,
  };
}

/**
 * Inverse WCS Gnomonic Deprojection: Maps sensor pixel (x, y) back to
 * celestial (RA, Dec) in degrees.
 */
export function pixelToCelestial(
  px: number,
  py: number,
  wcs: WcsCalibration
): { raDeg: number; decDeg: number } | null {
  if (!wcs.solved || wcs.focalLengthPx <= 0) return null;

  const xp = (px - wcs.principalPoint.x) / wcs.focalLengthPx;
  const yp = -(py - wcs.principalPoint.y) / wcs.focalLengthPx;
  const invNorm = 1 / Math.sqrt(xp * xp + yp * yp + 1);
  const b: [number, number, number] = [xp * invNorm, yp * invNorm, invNorm];

  // Celestial vector u = R^T * b
  const R = wcs.rotationMatrix;
  const ux = R[0][0] * b[0] + R[1][0] * b[1] + R[2][0] * b[2];
  const uy = R[0][1] * b[0] + R[1][1] * b[1] + R[2][1] * b[2];
  const uz = R[0][2] * b[0] + R[1][2] * b[1] + R[2][2] * b[2];

  return unitVectorToRaDec([ux, uy, uz]);
}
