# Lumina Lens System Architecture

> Complete architectural specification for the Lumina Lens platform.

---

## 1. Architectural Philosophy

Lumina Lens transforms a mobile smartphone into an intelligent, augmented window to the cosmos. To achieve high precision with low latency, the system is designed around clean separation of responsibilities:

1. **Strict Engine Isolation:**
   - **The Sensor Engine never does astronomy.** It strictly interacts with device hardware (GPS, Magnetometer, Accelerometer) to determine observer position on Earth and device pointing orientation.
   - **The Astronomy Engine never touches hardware.** It is a pure mathematical and ephemeris engine that accepts observer coordinates `(latitude, longitude, time)` and outputs topocentric sky coordinates `(Altitude, Azimuth)` relative to the local horizon.
   - **The Star Identity / Metadata Layer never computes positions.** It answers *"What is this object?"* (names, distance, spectral type, physical description) rather than *"Where is this object right now?"*.
2. **Vectorized Sky Computation:**
   - Rather than calculating each star individually, the Astronomy Engine performs vectorized array mathematics over thousands of catalog stars simultaneously using Skyfield and NumPy, returning real-time sky results in ~20ms.
3. **Graceful Degradation:**
   - Missing GPS permissions fall back seamlessly to default coordinates.
   - Missing orientation hardware defaults to inactive state without crashing the UI.
   - Stars with sparse catalog data render available fields gracefully without schema errors.

---

## 2. High-Level System Architecture

```text
                           PHYSICAL UNIVERSE
                                   │
                                   ▼
                    Smart Phone Hardware Sensors
            ┌──────────────────────┼──────────────────────┐
            ▼                      ▼                      ▼
        GPS Receiver          Magnetometer          Accelerometer
     (Lat, Lon, Altitude)     (Magnetic Field)      (Gravity Vector)
            │                      │                      │
            └──────────────────────┼──────────────────────┘
                                   ▼
                       MOBILE CLIENT (app/)
                         [Sensor Engine]
                ┌──────────────────┴──────────────────┐
                ▼                                     ▼
           Live Location                      Orientation Hook
     (getDeviceLocation())                 (useDeviceOrientation())
     Latitude, Longitude                   Azimuth (0-360°), Altitude (0-90°)
                │                                     │
                │ HTTP GET                            ▼
                ▼ (/sky/visible)               Orientation HUD
         [API Client]                         (Heading & Sky Aim)
        (services/api.ts)                             │
                │                                     │
════════════════╪═════════════════════════════════════╪══════════════════════
                ▼                                     │
         BACKEND (backend/)                           │
         [FastAPI Application]                        │
                │                                     │
        ┌───────┴───────────────────┐                 │
        ▼                           ▼                 │
  [API Routes]                [API Routes]            │
   (api/sky.py)              (api/stars.py)           │
        │                           │                 │
        ▼                           ▼                 │
[Astronomy Engine]           [Star Service]           │
(Skyfield + DE421 +          (Hipparcos Metadata +    │
 Hipparcos Catalog)           Enriched Profiles)      │
        │                           │                 │
        ▼                           ▼                 │
Topocentric Stars List       Star Profile (DTO)       │
 {hip, alt, az, mag, name}   {hip_id, dist, spec...}  │
        │                           │                 │
════════════════╪═══════════════════╪═════════════════╪══════════════════════
                ▼                   ▼                 │
         [App UI Presentation & State] ◄──────────────┘
            (app/App.tsx Switcher, HUD & List)
            (app/src/components/SkyDomeView.tsx)
            (app/src/components/StarDetailModal.tsx)
```

---

## 3. Subsystem Breakdown

### 3.1 Mobile Client Subsystems (`app/`)

