# Step 6: Plate Solving Debug Visualizer & Real-Time Performance Benchmarking

## Objective
Unify Steps 1–5 of the Plate Solving Engine into a single end-to-end `solvePlate()` pipeline, build an interactive **PlateSolveOverlay** component (`PlateSolveOverlay.tsx`) for rendering constellation stick-figures, equatorial $(\text{RA}, \text{Dec})$ grid lines, and identified Hipparcos star badges over the camera viewfinder, and integrate live Lost-in-Space solving directly into `CameraViewfinder.tsx` with end-to-end performance benchmarking.

---

## 1. Context & Architecture

Through **Phase 3 Steps 1–5**, we constructed every mathematical stage of the Lost-in-Space plate solver:
1. **Step 1:** Scale- and rotation-invariant triangle descriptors (`triangleInvariants.ts`, `asterismGenerator.ts`).
2. **Step 2:** Precomputed 2,080 Hipparcos reference asterisms indexed in a 2D Kd-tree (`spatialIndex.ts`, `catalogAsterisms.ts`).
3. **Step 3:** Scale-consistent voting, 2D-to-3D chirality parity, and pairwise angular RANSAC (`asterismMatcher.ts`).
4. **Step 4:** Davenport q-method 3D attitude quaternion + golden-section focal refinement + bidirectional WCS (`attitudeSolver.ts`).
5. **Step 5:** Cohen-Sutherland clipped equatorial grid, constellation stick-figures, and in-frame catalog stars (`celestialProjection.ts`).

**Step 6** brings these together into a production-ready UI & pipeline:
- **`plateSolver.ts` (`solvePlate`):** Single-call orchestrator taking `StarPoint[]` (from Phase 2 `StarCentroid[]`) + `(frameWidth, frameHeight)` and returning `PlateSolveResult` (`hypothesis`, `wcs`, `projection`, `totalTimeMs`).
- **`PlateSolveOverlay.tsx`:** Renders:
  - Clipped equatorial $(\text{RA}, \text{Dec})$ grid lines (using `react-native-svg` or cross-platform View/Line primitives — using `react-native-svg` `<Svg>`, `<Line>`, `<Circle>`, `<Text>` or `View` transforms; let's check what `SkyDomeView.tsx` uses so we match the project's exact UI stack!).
  - Constellation stick-figure segments + constellation title labels.
  - Matched star name badges (`Betelgeuse`, `Rigel`, `Vega`, etc.) and catalog star markers.
  - Full **Astro Red Night Vision** palette compliance (`> 620 nm` crimson).
- **`CameraViewfinder.tsx` Integration:**
  - `🧭 Solve Plate (Phase 3)` action button after Step 5 centroid extraction.
  - Live Plate Solve Diagnostics Card showing boresight $(\text{RA}, \text{Dec})$, Roll, FOV, matched star count, reprojection RMSE, and solve latency.
  - Toggle button to show/hide the AR Plate Solve overlay.

---

## 2. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **End-to-End Solve Latency** | $< 50\text{ ms}$ (Vision centroids $\to$ WCS + Projection) | Well below $500\text{ ms}$ Phase 3 budget |
| **Orion / Summer Triangle / Cassiopeia** | $100\%$ end-to-end solve from Phase 2 synthetic frames | Proves seamless Phase 2 $\to$ Phase 3 bridge |
| **TypeScript & UI Integration** | `npx tsc --noEmit` with 0 errors | Clean cross-platform React Native & Web build |
