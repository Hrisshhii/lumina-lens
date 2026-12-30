import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { ArSceneFrame, ConstellationRecord } from "../engines/ar/types";
import { getConstellationByName } from "../engines/ar/constellationCatalog";

export interface ARSkyCanvasProps {
  scene: ArSceneFrame | null;
  nightMode?: boolean;
  showGrid?: boolean;
  showConstellations?: boolean;
  showHorizon?: boolean;
  showDsos?: boolean;
  onSelectStar?: (hipId: number) => void;
  onSelectConstellation?: (constellation: ConstellationRecord) => void;
  onSelectDso?: (dsoId: string) => void;
}

interface ArLineProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  thickness?: number;
}

function ArLine({ x1, y1, x2, y2, color, thickness = 1.5 }: ArLineProps) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  if (length < 1) return null;

  const angleRad = Math.atan2(dy, dx);
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: midX - length / 2,
        top: midY - thickness / 2,
        width: length,
        height: thickness,
        backgroundColor: color,
        transform: [{ rotate: `${angleRad}rad` }],
      }}
    />
  );
}

export default function ARSkyCanvas({
  scene,
  nightMode = false,
  showGrid = true,
  showConstellations = true,
  showHorizon = true,
  showDsos = true,
  onSelectStar,
  onSelectConstellation,
  onSelectDso,
}: ARSkyCanvasProps) {
  if (!scene) return null;

  // Color palette (Standard vs Astro Red Night Vision > 620 nm)
  const gridColor = nightMode ? "rgba(239, 68, 68, 0.18)" : "rgba(56, 189, 248, 0.18)";
  const horizonColor = nightMode ? "rgba(220, 38, 38, 0.55)" : "rgba(16, 185, 129, 0.55)";
  const beaconBg = nightMode ? "rgba(69, 10, 10, 0.88)" : "rgba(6, 78, 59, 0.85)";
  const beaconBorder = nightMode ? "#ef4444" : "#10b981";
  const beaconText = nightMode ? "#fca5a5" : "#6ee7b7";
  const constLineColor = nightMode ? "rgba(248, 113, 113, 0.72)" : "rgba(167, 139, 250, 0.75)";
  const constPillBg = nightMode ? "rgba(69, 10, 10, 0.85)" : "rgba(30, 27, 75, 0.82)";
  const constPillBorder = nightMode ? "#b91c1c" : "#8b5cf6";
  const constPillText = nightMode ? "#fca5a5" : "#ddd6fe";
  const starCoreColor = nightMode ? "#ef4444" : "#f8fafc";
  const navStarCoreColor = nightMode ? "#f87171" : "#fde047";
  const navHaloColor = nightMode ? "rgba(239, 68, 68, 0.25)" : "rgba(250, 204, 21, 0.24)";
  const starLabelColor = nightMode ? "#fca5a5" : "#e2e8f0";

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {/* 1. Equatorial RA/Dec Grid */}
      {showGrid &&
        scene.gridLines.map((line) =>
          line.segments.map((seg, idx) => (
            <ArLine
              key={`ar-grid-${line.type}-${line.valueDeg}-${idx}`}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              color={gridColor}
              thickness={1}
            />
          ))
        )}

      {/* 2. Local Horizon Polyline & Cardinal Compass Beacons */}
      {showHorizon && (
        <>
          {scene.horizonSegments.map((seg, idx) => (
            <ArLine
              key={`ar-horizon-${idx}`}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              color={horizonColor}
              thickness={1.5}
            />
          ))}

          {scene.horizonBeacons.map((beacon) => (
            <View
              key={`ar-beacon-${beacon.label}`}
              pointerEvents="none"
              style={[
                styles.beaconPill,
                {
                  left: beacon.x - 14,
                  top: beacon.y - 10,
                  backgroundColor: beaconBg,
                  borderColor: beaconBorder,
                },
              ]}
            >
              <Text style={[styles.beaconText, { color: beaconText }]}>
                {beacon.label}
              </Text>
            </View>
          ))}

          {scene.zenithPosition && (
            <View
              pointerEvents="none"
              style={[
                styles.zenithBadge,
                {
                  left: scene.zenithPosition.x - 28,
                  top: scene.zenithPosition.y - 10,
                  borderColor: nightMode ? "#ef4444" : "#38bdf8",
                },
              ]}
            >
              <Text style={[styles.zenithText, { color: nightMode ? "#fca5a5" : "#7dd3fc" }]}>
                ⊕ ZENITH
              </Text>
            </View>
          )}
        </>
      )}

      {/* 3. Constellation Stick-Figures & Tappable Title Pills */}
      {showConstellations &&
        scene.constellations.map((fig) => (
          <React.Fragment key={`ar-const-${fig.name}`}>
            {fig.segments.map((seg, idx) => (
              <ArLine
                key={`ar-const-${fig.name}-seg-${idx}`}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                color={constLineColor}
                thickness={1.6}
              />
            ))}

            {fig.labelPosition && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  const record = getConstellationByName(fig.name);
                  if (record) onSelectConstellation?.(record);
                }}
                style={[
                  styles.constPill,
                  {
                    left: fig.labelPosition.x - 36,
                    top: fig.labelPosition.y - 10,
                    backgroundColor: constPillBg,
                    borderColor: constPillBorder,
                  },
                ]}
              >
                <Text style={[styles.constPillText, { color: constPillText }]}>
                  {fig.name.toUpperCase()}
                </Text>
              </TouchableOpacity>
            )}
          </React.Fragment>
        ))}

      {/* 4. Magnitude-Scaled Interactive Star Pins */}
      {scene.stars.map((star) => {
        const diameter = star.radiusPx * 2;
        const haloDiameter = star.isBrightNavStar ? diameter + 10 : diameter;
        const touchSize = Math.max(36, haloDiameter + 8);

        return (
          <React.Fragment key={`ar-star-${star.hip}`}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onSelectStar?.(star.hip)}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={[
                styles.starTouchTarget,
                {
                  left: star.x - touchSize / 2,
                  top: star.y - touchSize / 2,
                  width: touchSize,
                  height: touchSize,
                },
              ]}
            >
              {star.isBrightNavStar && (
                <View
                  style={{
                    position: "absolute",
                    width: haloDiameter,
                    height: haloDiameter,
                    borderRadius: haloDiameter / 2,
                    backgroundColor: navHaloColor,
                  }}
                />
              )}
              <View
                style={{
                  width: diameter,
                  height: diameter,
                  borderRadius: star.radiusPx,
                  backgroundColor: star.isBrightNavStar ? navStarCoreColor : starCoreColor,
                }}
              />
            </TouchableOpacity>

            {star.name && (
              <View
                pointerEvents="none"
                style={[
                  styles.starNameWrap,
                  {
                    left: star.x + star.radiusPx + 5,
                    top: star.y - 7,
                  },
                ]}
              >
                <Text style={[styles.starNameText, { color: starLabelColor }]}>
                  {star.name}
                </Text>
              </View>
            )}
          </React.Fragment>
        );
      })}

      {/* 5. Deep-Sky Objects (Galaxies, Nebulae, Clusters) */}
      {showDsos &&
        scene.dsos?.map((dso) => {
          const isGalaxy = dso.objectType === "Galaxy";
          const isNebula =
            dso.objectType === "Emission Nebula" ||
            dso.objectType === "Planetary Nebula" ||
            dso.objectType === "Supernova Remnant";
          const dsoColor = nightMode
            ? isGalaxy
              ? "#f87171"
              : "#ef4444"
            : isGalaxy
            ? "#c084fc"
            : isNebula
            ? "#2dd4bf"
            : "#60a5fa";

          return (
            <React.Fragment key={`ar-dso-${dso.id}`}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onSelectDso?.(dso.id)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                style={[
                  styles.dsoTouchTarget,
                  {
                    left: dso.x - 17,
                    top: dso.y - 17,
                  },
                ]}
              >
                <View
                  style={{
                    width: isGalaxy ? 18 : 14,
                    height: isGalaxy ? 11 : 14,
                    borderRadius: isNebula ? 3 : 9,
                    borderWidth: 1.5,
                    borderStyle: isNebula ? "solid" : "dashed",
                    borderColor: dsoColor,
                    transform: isGalaxy ? [{ rotate: "-25deg" }] : undefined,
                    backgroundColor: "rgba(15, 23, 42, 0.25)",
                  }}
                />
              </TouchableOpacity>

              <View
                pointerEvents="none"
                style={[
                  styles.dsoLabelWrap,
                  {
                    left: dso.x + 11,
                    top: dso.y - 8,
                    borderColor: dsoColor,
                  },
                ]}
              >
                <Text style={[styles.dsoLabelText, { color: dsoColor }]}>
                  {dso.id} · {dso.name}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  beaconPill: {
    position: "absolute",
    width: 28,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 14,
  },
  beaconText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  zenithBadge: {
    position: "absolute",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    zIndex: 14,
  },
  zenithText: {
    fontSize: 8.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  constPill: {
    position: "absolute",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    zIndex: 18,
  },
  constPillText: {
    fontSize: 8.5,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  starTouchTarget: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 20,
  },
  starNameWrap: {
    position: "absolute",
    backgroundColor: "rgba(2, 6, 23, 0.65)",
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    zIndex: 21,
  },
  starNameText: {
    fontSize: 9,
    fontWeight: "700",
  },
  dsoTouchTarget: {
    position: "absolute",
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 19,
  },
  dsoLabelWrap: {
    position: "absolute",
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    zIndex: 19,
  },
  dsoLabelText: {
    fontSize: 8.5,
    fontWeight: "700",
  },
});
