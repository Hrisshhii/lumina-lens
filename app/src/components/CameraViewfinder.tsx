import React, { useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, LayoutChangeEvent, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import { DeviceOrientation } from "../engines/sensor";
import { Star } from "../services/api";
import {CapturedFrame,FrameResolutionPreset,PreprocessingResult,SegmentationResult,StarCentroid,CentroidExtractionResult,acquireCameraFrame,createSyntheticFrame,preprocessFrame,segmentLuminanceFrame,extractStarCentroids,generateSyntheticRgba,BENCHMARK_ASTERISMS,} from "../engines/vision";
import { solvePlate, type PlateSolveResult } from "../engines/plateSolving";
import { ArAttitudeTracker, buildArSceneFrame, getDsoById, type ConstellationRecord, type DsoRecord } from "../engines/ar";
import StarOverlay from "./StarOverlay";
import PlateSolveOverlay from "./PlateSolveOverlay";
import ARSkyCanvas from "./ARSkyCanvas";

interface CameraViewfinderProps {
  orientation: DeviceOrientation;
  observer?: {
    latitude: number;
    longitude: number;
  };
  stars?: Star[];
  onSelectStar?: (hipId: number) => void;
  onFrameAcquired?: (frame: CapturedFrame) => void;
}

const BENCHMARK_KEYS = Object.keys(BENCHMARK_ASTERISMS) as Array<keyof typeof BENCHMARK_ASTERISMS>;

export default function CameraViewfinder({
  orientation,
  observer = { latitude: 18.5204, longitude: 73.8567 },
  stars = [],
  onSelectStar,
  onFrameAcquired,
}: CameraViewfinderProps) {
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [showReticle, setShowReticle] = useState(true);
  const [nightMode, setNightMode] = useState(false); // Astro Red Night Vision Mode

  // Phase 2 Step 2: Frame Acquisition state
  const [capturing, setCapturing] = useState(false);
  const [latestFrame, setLatestFrame] = useState<CapturedFrame | null>(null);
  const [resolutionPreset, setResolutionPreset] = useState<FrameResolutionPreset>("standard_1080p");
  const [benchmarkIndex, setBenchmarkIndex] = useState(0);

  // Phase 2 Step 3: Preprocessing state
  const [preprocessing, setPreprocessing] = useState(false);
  const [preprocessedResult, setPreprocessedResult] = useState<PreprocessingResult | null>(null);

  // Phase 2 Step 4: Background Estimation & Adaptive Segmentation state
  const [segmenting, setSegmenting] = useState(false);
  const [segmentationResult, setSegmentationResult] = useState<SegmentationResult | null>(null);

  // Phase 2 Step 5: Blob Detection & Sub-Pixel Centroid Extraction state
  const [extractingCentroids, setExtractingCentroids] = useState(false);
  const [centroidResult, setCentroidResult] = useState<CentroidExtractionResult | null>(null);

  // Phase 2 Step 6: Star Candidate Debug Overlay state
  const [showStarOverlay, setShowStarOverlay] = useState(true);
  const [selectedStarCandidate, setSelectedStarCandidate] = useState<StarCentroid | null>(null);
  const [viewLayout, setViewLayout] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  // Phase 3 Step 6: Plate Solving state
  const [solvingPlate, setSolvingPlate] = useState(false);
  const [plateSolveResult, setPlateSolveResult] = useState<PlateSolveResult | null>(null);
  const [showPlateOverlay, setShowPlateOverlay] = useState(true);

  // Phase 4 Step 5: Live Augmented Reality state
  const arTrackerRef = useRef(new ArAttitudeTracker({ slerpAlpha: 0.35, defaultFovXDeg: 48 }));
  const [showLiveAr, setShowLiveAr] = useState(true);
  const [showArConstellations, setShowArConstellations] = useState(true);
  const [showArHorizon, setShowArHorizon] = useState(true);
  const [showArGrid, setShowArGrid] = useState(false);
  const [showArDsos, setShowArDsos] = useState(true);
  const [arCalibrated, setArCalibrated] = useState(false);
  const [selectedConstellation, setSelectedConstellation] = useState<ConstellationRecord | null>(null);
  const [selectedDso, setSelectedDso] = useState<DsoRecord | null>(null);

  const toggleFacing = () => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };

  const isSkyFacing = orientation.available && orientation.altitude > 20;

  // Handle live camera shutter tap
  const handleShutterCapture = async () => {
    if (capturing) return;
    setCapturing(true);
    setPreprocessedResult(null);
    setSegmentationResult(null);
    setCentroidResult(null);
    setSelectedStarCandidate(null);
    setPlateSolveResult(null);
    try {
      const frame = await acquireCameraFrame(
        cameraRef,
        observer,
        { azimuth: orientation.azimuth, altitude: orientation.altitude },
        { preset: resolutionPreset }
      );
      setLatestFrame(frame);
      onFrameAcquired?.(frame);
    } catch (err) {
      console.warn("[CameraViewfinder] Capture error:", err);
    } finally {
      setCapturing(false);
    }
  };

  // Handle synthetic benchmark asterism injection
  const handleInjectBenchmark = () => {
    const nextIndex = (benchmarkIndex + 1) % BENCHMARK_KEYS.length;
    setBenchmarkIndex(nextIndex);
    setPreprocessedResult(null);
    setSegmentationResult(null);
    setCentroidResult(null);
    setSelectedStarCandidate(null);
    setPlateSolveResult(null);
    const key = BENCHMARK_KEYS[benchmarkIndex];
    const frame = createSyntheticFrame(
      key,
      observer,
      { azimuth: orientation.azimuth, altitude: orientation.altitude }
    );
    setLatestFrame(frame);
    onFrameAcquired?.(frame);
  };

  // Run Phase 2 Step 3 Preprocessing pipeline on the current frame
  const handlePreprocess = () => {
    if (!latestFrame || preprocessing) return;
    setPreprocessing(true);
    setSegmentationResult(null);
    setCentroidResult(null);
    setSelectedStarCandidate(null);
    setPlateSolveResult(null);
    setTimeout(() => {
      try {
        let rgba: Uint8ClampedArray;
        const width = Math.min(latestFrame.width, 960);
        const height = Math.round(width / latestFrame.aspectRatio);

        if (latestFrame.source === "synthetic") {
          const targetName = latestFrame.metadata?.targetConstellation?.toLowerCase() || "";
          const constellationKey = targetName.includes("summer")
            ? "summer_triangle"
            : targetName.includes("cassiopeia")
            ? "cassiopeia"
            : "orion";

          const config = BENCHMARK_ASTERISMS[constellationKey] || BENCHMARK_ASTERISMS.orion;
          rgba = generateSyntheticRgba(config, width, height);
        } else {
          rgba = new Uint8ClampedArray(width * height * 4);
          rgba.fill(14);
        }

        const result = preprocessFrame(rgba, width, height, {
          enableHotPixelRemoval: true,
          enableGaussianBlur: true,
        });
        setPreprocessedResult(result);
      } catch (err) {
        console.warn("[CameraViewfinder] Preprocessing error:", err);
      } finally {
        setPreprocessing(false);
      }
    }, 10);
  };

  // Run Phase 2 Step 4 Background Estimation & Adaptive Segmentation
  const handleSegment = () => {
    if (!preprocessedResult || segmenting) return;
    setSegmenting(true);
    setCentroidResult(null);
    setSelectedStarCandidate(null);
    setPlateSolveResult(null);
    setTimeout(() => {
      try {
        const result = segmentLuminanceFrame(preprocessedResult.buffer, {
          tileSize: 32,
          sigmaMultiplier: 3.2,
          minNetIntensity: 5,
        });
        setSegmentationResult(result);
      } catch (err) {
        console.warn("[CameraViewfinder] Segmentation error:", err);
      } finally {
        setSegmenting(false);
      }
    }, 10);
  };

  // Run Phase 2 Step 5 Blob Detection & Sub-Pixel Centroid Extraction
  const handleExtractCentroids = () => {
    if (!segmentationResult || extractingCentroids) return;
    setExtractingCentroids(true);
    setPlateSolveResult(null);
    setTimeout(() => {
      try {
        const result = extractStarCentroids(
          segmentationResult.starMask,
          segmentationResult.netLuminance,
          {
            minPixelCount: 2,
            maxEllipticity: 0.55,
            minFlux: 12.0,
          },
          segmentationResult.backgroundMesh.globalStdDev
        );
        setCentroidResult(result);
      } catch (err) {
        console.warn("[CameraViewfinder] Centroid extraction error:", err);
      } finally {
        setExtractingCentroids(false);
      }
    }, 10);
  };

  // Run Phase 3 Lost-in-Space Plate Solving Pipeline
  const handleSolvePlate = () => {
    if (!centroidResult || !latestFrame || solvingPlate) return;
    setSolvingPlate(true);
    setTimeout(() => {
      try {
        const result = solvePlate(
          centroidResult.stars,
          latestFrame.width,
          latestFrame.height
        );
        setPlateSolveResult(result);
        if (result.solved && result.wcs) {
          arTrackerRef.current.lockWcsCalibration(result.wcs, {
            azimuthDeg: orientation.azimuth,
            altitudeDeg: orientation.altitude,
            latitudeDeg: observer.latitude,
            longitudeDeg: observer.longitude,
            timestampMs: latestFrame.timestamp,
          });
          setArCalibrated(true);
        }
      } catch (err) {
        console.warn("[CameraViewfinder] Plate solving error:", err);
      } finally {
        setSolvingPlate(false);
      }
    }, 10);
  };

  // Phase 4: Compute live sensor-fused AR scene frame
  const arScene = useMemo(() => {
    if (!showLiveAr || viewLayout.width <= 0 || viewLayout.height <= 0) {
      return null;
    }
    const az = orientation.available ? orientation.azimuth : 180;
    const alt = orientation.available ? orientation.altitude : 35;
    const wcs = arTrackerRef.current.updateFromSensor(
      {
        azimuthDeg: az,
        altitudeDeg: alt,
        latitudeDeg: observer.latitude,
        longitudeDeg: observer.longitude,
      },
      Math.max(800, Math.round(viewLayout.width)),
      Math.max(600, Math.round(viewLayout.height))
    );
    return buildArSceneFrame(wcs, {
      latitudeDeg: observer.latitude,
      longitudeDeg: observer.longitude,
      viewWidth: viewLayout.width,
      viewHeight: viewLayout.height,
      includeConstellations: showArConstellations,
      includeHorizon: showArHorizon,
      includeGrid: showArGrid,
      includeDsos: showArDsos,
    });
  }, [
    showLiveAr,
    viewLayout.width,
    viewLayout.height,
    orientation.available,
    orientation.azimuth,
    orientation.altitude,
    observer.latitude,
    observer.longitude,
    showArConstellations,
    showArHorizon,
    showArGrid,
    showArDsos,
    arCalibrated,
  ]);



  // 1. Permission Loading State
  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#38bdf8" />
        <Text style={styles.loadingText}>Initializing camera subsystem…</Text>
      </View>
    );
  }

  // 2. Permission Denied / Not Granted State
  if (!permission.granted) {
    return (
      <View style={styles.permissionCardContainer}>
        <View style={styles.permissionCard}>
          <Text style={styles.permissionIcon}>📷</Text>
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionBody}>
            Lumina Lens uses the rear camera to align astronomical coordinate grids
            with the live night sky and detect celestial bodies in real time.
          </Text>

          <TouchableOpacity
            style={styles.permissionButton}
            onPress={requestPermission}
            activeOpacity={0.8}
          >
            <Text style={styles.permissionButtonText}>Grant Camera Permission</Text>
          </TouchableOpacity>

          {/* Quick fallback: Test synthetic field without permissions */}
          <TouchableOpacity
            style={styles.benchmarkFallbackButton}
            onPress={handleInjectBenchmark}
            activeOpacity={0.8}
          >
            <Text style={styles.benchmarkFallbackText}>⚡ Test Synthetic Starfield</Text>
          </TouchableOpacity>

          <Text style={styles.permissionFootnote}>
            No photos or videos are stored without your permission. Processing runs locally on device.
          </Text>
        </View>
      </View>
    );
  }

  const isWeb = Platform.OS === "web";
  const currentBenchmarkName = BENCHMARK_ASTERISMS[BENCHMARK_KEYS[benchmarkIndex]]?.name || "Orion";

  return (
    <View
      style={[styles.container, nightMode && styles.nightModeContainer]}
      onLayout={(e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout;
        setViewLayout({ width, height });
      }}
    >
      {/* Live Camera Feed */}
      <View style={styles.cameraWrapper}>
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing}>
          {/* Subtle dark-sky contrast vignette */}
          <View
            style={[
              styles.vignetteOverlay,
              nightMode && styles.nightModeVignette,
            ]}
          />
        </CameraView>
      </View>

      {/* Phase 4: Live Interactive AR Sky Canvas */}
      {showLiveAr && arScene && !(showPlateOverlay && plateSolveResult?.solved) && (
        <ARSkyCanvas
          scene={arScene}
          nightMode={nightMode}
          showGrid={showArGrid}
          showConstellations={showArConstellations}
          showHorizon={showArHorizon}
          showDsos={showArDsos}
          onSelectStar={onSelectStar}
          onSelectConstellation={(record) => {
            setSelectedDso(null);
            setSelectedConstellation(record);
          }}
          onSelectDso={(dsoId) => {
            const dso = getDsoById(dsoId);
            if (dso) {
              setSelectedConstellation(null);
              setSelectedDso(dso);
            }
          }}
        />
      )}

      {/* Phase 3 Step 6: Plate Solving Celestial & Constellation Overlay */}
      {showPlateOverlay && plateSolveResult?.solved && latestFrame && viewLayout.width > 0 && (
        <PlateSolveOverlay
          solveResult={plateSolveResult}
          frameWidth={latestFrame.width}
          frameHeight={latestFrame.height}
          viewWidth={viewLayout.width}
          viewHeight={viewLayout.height}
          nightMode={nightMode}
        />
      )}

      {/* Phase 2 Step 6: Star Candidate Debug Overlay */}
      {showStarOverlay && centroidResult && latestFrame && viewLayout.width > 0 && (
        <StarOverlay
          stars={centroidResult.stars}
          frameWidth={latestFrame.width}
          frameHeight={latestFrame.height}
          viewWidth={viewLayout.width}
          viewHeight={viewLayout.height}
          selectedStarId={selectedStarCandidate?.id}
          onSelectStar={(star) => setSelectedStarCandidate(star)}
          nightMode={nightMode}
          showLabels={true}
        />
      )}

      {/* Astro Crosshair & Reticle Overlay */}
      {showReticle && (
        <View pointerEvents="none" style={styles.reticleContainer}>
          <View
            style={[
              styles.reticleOuterCircle,
              nightMode && styles.redBorder,
            ]}
          />
          <View
            style={[
              styles.reticleInnerCircle,
              nightMode && styles.redBorder,
            ]}
          />
          <View
            style={[
              styles.reticleAxisV,
              nightMode && styles.redBackground,
            ]}
          />
          <View
            style={[
              styles.reticleAxisH,
              nightMode && styles.redBackground,
            ]}
          />
          <View
            style={[
              styles.reticleCenterDot,
              nightMode && styles.redBackground,
            ]}
          />
        </View>
      )}

      {/* Top Floating Sensor HUD */}
      <View style={styles.topHudContainer}>
        <View style={[styles.hudBadge, nightMode && styles.nightModeBadge]}>
          <View style={styles.hudItem}>
            <Text style={[styles.hudLabel, nightMode && styles.redTextFaint]}>HEADING</Text>
            <Text style={[styles.hudValue, nightMode && styles.redText]}>
              {orientation.available ? `${Math.round(orientation.azimuth)}°` : "—"}
            </Text>
          </View>
          <View style={styles.hudDivider} />
          <View style={styles.hudItem}>
            <Text style={[styles.hudLabel, nightMode && styles.redTextFaint]}>ELEVATION</Text>
            <Text style={[styles.hudValue, nightMode && styles.redText]}>
              {orientation.available ? `${Math.round(orientation.altitude)}°` : "—"}
            </Text>
          </View>
          <View style={styles.hudDivider} />
          <View style={styles.hudItem}>
            <Text style={[styles.hudLabel, nightMode && styles.redTextFaint]}>AIM</Text>
            <Text
              style={[
                styles.hudValue,
                isSkyFacing ? styles.skyAim : styles.horizonAim,
                nightMode && styles.redText,
              ]}
            >
              {isSkyFacing ? "🌌 Sky" : "🔭 Horizon"}
            </Text>
          </View>
        </View>

        <View style={styles.topBadgesRow}>
          {isWeb && (
            <View style={styles.webPill}>
              <Text style={styles.webPillText}>🌐 Web Live Feed</Text>
            </View>
          )}

          {/* Resolution Badge */}
          <TouchableOpacity style={[styles.resPill, nightMode && styles.nightModeBadge]}
            onPress={() =>
              setResolutionPreset((prev) =>
                prev === "standard_1080p" ? "preview_720p" : "standard_1080p"
              )
            }
          >
            <Text style={[styles.resPillText, nightMode && styles.redText]}>
              {resolutionPreset === "standard_1080p" ? "1080p FHD" : "720p HD"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Captured Frame Preview Card (Phase 2 Steps 2 & 3) */}
      {latestFrame && (
        <View style={[styles.frameCard, nightMode && styles.nightModeBadge]}>
          <Image
            source={{ uri: latestFrame.uri }}
            style={styles.frameThumbnail}
            resizeMode="cover"
          />
          <View style={styles.frameInfoCol}>
            <View style={styles.frameHeaderRow}>
              <Text style={[styles.frameTitle, nightMode && styles.redText]}>
                {latestFrame.source === "synthetic"
                  ? `⚡ ${latestFrame.metadata?.targetConstellation || "Synthetic Field"}`
                  : "📷 Live Sky Frame"}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setLatestFrame(null);
                  setPreprocessedResult(null);
                  setSegmentationResult(null);
                  setCentroidResult(null);
                  setSelectedStarCandidate(null);
                  setPlateSolveResult(null);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.frameCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.frameSubText}>
              {latestFrame.width}×{latestFrame.height} • {latestFrame.aspectRatio.toFixed(2)}:1
            </Text>

            {/* Preprocessing Actions & Results (Step 3) */}
            {preprocessedResult ? (
              <View style={styles.preprocessMetricsBox}>
                <View style={styles.metricsRow}>
                  <View style={styles.preprocessBadge}>
                    <Text style={styles.preprocessBadgeText}>
                      ✨ Y ({preprocessedResult.executionTimeMs.toFixed(0)}ms)
                    </Text>
                  </View>
                  {!segmentationResult && (
                    <TouchableOpacity
                      style={[styles.segmentBtn, nightMode && styles.nightModeButton]}
                      onPress={handleSegment} disabled={segmenting} activeOpacity={0.7}
                    >
                      {segmenting ? (
                        <ActivityIndicator size="small" color="#a78bfa" />
                      ) : (
                        <Text style={styles.segmentBtnText}>🌓 Segment (Step 4)</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={styles.preprocessStatsText}>
                  Y: [{preprocessedResult.buffer.min}..{preprocessedResult.buffer.max}] • μ: {preprocessedResult.buffer.mean.toFixed(1)} • σ: {preprocessedResult.buffer.stdDev.toFixed(1)}
                </Text>

                {/* Segmentation Actions & Results (Step 4 & 5) */}
                {segmentationResult && (
                  <View style={styles.segmentMetricsBox}>
                    <View style={styles.metricsRow}>
                      <View style={styles.segmentBadge}>
                        <Text style={styles.segmentBadgeText}>
                          🌓 CFAR ({segmentationResult.executionTimeMs.toFixed(0)}ms)
                        </Text>
                      </View>
                      {!centroidResult && (
                        <TouchableOpacity
                          style={[styles.centroidBtn, nightMode && styles.nightModeButton]}
                          onPress={handleExtractCentroids}
                          disabled={extractingCentroids}
                          activeOpacity={0.7}
                        >
                          {extractingCentroids ? (
                            <ActivityIndicator size="small" color="#f59e0b" />
                          ) : (
                            <Text style={styles.centroidBtnText}>⭐ Centroids (Step 5)</Text>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                    <Text style={styles.segmentStatsText}>
                      Bg: {segmentationResult.backgroundMesh.globalMedian.toFixed(1)} • Stars: {segmentationResult.candidatePixelCount} px
                    </Text>

                    {/* Centroid Extraction Results (Step 5 & 6) */}
                    {centroidResult && (
                      <View style={styles.centroidMetricsBox}>
                        <View style={styles.metricsRow}>
                          <View style={styles.centroidBadge}>
                            <Text style={styles.centroidBadgeText}>
                              ⭐ Centroids ({centroidResult.executionTimeMs.toFixed(0)}ms)
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={[
                              styles.overlayToggleBtn,
                              showStarOverlay && styles.overlayToggleBtnActive,
                              nightMode && styles.nightModeButton,
                            ]}
                            onPress={() => setShowStarOverlay((prev) => !prev)}
                            activeOpacity={0.7}
                          >
                            <Text style={[styles.overlayToggleBtnText, nightMode && styles.redText]}>
                              {showStarOverlay ? "👁️ Hide Overlay" : "👁️ Show Overlay"}
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <Text style={styles.centroidStatsText}>
                          {centroidResult.stars.length} stars resolved • Top Flux: {centroidResult.stars[0]?.flux ?? 0}
                        </Text>

                        {/* Phase 3 Plate Solving Action & Diagnostics */}
                        <View style={styles.plateSolveBox}>
                          {!plateSolveResult ? (
                            <TouchableOpacity
                              style={[styles.plateSolveBtn, nightMode && styles.nightModeButton]}
                              onPress={handleSolvePlate}
                              disabled={solvingPlate}
                              activeOpacity={0.7}
                            >
                              {solvingPlate ? (
                                <ActivityIndicator size="small" color="#c084fc" />
                              ) : (
                                <Text style={styles.plateSolveBtnText}>🧭 Solve Plate (Phase 3)</Text>
                              )}
                            </TouchableOpacity>
                          ) : (
                            <View>
                              <View style={styles.metricsRow}>
                                <View style={plateSolveResult.solved ? styles.plateBadge : styles.plateFailBadge}>
                                  <Text style={plateSolveResult.solved ? styles.plateBadgeText : styles.plateFailText}>
                                    {plateSolveResult.solved
                                      ? `🧭 Solved (${plateSolveResult.totalTimeMs.toFixed(1)}ms)`
                                      : "🧭 No Sky Match"}
                                  </Text>
                                </View>
                                {plateSolveResult.solved && (
                                  <TouchableOpacity
                                    style={[
                                      styles.overlayToggleBtn,
                                      showPlateOverlay && styles.overlayToggleBtnActive,
                                      nightMode && styles.nightModeButton,
                                    ]}
                                    onPress={() => setShowPlateOverlay((prev) => !prev)}
                                    activeOpacity={0.7}
                                  >
                                    <Text style={[styles.overlayToggleBtnText, nightMode && styles.redText]}>
                                      {showPlateOverlay ? "🌌 Hide Sky" : "🌌 Show Sky"}
                                    </Text>
                                  </TouchableOpacity>
                                )}
                              </View>
                              {plateSolveResult.solved && plateSolveResult.wcs ? (
                                <Text style={styles.plateStatsText}>
                                  RA {plateSolveResult.wcs.centerRaDeg.toFixed(1)}° • Dec {plateSolveResult.wcs.centerDecDeg.toFixed(1)}° • FOV {plateSolveResult.wcs.fovXDeg.toFixed(1)}° • {plateSolveResult.hypothesis.inlierCount}★ ({plateSolveResult.wcs.reprojectionRmsePx}px)
                                </Text>
                              ) : (
                                <Text style={styles.plateStatsText}>
                                  Matched {plateSolveResult.hypothesis.inlierCount} stars (need ≥ 5 bright catalog stars)
                                </Text>
                              )}
                            </View>
                          )}
                        </View>

                        {/* Selected Star Candidate Inspector Badge (Step 6) */}
                        {selectedStarCandidate && (
                          <View style={[styles.starInspectorCard, nightMode && styles.nightModeBadge]}>
                            <View style={styles.starInspectorHeader}>
                              <Text style={[styles.starInspectorTitle, nightMode && styles.redText]}>
                                Star Candidate #{selectedStarCandidate.id}
                              </Text>
                              <TouchableOpacity onPress={() => setSelectedStarCandidate(null)}>
                                <Text style={styles.starInspectorClose}>✕</Text>
                              </TouchableOpacity>
                            </View>
                            <Text style={styles.starInspectorDetails}>
                              Center: ({selectedStarCandidate.x}, {selectedStarCandidate.y}) • FWHM: {selectedStarCandidate.fwhm}px
                            </Text>
                            <Text style={styles.starInspectorDetails}>
                              Flux: {selectedStarCandidate.flux} • Ellipticity: {selectedStarCandidate.ellipticity} • Mag: {selectedStarCandidate.instrumentalMagnitude}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.preprocessActionRow}>
                <Text style={[styles.frameOrientationText, nightMode && styles.redTextFaint]}>
                  Az {Math.round(latestFrame.orientation.azimuth)}° • Alt {Math.round(latestFrame.orientation.altitude)}°
                </Text>
                <TouchableOpacity
                  style={[styles.preprocessBtn, nightMode && styles.nightModeButton]}
                  onPress={handlePreprocess} disabled={preprocessing} activeOpacity={0.7}
                >
                  {preprocessing ? (
                    <ActivityIndicator size="small" color="#38bdf8" />
                  ) : (
                    <Text style={styles.preprocessBtnText}>✨ Preprocess (Step 3)</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Phase 4: Constellation Info Banner (on AR pill tap) */}
      {selectedConstellation && (
        <View style={[styles.constInfoBanner, nightMode && styles.nightModeBadge]}>
          <View style={styles.constInfoHeader}>
            <Text style={[styles.constInfoTitle, nightMode && styles.redText]}>
              ✨ {selectedConstellation.name} — {selectedConstellation.englishName}
            </Text>
            <TouchableOpacity onPress={() => setSelectedConstellation(null)}>
              <Text style={styles.starInspectorClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.constInfoMeta}>
            {selectedConstellation.hemisphere} • {selectedConstellation.season} • Brightest: {selectedConstellation.brightestStar}
          </Text>
          <Text style={styles.constInfoDesc}>{selectedConstellation.description}</Text>
        </View>
      )}

      {/* Phase 5 Step 2: Deep-Sky Object Info Banner (on AR DSO tap) */}
      {selectedDso && (
        <View style={[styles.constInfoBanner, { borderColor: "#2dd4bf" }, nightMode && styles.nightModeBadge]}>
          <View style={styles.constInfoHeader}>
            <Text style={[styles.constInfoTitle, { color: "#5eead4" }, nightMode && styles.redText]}>
              🌀 {selectedDso.id} · {selectedDso.name}
            </Text>
            <TouchableOpacity onPress={() => setSelectedDso(null)}>
              <Text style={styles.starInspectorClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.constInfoMeta, { color: "#99f6e4" }, nightMode && styles.redTextFaint]}>
            {selectedDso.objectType} • {selectedDso.constellation} • Mag {selectedDso.mag} • {selectedDso.distanceLy.toLocaleString()} ly
          </Text>
          <Text style={styles.constInfoDesc}>{selectedDso.description}</Text>
        </View>
      )}

      {/* Bottom Floating Control Bar */}
      <View style={styles.bottomBarContainer}>
        {/* Shutter Action Row */}
        <View style={styles.shutterRow}>
          {/* Synthetic Benchmark Injection Button */}
          <TouchableOpacity
            style={[styles.benchmarkButton, nightMode && styles.nightModeButton]}
            onPress={handleInjectBenchmark} activeOpacity={0.7}
          >
            <Text style={styles.benchmarkIcon}>⚡</Text>
            <Text style={[styles.benchmarkText, nightMode && styles.redText]}>
              {currentBenchmarkName.split(" ")[0]}
            </Text>
          </TouchableOpacity>

          {/* Stargazer Camera Shutter Button */}
          <TouchableOpacity
            style={[
              styles.shutterOuterRing,
              capturing && styles.shutterCapturingRing,
              nightMode && styles.redShutterRing,
            ]}
            onPress={handleShutterCapture} disabled={capturing} activeOpacity={0.75}
          >
            <View
              style={[
                styles.shutterInnerCircle,
                capturing && styles.shutterCapturingCircle,
                nightMode && styles.redShutterCircle,
              ]}
            >
              {capturing && <ActivityIndicator size="small" color="#ffffff" />}
            </View>
          </TouchableOpacity>

          {/* Flip Camera Facing */}
          <TouchableOpacity
            style={[styles.smallSideButton, nightMode && styles.nightModeButton]}
            onPress={toggleFacing} activeOpacity={0.7}
          >
            <Text style={styles.smallSideIcon}>🔄</Text>
            <Text style={[styles.smallSideText, nightMode && styles.redText]}>
              {facing === "back" ? "Rear" : "Front"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Secondary Toggles Row */}
        <View style={styles.controlsRow}>
          {/* Toggle Live AR Sky Canvas (Phase 4) */}
          <TouchableOpacity
            style={[
              styles.controlButton,
              showLiveAr && styles.controlButtonActive,
              nightMode && styles.nightModeButton,
            ]}
            onPress={() => setShowLiveAr((prev) => !prev)}
            activeOpacity={0.7}
          >
            <Text style={styles.controlIcon}>✨</Text>
            <Text style={[styles.controlLabel, nightMode && styles.redText]}>
              {arCalibrated ? "AR Locked" : "Live AR"}
            </Text>
          </TouchableOpacity>

          {/* Toggle Reticle Grid */}
          <TouchableOpacity
            style={[
              styles.controlButton,
              showReticle && styles.controlButtonActive,
              nightMode && styles.nightModeButton,
            ]}
            onPress={() => setShowReticle((prev) => !prev)}
            activeOpacity={0.7}
          >
            <Text style={styles.controlIcon}>🎯</Text>
            <Text style={[styles.controlLabel, nightMode && styles.redText]}>
              Reticle
            </Text>
          </TouchableOpacity>

          {/* Toggle Astro Red Night Vision */}
          <TouchableOpacity
            style={[
              styles.controlButton,
              nightMode && styles.nightModeButtonActive,
            ]}
            onPress={() => setNightMode((prev) => !prev)}
            activeOpacity={0.7}
          >
            <Text style={styles.controlIcon}>{nightMode ? "🔴" : "🌙"}</Text>
            <Text style={[styles.controlLabel, nightMode && styles.redText]}>
              {nightMode ? "Red Mode" : "Dark Vision"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Phase 4 AR Layer Chips */}
        {showLiveAr && (
          <View style={styles.arChipsRow}>
            <TouchableOpacity
              style={[styles.arChip, showArConstellations && styles.arChipActive]}
              onPress={() => setShowArConstellations((prev) => !prev)}
            >
              <Text style={styles.arChipText}>Constellations</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.arChip, showArHorizon && styles.arChipActive]}
              onPress={() => setShowArHorizon((prev) => !prev)}
            >
              <Text style={styles.arChipText}>Horizon</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.arChip, showArGrid && styles.arChipActive]}
              onPress={() => setShowArGrid((prev) => !prev)}
            >
              <Text style={styles.arChipText}>RA/Dec Grid</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.arChip, showArDsos && styles.arChipActive]}
              onPress={() => setShowArDsos((prev) => !prev)}
            >
              <Text style={styles.arChipText}>DSOs</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050811",
    position: "relative",
    overflow: "hidden",
  },
  nightModeContainer: {
    backgroundColor: "#160303",
  },
  cameraWrapper: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#000000",
  },
  vignetteOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(5, 8, 17, 0.20)",
  },
  nightModeVignette: {
    backgroundColor: "rgba(180, 20, 20, 0.15)",
  },
  centerContainer: {
    flex: 1,
    backgroundColor: "#070b14",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    color: "#94a3b8",
    fontSize: 14,
    marginTop: 12,
  },
  permissionCardContainer: {
    flex: 1,
    backgroundColor: "#070b14",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  permissionCard: {
    backgroundColor: "#0d1527",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    maxWidth: 400,
    width: "100%",
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  permissionIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#f8fafc",
    marginBottom: 8,
    textAlign: "center",
  },
  permissionBody: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  permissionButton: {
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginBottom: 10,
  },
  permissionButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  benchmarkFallbackButton: {
    backgroundColor: "#1e293b",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginBottom: 14,
  },
  benchmarkFallbackText: {
    color: "#38bdf8",
    fontSize: 13,
    fontWeight: "600",
  },
  permissionFootnote: {
    fontSize: 11,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 16,
  },
  reticleContainer: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  reticleOuterCircle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.35)",
    borderStyle: "dashed",
    position: "absolute",
  },
  reticleInnerCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.6)",
    position: "absolute",
  },
  reticleAxisV: {
    width: 1,
    height: 140,
    backgroundColor: "rgba(56, 189, 248, 0.4)",
    position: "absolute",
  },
  reticleAxisH: {
    width: 140,
    height: 1,
    backgroundColor: "rgba(56, 189, 248, 0.4)",
    position: "absolute",
  },
  reticleCenterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#38bdf8",
    position: "absolute",
  },
  redBorder: {
    borderColor: "rgba(239, 68, 68, 0.7)",
  },
  redBackground: {
    backgroundColor: "#ef4444",
  },
  redText: {
    color: "#f87171",
  },
  redTextFaint: {
    color: "#fca5a5",
  },
  topHudContainer: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    alignItems: "center",
    gap: 8,
  },
  hudBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(9, 13, 22, 0.85)",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(30, 41, 59, 0.9)",
  },
  nightModeBadge: {
    backgroundColor: "rgba(30, 8, 8, 0.9)",
    borderColor: "rgba(185, 28, 28, 0.6)",
  },
  hudItem: {
    alignItems: "center",
    paddingHorizontal: 10,
  },
  hudLabel: {
    fontSize: 9,
    color: "#64748b",
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  hudValue: {
    fontSize: 13,
    color: "#f1f5f9",
    fontWeight: "700",
    marginTop: 2,
  },
  hudDivider: {
    width: 1,
    height: 20,
    backgroundColor: "#1e293b",
  },
  skyAim: {
    color: "#38bdf8",
  },
  horizonAim: {
    color: "#94a3b8",
  },
  topBadgesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  webPill: {
    backgroundColor: "rgba(37, 99, 235, 0.25)",
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.5)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  webPillText: {
    fontSize: 11,
    color: "#93c5fd",
    fontWeight: "600",
  },
  resPill: {
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    borderWidth: 1,
    borderColor: "#1e293b",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  resPillText: {
    fontSize: 11,
    color: "#cbd5e1",
    fontWeight: "600",
  },
  // Frame Preview Card (Phase 2 Step 2)
  frameCard: {
    position: "absolute",
    top: 96,
    left: 14,
    right: 14,
    backgroundColor: "rgba(13, 21, 39, 0.94)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1e293b",
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    zIndex: 50,
  },
  frameThumbnail: {
    width: 58,
    height: 48,
    borderRadius: 8,
    backgroundColor: "#02040a",
    borderWidth: 1,
    borderColor: "#334155",
  },
  frameInfoCol: {
    flex: 1,
  },
  frameHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  frameTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#f8fafc",
  },
  frameCloseText: {
    fontSize: 13,
    color: "#94a3b8",
    paddingHorizontal: 4,
  },
  frameSubText: {
    fontSize: 10,
    color: "#94a3b8",
    marginTop: 1,
  },
  frameOrientationText: {
    fontSize: 10,
    color: "#38bdf8",
    fontWeight: "600",
    marginTop: 2,
  },
  preprocessActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  preprocessBtn: {
    backgroundColor: "rgba(37, 99, 235, 0.35)",
    borderWidth: 1,
    borderColor: "#3b82f6",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  preprocessBtnText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#60a5fa",
  },
  preprocessMetricsBox: {
    marginTop: 3,
  },
  preprocessBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(16, 185, 129, 0.2)",
    borderColor: "#10b981",
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    marginBottom: 2,
  },
  preprocessBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#34d399",
  },
  preprocessStatsText: {
    fontSize: 9,
    color: "#cbd5e1",
    fontWeight: "500",
  },
  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  segmentBtn: {
    backgroundColor: "rgba(139, 92, 246, 0.35)",
    borderWidth: 1,
    borderColor: "#8b5cf6",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  segmentBtnText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#c4b5fd",
  },
  segmentMetricsBox: {
    marginTop: 3,
    paddingTop: 3,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.15)",
  },
  segmentBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderColor: "#8b5cf6",
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    marginBottom: 2,
  },
  segmentBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#c4b5fd",
  },
  segmentStatsText: {
    fontSize: 9,
    color: "#e2e8f0",
    fontWeight: "500",
  },
  centroidBtn: {
    backgroundColor: "rgba(245, 158, 11, 0.35)",
    borderWidth: 1,
    borderColor: "#f59e0b",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  centroidBtnText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#fde68a",
  },
  centroidMetricsBox: {
    marginTop: 3,
    paddingTop: 3,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.15)",
  },
  centroidBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    borderColor: "#f59e0b",
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    marginBottom: 2,
  },
  centroidBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#fbbf24",
  },
  centroidStatsText: {
    fontSize: 9,
    color: "#fef3c7",
    fontWeight: "500",
  },
  overlayToggleBtn: {
    backgroundColor: "rgba(14, 165, 233, 0.25)",
    borderWidth: 1,
    borderColor: "#0284c7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  overlayToggleBtnActive: {
    backgroundColor: "rgba(14, 165, 233, 0.45)",
    borderColor: "#38bdf8",
  },
  overlayToggleBtnText: {
    fontSize: 8,
    fontWeight: "700",
    color: "#7dd3fc",
  },
  starInspectorCard: {
    marginTop: 4,
    backgroundColor: "rgba(15, 23, 42, 0.90)",
    borderWidth: 1,
    borderColor: "#22c55e",
    borderRadius: 6,
    padding: 6,
  },
  starInspectorHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  starInspectorTitle: {
    fontSize: 10,
    fontWeight: "700",
    color: "#4ade80",
  },
  starInspectorClose: {
    fontSize: 11,
    color: "#94a3b8",
    paddingHorizontal: 4,
  },
  starInspectorDetails: {
    fontSize: 8.5,
    color: "#cbd5e1",
    lineHeight: 12,
  },
  plateSolveBox: {
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: "rgba(148, 163, 184, 0.15)",
  },
  plateSolveBtn: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(168, 85, 247, 0.30)",
    borderWidth: 1,
    borderColor: "#a855f7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  plateSolveBtnText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#e9d5ff",
  },
  plateBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(168, 85, 247, 0.22)",
    borderColor: "#a855f7",
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  plateBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#d8b4fe",
  },
  plateFailBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(239, 68, 68, 0.2)",
    borderColor: "#ef4444",
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  plateFailText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#fca5a5",
  },
  plateStatsText: {
    fontSize: 8.5,
    color: "#e9d5ff",
    marginTop: 2,
    fontWeight: "500",
  },
  constInfoBanner: {
    position: "absolute",
    bottom: 165,
    left: 16,
    right: 16,
    backgroundColor: "rgba(15, 23, 42, 0.94)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#8b5cf6",
    padding: 10,
    zIndex: 45,
  },
  constInfoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  constInfoTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ddd6fe",
  },
  constInfoMeta: {
    fontSize: 10,
    color: "#a78bfa",
    fontWeight: "600",
    marginBottom: 3,
  },
  constInfoDesc: {
    fontSize: 11,
    color: "#cbd5e1",
    lineHeight: 15,
  },
  arChipsRow: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  arChip: {
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderWidth: 1,
    borderColor: "#334155",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  arChipActive: {
    backgroundColor: "rgba(124, 58, 237, 0.35)",
    borderColor: "#8b5cf6",
  },
  arChipText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#e2e8f0",
  },
  // Bottom Controls
  bottomBarContainer: {
    position: "absolute",
    bottom: 16,
    left: 16,
    right: 16,
    alignItems: "center",
    gap: 14,
  },
  shutterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
    width: "100%",
  },
  shutterOuterRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    borderColor: "#38bdf8",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.4)",
  },
  shutterCapturingRing: {
    borderColor: "#60a5fa",
  },
  shutterInnerCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#38bdf8",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterCapturingCircle: {
    backgroundColor: "#1e3a8a",
  },
  redShutterRing: {
    borderColor: "#ef4444",
  },
  redShutterCircle: {
    backgroundColor: "#dc2626",
  },
  benchmarkButton: {
    flexDirection: "column",
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1e293b",
    minWidth: 64,
  },
  benchmarkIcon: {
    fontSize: 16,
  },
  benchmarkText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#38bdf8",
    marginTop: 2,
  },
  smallSideButton: {
    flexDirection: "column",
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1e293b",
    minWidth: 64,
  },
  smallSideIcon: {
    fontSize: 16,
  },
  smallSideText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#e2e8f0",
    marginTop: 2,
  },
  controlsRow: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "center",
    width: "100%",
  },
  controlButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1e293b",
    gap: 6,
  },
  controlButtonActive: {
    backgroundColor: "rgba(30, 58, 138, 0.8)",
    borderColor: "#3b82f6",
  },
  nightModeButton: {
    backgroundColor: "rgba(45, 10, 10, 0.85)",
    borderColor: "#7f1d1d",
  },
  nightModeButtonActive: {
    backgroundColor: "rgba(127, 29, 29, 0.9)",
    borderColor: "#ef4444",
  },
  controlIcon: {
    fontSize: 14,
  },
  controlLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#e2e8f0",
  },
});
