# Lumina Lens Project Roadmap

This document outlines the multi-phase journey of **Lumina Lens**, from initial astronomical research to an autonomous, real-time AI celestial identification system.

---

## 🧭 Milestone Overview

| Phase | Focus Area | Status | Key Deliverable |
|:---|:---|:---|:---|
| **Phase 0** | Research & Architecture | ✅ **Completed** | Mathematical foundations, catalog research, system blueprint |
| **Phase 1** | Foundation & Sky Prediction | ✅ **Completed** | Working mobile app, live GPS, orientation HUD, Skyfield ephemeris, star profiles |
| **Phase 2** | Computer Vision & Star Detection | ✅ **Completed** | Camera frame capture, noise filtering, blob detection, centroid extraction, debug overlay |
| **Phase 3** | Plate Solving & Pattern Matching | ✅ **Completed** | Triangle asterism matching, 2D Kd-tree index, RANSAC, Davenport WCS, constellation overlay |
| **Phase 4** | Augmented Reality & Constellations | ✅ **Completed** | Live AR sky canvas, 24 constellations, SLERP sensor fusion, tap-to-inspect stars |
| **Phase 5** | Deep Sky Objects & AI Assistant | 🔄 **Current Phase** | Messier/NGC catalogs, LLM-powered astronomical conversational companion |
| **Phase 6** | Offline Mode & Astrophotography | ⏳ **Planned** | Fully on-device catalog database, long-exposure image stacking |

---

## Phase 0: Research & Architecture (Completed ✅)

- [x] Research celestial coordinate systems (Right Ascension, Declination vs. local Altitude, Azimuth).
- [x] Compare astronomical star catalogs (Hipparcos vs. Gaia vs. Tycho-2).
- [x] Evaluate Python astronomy libraries (Skyfield vs. Astropy).
- [x] Research smartphone hardware sensors (GPS, Magnetometer, Accelerometer, Gyroscope).
- [x] Research camera coordinate geometry and field of view (FOV) projections.
- [x] Survey computer vision star extraction techniques (grayscale, thresholding, blob centroids).
- [x] Study plate solving algorithms (triangle invariants, geometric hashing).
- [x] Design core system architecture and engine boundaries.

---

## Phase 1: Foundation & Sky Prediction (Completed ✅)

**Objective:** Predict which stars are visible in the night sky given user GPS coordinates and current time, display them in an interactive mobile application, and track device orientation.

- [x] **Step 1: Verify Git Repository:** Verified GitHub remote repository and clean working tree.
- [x] **Step 2: Create Mobile Application:** Initialized Expo React Native project with TypeScript.
- [x] **Step 3: Start Expo Development Server:** Configured Metro bundler and mobile runtime environment.
- [x] **Step 4: Add Web Support:** Configured `react-native-web` and `react-dom` for browser execution.
- [x] **Step 5: Astronomy Engine v1:** Implemented Skyfield ephemeris calculations with JPL `de421.bsp`.
- [x] **Step 6: Hipparcos Catalog Integration:** Integrated ~5,000 naked-eye stars ($V \le 6.0$) with vectorized altitude/azimuth computation.
- [x] **Step 7: Connect Mobile App to Visible Stars API:** Built dark night-sky theme UI, connecting `App.tsx` to `GET /sky/visible`.
- [x] **Step 8: Star Identity & Metadata Layer:** Implemented `GET /stars/{hip_id}`, `StarService` metadata enrichment, and the interactive `StarDetailModal` component.
- [x] **Step 9: Sensor Engine:** Built `location.ts` (live GPS permissions & coordinates via `expo-location`) and `orientation.ts` (real-time heading & elevation HUD via `expo-sensors`).
- [x] **Step 10: Debug Sky Visualization:** Built 2D celestial dome / radar plot (`SkyDomeView.tsx`) with polar Alt/Az projection, magnitude filtering, and orientation reticle.
- [x] **Step 11: Astronomical Prediction Verification:** Multi-observer verification test runner (`verify_astronomy.py`) validating polar alignment, horizon filtering, hemispheric divergence, and Hipparcos metadata.

---

## Phase 2: Computer Vision & Star Detection (Completed ✅)

**Objective:** Capture live camera frames, eliminate background noise, and accurately extract sub-pixel $(x, y)$ coordinates of visible stars.

- [x] **Step 1: Camera Access & Live Viewfinder:** Mobile camera integration with high-frame-rate streaming, low-light configuration, dark vision mode, and cross-platform web support (`expo-camera`).
- [x] **Step 2: Night-Sky Frame Acquisition & Resolution Configuration:** Manage aspect ratios, frame buffers, synced orientation/GPS metadata, and synthetic asterism generator (`VisionEngine`).
- [x] **Step 3: Image Preprocessing:** Grayscale conversion and background noise reduction (Gaussian blur / median filtering).
- [x] **Step 4: Background Estimation & Adaptive Thresholding:** Dynamic sky gradient estimation and adaptive luminance thresholding.
- [x] **Step 5: Star Blob Detection & Centroid Extraction:** Connected-component labeling and intensity-weighted center-of-mass sub-pixel centroid calculation.
- [x] **Step 6: Star Candidate Debug Overlay & Verification:** Real-time reticle circles and intensity badges overlay on live viewfinder to verify extraction accuracy.

