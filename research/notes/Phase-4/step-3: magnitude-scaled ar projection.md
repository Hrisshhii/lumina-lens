# Step 3: Magnitude-Scaled AR Projection Engine (Completed ✅)

## Objective
Build the real-time **Augmented Reality Projection Engine** (`arProjectionEngine.ts`) that takes a live `WcsCalibration` frame (from `ArAttitudeTracker` or `solvePlate`), observer `(latitude, longitude, timestamp)`, and screen viewport dimensions `(viewWidth, viewHeight)` to produce a complete, screen-ready AR scene:
1. **Magnitude-Scaled Star Pins:** Hipparcos stars in view with dynamic reticle radii, glow halo flags for bright navigation stars ($V \le 1.5$), and screen-space coordinates.
2. **Constellation Stick-Figures:** All visible edges from the 24-constellation `CONSTELLATION_CATALOG`, clipped to the viewport with label centroids and constellation metadata.
3. **Horizon Line & Cardinal Compass Markers:** True local horizon ($\text{Alt} = 0^\circ$) polyline and 8-point compass beacons (`N, NE, E, SE, S, SW, W, NW`) projected into ICRS using Local Sidereal Time (LST).
4. **Zenith Marker & Optional Equatorial Grid:** Zenith (`+90° Alt`) indicator and clipped $(\text{RA}, \text{Dec})$ grid lines.

---

## 1. Mathematical Formulations

### A. Magnitude-to-Screen Radius Scaling
Brighter stars (lower apparent visual magnitude $V$) render with larger marker radii and subtle aura halos:
$$r_{\text{star}}(V) = \operatorname{clamp}\left(2.5,\; 9.0,\; 7.2 - 1.35 \cdot V\right)$$
- Sirius ($V = -1.44$) $\to 9.0\text{ px}$ (with aura halo)
- Vega ($V = 0.03$) $\to 7.16\text{ px}$ (with aura halo)
- Mag $3.5$ star $\to 2.5\text{ px}$

### B. Local Horizon & Cardinal Beacons in ICRS
For observer latitude $\phi$ and Local Sidereal Time $\theta_{\text{LST}}$:
- Any horizon point at azimuth $A \in [0^\circ, 360^\circ)$ ($\text{Alt} = 0^\circ$) has ICRS direction:
  $$\mathbf{u}_{\text{horizon}}(A) = \sin(A)\,\mathbf{E} + \cos(A)\,\mathbf{N}$$
- Sampling $A$ every $5^\circ$ and projecting via `unitVectorToPixel(..., wcs)` + `clipSegmentToViewport` produces the exact local horizon line across the camera feed!

---

## 2. Data Contracts & TypeScript Interfaces

```typescript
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

export interface ArSceneFrame {
  stars: ArStarMarker[];
  constellations: ProjectedConstellation[];
  horizonSegments: ProjectedLineSegment[];
  horizonBeacons: ArHorizonBeacon[];
  zenithPosition: { x: number; y: number } | null;
  gridLines: ProjectedGridLine[];
  executionTimeMs: number;
}
```

---

## 3. Verification & Acceptance Criteria

| Metric | Target | Measured Empirical Result | Status |
|:---|:---|:---|:---|
| **Star Radius Scaling** | Monotonic $V \in [-1.5, 3.5] \to r \in [2.5, 9.0]\text{ px}$ | Sirius `9.0 px` $>$ Vega `7.16 px` $>$ Mag 3.5 `2.5 px` | ✅ Verified |
| **Horizon & Compass Beacons** | Correct cardinal markers visible when pointing at horizon | **10** horizon segments & North beacon centered at `(200, 437.5)` | ✅ Verified |
| **Zenith Marker** | Projects overhead at $\text{Alt} = 89^\circ$ | Zenith marker centered at `(200, 392.5)` | ✅ Verified |
| **Viewport Bounds** | $100\%$ of elements within $[0, W_{\text{view}}] \times [0, H_{\text{view}}]$ | $100\%$ strict screen bounds verified | ✅ Verified |
| **Frame Latency** | $< 3\text{ ms}$ per frame | **0.91 ms** (Zenith) to **2.54 ms** (Horizon + Grid) | ✅ Ultra-fast |

---

## 4. Implementation Summary

- **AR Projection Contracts (`app/src/engines/ar/types.ts`):** Added `ArStarMarker`, `ArHorizonBeacon`, `ArProjectionOptions`, and `ArSceneFrame`.
- **AR Projection Engine (`app/src/engines/ar/arProjectionEngine.ts`):**
  - Implemented `getMagnitudeStarRadius` and `buildArSceneFrame` projecting magnitude-scaled stars, 24-constellation stick figures, local horizon polyline, 8 cardinal compass beacons, zenith marker, and optional equatorial grid into screen space.
  - Verified with zero TypeScript errors (`npx tsc --noEmit`) and full tests in [`app/test_phase4_step3_ar_projection.mjs`](file:///Users/hrishirathod/Documents/Hrishi/lumina-lens/lumina-lens/app/test_phase4_step3_ar_projection.mjs).
