/**
 * Lumina Lens — Asterism Matcher & Lost-in-Space RANSAC Verifier (Phase 3 Step 3)
 *
 * Matches observed star triangle descriptors against the Hipparcos 2D Kd-tree
 * spatial index and performs scale-consistent geometric voting + pairwise
 * angular RANSAC verification to solve the Lost-in-Space problem.
 */

import type {
  AsterismMatchOptions,
  CatalogAsterism,
  CatalogStarRecord,
  PlateMatchHypothesis,
  StarCorrespondence,
  StarPoint,
  TriangleDescriptor,
} from "./types";
import { extractAsterismTriangles } from "./asterismGenerator.ts";
import { getCatalogStarByHip, queryCatalogAsterisms } from "./catalogAsterisms.ts";
import { euclideanDistance } from "./triangleInvariants.ts";

const DEFAULT_MATCH_OPTIONS: Required<AsterismMatchOptions> = {
  featureTolerance: 0.025,
  momentTolerance: 0.015,
  scaleToleranceRatio: 0.08,
  angularErrorThresholdDeg: 0.45,
  minInlierStars: 4,
  minScalePxPerDeg: 4.0,
  maxScalePxPerDeg: 120.0,
  maxObservedStars: 20,
};

function signedArea2D(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function det3D(
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number]
): number {
  return (
    a[0] * (b[1] * c[2] - b[2] * c[1]) -
    a[1] * (b[0] * c[2] - b[2] * c[0]) +
    a[2] * (b[0] * c[1] - b[1] * c[0])
  );
}

interface CandidateTriangleMatch {
  obsTri: TriangleDescriptor;
  catTri: CatalogAsterism;
  impliedScale: number;
  featureDist: number;
}

function angularSeparationDeg(
  u1: [number, number, number],
  u2: [number, number, number]
): number {
  const dot = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1] + u1[2] * u2[2]));
  return (Math.acos(dot) * 180) / Math.PI;
}

/**
 * Generates vertex index permutations for canonical and near-isosceles triangles.
 */
function getVertexPermutations(tri: TriangleDescriptor): Array<[number, number, number]> {
  const perms: Array<[number, number, number]> = [[0, 1, 2]];
  const nearIso12 = Math.abs(tri.r2 - tri.r1) < 0.035;
  const nearIso23 = Math.abs(1.0 - tri.r2) < 0.035;

  if (nearIso12) {
    perms.push([1, 0, 2]);
  }
  if (nearIso23) {
    perms.push([0, 2, 1]);
  }
  if (nearIso12 && nearIso23) {
    perms.push([1, 2, 0], [2, 0, 1], [2, 1, 0]);
  }
  return perms;
}

/**
 * Solves Lost-in-Space star identification from observed 2D star centroids.
 */