#### A. Presentation Layer (`app/App.tsx`, `SkyDomeView.tsx`, `StarDetailModal.tsx`)
- **`App.tsx`**: Central application component that coordinates:
  - Observer state: holds live `location` and `isLiveLocation` flag.
  - Heading and tilt: consumes `useDeviceOrientation()`.
  - Sky data fetching: runs `fetchStars` on initial load and pull-to-refresh (`handleRefresh`).
  - Orientation HUD: displays live compass heading (e.g. `248° WSW`), elevation pitch (`45°`), and aim status (`🌌 Sky` when pitch > 20°, otherwise `🔭 Horizon`).
  - Coordinate badge: renders `[Live GPS]` in emerald green or `[Default]` in amber.
  - View mode switcher: allows instant toggling between **`🌌 Celestial Dome`** (2D radar) and **`📋 Star List`** (ranked flat list).
  - Star list: renders brightness-ranked cards with altitude, azimuth, compass direction, magnitude, and prominent star name highlights.
- **`SkyDomeView.tsx`**: Interactive 2D celestial radar / dome component:
  - Transforms topocentric $(\text{Alt}, \text{Az})$ to polar screen coordinates (Zenith at center, Horizon at circular perimeter).
  - Renders $30^\circ$ and $60^\circ$ altitude dashed reference rings, cardinal crosshair axes, and cardinal direction labels ($\text{N, E, S, W}$).
  - Dynamically scales star points by apparent magnitude ($2.5\text{px}$ to $8\text{px}$) with glowing halo auras for prominent objects ($V < 1.5$).
  - Overlays a live device `AIM` reticle tracking physical phone pointing angle in real time.
  - Provides category filter chips (*All*, *Named Stars*, *Mag $\le 2.5$*, *Mag $\le 4.0$*) and interactive touch targets opening star profiles.
- **`StarDetailModal.tsx`**: Bottom-sheet modal displaying full astrophysical information for any tapped star:
  - Identification: Primary name, Bayer designation, Flamsteed number, constellation, alternate names.
  - Badges: Catalog HIP ID, apparent magnitude.
  - Astrometric coordinates: Right Ascension (RA in hours), Declination (Dec in degrees), trigonometric parallax (mas), proper motion (mas/yr).
  - Physical properties: Apparent magnitude, spectral classification, distance in light-years.
  - Narrative: Detailed scientific and cultural description for prominent night-sky objects.

#### B. Sensor Engine (`app/src/engines/sensor/`)
- **`location.ts` (`getDeviceLocation`)**:
  - Leverages `expo-location`.
  - Requests foreground permissions (`requestForegroundPermissionsAsync`).
  - Queries device coordinates with `Accuracy.High`.
  - Returns `DeviceLocation { latitude, longitude, altitude }`. Throws structured errors on rejection.
- **`orientation.ts` (`useDeviceOrientation`)**:
  - Leverages `expo-sensors` (`Magnetometer` and `Accelerometer`).
  - Computes magnetic heading: $\theta = \operatorname{atan2}(y, x) \times \frac{180}{\pi}$, normalized to $[0^\circ, 360^\circ)$.
  - Applies a shortest-arc angular smoothing filter to prevent heading jumps across the North border ($0^\circ \leftrightarrow 360^\circ$).
  - Computes device pitch: $\phi = \operatorname{atan2}(z, \sqrt{x^2 + y^2}) \times \frac{180}{\pi}$, clamped to $[0^\circ, 90^\circ]$.
  - Applies a low-pass filter ($\alpha = 0.2$) to eliminate sensor jitter.
  - Returns `DeviceOrientation { azimuth, altitude, available }`.
- **`index.ts`**: Clean barrel file exposing all sensor APIs.

#### C. API Communication Layer (`app/src/services/api.ts`)
- Configures environment-aware `BASE_URL`:
  - `process.env.EXPO_PUBLIC_API_URL` (for physical device testing over LAN / staging)
  - Android Emulator: `http://10.0.2.2:8000`
  - iOS Simulator / Web: `http://localhost:8000`
- Provides strongly typed async client functions:
  - `getVisibleStars(latitude, longitude, limit)`: calls `GET /sky/visible`.
  - `getStarByHip(hipId)`: calls `GET /stars/{hipId}`.
  - `healthCheck()`: calls `GET /health`.

---

### 3.2 Backend Subsystems (`backend/`)

