import { Platform } from "react-native";

// API base URL resolution:
// 1. EXPO_PUBLIC_API_URL env var (inlined at bundle time) — point a physical
//    device at the dev machine, e.g. EXPO_PUBLIC_API_URL=http://<MAC-IP>:8000
// 2. Web → http://localhost:8000 (same machine as the backend)
// 3. Android emulator → http://10.0.2.2:8000 (emulator alias for host loopback)
export const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  Platform.select({
    android: "http://10.0.2.2:8000",
    default: "http://localhost:8000",
  });

export interface Star {
  hip: number;
  name: string;
  altitude: number;
  azimuth: number;
  magnitude: number;
}

export interface VisibleStarsResponse {
  latitude: number;
  longitude: number;
  count: number;
  stars: Star[];
}

export async function healthCheck(): Promise<{ status: string }> {
  const response = await fetch(`${BASE_URL}/health`);
  if (!response.ok) {
    throw new Error("Failed to connect to backend");
  }
  return response.json();
}

export async function getVisibleStars(
  latitude: number,
  longitude: number,
  limit: number = 50
): Promise<VisibleStarsResponse> {
  const response = await fetch(
    `${BASE_URL}/sky/visible?latitude=${latitude}&longitude=${longitude}&limit=${limit}`
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch visible stars: ${response.statusText}`);
  }
  return response.json();
}

// Star profile returned by GET /stars/{hip_id}
// NOTE: this endpoint serializes the backend Pydantic `Star` model, so the
// identifier key is `hip_id` (unlike /sky/visible items, which use `hip`).
export interface StarProfile {
  hip_id: number;
  primary_name?: string | null;
  alternate_names?: string[];
  bayer_designation?: string;
  flamsteed_designation?: string;
  constellation?: string;
  right_ascension_hours?: number;
  declination_degrees?: number;
  parallax_mas?: number;
  proper_motion_ra_mas?: number;
  proper_motion_dec_mas?: number;
  magnitude?: number;
  spectral_type?: string;
  distance_light_years?: number;
  description?: string;
}

export async function getStarByHip(hipId: number): Promise<StarProfile> {
  const response = await fetch(`${BASE_URL}/stars/${hipId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch star profile: ${response.statusText}`);
  }
  return response.json();
}

export interface DeepSkyObjectDto {
  id: string;
  name: string;
  ngc_id?: string | null;
  object_type: string;
  constellation: string;
  ra_degrees: number;
  dec_degrees: number;
  magnitude: number;
  angular_size_arcmin: number;
  distance_ly: number;
  description: string;
  altitude?: number;
  azimuth?: number;
}

export interface VisibleDsoResponse {
  latitude: number;
  longitude: number;
  count: number;
  objects: DeepSkyObjectDto[];
}

export async function getVisibleDsos(
  latitude: number,
  longitude: number,
  limit = 50
): Promise<VisibleDsoResponse> {
  const response = await fetch(
    `${BASE_URL}/dso/visible?latitude=${latitude}&longitude=${longitude}&limit=${limit}`
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch visible DSOs: ${response.statusText}`);
  }
  return response.json();
}

export async function getDsoDetail(dsoId: string): Promise<DeepSkyObjectDto> {
  const response = await fetch(`${BASE_URL}/dso/${encodeURIComponent(dsoId)}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch DSO detail: ${response.statusText}`);
  }
  return response.json();
}

export interface SkyContextDto {
  latitude?: number;
  longitude?: number;
  target_object?: string;
  visible_stars?: Star[];
  visible_dsos?: DeepSkyObjectDto[];
}

export interface AssistantResponseDto {
  answer: string;
  mode: "llm" | "astrophysics_engine";
  referenced_objects: string[];
  suggested_followups: string[];
}

export async function askAstroAssistant(
  question: string,
  skyContext?: SkyContextDto
): Promise<AssistantResponseDto> {
  const response = await fetch(`${BASE_URL}/assistant/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      sky_context: skyContext,
    }),
  });
  if (!response.ok) {
    throw new Error(`Assistant request failed: ${response.statusText}`);
  }
  return response.json();
}