---

## Phase 3: Plate Solving & Pattern Recognition (Completed ✅)

**Objective:** Match observed star centroids with catalog star positions without prior knowledge of camera direction (Lost-in-Space solving).

- [x] **Step 1: Asterism Generation & Geometric Invariants (Completed ✅):** Generate scale-invariant, rotation-invariant triangle hashes $(r_1, r_2)$ and interior angles from star centroid triplets.
- [x] **Step 2: Catalog Asterism Precomputation & Spatial Indexing (Completed ✅):** Pre-calculate and index Hipparcos catalog triangle fingerprints into a compact spatial Kd-tree.
- [x] **Step 3: Asterism Matching & Hypothesis Verification (Completed ✅):** Implement fast geometric hash lookups, candidate voting, and RANSAC consensus matching.
- [x] **Step 4: Camera Attitude Determination & WCS Calibration (Completed ✅):** Solve camera orientation quaternion, precise center coordinates $(\text{RA}, \text{Dec})$, and true Field of View (FOV) via Davenport's q-method & focal refinement.
- [x] **Step 5: Dynamic Celestial Grid & Constellation Projection (Completed ✅):** Project celestial coordinate grids and constellation lines onto the camera sensor plane (`celestialProjection.ts`).
- [x] **Step 6: Plate Solving Debug Visualizer & Real-Time Verification (Completed ✅):** Unified `solvePlate` orchestrator, `PlateSolveOverlay.tsx`, `CameraViewfinder.tsx` integration, and end-to-end RGBA benchmark suite.

---

## Phase 4: Augmented Reality & Constellations (Completed ✅)

**Objective:** Project real-time celestial graphics, constellation lines, and tappable object pins directly onto the live camera viewfinder.

- [x] **Step 1: Sensor-Fused AR Attitude Tracking (Completed ✅):** Fuse hardware sensors (`Alt`, `Az`, GPS, LST) with optical WCS locks via quaternion SLERP (`arAttitudeTracker.ts`).
- [x] **Step 2: Expanded Constellation Stick-Figure & Metadata Catalog (Completed ✅):** Multi-hemisphere IAU constellation catalog (24 constellations, 101 validated edges) with stick-figures and metadata (`constellationCatalog.ts`).
- [x] **Step 3: Magnitude-Scaled AR Projection Engine (Completed ✅):** Real-time projection of visible stars, constellation lines, horizon compass markers, zenith, and celestial grids (`arProjectionEngine.ts`).
- [x] **Step 4: Interactive AR Sky Canvas & Tap-to-Inspect (Completed ✅):** High-performance AR overlay (`ARSkyCanvas.tsx`) with magnitude-scaled glowing star pins and tap-to-open `StarDetailModal`.
- [x] **Step 5: Live Viewfinder Integration & Phase 4 Verification (Completed ✅):** Full `CameraViewfinder.tsx` integration with AR toggles, Red Night Vision, and end-to-end tests (`test_phase4_step5_e2e.mjs`).

---

## Phase 5: Deep Sky Objects & AI Assistant (Current 🔄)

**Objective:** Expand database to deep-space objects and introduce an intelligent conversational astronomy companion.

- [x] **Step 1: Deep-Sky Object (Messier & NGC) Catalog Engine (Completed ✅):** Multi-hemisphere 26-object DSO catalog with topocentric `(Alt, Az)` backend endpoints (`/dso/visible`, `/dso/{dso_id}`) and on-device AR catalog (`dsoCatalog.ts`).
- [x] **Step 2: AR Deep-Sky Object Projection & Markers (Completed ✅):** Project visible DSOs onto `ARSkyCanvas` with distinct galaxy/nebula/cluster markers and tap-to-inspect details.
- [x] **Step 3: Context-Aware AI Astronomy Assistant Backend (Completed ✅):** FastAPI `/assistant/ask` service injecting live visible sky context and comparative astronomy (`assistant_service.py`).
- [x] **Step 4: Conversational AI Assistant UI (Completed ✅):** Night-sky chat modal (`AstroAssistantModal.tsx`) with context-aware prompts and typed client (`askAstroAssistant`).
- [ ] **Step 5: Full-Stack Integration & Phase 5 Verification (Current 🔄):** Wire AI Assistant and DSO layers across `App.tsx`, `StarDetailModal.tsx`, and `CameraViewfinder.tsx`.

---

## Phase 6: Offline Engine & Astrophotography (Planned ⏳)

**Objective:** Enable fully disconnected wilderness use and advanced low-light photography.

- [ ] SQLite / WatermelonDB on-device star catalog storage.
- [ ] On-device C++/Rust compiled ephemeris and plate-solving engine.
- [ ] Night-vision red UI mode to preserve dark adaptation.
- [ ] Multi-frame image stacking to reveal faint stars and nebulae.
