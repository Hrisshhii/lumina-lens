/**
 * Lumina Lens — On-Device Messier & NGC Deep-Sky Object Catalog (Phase 5 Step 1)
 *
 * Mirrors the backend DSO catalog with precomputed 3D ICRS unit vectors
 * for instant offline AR projection and lookup.
 */

import { raDecToUnitVector } from "../plateSolving/attitudeSolver.ts";
import type { DsoObjectType, DsoRecord } from "./types";

interface RawDsoEntry {
  id: string;
  name: string;
  ngcId?: string;
  objectType: DsoObjectType;
  constellation: string;
  raDeg: number;
  decDeg: number;
  mag: number;
  angularSizeArcmin: number;
  distanceLy: number;
  description: string;
}

const RAW_DSO_DATA: RawDsoEntry[] = [
  { id: "M31", name: "Andromeda Galaxy", ngcId: "NGC 224", objectType: "Galaxy", constellation: "Andromeda", raDeg: 10.6847, decDeg: 41.2687, mag: 3.44, angularSizeArcmin: 178.0, distanceLy: 2537000, description: "The nearest major spiral galaxy to the Milky Way and the most distant object visible to the unaided eye under dark skies." },
  { id: "M42", name: "Orion Nebula", ngcId: "NGC 1976", objectType: "Emission Nebula", constellation: "Orion", raDeg: 83.8221, decDeg: -5.3911, mag: 4.0, angularSizeArcmin: 65.0, distanceLy: 1344, description: "A massive stellar nursery south of Orion's Belt, glowing with ionized hydrogen and hosting the Trapezium cluster." },
  { id: "M45", name: "Pleiades", ngcId: "Melotte 22", objectType: "Open Cluster", constellation: "Taurus", raDeg: 56.8712, decDeg: 24.1051, mag: 1.6, angularSizeArcmin: 110.0, distanceLy: 444, description: "The Seven Sisters — a brilliant open cluster of hot blue B-type stars wrapped in delicate reflection nebulosity." },
  { id: "M1", name: "Crab Nebula", ngcId: "NGC 1952", objectType: "Supernova Remnant", constellation: "Taurus", raDeg: 83.6331, decDeg: 22.0145, mag: 8.4, angularSizeArcmin: 6.0, distanceLy: 6500, description: "Expanding supernova remnant from the bright 'guest star' explosion recorded by astronomers in 1054 CE, powered by a central pulsar." },
  { id: "M13", name: "Hercules Globular Cluster", ngcId: "NGC 6205", objectType: "Globular Cluster", constellation: "Hercules", raDeg: 250.4235, decDeg: 36.4613, mag: 5.8, angularSizeArcmin: 20.0, distanceLy: 22200, description: "A dense sphere of over 300,000 ancient stars and one of the brightest globular clusters in the northern sky." },
  { id: "M57", name: "Ring Nebula", ngcId: "NGC 6720", objectType: "Planetary Nebula", constellation: "Lyra", raDeg: 283.3962, decDeg: 33.0292, mag: 8.8, angularSizeArcmin: 1.4, distanceLy: 2567, description: "Glowing shell of ionized gas expelled by an aging Sun-like star as it transitions into a white dwarf." },
  { id: "M27", name: "Dumbbell Nebula", ngcId: "NGC 6853", objectType: "Planetary Nebula", constellation: "Vulpecula", raDeg: 299.9015, decDeg: 22.7212, mag: 7.5, angularSizeArcmin: 8.0, distanceLy: 1360, description: "One of the brightest and largest planetary nebulae in the sky, shaped like an hourglass or apple core." },
  { id: "M51", name: "Whirlpool Galaxy", ngcId: "NGC 5194", objectType: "Galaxy", constellation: "Canes Venatici", raDeg: 202.4696, decDeg: 47.1953, mag: 8.4, angularSizeArcmin: 11.2, distanceLy: 23000000, description: "Classic face-on grand-design spiral galaxy interacting gravitationally with companion NGC 5195." },
  { id: "M81", name: "Bode's Galaxy", ngcId: "NGC 3031", objectType: "Galaxy", constellation: "Ursa Major", raDeg: 148.8882, decDeg: 69.0653, mag: 6.94, angularSizeArcmin: 26.9, distanceLy: 11800000, description: "Bright grand-design spiral galaxy near the Big Dipper, pairing with starburst galaxy M82." },
  { id: "M82", name: "Cigar Galaxy", ngcId: "NGC 3034", objectType: "Galaxy", constellation: "Ursa Major", raDeg: 148.9685, decDeg: 69.6797, mag: 8.41, angularSizeArcmin: 11.2, distanceLy: 12000000, description: "Edge-on starburst galaxy experiencing intense star formation triggered by tidal interactions with M81." },
  { id: "M101", name: "Pinwheel Galaxy", ngcId: "NGC 5457", objectType: "Galaxy", constellation: "Ursa Major", raDeg: 210.8023, decDeg: 54.3489, mag: 7.86, angularSizeArcmin: 28.8, distanceLy: 21000000, description: "Sweeping face-on spiral galaxy spanning nearly twice the diameter of the Milky Way." },
  { id: "M104", name: "Sombrero Galaxy", ngcId: "NGC 4594", objectType: "Galaxy", constellation: "Virgo", raDeg: 189.9976, decDeg: -11.6231, mag: 8.0, angularSizeArcmin: 8.7, distanceLy: 29350000, description: "Edge-on lenticular/spiral galaxy famed for its prominent dark equatorial dust lane and bright central bulge." },
  { id: "M8", name: "Lagoon Nebula", ngcId: "NGC 6523", objectType: "Emission Nebula", constellation: "Sagittarius", raDeg: 270.9042, decDeg: -24.3867, mag: 6.0, angularSizeArcmin: 90.0, distanceLy: 4100, description: "Giant interstellar cloud and active star-forming region visible to the naked eye in dark summer skies." },
  { id: "M20", name: "Trifid Nebula", ngcId: "NGC 6514", objectType: "Emission Nebula", constellation: "Sagittarius", raDeg: 270.6542, decDeg: -23.0300, mag: 6.3, angularSizeArcmin: 28.0, distanceLy: 4100, description: "Combines an emission nebula, reflection nebula, and dark dust lanes trisecting its glowing core." },
  { id: "M22", name: "Sagittarius Cluster", ngcId: "NGC 6656", objectType: "Globular Cluster", constellation: "Sagittarius", raDeg: 279.0998, decDeg: -23.9047, mag: 5.1, angularSizeArcmin: 32.0, distanceLy: 10600, description: "One of the brightest and closest globular clusters in the sky, located near the Milky Way bulge." },
  { id: "M6", name: "Butterfly Cluster", ngcId: "NGC 6405", objectType: "Open Cluster", constellation: "Scorpius", raDeg: 265.0833, decDeg: -32.2533, mag: 4.2, angularSizeArcmin: 25.0, distanceLy: 1590, description: "Open star cluster above Scorpius's stinger whose bright blue and orange stars resemble butterfly wings." },
  { id: "M7", name: "Ptolemy's Cluster", ngcId: "NGC 6475", objectType: "Open Cluster", constellation: "Scorpius", raDeg: 268.4625, decDeg: -34.7933, mag: 3.3, angularSizeArcmin: 80.0, distanceLy: 980, description: "Prominent naked-eye open cluster cataloged by Ptolemy in 130 CE against the rich Sagittarius star clouds." },
  { id: "M33", name: "Triangulum Galaxy", ngcId: "NGC 598", objectType: "Galaxy", constellation: "Triangulum", raDeg: 23.4621, decDeg: 30.6599, mag: 5.72, angularSizeArcmin: 70.8, distanceLy: 2730000, description: "Third-largest member of the Local Group after Andromeda and the Milky Way, rich in ionized hydrogen clouds." },
  { id: "M44", name: "Beehive Cluster", ngcId: "NGC 2632", objectType: "Open Cluster", constellation: "Cancer", raDeg: 130.1000, decDeg: 19.6667, mag: 3.7, angularSizeArcmin: 95.0, distanceLy: 577, description: "Known as Praesepe ('the Manger'), an ancient naked-eye open cluster containing over 1,000 stars." },
  { id: "M35", name: "Shoe-Buckle Cluster", ngcId: "NGC 2168", objectType: "Open Cluster", constellation: "Gemini", raDeg: 92.2250, decDeg: 24.3333, mag: 5.3, angularSizeArcmin: 28.0, distanceLy: 2800, description: "Rich open cluster near the foot of Castor in Gemini, spanning an area nearly as wide as the Full Moon." },
  { id: "M4", name: "Spider Globular", ngcId: "NGC 6121", objectType: "Globular Cluster", constellation: "Scorpius", raDeg: 245.8967, decDeg: -26.5257, mag: 5.6, angularSizeArcmin: 36.0, distanceLy: 7200, description: "One of the closest globular clusters to Earth, easily located just west of Antares." },
  { id: "M3", name: "Canes Venatici Cluster", ngcId: "NGC 5272", objectType: "Globular Cluster", constellation: "Canes Venatici", raDeg: 205.5484, decDeg: 28.3773, mag: 6.2, angularSizeArcmin: 18.0, distanceLy: 33900, description: "Remarkable globular cluster containing more known variable stars (~274) than almost any other cluster." },
  { id: "NGC869", name: "Double Cluster (h Persei)", ngcId: "NGC 869", objectType: "Open Cluster", constellation: "Perseus", raDeg: 34.7500, decDeg: 57.1333, mag: 3.7, angularSizeArcmin: 30.0, distanceLy: 7500, description: "Half of the spectacular Perseus Double Cluster, brimming with young blue-white supergiant stars." },
  { id: "NGC5139", name: "Omega Centauri", ngcId: "NGC 5139", objectType: "Globular Cluster", constellation: "Centaurus", raDeg: 201.6970, decDeg: -47.4795, mag: 3.9, angularSizeArcmin: 36.3, distanceLy: 15800, description: "The largest and brightest globular cluster in the Milky Way, containing roughly 10 million stars." },
  { id: "NGC4755", name: "Jewel Box Cluster", ngcId: "NGC 4755", objectType: "Open Cluster", constellation: "Crux", raDeg: 193.4125, decDeg: -60.3617, mag: 4.2, angularSizeArcmin: 10.0, distanceLy: 6440, description: "Dazzling southern open cluster beside Mimosa in Crux, famed for its contrasting blue and ruby-red supergiants." },
  { id: "NGC3372", name: "Carina Nebula", ngcId: "NGC 3372", objectType: "Emission Nebula", constellation: "Carina", raDeg: 161.2650, decDeg: -59.8678, mag: 1.0, angularSizeArcmin: 120.0, distanceLy: 8500, description: "Colossal southern star-forming nebula housing the volatile hypergiant Eta Carinae." },
];

export const DSO_CATALOG: DsoRecord[] = RAW_DSO_DATA.map((item) => ({
  ...item,
  unitVector: raDecToUnitVector(item.raDeg, item.decDeg),
}));

export const DSO_BY_ID: Map<string, DsoRecord> = new Map(
  DSO_CATALOG.map((item) => [item.id.toUpperCase(), item])
);

export function getDsoById(id: string): DsoRecord | undefined {
  return DSO_BY_ID.get(id.trim().toUpperCase());
}