#### A. Application Entrypoint (`backend/app/main.py`)
- Instantiates the FastAPI application.
- Configures Cross-Origin Resource Sharing (CORS) middleware.
- Mounts routes:
  - `/sky` router (`backend/app/api/sky.py`)
  - `/stars` router (`backend/app/api/stars.py`)
- Provides `GET /health` liveness endpoint.

#### B. Astronomy Engine (`backend/app/engines/astronomy/astronomy_engine.py`)
- Powered by **Skyfield**, **NumPy**, and the JPL **DE421** ephemeris.
- Maintains catalog of ~5,000 naked-eye stars ($V \le 6.0$) from the Hipparcos dataset.
- Algorithm for `get_visible_stars(latitude, longitude, limit)`:
  1. Creates observer position: `Topos(latitude_degrees=latitude, longitude_degrees=longitude)`.
  2. Queries current UTC timestamp from Skyfield timescale (`load.timescale().now()`).
  3. Computes apparent celestial position for the vectorized star array relative to the observer.
  4. Transforms celestial coordinates into local topocentric coordinates:
     $$\text{Altitude } (\text{elevation above horizon}) \quad \text{and} \quad \text{Azimuth } (\text{degrees from True North})$$
  5. Filters out stars below the local horizon ($\text{Altitude} > 0^\circ$).
  6. Sorts above-horizon stars by visual brightness ($V$ magnitude ascending).
  7. Applies prominent star naming mapping (e.g. Sirius, Vega, Betelgeuse, Rigel, Polaris).
  8. Returns truncated results matching requested `limit`.

#### C. Star Service & Metadata Layer (`backend/app/services/star_service.py`)
- Resolves deep astrophysical metadata for individual stars by Hipparcos ID.
- Combines astrometric catalog data with enriched cultural and scientific records (`ENRICHED_METADATA`).
- Calculates physical distance from trigonometric parallax:
  $$d \, (\text{light-years}) \approx \frac{3.26156}{\text{parallax (arcseconds)}} = \frac{3261.56}{\text{parallax (mas)}}$$
- Assembles and returns a validated Pydantic `Star` model (`backend/app/models/star.py`).

---

## 4. End-to-End Data Flow Sequence

```text
User Device                Mobile App              FastAPI Backend         Astronomy Engine / Catalog
    │                          │                          │                            │
    │ App Launch               │                          │                            │
    ├─────────────────────────►│                          │                            │
    │                          │                          │                            │
    │ 1. Request GPS & Sensors │                          │                            │
    │◄─────────────────────────┤                          │                            │
    │ 2. Return Lat, Lon, Tilt │                          │                            │
    ├─────────────────────────►│                          │                            │
    │                          │                          │                            │
    │                          │ 3. GET /sky/visible      │                            │
    │                          │    ?latitude=18.52       │                            │
    │                          │    &longitude=73.85      │                            │
    │                          ├─────────────────────────►│                            │
    │                          │                          │ 4. Vectorized Skyfield     │
    │                          │                          │    alt/az calculation      │
    │                          │                          ├───────────────────────────►│
    │                          │                          │ 5. Filter alt > 0 & sort   │
    │                          │                          │◄───────────────────────────┤
    │                          │ 6. Return JSON Stars     │                            │
    │                          │◄─────────────────────────┤                            │
    │                          │                          │                            │
    │ 7. Render Star List &    │                          │                            │
    │    Live Orientation HUD  │                          │                            │
    │◄─────────────────────────┤                          │                            │
    │                          │                          │                            │
    │ 8. User Taps Star Card   │                          │                            │
    ├─────────────────────────►│                          │                            │
    │                          │ 9. GET /stars/91262      │                            │
    │                          ├─────────────────────────►│                            │
    │                          │                          │ 10. Query StarService &    │
    │                          │                          │     compute distance       │
    │                          │                          ├───────────────────────────►│
    │                          │ 11. Return Star Profile  │◄───────────────────────────┤
    │                          │◄─────────────────────────┤                            │
    │ 12. Open StarDetailModal │                          │                            │
    │◄─────────────────────────┤                          │                            │
```

