# Lumina Lens Research & Engineering Notes

This directory contains the foundational research, technical feasibility analyses, and step-by-step engineering logs for **Lumina Lens**.

---

## 📁 Directory Organization

```text
research/
├── notes/
│   ├── Phase-0.md                  # Comprehensive astronomy & engineering fundamentals
│   ├── Phase-1/                    # Step-by-step implementation logs for Phase 1
│   │   ├── README.md               # Phase 1 master overview, architecture & checklist
│   │   ├── step-1: verify git repository.md
│   │   ├── step-2: create mobile application.md
│   │   ├── step-3: start expo development server.md
│   │   ├── step-4: add web support.md
│   │   ├── step-5: astronomy engine v1.md
│   │   ├── step-6: hipparcos catalog integration.md
│   │   ├── step-7: connect mobile app to visible stars api.md
│   │   ├── step-8: star identity & metadata.md
│   │   ├── step-9: sensor engine.md
│   │   ├── step-10: debug sky visualization.md
│   │   └── step-11: astronomical prediction verification.md
│   ├── Phase-2/                    # Computer Vision & Star Detection logs
│   │   ├── README.md               # Phase 2 master overview & vision pipeline
│   │   ├── step-1: camera integration.md
│   │   ├── step-2: night-sky frame acquisition.md
│   │   ├── step-3: image preprocessing.md
│   │   ├── step-4: background estimation & thresholding.md
│   │   ├── step-5: star centroid extraction.md
│   │   └── step-6: star candidate debug overlay.md
│   └── Phase-3/                    # Plate Solving & Geometric Pattern Recognition logs
│       ├── README.md               # Phase 3 master overview & solver pipeline
│       ├── step-1: asterism generation & geometric invariants.md
│       ├── step-2: catalog asterism precomputation & spatial indexing.md
│       ├── step-3: asterism matching & hypothesis verification.md
│       ├── step-4: camera attitude & wcs calibration.md
│       ├── step-5: dynamic celestial grid & constellation projection.md
│       └── step-6: plate solving debug visualizer.md
│   ├── Phase-4/                    # Augmented Reality & Constellations logs
│   │   ├── README.md               # Phase 4 master overview & AR architecture
│   │   ├── step-1: sensor-fused ar attitude tracking.md
│   │   ├── step-2: expanded constellation catalog.md
│   │   ├── step-3: magnitude-scaled ar projection.md
│   │   ├── step-4: interactive ar sky canvas.md
│   │   └── step-5: live viewfinder ar integration.md
│   └── Phase-5/                    # Deep Sky Objects & AI Assistant logs
│       ├── README.md               # Phase 5 master overview & AI/DSO plan
│       ├── step-1: deep-sky object catalog.md
│       ├── step-2: ar dso projection & markers.md
│       ├── step-3: context-aware ai assistant backend.md
│       └── step-4: conversational ai assistant ui.md
├── Backend-Architecture-analysis.md # Detailed backend subsystem analysis
├── Frontend-Architecture-analysis.md # Detailed frontend subsystem analysis
└── Frontend-Bankend-comms-analysis.md # API contracts & integration analysis
```

---

## 🌌 Core Research Modules (Phase 0)

Read [notes/Phase-0.md](notes/Phase-0.md) for in-depth coverage of:

1. **Astronomy Fundamentals:**
   - Celestial Sphere, Right Ascension (RA), Declination (Dec).
   - Topocentric coordinate transformations (Altitude & Azimuth).
   - Stellar magnitudes, spectral classes, and proper motion.

2. **Astronomical Catalogs:**
   - Hipparcos Catalog (~118,000 astrometric stars).
   - Gaia DR3 catalog (~1.8 billion high-precision sources).
   - Messier and NGC deep-sky catalogs.

3. **Phone Sensors & Spatial Geometry:**
   - GPS positioning, Magnetometer compass headings, Accelerometer pitch and tilt.
   - Sensor fusion and low-pass filtering.
   - Camera projection geometry (FOV, focal length, pixel planes).

4. **Computer Vision & Star Extraction:**
   - Grayscale conversion, adaptive noise reduction, thresholding.
   - Blob detection and intensity-weighted centroid calculations.

5. **Plate Solving & Asterism Matching:**
   - Scale-invariant triangle invariants and geometric hashes.
   - Spatial indexing (Kd-trees) for lost-in-space star identification.

6. **AI Layer:**
   - Contextual astrophysical narratives, comparisons, and conversational reasoning.

---

## 🚀 Phase 1 Implementation Logs (Completed ✅)

Read [notes/Phase-1/README.md](notes/Phase-1/README.md) for the complete engineering logs:
- **Steps 1–4:** React Native / Expo foundation and cross-platform setup.
- **Steps 5–6:** Astronomy Engine with Skyfield, JPL `de421.bsp`, and vectorized Hipparcos catalog computation.
- **Step 7:** Mobile client connection to `/sky/visible` with dark-sky theme UI.
- **Step 8:** Star Identity & Metadata layer (`/stars/{hip_id}`, `StarService`, and `StarDetailModal`).
- **Step 9:** Sensor Engine (`expo-location` GPS coordinates and `expo-sensors` real-time Orientation HUD).
- **Step 10:** Debug sky visualization (`SkyDomeView.tsx` 2D celestial radar / dome view with orientation reticle).
- **Step 11:** Astronomical prediction verification (multi-observer verification test runner `verify_astronomy.py`).

**Status:** Phase 1 Complete ✅. Phase 2 Complete ✅.

---

## 🔭 Phase 2 Implementation Logs (Completed ✅)

