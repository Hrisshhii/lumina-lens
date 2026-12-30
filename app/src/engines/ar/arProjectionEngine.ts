/**
 * Lumina Lens — Magnitude-Scaled AR Projection Engine (Phase 4 Step 3)
 *
 * Projects visible Hipparcos stars (with magnitude-scaled radii & nav-star halos),
 * 24-constellation stick-figures, local horizon polyline + 8 cardinal compass beacons,
 * zenith marker, and optional equatorial RA/Dec grid directly into screen viewport space.
 */

import type {
  ProjectedConstellation,
  ProjectedGridLine,
  ProjectedLineSegment,
  WcsCalibration,
} from "../plateSolving/types";
import { unitVectorToPixel } from "../plateSolving/attitudeSolver.ts";
import {
  clipSegmentToViewport,
  projectCelestialOverlay,
} from "../plateSolving/celestialProjection.ts";
import { mapFrameToScreen } from "../vision/overlayMath.ts";
import { computeLstDeg } from "./arAttitudeTracker.ts";
import { DSO_CATALOG } from "./dsoCatalog.ts";
import type {
  ArDsoMarker,
  ArHorizonBeacon,
  ArProjectionOptions,
  ArSceneFrame,
  ArStarMarker,
} from "./types";

const DEG_TO_RAD = Math.PI / 180;

const CARDINAL_BEACONS: Array<{ label: string; azDeg: number }> = [
  { label: "N", azDeg: 0 },
  { label: "NE", azDeg: 45 },
  { label: "E", azDeg: 90 },
  { label: "SE", azDeg: 135 },
  { label: "S", azDeg: 180 },
  { label: "SW", azDeg: 225 },
  { label: "W", azDeg: 270 },
  { label: "NW", azDeg: 315 },
];

/**
 * Computes visual star marker radius in screen pixels from apparent magnitude V.
 * Brighter stars (lower magnitude) yield larger radii in [2.5, 9.0] px.
 */
export function getMagnitudeStarRadius(mag: number): number {
  const raw = 7.2 - 1.35 * mag;
  return Number(Math.max(2.5, Math.min(9.0, raw)).toFixed(2));
}

function mapSegmentToScreen(
  seg: ProjectedLineSegment,
  wcs: WcsCalibration,
  viewWidth: number,
  viewHeight: number
): ProjectedLineSegment | null {
  const p1 = mapFrameToScreen(
    seg.x1,
    seg.y1,
    wcs.frameWidth,
    wcs.frameHeight,
    viewWidth,
    viewHeight
  );
  const p2 = mapFrameToScreen(
    seg.x2,
    seg.y2,
    wcs.frameWidth,
    wcs.frameHeight,
    viewWidth,
    viewHeight
  );
  return clipSegmentToViewport(p1.x, p1.y, p2.x, p2.y, viewWidth, viewHeight);
}

/**
 * Generates a complete screen-space AR scene frame from a calibrated WCS attitude.
 */