---

## 5. File Responsibility Matrix

| Subsystem | File Path | Primary Responsibility |
|:---|:---|:---|
| **Frontend** | `app/App.tsx` | Root screen, state orchestration, GPS badge, Orientation HUD, 3-way view switcher, pull-to-refresh, star card list. |
| **Frontend** | `app/src/components/CameraViewfinder.tsx` | Full-bleed night-sky camera viewfinder with astronomical reticle, sensor HUD, Red Night Vision mode, synthetic benchmark injection, and Phase 2 preprocessing/segmentation/centroiding controls. |
| **Frontend** | `app/src/components/StarOverlay.tsx` | Interactive candidate star reticle overlay projecting sub-pixel centroids onto screen space with touch inspection, dynamic flux radius, and Red Night Vision styling. |
| **Frontend** | `app/src/components/PlateSolveOverlay.tsx` | Live AR plate-solving overlay rendering clipped equatorial RA/Dec grid lines, constellation stick-figures, and identified Hipparcos star badges. |
| **Frontend** | `app/src/components/ARSkyCanvas.tsx` | Interactive 60 FPS AR sky canvas rendering magnitude-scaled star pins, glowing halos, horizon compass beacons, zenith, and tap-to-inspect star/constellation modals. |
| **Frontend** | `app/src/components/SkyDomeView.tsx` | 2D celestial radar / dome view with polar Alt/Az projection, magnitude dot scaling, filter chips, and device aim reticle. |
| **Frontend** | `app/src/components/StarDetailModal.tsx` | Slide-up modal displaying detailed astrophysical profile and descriptions. |
| **Frontend** | `app/src/components/AstroAssistantModal.tsx` | Conversational AI astronomy chat sheet with live sky context injection & quick prompts. |
| **Frontend** | `app/src/engines/sensor/location.ts` | Requests location permissions and retrieves device latitude, longitude, and altitude. |
| **Frontend** | `app/src/engines/sensor/orientation.ts` | Custom hook consuming magnetometer and accelerometer with angular filtering. |
| **Frontend** | `app/src/engines/sensor/index.ts` | Barrel file re-exporting sensor engine utilities. |
| **Vision Engine** | `app/src/engines/vision/types.ts` | TypeScript data contracts: `CapturedFrame`, `LuminanceBuffer`, `BackgroundMesh`, `SegmentationResult`, `PreprocessingResult`. |
| **Vision Engine** | `app/src/engines/vision/syntheticStarfield.ts` | Calibrated synthetic RGBA starfield generator with Gaussian Airy disk PSFs for Orion, Summer Triangle, and Cassiopeia (`BENCHMARK_ASTERISMS`). |
| **Vision Engine** | `app/src/engines/vision/frameAcquisition.ts` | Camera shutter capture handler, synthetic frame injection, and `CapturedFrame` assembly with GPS/orientation metadata. |
| **Vision Engine** | `app/src/engines/vision/preprocessing.ts` | ITU-R BT.709 photopic luminance conversion, CMOS hot-pixel suppression, and separable 3×3 Gaussian blur. Returns `LuminanceBuffer`. |
| **Vision Engine** | `app/src/engines/vision/background.ts` | Tiled mesh background estimation (histogram Median/MAD), bilinear surface interpolation, CFAR adaptive thresholding, and binary `starMask` generation. |
| **Vision Engine** | `app/src/engines/vision/centroidExtraction.ts` | 8-connected component clustering, sub-pixel intensity-weighted center of mass, second-order PSF moments, ellipticity streak rejection, and instrumental magnitude. |
| **Vision Engine** | `app/src/engines/vision/overlayMath.ts` | Aspect-ratio-preserving coordinate mapping from sensor frame space to viewport screen space (`mapFrameToScreen`), and logarithmic reticle sizing (`getReticleRadius`). |
| **Plate Solving** | `app/src/engines/plateSolving/types.ts` | TypeScript data contracts: `StarPoint`, `TriangleDescriptor`, `CatalogAsterism`, `CatalogStarRecord`, `KdTreeNode`, `PlateMatchHypothesis`. |
| **Plate Solving** | `app/src/engines/plateSolving/triangleInvariants.ts` | Scale- and rotation-invariant triangle descriptors $(r_1, r_2)$, interior angles, normalized moment of inertia, and cyclic winding parity. |
| **Plate Solving** | `app/src/engines/plateSolving/asterismGenerator.ts` | Brightness-pruned $k$-nearest neighbor spatial graph traversal for candidate triangle extraction. |
| **Plate Solving** | `app/src/engines/plateSolving/spatialIndex.ts` | Balanced 2D Kd-tree builder, hyper-sphere range search, and nearest-neighbor lookup in $(r_1, r_2)$ space. |
| **Plate Solving** | `app/src/engines/plateSolving/catalogAsterisms.ts` | Embedded Hipparcos reference catalog (`catalogStarsData.json`, `catalogAsterismsData.json`) and lazy Kd-tree query provider. |
| **Plate Solving** | `app/src/engines/plateSolving/asterismMatcher.ts` | Lost-in-Space matcher with scale-consistent identity voting, chirality parity check, and pairwise angular RANSAC verification. |
| **Plate Solving** | `app/src/engines/plateSolving/attitudeSolver.ts` | Davenport's q-method quaternion solver, golden-section focal refinement, boresight/roll/FOV extraction, and bidirectional WCS gnomonic transforms. |
| **Plate Solving** | `app/src/engines/plateSolving/celestialProjection.ts` | Adaptive equatorial RA/Dec grid, constellation stick-figure projection, and Cohen-Sutherland viewport clipping. |
| **Plate Solving** | `app/src/engines/plateSolving/plateSolver.ts` | Unified `solvePlate` orchestrator chaining Steps 1–5 into a single Lost-in-Space API. |
| **AR Engine** | `app/src/engines/ar/types.ts` | TypeScript data contracts for `SensorAttitudeInput`, `ArTrackerState`, and `ArTrackerOptions`. |
| **AR Engine** | `app/src/engines/ar/arAttitudeTracker.ts` | GMST/LST sidereal transforms, ENU-to-ICRS quaternion conversion, WCS bias calibration, and SLERP smoothing. |
| **AR Engine** | `app/src/engines/ar/constellationCatalog.ts` | 24 multi-hemisphere IAU constellations (101 validated Hipparcos edges) with viewing season & astrophysical metadata. |
| **AR Engine** | `app/src/engines/ar/arProjectionEngine.ts` | Real-time screen-space AR scene builder: magnitude-scaled stars, constellation lines, horizon compass beacons, zenith, and grid. |
| **Frontend** | `app/src/services/api.ts` | Typed HTTP client for `/health`, `/sky/visible`, and `/stars/{hip_id}`. |
| **Backend** | `backend/app/main.py` | FastAPI application factory, CORS middleware, router registration, `/health`. |
| **Backend** | `backend/app/api/sky.py` | Endpoint controller for `GET /sky/visible` with coordinate validation. |
| **Backend** | `backend/app/api/stars.py` | Endpoint controller for `GET /stars/{hip_id}` with 404 handling. |
| **Backend** | `backend/app/api/dso.py` | Endpoint controller for `GET /dso/visible` and `GET /dso/{dso_id}`. |
| **Backend** | `backend/app/api/assistant.py` | Endpoint controller for `POST /assistant/ask` context-aware astronomy Q&A. |
| **Backend** | `backend/app/services/dso_service.py` | 26-object Messier/NGC DSO catalog with Skyfield topocentric `(Alt, Az)` visibility. |
| **Backend** | `backend/app/services/assistant_service.py` | Live sky context prompting, optional Gemini LLM call, and comparative astrophysics fallback. |
| **AR Engine** | `app/src/engines/ar/dsoCatalog.ts` | On-device 26-object Messier/NGC catalog with 3D ICRS unit vectors. |
| **Backend** | `backend/app/engines/astronomy/astronomy_engine.py` | Vectorized ephemeris calculations, topocentric alt/az transforms, horizon filtering. |
| **Backend** | `backend/app/services/star_service.py` | Hipparcos row resolution, parallax-distance computation, enriched scientific data. |
| **Backend** | `backend/app/models/star.py` | Pydantic data schemas defining the contract for star profiles. |
| **Backend** | `backend/verify_astronomy.py` | Multi-observer astronomical verification runner cross-verifying Polaris, horizon filtering, hemispheric divergence, and metadata. |