Read [notes/Phase-2/README.md](notes/Phase-2/README.md) for the complete engineering logs:
- **Step 1:** Camera access & live night-sky viewfinder (`CameraViewfinder.tsx`, dark vision red mode, astronomical reticle crosshairs, 3-way view switcher).
- **Step 2:** Night-sky frame acquisition — `CapturedFrame` contract, `VisionEngine` subsystem, resolution presets, and synthetic asterism benchmark generator (`BENCHMARK_ASTERISMS`).
- **Step 3:** Image preprocessing — ITU-R BT.709 photopic luminance conversion (fixed-point bitshift), CMOS hot-pixel suppression (4-neighbor cross median), and separable 3×3 Gaussian smoothing (`preprocessing.ts`).
- **Step 4:** Background estimation & adaptive thresholding — tiled mesh background estimation (histogram-based Median/MAD), bilinear surface interpolation, and CFAR adaptive star-candidate mask generation (`background.ts`).
- **Step 5:** Star blob detection & sub-pixel centroid extraction — 8-connected component clustering, intensity-weighted center of mass, PSF morphology (ellipticity, FWHM), and streak rejection (`centroidExtraction.ts`).
- **Step 6:** Star candidate debug overlay & verification — sub-pixel viewport projection (`overlayMath.ts`), interactive star reticle overlay (`StarOverlay.tsx`), candidate inspector card, and multi-asterism validation.

**Status:** Phase 2 Complete ✅.

---

## 🧭 Phase 3 Implementation Logs (Completed ✅)

Read [notes/Phase-3/README.md](notes/Phase-3/README.md) for the complete engineering logs:
- **Step 1:** Asterism generation & geometric invariants — scale-invariant triangle hashes, normalized side ratios $(r_1, r_2)$, interior angles, and counter-clockwise cyclic parity (`triangleInvariants.ts`, `asterismGenerator.ts`) (Completed ✅).
- **Step 2:** Catalog asterism precomputation & spatial indexing (Kd-tree / hash table) (`spatialIndex.ts`, `catalogAsterisms.ts`) (Completed ✅).
- **Step 3:** Asterism matching & Lost-in-Space hypothesis verification — scale-consistent voting, chirality parity check, and pairwise angular RANSAC (`asterismMatcher.ts`) (Completed ✅).
- **Step 4:** Camera attitude determination & WCS astrometric calibration — Davenport's q-method quaternion solver, golden-section focal refinement, and bidirectional WCS projection (`attitudeSolver.ts`) (Completed ✅).
- **Step 5:** Dynamic celestial grid & constellation projection — Cohen-Sutherland viewport clipping, adaptive RA/Dec grid lines, and constellation stick figures (`celestialProjection.ts`) (Completed ✅).
- **Step 6:** Plate solving debug visualizer & end-to-end benchmarking — unified `solvePlate` orchestrator (`plateSolver.ts`), `PlateSolveOverlay.tsx`, `CameraViewfinder.tsx` integration, and full Vision → Plate Solve verification (`test_step6_plate_solver_e2e.mjs`) (Completed ✅).

**Status:** Phase 3 Complete ✅.

---

## ✨ Phase 4 Implementation Logs (Completed ✅)

Read [notes/Phase-4/README.md](notes/Phase-4/README.md) for the complete engineering logs:
- **Step 1:** Sensor-fused AR attitude tracking — GMST/LST conversion, ENU-to-ICRS quaternion construction, optical WCS bias calibration, and SLERP smoothing (`arAttitudeTracker.ts`) (Completed ✅).
- **Step 2:** Expanded constellation stick-figure & metadata catalog — 24 multi-hemisphere constellations (101 validated Hipparcos edges) unified with `celestialProjection.ts` (`constellationCatalog.ts`) (Completed ✅).
- **Step 3:** Magnitude-scaled AR projection engine — magnitude-to-radius scaling, 8-point cardinal horizon beacons, zenith marker, and screen-space constellation/grid clipping (`arProjectionEngine.ts`) (Completed ✅).
- **Step 4:** Interactive AR sky canvas & tap-to-inspect — `ARSkyCanvas.tsx` with glowing navigation halos, 36px touch targets, constellation info pills, and Red Night Vision (`ARSkyCanvas.tsx`) (Completed ✅).
- **Step 5:** Live viewfinder integration & Phase 4 verification — `CameraViewfinder.tsx` AR integration, WCS lock, layer toggles, and end-to-end verification (`test_phase4_step5_e2e.mjs`) (Completed ✅).

**Status:** Phase 4 Complete ✅.

---

## 🌌 Phase 5 Implementation Logs (Current 🔄)

Read [notes/Phase-5/README.md](notes/Phase-5/README.md) for the complete engineering logs:
- **Step 1:** Deep-Sky Object (Messier & NGC) Catalog Engine — 26 multi-hemisphere galaxies, nebulae, and clusters across backend `/dso/*` and on-device `dsoCatalog.ts` (Completed ✅).
- **Step 2:** AR Deep-Sky Object Projection & Markers — tilted galaxy ovals, nebula squares, cluster rings, `DSOs` layer chip, and tap-to-inspect banner (`arProjectionEngine.ts`, `ARSkyCanvas.tsx`, `CameraViewfinder.tsx`) (Completed ✅).
- **Step 3:** Context-Aware AI Astronomy Assistant Backend — `/assistant/ask` with live `SkyContext` injection, optional Gemini LLM, and deterministic solar-comparison astrophysics fallback (`assistant_service.py`) (Completed ✅).
- **Step 4:** Conversational AI Assistant UI — `AstroAssistantModal.tsx` chat sheet, live context indicator, quick follow-up chips, and `askAstroAssistant` client (`api.ts`) (Completed ✅).
- **Step 5:** Full-Stack Integration & Phase 5 Verification (Current 🔄).

**Status:** Phase 5 Step 4 Complete ✅. Moving to Step 5 (Full-Stack Integration & Phase 5 Verification).
