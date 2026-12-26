# Step 5: Live Viewfinder Integration & Phase 4 Verification

## Objective
Integrate the complete **Phase 4 Augmented Reality Engine** (`ArAttitudeTracker`, `buildArSceneFrame`, `ARSkyCanvas`) directly into `CameraViewfinder.tsx`, enabling continuous live AR sky overlays driven by device sensors, automatic optical WCS bias locking when a Phase 3 plate solve succeeds, interactive star tapping to open `StarDetailModal`, constellation info cards, and Astro Red Night Vision support.

---

## 1. Integration Architecture

```text
CameraViewfinder.tsx
 ├── useRef(ArAttitudeTracker) -> Smooth SLERP attitude updates on orientation/GPS changes
 ├── handleSolvePlate() -> When solved, calls tracker.lockWcsCalibration(wcs, sensorPose)
 ├── useMemo / useEffect -> Calls buildArSceneFrame(liveWcs, { viewWidth, viewHeight, ... })
 ├── <ARSkyCanvas /> -> Renders Stars, Constellations, Horizon Beacons, Zenith & Grid
 │    ├── onSelectStar(hipId) -> Opens StarDetailModal in App.tsx
 │    └── onSelectConstellation(record) -> Shows Constellation Info Banner
 └── AR Controls Row -> Toggle Live AR, Constellations, Grid, Horizon, & Red Mode
```

---

## 2. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **End-to-End AR Pipeline** | Sensor update + WCS lock + AR scene build $< 5\text{ ms}$ | Sustains 60 FPS live viewfinder rendering |
| **TypeScript Build** | `npx tsc --noEmit` passes with 0 errors | Clean iOS, Android & Web integration |
| **Phase 4 Full Regression** | Steps 1–5 tests all pass | Complete Phase 4 sign-off |