---

## 6. Phase 2 Vision Engine Architecture (Completed ✅)

Phase 2 has fully integrated the **Vision Engine** (`app/src/engines/vision/`) into the mobile client pipeline. All six subsystems are complete and verified:

### 6.1 Vision Engine Subsystems (`app/src/engines/vision/`)

| Module | File | Responsibility |
|:---|:---|:---|
| **Types & Contracts** | `types.ts` | `CapturedFrame`, `LuminanceBuffer`, `BackgroundMesh`, `SegmentationResult`, `SyntheticFieldConfig` |
| **Synthetic Starfield** | `syntheticStarfield.ts` | Generates calibrated RGBA pixel buffers with Gaussian Airy disk PSFs for Orion, Summer Triangle, and Cassiopeia asterisms |
| **Frame Acquisition** | `frameAcquisition.ts` | Shutter capture handler linking camera frames to observer GPS and device orientation |
| **Image Preprocessing** | `preprocessing.ts` | ITU-R BT.709 luminance conversion, CMOS hot-pixel suppression, and separable 3×3 Gaussian smoothing |
| **Background Estimation** | `background.ts` | Tiled mesh background estimation (Median/MAD), bilinear surface interpolation, CFAR adaptive thresholding, and binary star candidate mask generation |
| **Centroid Extraction** | `centroidExtraction.ts` | 8-connected component clustering, sub-pixel intensity-weighted center of mass, second-order PSF moments, ellipticity streak rejection, and instrumental magnitude |
| **Overlay Math** | `overlayMath.ts` | Aspect-ratio-preserving coordinate transformation and dynamic reticle scaling |

