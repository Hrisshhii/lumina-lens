# Step 2: AR Deep-Sky Object Projection & Markers

## Objective
Project the 26-object Messier & NGC Deep-Sky Object catalog (`dsoCatalog.ts`) onto the live AR sky canvas (`ARSkyCanvas.tsx`) with distinct astronomical chart symbols for galaxies, nebulae, and clusters, plus tap-to-inspect detail cards in `CameraViewfinder.tsx`.

---

## 1. Visual Symbology (Standard Sky-Chart Convention)

| Object Type | AR Symbol | Standard Color | Night Vision Color |
|:---|:---|:---|:---|
| **Galaxy** | Tilted dashed oval | `#c084fc` (Soft violet) | `#f87171` (Crimson) |
| **Emission / Planetary Nebula / SNR** | Rounded square outline | `#2dd4bf` (Teal) | `#ef4444` (Deep red) |
| **Globular / Open Cluster** | Dashed circle ring | `#60a5fa` (Sky blue) | `#fca5a5` (Soft red) |

Every marker has a minimum $34 \times 34\text{ px}$ touch target invoking `onSelectDso(dsoId)`.

---

## 2. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **DSO Projection Accuracy** | M42 appears inside Orion frame; M31 inside Andromeda frame | Exact celestial alignment with stars |
| **Viewport Bounds** | $100\%$ of returned `ArDsoMarker` positions in `[0, viewWidth] x [0, viewHeight]` | Zero off-screen artifacts |
| **Backward Compatibility** | Existing `ArSceneFrame` tests still pass | Safe non-breaking extension |
| **TypeScript Build** | `npx tsc --noEmit` passes with 0 errors | Clean cross-platform build |