export function matchAsterismsAndVerify(
  observedStars: StarPoint[],
  userOptions: AsterismMatchOptions = {}
): PlateMatchHypothesis {
  const t0 = performance.now();
  const config = { ...DEFAULT_MATCH_OPTIONS, ...userOptions };

  const emptyResult = (): PlateMatchHypothesis => ({
    matched: false,
    confidence: 0,
    inlierCount: 0,
    totalObservedStars: observedStars?.length ?? 0,
    impliedScalePxPerDeg: 0,
    angularRmseDeg: 0,
    correspondences: [],
    matchedTriangleCount: 0,
    executionTimeMs: performance.now() - t0,
  });

  if (!observedStars || observedStars.length < config.minInlierStars) {
    return emptyResult();
  }

  const starById = new Map<number, StarPoint>();
  for (const s of observedStars) {
    starById.set(s.id, s);
  }

  // 1. Extract observed asterism triangles
  const obsTriangles = extractAsterismTriangles(observedStars, {
    maxStars: config.maxObservedStars,
  });

  if (obsTriangles.length === 0) {
    return emptyResult();
  }

  // 2. Query Kd-tree for all observed triangles and filter by moment & scale bounds
  const candidates: CandidateTriangleMatch[] = [];

  for (const obsTri of obsTriangles) {
    const matches = queryCatalogAsterisms(obsTri.r1, obsTri.r2, config.featureTolerance);
    for (const catTri of matches) {
      if (Math.abs(obsTri.momentOfInertia - catTri.momentOfInertia) > config.momentTolerance) {
        continue;
      }
      if (catTri.angularSpanDeg <= 0) continue;

      const impliedScale = obsTri.sides[2] / catTri.angularSpanDeg;
      if (
        impliedScale < config.minScalePxPerDeg ||
        impliedScale > config.maxScalePxPerDeg
      ) {
        continue;
      }

      const featureDist = Math.hypot(obsTri.r1 - catTri.r1, obsTri.r2 - catTri.r2);
      candidates.push({ obsTri, catTri, impliedScale, featureDist });
    }
  }

  if (candidates.length === 0) {
    return emptyResult();
  }

  // Sort candidates by closest feature distance so best hypotheses are tested first
  candidates.sort((a, b) => a.featureDist - b.featureDist);

  // Limit seed evaluations for bounded worst-case mobile latency
  const maxSeeds = Math.min(candidates.length, 60);

  let bestHypothesis: PlateMatchHypothesis | null = null;
  let bestScore = -1;

  for (let sIdx = 0; sIdx < maxSeeds; sIdx++) {
    const seed = candidates[sIdx];
    const s0 = seed.impliedScale;
    const minScale = s0 * (1 - config.scaleToleranceRatio);
    const maxScale = s0 * (1 + config.scaleToleranceRatio);

    // 3. Accumulate scale-consistent votes for (obsStarId -> hip)
    const voteCounts = new Map<string, { obsId: number; hip: number; votes: number }>();
    let scaleConsistentTriCount = 0;

    for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
      const cand = candidates[cIdx];
      if (cand.impliedScale < minScale || cand.impliedScale > maxScale) {
        continue;
      }
      scaleConsistentTriCount++;
      for (let v = 0; v < 3; v++) {
        const obsId = cand.obsTri.starIds[v];
        const hip = cand.catTri.starIds[v];
        const key = `${obsId}:${hip}`;
        const existing = voteCounts.get(key);
        if (existing) {
          existing.votes += 1;
        } else {
          voteCounts.set(key, { obsId, hip, votes: 1 });
        }
      }
    }

    // Sort voted pairs by vote count descending
    const sortedVotes = Array.from(voteCounts.values()).sort((a, b) => b.votes - a.votes);

    // 4. Test seed vertex permutations (handles near-isosceles symmetry)
    const perms = getVertexPermutations(seed.obsTri);

    for (const perm of perms) {
      const seedPairs: Array<{ obs: StarPoint; cat: CatalogStarRecord; votes: number }> = [];
      let validSeed = true;

      for (let v = 0; v < 3; v++) {
        const obs = starById.get(seed.obsTri.starIds[v]);
        const hip = seed.catTri.starIds[perm[v]];
        const cat = getCatalogStarByHip(hip);
        if (!obs || !cat) {
          validSeed = false;
          break;
        }
        const key = `${obs.id}:${hip}`;
        const votes = voteCounts.get(key)?.votes ?? 1;
        seedPairs.push({ obs, cat, votes });
      }

      if (!validSeed) continue;

      // Verify pairwise angular consistency among the 3 seed stars
      let seedConsistent = true;
      for (let i = 0; i < 3 && seedConsistent; i++) {
        for (let j = i + 1; j < 3; j++) {
          const pxDist = euclideanDistance(seedPairs[i].obs, seedPairs[j].obs);
          const obsAngle = pxDist / s0;
          const catAngle = angularSeparationDeg(
            seedPairs[i].cat.unitVector,
            seedPairs[j].cat.unitVector
          );
          if (Math.abs(obsAngle - catAngle) > config.angularErrorThresholdDeg) {
            seedConsistent = false;
            break;
          }
        }
      }

      if (!seedConsistent) continue;

      // Determine handedness/chirality parity between 2D image plane and 3D celestial sphere
      const seedArea2D = signedArea2D(seedPairs[0].obs, seedPairs[1].obs, seedPairs[2].obs);
      const seedDet3D = det3D(
        seedPairs[0].cat.unitVector,
        seedPairs[1].cat.unitVector,
        seedPairs[2].cat.unitVector
      );
      const seedParity = Math.sign(seedArea2D) * Math.sign(seedDet3D);
      if (seedParity === 0) continue;

      // Expand consensus set using RANSAC pairwise verification + chirality consistency
      const inliers = [...seedPairs];
      const usedObsIds = new Set<number>(inliers.map((p) => p.obs.id));
      const usedHips = new Set<number>(inliers.map((p) => p.cat.hip));

      for (const votePair of sortedVotes) {
        if (usedObsIds.has(votePair.obsId) || usedHips.has(votePair.hip)) {
          continue;
        }
        const obs = starById.get(votePair.obsId);
        const cat = getCatalogStarByHip(votePair.hip);
        if (!obs || !cat) continue;

        // Chirality check against seed baseline (seed0, seed1)
        const areaK = signedArea2D(seedPairs[0].obs, seedPairs[1].obs, obs);
        const detK = det3D(
          seedPairs[0].cat.unitVector,
          seedPairs[1].cat.unitVector,
          cat.unitVector
        );
        const parityK = Math.sign(areaK) * Math.sign(detK);
        if (parityK !== 0 && parityK !== seedParity) {
          continue;
        }

        let consistentWithAll = true;
        for (const existing of inliers) {
          const pxDist = euclideanDistance(obs, existing.obs);
          const obsAngle = pxDist / s0;
          const catAngle = angularSeparationDeg(cat.unitVector, existing.cat.unitVector);
          const maxErr = Math.min(config.angularErrorThresholdDeg, Math.max(0.18, catAngle * 0.06));
          if (Math.abs(obsAngle - catAngle) > maxErr) {
            consistentWithAll = false;
            break;
          }
        }

        if (consistentWithAll) {
          inliers.push({ obs, cat, votes: votePair.votes });
          usedObsIds.add(obs.id);
          usedHips.add(cat.hip);
        }
      }

      if (inliers.length < config.minInlierStars) continue;

      // Refine plate scale across all inlier pairs
      const pairScales: number[] = [];
      for (let i = 0; i < inliers.length; i++) {
        for (let j = i + 1; j < inliers.length; j++) {
          const pxDist = euclideanDistance(inliers[i].obs, inliers[j].obs);
          const catAngle = angularSeparationDeg(
            inliers[i].cat.unitVector,
            inliers[j].cat.unitVector
          );
          if (catAngle > 0.5) {
            pairScales.push(pxDist / catAngle);
          }
        }
      }

      pairScales.sort((a, b) => a - b);
      const refinedScale =
        pairScales.length > 0 ? pairScales[Math.floor(pairScales.length / 2)] : s0;

      // Compute pairwise angular RMSE with refined scale
      let sumSqErr = 0;
      let pairCount = 0;
      const perStarErrorSum = new Array<number>(inliers.length).fill(0);
      const perStarErrorCount = new Array<number>(inliers.length).fill(0);

      for (let i = 0; i < inliers.length; i++) {
        for (let j = i + 1; j < inliers.length; j++) {
          const pxDist = euclideanDistance(inliers[i].obs, inliers[j].obs);
          const obsAngle = pxDist / refinedScale;
          const catAngle = angularSeparationDeg(
            inliers[i].cat.unitVector,
            inliers[j].cat.unitVector
          );
          const err = Math.abs(obsAngle - catAngle);
          sumSqErr += err * err;
          pairCount++;
          perStarErrorSum[i] += err;
          perStarErrorSum[j] += err;
          perStarErrorCount[i]++;
          perStarErrorCount[j]++;
        }
      }

      const rmse = pairCount > 0 ? Math.sqrt(sumSqErr / pairCount) : 0;
      if (rmse > config.angularErrorThresholdDeg) continue;

      // Score hypothesis: strongly reward inlier count, penalize RMSE
      const score = inliers.length * 100 - rmse * 25 + Math.min(scaleConsistentTriCount, 20);

      if (score > bestScore) {
        bestScore = score;
        const correspondences: StarCorrespondence[] = inliers.map((p, idx) => ({
          obsStarId: p.obs.id,
          hip: p.cat.hip,
          name: p.cat.name,
          obsX: p.obs.x,
          obsY: p.obs.y,
          raDeg: p.cat.raDeg,
          decDeg: p.cat.decDeg,
          unitVector: p.cat.unitVector,
          votes: p.votes,
          angularErrorDeg:
            perStarErrorCount[idx] > 0
              ? Number((perStarErrorSum[idx] / perStarErrorCount[idx]).toFixed(4))
              : 0,
        }));

        const inlierRatio = Math.min(1, inliers.length / Math.min(observedStars.length, 8));
        const errorFactor = Math.max(0, 1 - rmse / config.angularErrorThresholdDeg);
        const confidence = Number((0.65 * inlierRatio + 0.35 * errorFactor).toFixed(3));

        bestHypothesis = {
          matched: true,
          confidence,
          inlierCount: inliers.length,
          totalObservedStars: observedStars.length,
          impliedScalePxPerDeg: Number(refinedScale.toFixed(3)),
          angularRmseDeg: Number(rmse.toFixed(4)),
          correspondences,
          matchedTriangleCount: scaleConsistentTriCount,
          executionTimeMs: 0,
        };
      }
    }

    // Early-exit once a strong consensus solution has been confirmed
    if (bestHypothesis && bestHypothesis.inlierCount >= 6 && bestHypothesis.angularRmseDeg < 0.2 && sIdx >= 8) {
      break;
    }
  }

  if (!bestHypothesis) {
    return emptyResult();
  }

  bestHypothesis.executionTimeMs = Number((performance.now() - t0).toFixed(3));
  return bestHypothesis;
}
