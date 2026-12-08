/**
 * Lumina Lens — Unified Lost-in-Space Plate Solver Orchestrator (Phase 3 Step 6)
 *
 * Bridges Phase 2 StarCentroid[] outputs through the complete Phase 3 pipeline:
 * Step 1-3: Asterism Extraction, Kd-Tree Matching & RANSAC Verification
 * Step 4:   Davenport q-Method Attitude & WCS Calibration
 * Step 5:   Dynamic Celestial Grid & Constellation Projection
 */

import type { PlateSolveOptions, PlateSolveResult, StarPoint } from "./types";
import { matchAsterismsAndVerify } from "./asterismMatcher.ts";
import { solveCameraAttitude } from "./attitudeSolver.ts";
import { projectCelestialOverlay } from "./celestialProjection.ts";

/**
 * Executes the complete Lost-in-Space plate-solving pipeline on detected star centroids.
 */
export function solvePlate(
  observedStars: StarPoint[],
  frameWidth: number,
  frameHeight: number,
  options: PlateSolveOptions = {}
): PlateSolveResult {
  const t0 = performance.now();

  // Steps 1-3: Asterism generation, Kd-tree lookup & RANSAC verification
  const hypothesis = matchAsterismsAndVerify(observedStars, options.matchOptions);

  if (!hypothesis.matched) {
    return {
      solved: false,
      hypothesis,
      wcs: null,
      projection: null,
      totalTimeMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  // Step 4: Davenport q-method camera attitude & WCS calibration
  const wcs = solveCameraAttitude(
    hypothesis,
    frameWidth,
    frameHeight,
    options.attitudeOptions
  );

  if (!wcs.solved) {
    return {
      solved: false,
      hypothesis,
      wcs,
      projection: null,
      totalTimeMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  // Step 5: Dynamic equatorial grid, constellation stick figures & catalog stars
  const projection = projectCelestialOverlay(wcs, options.projectionOptions);

  return {
    solved: true,
    hypothesis,
    wcs,
    projection,
    totalTimeMs: Number((performance.now() - t0).toFixed(3)),
  };
}