### 6.2 Phase 2 Data Flow

```text
Live Camera Sensor (Physical Night Sky)
                 │
                 ▼
     Step 1 & 2: Frame Acquisition
     (CameraViewfinder / CapturedFrame)
                 │
                 ▼
    Step 3: Preprocessing (preprocessing.ts)
  • RGB → Luminance Y (ITU-R BT.709 fixed-point)
  • Hot-pixel suppression (4-neighbor cross median)
  • Separable 3×3 Gaussian blur (binomial kernel)
                 │
                 ▼
    Step 4: Segmentation (background.ts)
  • Tiled mesh background surface B(x, y)
  • Bilinear interpolation → continuous surface
  • CFAR threshold: T(x, y) = B + k·σ
  • Binary star candidate mask (Uint8Array)
                 │
                 ▼
    Step 5: Centroid Extraction (centroidExtraction.ts)
  • 8-Connected Component Labeling (CCL)
  • Intensity-weighted center of mass: (x_c, y_c)
  • PSF moments: FWHM & Ellipticity (streak filter)
  • Calibrated StarCentroid[] array
                 │
                 ▼
    Step 6: Visual Debug Overlay (StarOverlay.tsx)
  • Frame -> Screen aspect ratio mapping (overlayMath.ts)
  • Dynamic reticle rings & sub-pixel crosshairs
  • Interactive touch candidate inspector card
```

---

## 7. Phase 3 Plate Solving Engine Architecture (Completed ✅)

Phase 3 has fully implemented the Lost-in-Space star identification, WCS calibration, and celestial projection pipeline (`app/src/engines/plateSolving/`) across all 6 steps:

### 7.1 Plate Solving Subsystems (`app/src/engines/plateSolving/`)

