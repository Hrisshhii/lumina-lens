/**
 * Lumina Lens — Catalog Asterism Precomputation & Index Provider (Phase 3 Step 2)
 *
 * Provides precomputed Hipparcos reference asterisms and a lazily initialized
 * 2D Kd-tree for high-speed Lost-in-Space candidate retrieval.
 */

import type { CatalogAsterism, CatalogStarRecord, KdTreeNode, NearestMatchResult } from "./types";
import { buildKdTree, rangeSearchKdTree, nearestNeighborKdTree } from "./spatialIndex.ts";
import catalogAsterismsJson from "./catalogAsterismsData.json" with { type: "json" };
import catalogStarsJson from "./catalogStarsData.json" with { type: "json" };

/**
 * Embedded reference catalog stars (V <= 3.5) with 3D unit vectors.
 */
export const CATALOG_STARS: CatalogStarRecord[] = catalogStarsJson as CatalogStarRecord[];

/**
 * O(1) lookup map from Hipparcos ID to CatalogStarRecord.
 */
export const CATALOG_STAR_MAP: Map<number, CatalogStarRecord> = new Map(
  CATALOG_STARS.map((s) => [s.hip, s])
);

/**
 * Retrieves a catalog star record by Hipparcos ID.
 */
export function getCatalogStarByHip(hip: number): CatalogStarRecord | undefined {
  return CATALOG_STAR_MAP.get(hip);
}

/**
 * Embedded reference catalog asterisms derived from the Hipparcos catalog (V <= 3.5).
 */
export const CATALOG_ASTERISMS: CatalogAsterism[] = catalogAsterismsJson as CatalogAsterism[];

let _cachedKdTree: KdTreeNode | null = null;

/**
 * Returns the lazily initialized 2D Kd-tree for catalog asterisms.
 */
export function getCatalogKdTree(): KdTreeNode | null {
  if (!_cachedKdTree && CATALOG_ASTERISMS.length > 0) {
    _cachedKdTree = buildKdTree(CATALOG_ASTERISMS);
  }
  return _cachedKdTree;
}

/**
 * Queries catalog asterisms within tolerance `epsilon` of normalized coordinates (r1, r2).
 */
export function queryCatalogAsterisms(
  r1: number,
  r2: number,
  epsilon: number = 0.025
): CatalogAsterism[] {
  const tree = getCatalogKdTree();
  if (!tree) return [];
  return rangeSearchKdTree(tree, r1, r2, epsilon);
}

/**
 * Finds the closest matching catalog asterism to the observed descriptor (r1, r2).
 */
export function findNearestCatalogAsterism(
  r1: number,
  r2: number
): NearestMatchResult | null {
  const tree = getCatalogKdTree();
  if (!tree) return null;
  return nearestNeighborKdTree(tree, r1, r2);
}
