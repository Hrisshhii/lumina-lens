# Step 1: Deep-Sky Object (Messier & NGC) Catalog Engine

## Objective
Extend both the **FastAPI backend** (`backend/app/services/dso_service.py`, `backend/app/api/dso.py`) and the **on-device TypeScript engine** (`app/src/engines/ar/dsoCatalog.ts`) with a curated catalog of prominent **Messier & NGC Deep-Sky Objects (DSOs)** — including galaxies, emission/planetary nebulae, supernova remnants, globular clusters, and open clusters — with real-time topocentric `(Alt, Az)` visibility filtering.

---

## 1. Data Contracts

### Backend Pydantic Model (`backend/app/models/dso.py`)
- `id`: Canonical catalog identifier (e.g., `"M31"`, `"M42"`, `"NGC5139"`)
- `name`: Common name (e.g., `"Andromeda Galaxy"`, `"Orion Nebula"`)
- `ngc_id`: Cross-referenced NGC/IC designation
- `object_type`: `"Galaxy" | "Emission Nebula" | "Planetary Nebula" | "Supernova Remnant" | "Globular Cluster" | "Open Cluster"`
- `constellation`: Parent IAU constellation
- `ra_degrees`, `dec_degrees`: J2000 equatorial coordinates
- `magnitude`: Integrated apparent visual magnitude
- `angular_size_arcmin`: Apparent angular diameter in arcminutes
- `distance_ly`: Physical distance in light-years
- `description`: Observing tips & astrophysical summary

---

## 2. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **Catalog Coverage** | $\ge 25$ iconic Messier & NGC DSOs across both hemispheres | Covers galaxies, nebulae, & clusters year-round |
| **Topocentric Accuracy** | Exact Skyfield/LST `(Alt, Az)` horizon filtering (`Alt > 0°`) | Matches Phase 1 Astronomy Engine precision |
| **API Endpoints** | `GET /dso/visible` and `GET /dso/{dso_id}` returning 200 / 404 | Clean REST contract for mobile client |
| **TypeScript & Python Parity** | Identical IDs, coordinates, and types across frontend & backend | Seamless AR & backend synchronization |
