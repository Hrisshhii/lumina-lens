# Step 1: Sensor-Fused AR Attitude Tracking

## Objective
Build a real-time 3D camera attitude tracker (`arAttitudeTracker.ts`) that bridges **Phase 1 hardware sensors** (GPS latitude/longitude, UTC time, device azimuth/altitude/roll) with **Phase 3 optical plate solving** (`WcsCalibration`). This allows the AR sky canvas to track smoothly as the user pans the phone across the sky while preserving sub-arcminute optical accuracy whenever a plate solve lock is acquired.

---

## 1. Context & Problem Statement

In **Phase 3**, `solvePlate()` produces a highly accurate `WcsCalibration` ($\Delta\text{RA}, \Delta\text{Dec} < 0.001^\circ$) for a **single captured frame**. However:
- Smartphones cannot run full-frame vision + plate solving at 60 Hz without draining battery.
- Meanwhile, hardware magnetometers and accelerometers update continuously at 30–60 Hz, **but** magnetometers suffer from $5^\circ$–$15^\circ$ local magnetic interference.

**Step 1 solves both limitations** using **Sensor-to-ICRS Attitude Conversion + Optical Bias Calibration**:
1. **Topocentric Sensor Attitude ($\mathbf{q}_{\text{sensor}}$):** Given observer `(latitude, longitude)`, UTC timestamp, and device `(azimuth, altitude, roll)`:
   - Compute **Greenwich Mean Sidereal Time (GMST)** and **Local Sidereal Time (LST)**.
   - Convert camera boresight `(Alt, Az)` into `(RA, Dec)` and 3D ICRS unit vector $\mathbf{u}_{\text{bore}}$.
   - Construct the orthonormal camera-to-ICRS rotation matrix $R_{\text{sensor}}$ and quaternion $\mathbf{q}_{\text{sensor}}$.
2. **Optical Calibration Bias ($\mathbf{q}_{\text{bias}}$):** When a Phase 3 `WcsCalibration` lock succeeds at time $t_{\text{lock}}$:
   $$\mathbf{q}_{\text{bias}} = \mathbf{q}_{\text{WCS}} \otimes \mathbf{q}_{\text{sensor}}^{-1}(t_{\text{lock}})$$
   Every subsequent sensor frame applies $\mathbf{q}_{\text{fused}}(t) = \mathbf{q}_{\text{bias}} \otimes \mathbf{q}_{\text{sensor}}(t)$!
3. **Smooth SLERP Blending:** When a new optical lock arrives, we smoothly interpolate toward the updated attitude using **Spherical Linear Interpolation (SLERP)** so the AR overlay never jumps jarring pixels on screen.

---

## 2. Mathematical Formulations

### A. Greenwich Mean Sidereal Time (GMST) & Local Sidereal Time (LST)
Given Julian Date $JD$ from UTC epoch milliseconds:
$$D = JD - 2451545.0$$
$$\text{GMST}_{\text{deg}} = \left(280.46061837 + 360.98564736629 \cdot D\right) \bmod 360^\circ$$
$$\text{LST}_{\text{deg}} = (\text{GMST}_{\text{deg}} + \text{longitude}_{\text{deg}}) \bmod 360^\circ$$

### B. Topocentric ENU → Celestial ICRS Transformation
At observer latitude $\phi$ and Local Sidereal Time $\theta_{\text{LST}}$:
- Local **East** in ICRS: $\mathbf{E} = [-\sin\theta_{\text{LST}},\; \cos\theta_{\text{LST}},\; 0]^T$
- Local **North** in ICRS: $\mathbf{N} = [-\sin\phi\cos\theta_{\text{LST}},\; -\sin\phi\sin\theta_{\text{LST}},\; \cos\phi]^T$
- Local **Zenith (Up)** in ICRS: $\mathbf{Z} = [\cos\phi\cos\theta_{\text{LST}},\; \cos\phi\sin\theta_{\text{LST}},\; \sin\phi]^T$

For device pointing $(\text{Alt } a, \text{Az } A)$:
$$\mathbf{u}_{\text{bore}} = \cos(a)\sin(A)\,\mathbf{E} + \cos(a)\cos(A)\,\mathbf{N} + \sin(a)\,\mathbf{Z}$$

### C. Quaternion Multiplication & SLERP
For unit quaternions $\mathbf{q}_1, \mathbf{q}_2$:
- Shortest-path dot product: if $\mathbf{q}_1 \cdot \mathbf{q}_2 < 0$, negate $\mathbf{q}_2$.
- $\operatorname{slerp}(\mathbf{q}_1, \mathbf{q}_2, \alpha) = \frac{\sin((1-\alpha)\Omega)}{\sin\Omega}\mathbf{q}_1 + \frac{\sin(\alpha\Omega)}{\sin\Omega}\mathbf{q}_2$.

---

## 3. Data Contracts & TypeScript Interfaces

```typescript
export interface ArTrackerState {
  calibrated: boolean;
  /** Bias quaternion mapping raw sensor attitude -> true optical attitude */
  biasQuaternion: AttitudeQuaternion;
  /** Current smoothed camera attitude quaternion */
  currentQuaternion: AttitudeQuaternion;
  /** Calibrated focal length in pixels (from WCS lock or default FOV) */
  focalLengthPx: number;
  lastLockTimestampMs: number | null;
}
```

---

## 4. Verification & Acceptance Criteria

| Metric | Target | Rationale |
|:---|:---|:---|
| **GMST / LST Accuracy** | Within $< 0.01^\circ$ of astronomical almanac | Ensures accurate topocentric-to-ICRS conversion |
| **Sensor-to-WCS Lock** | Calibration eliminates a $12^\circ$ compass bias to $< 0.01^\circ$ | Proves optical plate solve corrects magnetometer drift |
| **SLERP Smoothness** | Unit quaternion norm $|\|\mathbf{q}\| - 1| < 10^{-6}$ at all steps | Prevents matrix shear or gimbal lock |
| **Update Latency** | $< 0.2\text{ ms}$ per frame update | Easily sustains 60 FPS on mobile |
