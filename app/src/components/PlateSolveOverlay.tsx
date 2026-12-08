import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { PlateSolveResult } from "../engines/plateSolving/types";
import { mapFrameToScreen } from "../engines/vision/overlayMath";

export interface PlateSolveOverlayProps {
  solveResult: PlateSolveResult;
  frameWidth: number;
  frameHeight: number;
  viewWidth: number;
  viewHeight: number;
  nightMode?: boolean;
  showGrid?: boolean;
  showConstellations?: boolean;
}

interface ScreenLineProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  thickness?: number;
}

function ScreenLine({ x1, y1, x2, y2, color, thickness = 1.5 }: ScreenLineProps) {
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

export default function PlateSolveOverlay({
  solveResult,
  frameWidth,
  frameHeight,
  viewWidth,
  viewHeight,
  nightMode = false,
  showGrid = true,
  showConstellations = true,
}: PlateSolveOverlayProps) {
  if (
    !solveResult.solved ||
    !solveResult.projection ||
    viewWidth <= 0 ||
    viewHeight <= 0 ||
    frameWidth <= 0 ||
    frameHeight <= 0
  ) {
    return null;
  }

  const { projection, hypothesis } = solveResult;

  const gridColor = nightMode ? "rgba(239, 68, 68, 0.22)" : "rgba(56, 189, 248, 0.20)";
  const constLineColor = nightMode ? "rgba(248, 113, 113, 0.72)" : "rgba(167, 139, 250, 0.75)";
  const constLabelColor = nightMode ? "#fca5a5" : "#ddd6fe";
  const constBadgeBg = nightMode ? "rgba(69, 10, 10, 0.85)" : "rgba(30, 27, 75, 0.80)";
  const constBadgeBorder = nightMode ? "#b91c1c" : "#7c3aed";
  const starNameColor = nightMode ? "#fca5a5" : "#fde68a";
  const starBadgeBg = nightMode ? "rgba(45, 10, 10, 0.82)" : "rgba(15, 23, 42, 0.82)";

  const toScreen = (fx: number, fy: number) =>
    mapFrameToScreen(fx, fy, frameWidth, frameHeight, viewWidth, viewHeight);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* 1. Equatorial RA/Dec Grid Lines */}
      {showGrid &&
        projection.gridLines.map((line) =>
          line.segments.map((seg, idx) => {
            const p1 = toScreen(seg.x1, seg.y1);
            const p2 = toScreen(seg.x2, seg.y2);
            return (
              <ScreenLine
                key={`grid-${line.type}-${line.valueDeg}-${idx}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                color={gridColor}
                thickness={1}
              />
            );
          })
        )}

      {/* 2. Constellation Stick-Figure Lines & Labels */}
      {showConstellations &&
        projection.constellations.map((fig) => {
          const labelPos = fig.labelPosition
            ? toScreen(fig.labelPosition.x, fig.labelPosition.y)
            : null;
          return (
            <React.Fragment key={`const-${fig.name}`}>
              {fig.segments.map((seg, idx) => {
                const p1 = toScreen(seg.x1, seg.y1);
                const p2 = toScreen(seg.x2, seg.y2);
                return (
                  <ScreenLine
                    key={`const-${fig.name}-seg-${idx}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    color={constLineColor}
                    thickness={1.75}
                  />
                );
              })}

              {labelPos && (
                <View
                  style={[
                    styles.constellationPill,
                    {
                      left: labelPos.x - 36,
                      top: labelPos.y - 10,
                      backgroundColor: constBadgeBg,
                      borderColor: constBadgeBorder,
                    },
                  ]}
                >
                  <Text style={[styles.constellationLabel, { color: constLabelColor }]}>
                    {fig.name.toUpperCase()}
                  </Text>
                </View>
              )}
            </React.Fragment>
          );
        })}

      {/* 3. Matched Star Name Labels */}
      {hypothesis.correspondences.map((corr) => {
        const pt = toScreen(corr.obsX, corr.obsY);
        const label = corr.name ? `${corr.name}` : `HIP ${corr.hip}`;
        return (
          <View
            key={`match-${corr.hip}`}
            style={[
              styles.starLabelPill,
              {
                left: pt.x + 12,
                top: pt.y + 8,
                backgroundColor: starBadgeBg,
                borderColor: nightMode ? "#ef4444" : "#f59e0b",
              },
            ]}
          >
            <Text style={[styles.starLabelText, { color: starNameColor }]}>
              ✦ {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  constellationPill: {
    position: "absolute",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    zIndex: 18,
  },
  constellationLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  starLabelPill: {
    position: "absolute",
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    zIndex: 22,
  },
  starLabelText: {
    fontSize: 9,
    fontWeight: "700",
  },
});
