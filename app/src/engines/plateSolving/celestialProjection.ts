/**
 * Lumina Lens — Dynamic Celestial Grid & Constellation Projection (Phase 3 Step 5)
 *
 * Projects equatorial (RA, Dec) coordinate grids, constellation stick-figures,
 * and in-frame Hipparcos catalog stars onto the calibrated camera pixel plane
 * with Cohen-Sutherland viewport clipping.
 */

import type {
  CelestialProjectionOptions,
  CelestialProjectionResult,
  ProjectedCatalogStar,
  ProjectedConstellation,
  ProjectedGridLine,
  ProjectedLineSegment,
  WcsCalibration,
} from "./types";
import { CATALOG_STARS, getCatalogStarByHip } from "./catalogAsterisms.ts";
import { celestialToPixel, raDecToUnitVector, unitVectorToPixel } from "./attitudeSolver.ts";

/**
 * Constellation stick-figure definitions using Hipparcos star ID pairs.
 */
export const CONSTELLATION_STICK_FIGURES: Array<{
  name: string;
  edges: Array<[number, number]>;
}> = [
  {
    name: "Orion",
    edges: [
      [27989, 26727], // Betelgeuse - Bellatrix
      [27989, 26311], // Betelgeuse - Alnitak
      [26727, 25930], // Bellatrix - Mintaka
      [25930, 25336], // Mintaka - Alnilam
      [25336, 26311], // Alnilam - Alnitak
      [25930, 24436], // Mintaka - Rigel
      [26311, 27366], // Alnitak - Saiph
      [24436, 27366], // Rigel - Saiph
    ],
  },
  {
    name: "Ursa Major",
    edges: [
      [54061, 53910], // Dubhe - Merak
      [53910, 58001], // Merak - Phecda
      [58001, 59774], // Phecda - Megrez
      [59774, 54061], // Megrez - Dubhe (bowl)
      [59774, 62956], // Megrez - Alioth
      [62956, 65378], // Alioth - Mizar
      [65378, 67301], // Mizar - Alkaid (handle)
    ],
  },
  {
    name: "Cassiopeia",
    edges: [
      [746, 3179],   // Caph - Schedar
      [3179, 4427],  // Schedar - Gamma Cas
      [4427, 6686],  // Gamma Cas - Ruchbah
      [6686, 8886],  // Ruchbah - Segin
    ],
  },
  {
    name: "Summer Triangle",
    edges: [
      [91262, 100453], // Vega - Deneb
      [100453, 97649], // Deneb - Altair
      [97649, 91262],  // Altair - Vega
    ],
  },
  {
    name: "Cygnus",
    edges: [
      [100453, 100453], // Deneb anchor
      [100453, 102098],
      [95947, 102488],
      [97165, 104732],
    ].filter(([a, b]) => a !== b),
  },
  {
    name: "Leo",
    edges: [
      [49669, 50583], // Regulus - Algieba
      [50583, 50335], // Algieba - Zosma
      [50335, 54872], // Zosma - Chertan
      [54872, 57632], // Chertan - Denebola
      [50335, 57632], // Zosma - Denebola
      [49669, 54872], // Regulus - Chertan
    ],
  },
  {
    name: "Scorpius",
    edges: [
      [80112, 78820], // Graffias - Dschubba
      [78820, 80763], // Dschubba - Antares
      [80763, 82514], // Antares - Wei
      [82514, 84143], // Wei - Sargas
      [84143, 86228], // Sargas - Shaula
    ],
  },
  {
    name: "Crux",
    edges: [
      [60718, 61084], // Acrux - Gacrux (vertical)
      [62434, 59747], // Mimosa - Imai (crossbar)
    ],
  },
  {
    name: "Gemini",
    edges: [
      [37279, 37826], // Castor - Pollux
      [37279, 31681], // Castor - Alhena
      [37826, 35550], // Pollux - Wasat
    ],
  },
];

// Cohen-Sutherland outcode constants
const INSIDE = 0;
const LEFT = 1;
const RIGHT = 2;
const BOTTOM = 4;
const TOP = 8;