export function buildArSceneFrame(
  wcs: WcsCalibration,
  options: ArProjectionOptions
): ArSceneFrame {
  const t0 = performance.now();
  const {
    latitudeDeg,
    longitudeDeg,
    viewWidth,
    viewHeight,
    includeGrid = false,
    includeConstellations = true,
    includeHorizon = true,
    includeDsos = true,
    maxStarMagnitude = 3.5,
  } = options;

  if (!wcs.solved || viewWidth <= 0 || viewHeight <= 0) {
    return {
      stars: [],
      dsos: [],
      constellations: [],
      horizonSegments: [],
      horizonBeacons: [],
      zenithPosition: null,
      gridLines: [],
      executionTimeMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  // 1. Project base celestial overlay (stars, constellations, optional grid)
  const baseOverlay = projectCelestialOverlay(wcs, {
    includeGrid,
    includeConstellations,
  });

  // 2. Map & magnitude-scale visible stars to screen space
  const stars: ArStarMarker[] = [];
  for (const s of baseOverlay.catalogStars) {
    if (s.mag > maxStarMagnitude) continue;
    const screenPt = mapFrameToScreen(
      s.x,
      s.y,
      wcs.frameWidth,
      wcs.frameHeight,
      viewWidth,
      viewHeight
    );
    if (
      screenPt.x >= 0 &&
      screenPt.x <= viewWidth &&
      screenPt.y >= 0 &&
      screenPt.y <= viewHeight
    ) {
      stars.push({
        hip: s.hip,
        name: s.name,
        mag: s.mag,
        raDeg: s.raDeg,
        decDeg: s.decDeg,
        x: Number(screenPt.x.toFixed(2)),
        y: Number(screenPt.y.toFixed(2)),
        radiusPx: getMagnitudeStarRadius(s.mag),
        isBrightNavStar: s.mag <= 1.5,
      });
    }
  }

  // 3. Map constellation stick-figures to screen space
  const constellations: ProjectedConstellation[] = [];
  for (const c of baseOverlay.constellations) {
    const segs: ProjectedLineSegment[] = [];
    for (const seg of c.segments) {
      const mapped = mapSegmentToScreen(seg, wcs, viewWidth, viewHeight);
      if (mapped) segs.push(mapped);
    }
    if (segs.length > 0) {
      let labelPos: { x: number; y: number } | null = null;
      if (c.labelPosition) {
        const lp = mapFrameToScreen(
          c.labelPosition.x,
          c.labelPosition.y,
          wcs.frameWidth,
          wcs.frameHeight,
          viewWidth,
          viewHeight
        );
        if (lp.x >= 0 && lp.x <= viewWidth && lp.y >= 0 && lp.y <= viewHeight) {
          labelPos = { x: Number(lp.x.toFixed(1)), y: Number(lp.y.toFixed(1)) };
        }
      }
      constellations.push({
        name: c.name,
        segments: segs,
        labelPosition: labelPos,
      });
    }
  }

  // 4. Map equatorial grid lines to screen space (if enabled)
  const gridLines: ProjectedGridLine[] = [];
  for (const g of baseOverlay.gridLines) {
    const segs: ProjectedLineSegment[] = [];
    for (const seg of g.segments) {
      const mapped = mapSegmentToScreen(seg, wcs, viewWidth, viewHeight);
      if (mapped) segs.push(mapped);
    }
    if (segs.length > 0) {
      gridLines.push({ ...g, segments: segs });
    }
  }

  // 5. Project Local Horizon & Cardinal Compass Beacons + Zenith
  const horizonSegments: ProjectedLineSegment[] = [];
  const horizonBeacons: ArHorizonBeacon[] = [];
  let zenithPosition: { x: number; y: number } | null = null;

  if (includeHorizon) {
    const ts = options.timestampMs ?? Date.now();
    const lstRad = computeLstDeg(ts, longitudeDeg) * DEG_TO_RAD;
    const latRad = latitudeDeg * DEG_TO_RAD;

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

    // Zenith marker
    const zFramePt = unitVectorToPixel(zenith, wcs);
    if (zFramePt) {
      const zScreen = mapFrameToScreen(
        zFramePt.x,
        zFramePt.y,
        wcs.frameWidth,
        wcs.frameHeight,
        viewWidth,
        viewHeight
      );
      if (
        zScreen.x >= 0 &&
        zScreen.x <= viewWidth &&
        zScreen.y >= 0 &&
        zScreen.y <= viewHeight
      ) {
        zenithPosition = {
          x: Number(zScreen.x.toFixed(1)),
          y: Number(zScreen.y.toFixed(1)),
        };
      }
    }

    // Horizon polyline sampled every 5 degrees in Azimuth
    const R = wcs.rotationMatrix;
    let prevScreen: { x: number; y: number } | null = null;

    for (let az = 0; az <= 360; az += 5) {
      const azRad = (az % 360) * DEG_TO_RAD;
      const sinA = Math.sin(azRad);
      const cosA = Math.cos(azRad);
      const u: [number, number, number] = [
        sinA * east[0] + cosA * north[0],
        sinA * east[1] + cosA * north[1],
        sinA * east[2] + cosA * north[2],
      ];

      const bz = R[2][0] * u[0] + R[2][1] * u[1] + R[2][2] * u[2];
      if (bz <= 0.1) {
        prevScreen = null;
        continue;
      }

      const fPt = unitVectorToPixel(u, wcs);
      if (!fPt) {
        prevScreen = null;
        continue;
      }

      const sPt = mapFrameToScreen(
        fPt.x,
        fPt.y,
        wcs.frameWidth,
        wcs.frameHeight,
        viewWidth,
        viewHeight
      );

      if (prevScreen) {
        const clipped = clipSegmentToViewport(
          prevScreen.x,
          prevScreen.y,
          sPt.x,
          sPt.y,
          viewWidth,
          viewHeight
        );
        if (clipped) {
          horizonSegments.push(clipped);
        }
      }
      prevScreen = sPt;
    }

    // 8 Cardinal Compass Beacons (N, NE, E, SE, S, SW, W, NW)
    for (const beacon of CARDINAL_BEACONS) {
      const azRad = beacon.azDeg * DEG_TO_RAD;
      const sinA = Math.sin(azRad);
      const cosA = Math.cos(azRad);
      const u: [number, number, number] = [
        sinA * east[0] + cosA * north[0],
        sinA * east[1] + cosA * north[1],
        sinA * east[2] + cosA * north[2],
      ];
      const fPt = unitVectorToPixel(u, wcs);
      if (!fPt) continue;

      const sPt = mapFrameToScreen(
        fPt.x,
        fPt.y,
        wcs.frameWidth,
        wcs.frameHeight,
        viewWidth,
        viewHeight
      );
      if (
        sPt.x >= 0 &&
        sPt.x <= viewWidth &&
        sPt.y >= 0 &&
        sPt.y <= viewHeight
      ) {
        horizonBeacons.push({
          label: beacon.label,
          azimuthDeg: beacon.azDeg,
          x: Number(sPt.x.toFixed(1)),
          y: Number(sPt.y.toFixed(1)),
        });
      }
    }
  }

  // 6. Project Deep-Sky Objects (Messier & NGC)
  const dsos: ArDsoMarker[] = [];
  if (includeDsos) {
    for (const dso of DSO_CATALOG) {
      const fPt = unitVectorToPixel(dso.unitVector, wcs);
      if (!fPt) continue;
      const sPt = mapFrameToScreen(
        fPt.x,
        fPt.y,
        wcs.frameWidth,
        wcs.frameHeight,
        viewWidth,
        viewHeight
      );
      if (
        sPt.x >= 0 &&
        sPt.x <= viewWidth &&
        sPt.y >= 0 &&
        sPt.y <= viewHeight
      ) {
        dsos.push({
          id: dso.id,
          name: dso.name,
          objectType: dso.objectType,
          constellation: dso.constellation,
          mag: dso.mag,
          x: Number(sPt.x.toFixed(1)),
          y: Number(sPt.y.toFixed(1)),
        });
      }
    }
  }

  return {
    stars,
    dsos,
    constellations,
    horizonSegments,
    horizonBeacons,
    zenithPosition,
    gridLines,
    executionTimeMs: Number((performance.now() - t0).toFixed(3)),
  };
}
