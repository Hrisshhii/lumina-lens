# Phase 4 — Augmented Reality & Constellations

## Objective
Transform Lumina Lens's calibrated WCS plate-solving engine (Phase 3) and hardware sensor engine (Phase 1) into a **smooth, interactive 60 FPS Augmented Reality sky canvas** directly over the live camera viewfinder.

The primary goal of Phase 4 is:
> **Fuse hardware orientation sensors with optical plate-solving locks to continuously project constellation stick-figures, magnitude-scaled star reticles, horizon compass markers, and tappable celestial object pins onto the live camera feed.**

---

## Phase 4 Step Breakdown

1. [x] **Step 1: Sensor-Fused AR Attitude Tracking (`arAttitudeTracker.ts`) (Completed ✅):**  
   Combine live device orientation (`Alt`, `Az`, `Roll`) and Local Sidereal Time (LST) with optical WCS plate-solving locks (`WcsCalibration`) using complementary quaternion SLERP fusion to eliminate compass drift while maintaining smooth 60 FPS tracking.
2. [x] **Step 2: Expanded Constellation Stick-Figure & Metadata Catalog (`constellationCatalog.ts`) (Completed ✅):**  
   Provide an expanded multi-hemisphere IAU constellation catalog with stick-figure edge graphs, abbreviations, and astrophysical/cultural metadata.
3. [x] **Step 3: Magnitude-Scaled AR Projection Engine (`arProjectionEngine.ts`) (Completed ✅):**  
   Project visible catalog stars (sized by $V$ magnitude), constellation stick-figures, horizon cardinal markers (`N, E, S, W`), and celestial grids into clipped viewport space.
4. [x] **Step 4: Interactive AR Sky Canvas & Tap-to-Inspect (`ARSkyCanvas.tsx`) (Completed ✅):**  
   Render magnitude-scaled star pins, glowing navigation halos, constellation labels, and touch targets that open `StarDetailModal` directly from the live camera view.
5. [x] **Step 5: Live Viewfinder Integration & Phase 4 Verification (`CameraViewfinder.tsx`) (Completed ✅):**  
   Wire the AR Sky Canvas into `CameraViewfinder.tsx` with AR layer toggles, Astro Red Night Vision support, and end-to-end verification tests.

---

## Phase 4 AR Architecture

```text
  Sensor Engine (Alt, Az, GPS)      Plate Solver (WcsCalibration)
               │                                 │
               └──────────────┬──────────────────┘
                              ▼
       Step 1: Sensor-Fused AR Attitude Tracker (SLERP)
             (arAttitudeTracker.ts -> Live WcsCalibration)
                              │
                              ▼
       Step 2 & 3: AR Projection Engine & Constellation Catalog
        • Visible Hipparcos stars (magnitude-scaled)
        • Expanded IAU constellation stick-figures
        • Horizon cardinal compass markers & celestial grid
                              │
                              ▼
       Step 4 & 5: Interactive ARSkyCanvas (CameraViewfinder.tsx)
        • 60 FPS overlay with Astro Red Night Vision
        • Tap any star in camera view -> StarDetailModal
```

---

## Phase 4 Success Conditions

1. **Continuous Live AR Tracking:** Smooth camera-space projection at 60 FPS driven by sensor fusion + optional optical WCS calibration lock.
2. **Seamless Drift Correction:** When a plate solve succeeds, sensor bias is calibrated via quaternion offset (`q_bias`) and smoothly blended via SLERP.
3. **Interactive Star Inspection:** Tapping any star in the live AR viewfinder opens its `StarDetailModal` astrophysical profile.
4. **Night-Vision Compliance:** All AR graphics support Astro Red Night Vision mode (`> 620 nm`).