function computeOutCode(x: number, y: number, w: number, h: number): number {
  let code = INSIDE;
  if (x < 0) code |= LEFT;
  else if (x > w) code |= RIGHT;
  if (y < 0) code |= TOP;
  else if (y > h) code |= BOTTOM;
  return code;
}

/**
 * Clips a 2D line segment to [0, width] x [0, height] using Cohen-Sutherland.
 */
export function clipSegmentToViewport(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  height: number
): ProjectedLineSegment | null {
  let outcode1 = computeOutCode(x1, y1, width, height);
  let outcode2 = computeOutCode(x2, y2, width, height);

  let ax = x1;
  let ay = y1;
  let bx = x2;
  let by = y2;

  while (true) {
    if ((outcode1 | outcode2) === 0) {
      return { x1: ax, y1: ay, x2: bx, y2: by };
    }
    if ((outcode1 & outcode2) !== 0) {
      return null;
    }

    const outcodeOut = outcode1 !== 0 ? outcode1 : outcode2;
    let x = 0;
    let y = 0;

    if (outcodeOut & BOTTOM) {
      x = ax + ((bx - ax) * (height - ay)) / (by - ay || 1e-9);
      y = height;
    } else if (outcodeOut & TOP) {
      x = ax + ((bx - ax) * (0 - ay)) / (by - ay || 1e-9);
      y = 0;
    } else if (outcodeOut & RIGHT) {
      y = ay + ((by - ay) * (width - ax)) / (bx - ax || 1e-9);
      x = width;
    } else if (outcodeOut & LEFT) {
      y = ay + ((by - ay) * (0 - ax)) / (bx - ax || 1e-9);
      x = 0;
    }

    if (outcodeOut === outcode1) {
      ax = x;
      ay = y;
      outcode1 = computeOutCode(ax, ay, width, height);
    } else {
      bx = x;
      by = y;
      outcode2 = computeOutCode(bx, by, width, height);
    }
  }
}

/**
 * Projects a celestial polyline (RA/Dec points) onto the sensor plane,
 * guarding against backward-hemisphere wrap and clipping to the viewport.
 */
function projectAndClipCurve(
  points: Array<{ raDeg: number; decDeg: number }>,
  wcs: WcsCalibration
): ProjectedLineSegment[] {
  const segments: ProjectedLineSegment[] = [];
  const R = wcs.rotationMatrix;

  let prevPt: { x: number; y: number } | null = null;

  for (const pt of points) {
    const u = raDecToUnitVector(pt.raDeg, pt.decDeg);
    const bz = R[2][0] * u[0] + R[2][1] * u[1] + R[2][2] * u[2];

    if (bz <= 0.1) {
      prevPt = null;
      continue;
    }

    const currPt = unitVectorToPixel(u, wcs);
    if (!currPt) {
      prevPt = null;
      continue;
    }

    if (prevPt) {
      const clipped = clipSegmentToViewport(
        prevPt.x,
        prevPt.y,
        currPt.x,
        currPt.y,
        wcs.frameWidth,
        wcs.frameHeight
      );
      if (clipped) {
        segments.push(clipped);
      }
    }

    prevPt = currPt;
  }

  return segments;
}

