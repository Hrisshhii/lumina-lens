# 🌌 Lumina Lens

> **Point. Discover. Explore the Universe.**

Lumina Lens is an open-source, AI-powered astronomy application that identifies visible stars, constellations, and celestial objects in the night sky using computer vision, real-time astronomical ephemerides, phone sensors, and augmented reality.

---

## 🚀 Project Status: Phase 5 (Deep Sky Objects & AI Assistant) — In Progress 🔄

Phases 1–4 (Foundation, Computer Vision, Plate Solving, and Augmented Reality) are **100% complete and verified**. Phase 5 (Deep Sky Objects & AI Assistant) is actively in progress:

### Phase 1: Foundation & Sky Prediction (Completed ✅)
- [x] Steps 1–11: Astronomy Engine, Hipparcos Catalog, Sensor Engine, Celestial Dome Radar, Star Detail Modal, and Multi-Observer Verification.

### Phase 2: Computer Vision & Star Detection (Completed ✅)
- [x] **Step 1:** Camera Access & Live Viewfinder (`expo-camera`, night-sky viewfinder `CameraViewfinder.tsx`, dark vision red mode, and 3-way view switcher).
- [x] **Step 2:** Night-Sky Frame Acquisition & Resolution Configuration (frame contracts, synced orientation/GPS, resolution presets, and synthetic asterism generator `VisionEngine`).
- [x] **Step 3:** Image Preprocessing (grayscale luminance conversion & noise filters).
- [x] **Step 4:** Background Estimation & Adaptive Luminance Thresholding.
- [x] **Step 5:** Star Blob Detection & Sub-Pixel Centroid Extraction.
- [x] **Step 6:** Star Candidate Debug Overlay & Real-Time Visual Verification.

### Phase 3: Plate Solving & Geometric Pattern Recognition (Completed ✅)
- [x] **Step 1:** Asterism Generation & Geometric Invariants (`triangleInvariants.ts`, `asterismGenerator.ts`).
- [x] **Step 2:** Catalog Asterism Precomputation & 2D Kd-Tree Spatial Indexing (`spatialIndex.ts`, `catalogAsterisms.ts`).
- [x] **Step 3:** Asterism Matching & Lost-in-Space Hypothesis Verification (`asterismMatcher.ts`).
- [x] **Step 4:** Camera Attitude Determination & WCS Astrometric Calibration (`attitudeSolver.ts`).
- [x] **Step 5:** Dynamic Celestial Grid & Constellation Projection (`celestialProjection.ts`).
- [x] **Step 6:** Plate Solving Debug Visualizer & Real-Time Performance Benchmarking (`plateSolver.ts`, `PlateSolveOverlay.tsx`).

### Phase 4: Augmented Reality & Constellations (Completed ✅)
- [x] **Step 1:** Sensor-Fused AR Attitude Tracking (`arAttitudeTracker.ts`).
- [x] **Step 2:** Expanded Constellation Stick-Figure & Metadata Catalog (`constellationCatalog.ts`).
- [x] **Step 3:** Magnitude-Scaled AR Projection Engine (`arProjectionEngine.ts`).
- [x] **Step 4:** Interactive AR Sky Canvas & Tap-to-Inspect (`ARSkyCanvas.tsx`).
- [x] **Step 5:** Live Viewfinder Integration & Phase 4 Verification (`CameraViewfinder.tsx`).

---

## 🌟 Key Features Implemented

- 📷 **Live Night-Sky Camera Viewfinder (`CameraViewfinder.tsx`):** Full-bleed camera feed powered by `expo-camera` with astronomical crosshair reticle, real-time orientation HUD, camera facing flip, and dark-adaptation Red Night Vision mode.
- 🌌 **2D Celestial Radar Dome:** An interactive planisphere (`SkyDomeView.tsx`) mapping local $(\text{Alt}, \text{Az})$ topocentric coordinates to a polar projection:
  - Zenith ($90^\circ$ Alt) at center; Horizon ($0^\circ$ Alt) at perimeter.
  - $30^\circ$ and $60^\circ$ dashed altitude guide rings with cardinal crosshairs ($\text{N, E, S, W}$).
  - Magnitude-scaled star dots ($2.5\text{px}$ to $8\text{px}$) with glowing aura halos for bright navigation stars ($V < 1.5$).
  - Live phone aim reticle that projects the device's physical orientation vector directly onto the celestial dome.
  - Category filters: *All*, *Named Stars*, *Mag $\le 2.5$*, and *Mag $\le 4.0$*.
