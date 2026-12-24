# Step 4: Interactive AR Sky Canvas & Tap-to-Inspect

## Objective
Build the interactive Augmented Reality presentation layer (`ARSkyCanvas.tsx`) that renders an `ArSceneFrame` (from `arProjectionEngine.ts`) directly over the live camera viewfinder, supporting magnitude-scaled glowing star pins, constellation stick-figures, tappable constellation info badges, horizon compass beacons, zenith marker, Astro Red Night Vision mode, and tap-to-inspect star selection opening `StarDetailModal`.

---

## 1. Component Architecture

```text
ARSkyCanvas (Absolute Fill Overlay, pointerEvents="box-none")
 ├── Equatorial RA/Dec Grid Layer (optional, translucent cyan / crimson)
 ├── Local Horizon Polyline & 8-Point Cardinal Compass Beacons (N, NE, E...)
 ├── Zenith Overhead Crosshair & Badge ("ZENITH")
 ├── Constellation Layer
 │    ├── Stick-Figure Line Segments (24 constellations)
 │    └── Tappable Constellation Title Pills -> Displays Constellation Info Banner
 └── Magnitude-Scaled Star Layer
      ├── Glowing Aura Halos (for bright nav stars V <= 1.5)
      ├── Magnitude-Scaled Star Core Dots (r = 2.5 .. 9.0 px)
      ├── Prominent Star Name Labels
      └── 36px Minimum Touch Targets -> onSelectStar(star.hip) -> StarDetailModal
```

---

## 2. Ergonomics & Night-Vision Design

- **Touch Precision:** Every star marker uses a minimum $36 \times 36\text{ px}$ `TouchableOpacity` hitbox (`hitSlop` enabled) even when the visual star dot is $5\text{ px}$ across, ensuring effortless tapping in the dark.
- **Astro Red Night Vision Mode:** Shifts all grid lines, horizon beacons, constellation stick-figures, star cores, and labels to $> 620\text{ nm}$ crimson/ruby tones to preserve human scotopic dark adaptation.
- **Cross-Platform Rendering:** Uses pure React Native `<View>` line-transform primitives (matching `PlateSolveOverlay.tsx` and `StarOverlay.tsx`) for zero-dependency compatibility across iOS, Android, and Web.

---

## 3. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **TypeScript Build** | `npx tsc --noEmit` passes with 0 errors | Clean cross-platform integration |
| **Interactive Tap Routing** | Tapping any star pin invokes `onSelectStar(star.hip)` | Connects live camera AR directly to `StarDetailModal` |
| **Constellation Info** | Tapping any constellation pill resolves its `ConstellationRecord` | Surfaces season, brightest star, and description |
| **Night-Vision Compliance** | Full crimson/ruby palette when `nightMode={true}` | Preserves dark adaptation |