function formatRaLabel(raDeg: number): string {
  const totalMinutes = Math.round((raDeg / 15) * 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours}h` : `${hours}h${mins}m`;
}

/**
 * Projects in-frame Hipparcos catalog stars, equatorial RA/Dec grid lines,
 * and constellation stick-figures onto the calibrated camera viewport.
 */
export function projectCelestialOverlay(
  wcs: WcsCalibration,
  options: CelestialProjectionOptions = {}
): CelestialProjectionResult {
  const t0 = performance.now();

  if (!wcs.solved) {
    return {
      catalogStars: [],
      gridLines: [],
      constellations: [],
      executionTimeMs: performance.now() - t0,
    };
  }

  const includeGrid = options.includeGrid ?? true;
  const includeConstellations = options.includeConstellations ?? true;
  const defaultStep = wcs.fovXDeg >= 35 ? 15 : 10;
  const raStepDeg = options.raStepDeg ?? defaultStep;
  const decStepDeg = options.decStepDeg ?? defaultStep;

  // 1. Project all visible catalog stars inside [0, frameWidth] x [0, frameHeight]
  const catalogStars: ProjectedCatalogStar[] = [];
  for (const star of CATALOG_STARS) {
    const pt = unitVectorToPixel(star.unitVector, wcs);
    if (!pt) continue;
    if (pt.x >= 0 && pt.x <= wcs.frameWidth && pt.y >= 0 && pt.y <= wcs.frameHeight) {
      catalogStars.push({
        hip: star.hip,
        name: star.name,
        mag: star.mag,
        raDeg: star.raDeg,
        decDeg: star.decDeg,
        x: Number(pt.x.toFixed(2)),
        y: Number(pt.y.toFixed(2)),
      });
    }
  }

  // 2. Project Equatorial (RA, Dec) Grid
  const gridLines: ProjectedGridLine[] = [];
  if (includeGrid) {
    // RA Meridians (constant RA, Dec from -80 to +80)
    for (let ra = 0; ra < 360; ra += raStepDeg) {
      const curvePts: Array<{ raDeg: number; decDeg: number }> = [];
      for (let dec = -80; dec <= 80; dec += 4) {
        curvePts.push({ raDeg: ra, decDeg: dec });
      }
      const segments = projectAndClipCurve(curvePts, wcs);
      if (segments.length > 0) {
        gridLines.push({
          type: "ra",
          valueDeg: ra,
          label: formatRaLabel(ra),
          segments,
        });
      }
    }

    // Dec Parallels (constant Dec, RA from 0 to 360)
    for (let dec = -75; dec <= 75; dec += decStepDeg) {
      const curvePts: Array<{ raDeg: number; decDeg: number }> = [];
      for (let ra = 0; ra <= 360; ra += 4) {
        curvePts.push({ raDeg: ra % 360, decDeg: dec });
      }
      const segments = projectAndClipCurve(curvePts, wcs);
      if (segments.length > 0) {
        gridLines.push({
          type: "dec",
          valueDeg: dec,
          label: `${dec >= 0 ? "+" : ""}${dec}°`,
          segments,
        });
      }
    }
  }

  // 3. Project Constellation Stick-Figures
  const constellations: ProjectedConstellation[] = [];
  if (includeConstellations) {
    for (const fig of CONSTELLATION_STICK_FIGURES) {
      const segments: ProjectedLineSegment[] = [];
      let sumX = 0;
      let sumY = 0;
      let ptCount = 0;

      for (const [hipA, hipB] of fig.edges) {
        const starA = getCatalogStarByHip(hipA);
        const starB = getCatalogStarByHip(hipB);
        if (!starA || !starB) continue;

        const ptA = celestialToPixel(starA.raDeg, starA.decDeg, wcs);
        const ptB = celestialToPixel(starB.raDeg, starB.decDeg, wcs);
        if (!ptA || !ptB) continue;

        const clipped = clipSegmentToViewport(
          ptA.x,
          ptA.y,
          ptB.x,
          ptB.y,
          wcs.frameWidth,
          wcs.frameHeight
        );
        if (clipped) {
          segments.push(clipped);
          sumX += (clipped.x1 + clipped.x2) / 2;
          sumY += (clipped.y1 + clipped.y2) / 2;
          ptCount++;
        }
      }

      if (segments.length > 0) {
        constellations.push({
          name: fig.name,
          segments,
          labelPosition:
            ptCount > 0
              ? { x: Number((sumX / ptCount).toFixed(1)), y: Number((sumY / ptCount).toFixed(1)) }
              : null,
        });
      }
    }
  }

  return {
    catalogStars,
    gridLines,
    constellations,
    executionTimeMs: Number((performance.now() - t0).toFixed(3)),
  };
}