- 🔀 **3-Way View Mode Switcher:** Seamlessly switch between the **`📷 Lens`** (live camera viewfinder), **`🌌 Dome`** (2D planisphere radar), and **`📋 List`** (ranked catalog) views.
- 📍 **Live Device Geolocation:** Automatically requests GPS permissions via `expo-location` and calculates sky predictions for the user's exact latitude and longitude on Earth, with graceful fallback to default coordinates.
- 🧭 **Real-Time Orientation HUD:** Tracks device heading (azimuth 0°–360° via magnetometer) and tilt elevation (altitude 0°–90° via accelerometer) with angular smoothing filters, displaying live phone orientation and sky aim status.
- ⭐ **Real-Time Visible Star Prediction:** Vectorized ephemeris calculations via Skyfield and the Hipparcos catalog compute local topocentric coordinates (Altitude & Azimuth) for thousands of stars in milliseconds.
- 🔍 **Interactive Star Profiles:** Tapping any star in the dome or list opens the `StarDetailModal`, presenting detailed astrophysical metadata:
  - Common & scientific names (Bayer & Flamsteed designations)
  - Constellation membership
  - Apparent visual magnitude & spectral classification
  - Distance in light-years (calculated from trigonometric parallax)
  - Astrometric coordinates (Right Ascension, Declination, Proper Motion)
  - Scientific descriptions for prominent navigation stars
- 🎯 **Automated Astronomical Verification Suite:** Dedicated test runner (`backend/verify_astronomy.py`) cross-verifying polar alignment invariance (Polaris), horizon filtering ($\text{Alt} \ge 0^\circ$), hemispheric divergence (Alpha Centauri), and Hipparcos metadata across four global observer locations.
- 🔄 **Pull-to-Refresh:** Refreshes GPS coordinates and recalculates the dynamic sky as time moves forward.
- ⚡ **Synthetic Asterism Benchmark Generator *(Phase 2)*:** Generates calibrated RGBA starfield pixel buffers for Orion, Summer Triangle, and Cassiopeia with Gaussian Airy disk PSFs — enabling headless vision pipeline testing without a real camera.
- ✨ **Image Preprocessing Pipeline *(Phase 2)*:** ITU-R BT.709 photopic luminance conversion, 4-neighbor cross-median hot-pixel suppression, and separable 3×3 Gaussian smoothing (`preprocessing.ts`). Full 1080p processed in ~31 ms.
- 🌓 **Adaptive Sky Background Estimation *(Phase 2)*:** Tiled mesh sky background estimation (histogram Median/MAD), continuous bilinear interpolation, and CFAR adaptive thresholding $T = B + k\sigma$ for light-pollution-immune star candidate detection (`background.ts`). Detects 100% of Orion stars through an 80-level skyglow gradient in ~52 ms end-to-end.
- ⭐ **Sub-Pixel Star Centroid Extraction *(Phase 2)*:** 8-connected component clustering and intensity-weighted center-of-mass spatial moment calculation (`centroidExtraction.ts`). Achieves sub-pixel astrometric precision within $\pm 0.03\text{ px}$ with second-order moment ellipticity filtering ($\varepsilon \le 0.55$) to reject satellite trails and cosmic rays in $< 5\text{ ms}$.
- 🎯 **Real-Time Star Candidate Debug Overlay (`StarOverlay.tsx`) *(Phase 2)*:** High-precision viewport projection mapping sensor coordinates to screen space with responsive reticle rings, sub-pixel center crosshairs, Astro Red Night Vision mode, and interactive candidate inspector cards displaying real-time FWHM, flux, and instrumental magnitude.
- 📐 **Scale- & Rotation-Invariant Asterism Extraction *(Phase 3)*:** Extracts $k$-nearest neighbor triangle graphs and computes normalized side ratios $(r_1, r_2)$, interior angles, moment of inertia, and cyclic winding parity in $< 1\text{ ms}$ (`triangleInvariants.ts`, `asterismGenerator.ts`).
- 🗂️ **2D Spatial Kd-Tree Catalog Index *(Phase 3)*:** Embedded 2,080 precomputed Hipparcos reference asterisms ($V \le 3.5$) indexed in a balanced 2D Kd-tree with **$\sim 6\,\mu\text{s}$** average range query latency (`spatialIndex.ts`, `catalogAsterisms.ts`).
- 🧭 **Lost-in-Space Asterism Matching & RANSAC Verifier *(Phase 3)*:** Scale-consistent identity voting, 2D-to-3D chirality parity checking, and pairwise angular RANSAC consensus solving arbitrary sky fields (Orion, Ursa Major, Summer Triangle) with $100\%$ star identity accuracy and immunity to $35\%$ spurious centroids in $\sim 1$–$10\text{ ms}$ (`asterismMatcher.ts`).
- 🎯 **Camera Attitude & WCS Calibration *(Phase 3)*:** Davenport's q-method quaternion solver with golden-section focal refinement achieving $< 0.0001^\circ$ boresight precision, $< 0.01\text{ px}$ reprojection RMSE, and exact invertible `celestialToPixel` / `pixelToCelestial` transforms in $\sim 1\text{ ms}$ (`attitudeSolver.ts`).
- 🗺️ **Dynamic Celestial Grid & Constellation Projection *(Phase 3)*:** Adaptive equatorial $(\text{RA}, \text{Dec})$ grid lines, embedded constellation stick-figures (Orion, Ursa Major, Cassiopeia, Summer Triangle, Cygnus, Leo, Scorpius, Crux, Gemini), and Cohen-Sutherland viewport clipping in $< 1.5\text{ ms}$ (`celestialProjection.ts`).

---

