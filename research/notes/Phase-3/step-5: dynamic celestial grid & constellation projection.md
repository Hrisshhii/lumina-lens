# Step 5: Dynamic Celestial Grid & Constellation Projection

## Objective
Project astronomical overlays onto the calibrated camera sensor plane using the World Coordinate System (WCS) solution from Step 4. Generate clipped equatorial $(\text{RA}, \text{Dec})$ coordinate grid polylines, constellation stick-figure segments, and in-frame Hipparcos catalog star markers ready for rendering in Step 6 and Phase 4.

---

## 1. Context & Motivation

With **Step 4** (`attitudeSolver.ts`), we obtained a calibrated `WcsCalibration` capable of mapping any celestial coordinate $(\alpha, \delta)$ to sensor pixel $(x, y)$ in sub-microsecond time via `celestialToPixel`.

Before rendering overlays on the live viewfinder (Step 6) or building the full AR canvas (Phase 4), we need a pure, headless **Celestial Projection Engine** (`celestialProjection.ts`) that:
1. **Projects Visible Catalog Stars:** Identifies all Hipparcos stars within the camera's Field of View and computes their exact pixel positions $(x, y)$ and frame visibility.
2. **Generates Equatorial Grid Polylines:** Samples Right Ascension meridians (e.g., every $1^\text{h}$ / $15^\circ$) and Declination parallels (e.g., every $10^\circ$ or $15^\circ$) around the boresight, clipping line segments cleanly to the $[0, W] \times [0, H]$ sensor rectangle using Cohen-Sutherland clipping.
3. **Projects Constellation Stick-Figures:** Maps iconic constellation stick-figure graphs (Orion, Ursa Major, Cassiopeia, Cygnus, Lyra, Aquila, Leo, Scorpius, Crux, Gemini, Taurus, etc.) into screen-space line segments with constellation centroids for label placement.

---

## 2. Mathematical & Geometric Design

### A. Viewport Bounds & Cohen-Sutherland Line Clipping
Because gnomonic projection diverges near $90^\circ$ from the boresight ($\mathbf{b}_z \to 0$) and wraps behind the camera hemisphere ($\mathbf{b}_z \le 0$):
1. Each grid curve or constellation edge is sampled into small angular steps (e.g., $2^\circ$ steps for grid curves) and only segments with both endpoints in the forward hemisphere ($\mathbf{b}_z > 0.05$) are projected.
2. Projected 2D segments $(p_1, p_2)$ are clipped against the viewport rectangle $[0, W] \times [0, H]$ using the **Cohen-Sutherland** 4-bit outcode clipping algorithm, preventing off-screen coordinate blow-up in SVG/Canvas renderers.

### B. Adaptive Grid Spacing
Based on the calibrated `fovXDeg`:
- Wide-field ($\text{FOV}_x \ge 35^\circ$): $\Delta\text{RA} = 15^\circ$ ($1^\text{h}$), $\Delta\text{Dec} = 15^\circ$.
- Medium-field ($\text{FOV}_x < 35^\circ$): $\Delta\text{RA} = 10^\circ$ ($40^\text{m}$), $\Delta\text{Dec} = 10^\circ$.

---

## 3. Data Contracts & TypeScript Interfaces

```typescript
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

export interface CelestialProjectionResult {
  catalogStars: ProjectedCatalogStar[];
  gridLines: ProjectedGridLine[];
  constellations: ProjectedConstellation[];
  executionTimeMs: number;
}
```

---

## 4. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **Constellation Projection** | All visible edges of Orion, Ursa Major, Cassiopeia, and Summer Triangle projected accurately | Core sky recognition visual proof |
| **Viewport Clipping** | $100\%$ of returned segments lie strictly within $[0, W] \times [0, H]$ | Prevents SVG/Canvas rendering glitches |
| **Star Alignment** | Projected catalog stars align with matched observed centroids within $< 0.5\text{ px}$ | Verifies end-to-end Step 1–5 consistency |
| **Execution Latency** | $< 5\text{ ms}$ per frame | Maintains 60 FPS mobile overlay budget |
