# Step 2: Expanded Constellation Stick-Figure & Metadata Catalog

## Objective
Build a comprehensive, multi-hemisphere IAU constellation catalog (`constellationCatalog.ts`) containing stick-figure edge graphs (validated against embedded Hipparcos stars) alongside rich astronomical and cultural metadata (IAU 3-letter abbreviation, hemisphere, best viewing season, brightest alpha star, and concise astrophysical/mythological description).

---

## 1. Context & Motivation

In **Phase 3 Step 5** (`celestialProjection.ts`), we embedded a starter set of 9 constellation stick-figures. For **Phase 4 Augmented Reality**, stargazers in both the Northern and Southern hemispheres need a broad, well-curated catalog of iconic constellations covering all four seasons, including:
- **Northern Circumpolar & Spring:** Ursa Major, Ursa Minor, Cassiopeia, Draco, Cepheus, Bootes, Leo, Virgo.
- **Summer & Autumn:** Cygnus, Lyra, Aquila, Scorpius, Sagittarius, Pegasus, Andromeda, Perseus.
- **Winter:** Orion, Taurus, Gemini, Canis Major, Canis Minor, Auriga.
- **Southern Hemisphere:** Crux, Centaurus, Carina, Vela, Eridanus.

Every edge `[hipA, hipB]` in the catalog must reference valid stars present in `CATALOG_STAR_MAP` (`catalogStarsData.json`) so that every constellation renders cleanly with zero broken links.

---

## 2. Data Contracts & TypeScript Interfaces

```typescript
export type ConstellationHemisphere = "Northern" | "Southern" | "Equatorial";
export type ViewingSeason = "Spring" | "Summer" | "Autumn" | "Winter" | "Circumpolar";

export interface ConstellationRecord {
  id: string;                 // e.g., "ORI"
  name: string;               // e.g., "Orion"
  englishName: string;        // e.g., "The Hunter"
  hemisphere: ConstellationHemisphere;
  season: ViewingSeason;
  brightestStar: string;      // e.g., "Rigel"
  edges: Array<[number, number]>; // Validated Hipparcos ID pairs
  description: string;
}
```

---

## 3. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **Catalog Coverage** | $\ge 20$ major constellations across both hemispheres | Full all-sky seasonal AR coverage |
| **Referential Integrity** | $100\%$ of edge HIP IDs exist in `CATALOG_STAR_MAP` | Zero missing/broken constellation lines |
| **Lookup Latency** | $O(1)$ map lookup by ID or name | Instantaneous AR metadata retrieval |
| **Projection Compatibility** | Seamless integration with `celestialProjection.ts` | Unified constellation source for Phase 3 & 4 |