## 🏗️ Architecture Overview

```text
               Phone Hardware Sensors
        (GPS, Magnetometer, Accelerometer)
                         │
                         ▼
                   Sensor Engine
            (app/src/engines/sensor/)
           ┌─────────────┴─────────────┐
           ▼                           ▼
     Live GPS Coords           Device Heading & Pitch
  (Latitude, Longitude)          (Azimuth, Altitude)
           │                           │
           │ HTTP (lat, lon)           ▼
           ▼                    Orientation HUD
    FastAPI Backend             (Real-time aim)
   (backend/app/main.py)
    ┌──────┴──────────────────────────┐
    ▼                                 ▼
Astronomy Engine                 Star Service
(Skyfield + Hipparcos)      (Astrophysical Metadata)
    │                                 │
    ▼                                 ▼
Topocentric Alt / Az           Star Profile & Names
    │                                 │
    └────────────────┬────────────────┘
                     ▼
           Mobile User Interface
        (app/App.tsx + StarDetailModal)
```

For full architectural specifications, see [docs/architecture.md](docs/architecture.md).

---

## 📁 Repository Structure

```text
lumina-lens/
├── app/                      # React Native / Expo mobile application
│   ├── src/
│   │   ├── components/       # UI components (CameraViewfinder, ARSkyCanvas, StarOverlay, PlateSolveOverlay, SkyDomeView, StarDetailModal)
│   │   ├── engines/
│   │   │   ├── ar/           # AR Engine (Phase 4: sensor-fused attitude tracker & SLERP)
│   │   │   ├── plateSolving/ # Plate Solving Engine (Phase 3: invariants, Kd-tree, RANSAC matcher)
│   │   │   ├── sensor/       # Sensor Engine (GPS location & orientation hook)
│   │   │   └── vision/       # Vision Engine (Phase 2: frame acquisition, preprocessing, segmentation)
│   │   └── services/         # API client & TypeScript interfaces (api.ts)
│   ├── App.tsx               # Root application screen, HUD, 3-way view switcher & star list
│   └── package.json          # Mobile dependencies & Expo scripts
├── backend/                  # FastAPI Python backend
│   ├── app/
│   │   ├── api/              # API route controllers (sky.py, stars.py)
│   │   ├── engines/
│   │   │   └── astronomy/    # Skyfield ephemeris & Hipparcos computation
│   │   ├── models/           # Pydantic data schemas (star.py)
│   │   ├── services/         # Star metadata & enrichment (star_service.py)
│   │   └── main.py           # FastAPI entrypoint & CORS configuration
│   ├── de421.bsp             # JPL planetary & lunar ephemeris
│   ├── verify_astronomy.py   # Multi-observer astronomical verification runner
│   └── requirements.txt      # Python dependencies
├── docs/                     # Core architecture & roadmap documentation
└── research/                 # Phase research, analyses & step-by-step logs
    ├── notes/
    │   ├── Phase-0.md        # Astronomy fundamentals & system design
    │   ├── Phase-1/          # Step-by-step Phase 1 implementation logs (Steps 1–11)
    │   ├── Phase-2/          # Step-by-step Phase 2 implementation logs (Steps 1–6 complete)
    │   ├── Phase-3/          # Step-by-step Phase 3 implementation logs (Steps 1–6 complete)
    │   ├── Phase-4/          # Step-by-step Phase 4 implementation logs (Steps 1–5 complete)
    │   └── Phase-5/          # Step-by-step Phase 5 implementation logs (Step 1 active)
    ├── Backend-Architecture-analysis.md
    ├── Frontend-Architecture-analysis.md
    └── Frontend-Bankend-comms-analysis.md
```

---

## 🛠️ Getting Started

### 1. Prerequisites
- **Node.js** (v18+ recommended)
- **Python** (v3.10+ recommended)
- **Expo Go** app on your physical mobile device (or iOS Simulator / Android Emulator)

### 2. Backend Setup
```bash
cd backend

# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the FastAPI server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
Test health check at: `http://localhost:8000/health`  
Interactive API docs at: `http://localhost:8000/docs`  
Run verification suite: `python verify_astronomy.py`

### 3. Frontend Setup
```bash
cd app

# Install dependencies
npm install

# Start the Expo development server
npm start
```
- Press `w` to open in your web browser.
- Scan the QR code using the **Expo Go** app on iOS or Android.

---

## 🗺️ Project Roadmap

- [x] **Phase 0:** Research, celestial coordinate mechanics & architecture definition
- [x] **Phase 1:** Foundation, Sensor Engine & Sky Prediction System (Completed ✅)
- [x] **Phase 2:** Computer Vision & Real-time Star Detection (Completed ✅)
- [x] **Phase 3:** Plate Solving & Geometric Pattern Matching (Completed ✅)
- [x] **Phase 4:** Augmented Reality Canvas & Constellation Overlays (Completed ✅)
- [🔄] **Phase 5:** AI Astronomy Assistant & Deep Sky Exploration (Current Phase)

See [docs/roadmap.md](docs/roadmap.md) for detailed milestone tracking.

---

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.