| Module | File | Responsibility |
|:---|:---|:---|
| **Types & Contracts** | `types.ts` | `StarPoint`, `TriangleDescriptor`, `CatalogAsterism`, `CatalogStarRecord`, `PlateMatchHypothesis` |
| **Triangle Invariants** | `triangleInvariants.ts` | Normalized side ratios $(r_1, r_2)$, Law of Cosines angles, moment of inertia, and collinear rejection |
| **Asterism Generator** | `asterismGenerator.ts` | $k$-nearest spatial neighbor graph extraction across top brightest centroids |
| **2D Spatial Kd-Tree** | `spatialIndex.ts` | Median-pivot 2D Kd-tree (`buildKdTree`, `rangeSearchKdTree`, `nearestNeighborKdTree`) |
| **Catalog Provider** | `catalogAsterisms.ts` | 288 Hipparcos stars ($V \le 3.5$) & 2,080 vertex-ordered reference asterisms (`catalogStarsData.json`, `catalogAsterismsData.json`) |
| **RANSAC Matcher** | `asterismMatcher.ts` | Scale-consistent voting, 2D-to-3D chirality parity check, and pairwise angular RANSAC verification |
| **Attitude & WCS** | `attitudeSolver.ts` | Davenport's q-method quaternion solver, focal refinement, and `celestialToPixel` / `pixelToCelestial` WCS transforms |
| **Celestial Projection** | `celestialProjection.ts` | Adaptive equatorial grid, constellation stick-figures, and Cohen-Sutherland viewport clipping |
| **Unified Solver** | `plateSolver.ts` | End-to-end `solvePlate()` orchestrator bridging Phase 2 centroids to WCS & projection |

### 7.2 Phase 3 Data Flow (Completed ✅)

```text
    StarCentroid[] Array (from Phase 2 Step 5)
                 │
                 ▼
    Step 1: Asterism Extraction (triangleInvariants.ts / asterismGenerator.ts)
  • k-nearest neighbor triangle graph
  • Invariant descriptors: (r1, r2), angles, moment of inertia, parity
                 │
                 ▼
    Step 2: Spatial Catalog Index (spatialIndex.ts / catalogAsterisms.ts)
  • Lazy 2D Kd-tree over 2,080 Hipparcos asterisms
  • Sub-millisecond range search (~6 µs/query)
                 │
                 ▼
    Step 3: Lost-in-Space Verification (asterismMatcher.ts)
  • Scale-consistent identity voting
  • 2D-to-3D chirality parity & pairwise angular RANSAC
  • Output: PlateMatchHypothesis (StarCorrespondence[], impliedScale, RMSE)
                 │
                 ▼
    Step 4: Attitude & WCS Calibration (attitudeSolver.ts)
  • Davenport q-method 4×4 eigensolver + focal refinement
  • Boresight (RA, Dec), Roll, FOV, AttitudeQuaternion
  • Bidirectional gnomonic WCS (pixel ↔ celestial)
                 │
                 ▼
    Step 5: Celestial Grid & Constellation Projection (celestialProjection.ts)
  • Clipped RA/Dec coordinate grid & constellation stick figures
  • In-frame Hipparcos catalog star positions
                 │
                 ▼
    Step 6: Plate Solving Debug Visualizer (plateSolver.ts / PlateSolveOverlay.tsx)
  • Unified solvePlate() pipeline (< 12 ms)
  • Clipped RA/Dec grid, constellation stick-figures & Hipparcos star badges
  • Interactive diagnostics HUD in CameraViewfinder.tsx
```

---

## 8. Future Architectural Extensions

As Lumina Lens completes Phase 3 and progresses further, the following capabilities will be integrated:

1. **Plate Solving Completion (Phase 3 Steps 4–6):**
   - True camera attitude determination (orientation quaternion, boresight $(\text{RA}, \text{Dec})$, and FOV) via Wahba's problem / SVD Kabsch.
   - Dynamic celestial grid & constellation stick-figure projection and live debug visualizer.
2. **Augmented Reality Canvas (Phase 4):**
   - High-performance OpenGL/Skia graphics layer drawing labels, constellation stick figures, and celestial grids directly over camera feed.
3. **AI Astronomy Assistant (Phase 5):**
   - Natural language conversational engine with identified celestial objects injected as live conversational context.
