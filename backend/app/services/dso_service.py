from datetime import datetime, timezone
from typing import Dict, List, Optional
import numpy as np
from skyfield.api import Star, load, wgs84  # type: ignore

from app.models.dso import DeepSkyObject, VisibleDsoItem

DSO_CATALOG_DATA: List[dict] = [
    {
        "id": "M31",
        "name": "Andromeda Galaxy",
        "ngc_id": "NGC 224",
        "object_type": "Galaxy",
        "constellation": "Andromeda",
        "ra_degrees": 10.6847,
        "dec_degrees": 41.2687,
        "magnitude": 3.44,
        "angular_size_arcmin": 178.0,
        "distance_ly": 2537000,
        "description": "The nearest major spiral galaxy to the Milky Way and the most distant object visible to the unaided eye under dark skies.",
    },
    {
        "id": "M42",
        "name": "Orion Nebula",
        "ngc_id": "NGC 1976",
        "object_type": "Emission Nebula",
        "constellation": "Orion",
        "ra_degrees": 83.8221,
        "dec_degrees": -5.3911,
        "magnitude": 4.0,
        "angular_size_arcmin": 65.0,
        "distance_ly": 1344,
        "description": "A massive stellar nursery south of Orion's Belt, glowing with ionized hydrogen and hosting the Trapezium cluster.",
    },
    {
        "id": "M45",
        "name": "Pleiades",
        "ngc_id": "Melotte 22",
        "object_type": "Open Cluster",
        "constellation": "Taurus",
        "ra_degrees": 56.8712,
        "dec_degrees": 24.1051,
        "magnitude": 1.6,
        "angular_size_arcmin": 110.0,
        "distance_ly": 444,
        "description": "The Seven Sisters — a brilliant open cluster of hot blue B-type stars wrapped in delicate reflection nebulosity.",
    },
    {
        "id": "M1",
        "name": "Crab Nebula",
        "ngc_id": "NGC 1952",
        "object_type": "Supernova Remnant",
        "constellation": "Taurus",
        "ra_degrees": 83.6331,
        "dec_degrees": 22.0145,
        "magnitude": 8.4,
        "angular_size_arcmin": 6.0,
        "distance_ly": 6500,
        "description": "Expanding supernova remnant from the bright 'guest star' explosion recorded by astronomers in 1054 CE, powered by a central pulsar.",
    },
    {
        "id": "M13",
        "name": "Hercules Globular Cluster",
        "ngc_id": "NGC 6205",
        "object_type": "Globular Cluster",
        "constellation": "Hercules",
        "ra_degrees": 250.4235,
        "dec_degrees": 36.4613,
        "magnitude": 5.8,
        "angular_size_arcmin": 20.0,
        "distance_ly": 22200,
        "description": "A dense sphere of over 300,000 ancient stars and one of the brightest globular clusters in the northern sky.",
    },
    {
        "id": "M57",
        "name": "Ring Nebula",
        "ngc_id": "NGC 6720",
        "object_type": "Planetary Nebula",
        "constellation": "Lyra",
        "ra_degrees": 283.3962,
        "dec_degrees": 33.0292,
        "magnitude": 8.8,
        "angular_size_arcmin": 1.4,
        "distance_ly": 2567,
        "description": "Glowing shell of ionized gas expelled by an aging Sun-like star as it transitions into a white dwarf.",
    },
    {
        "id": "M27",
        "name": "Dumbbell Nebula",
        "ngc_id": "NGC 6853",
        "object_type": "Planetary Nebula",
        "constellation": "Vulpecula",
        "ra_degrees": 299.9015,
        "dec_degrees": 22.7212,
        "magnitude": 7.5,
        "angular_size_arcmin": 8.0,
        "distance_ly": 1360,
        "description": "One of the brightest and largest planetary nebulae in the sky, shaped like an hourglass or apple core.",
    },
    {
        "id": "M51",
        "name": "Whirlpool Galaxy",
        "ngc_id": "NGC 5194",
        "object_type": "Galaxy",
        "constellation": "Canes Venatici",
        "ra_degrees": 202.4696,
        "dec_degrees": 47.1953,
        "magnitude": 8.4,
        "angular_size_arcmin": 11.2,
        "distance_ly": 23000000,
        "description": "Classic face-on grand-design spiral galaxy interacting gravitationally with companion NGC 5195.",
    },
    {
        "id": "M81",
        "name": "Bode's Galaxy",
        "ngc_id": "NGC 3031",
        "object_type": "Galaxy",
        "constellation": "Ursa Major",
        "ra_degrees": 148.8882,
        "dec_degrees": 69.0653,
        "magnitude": 6.94,
        "angular_size_arcmin": 26.9,
        "distance_ly": 11800000,
        "description": "Bright grand-design spiral galaxy near the Big Dipper, pairing with starburst galaxy M82.",
    },
    {
        "id": "M82",
        "name": "Cigar Galaxy",
        "ngc_id": "NGC 3034",
        "object_type": "Galaxy",
        "constellation": "Ursa Major",
        "ra_degrees": 148.9685,
        "dec_degrees": 69.6797,
        "magnitude": 8.41,
        "angular_size_arcmin": 11.2,
        "distance_ly": 12000000,
        "description": "Edge-on starburst galaxy experiencing intense star formation triggered by tidal interactions with M81.",
    },
    {
        "id": "M101",
        "name": "Pinwheel Galaxy",
        "ngc_id": "NGC 5457",
        "object_type": "Galaxy",
        "constellation": "Ursa Major",
        "ra_degrees": 210.8023,
        "dec_degrees": 54.3489,
        "magnitude": 7.86,
        "angular_size_arcmin": 28.8,
        "distance_ly": 21000000,
        "description": "Sweeping face-on spiral galaxy spanning nearly twice the diameter of the Milky Way.",
    },
    {
        "id": "M104",
        "name": "Sombrero Galaxy",
        "ngc_id": "NGC 4594",
        "object_type": "Galaxy",
        "constellation": "Virgo",
        "ra_degrees": 189.9976,
        "dec_degrees": -11.6231,
        "magnitude": 8.0,
        "angular_size_arcmin": 8.7,
        "distance_ly": 29350000,
        "description": "Edge-on lenticular/spiral galaxy famed for its prominent dark equatorial dust lane and bright central bulge.",
    },
    {
        "id": "M8",
        "name": "Lagoon Nebula",
        "ngc_id": "NGC 6523",
        "object_type": "Emission Nebula",
        "constellation": "Sagittarius",
        "ra_degrees": 270.9042,
        "dec_degrees": -24.3867,
        "magnitude": 6.0,
        "angular_size_arcmin": 90.0,
        "distance_ly": 4100,
        "description": "Giant interstellar cloud and active star-forming region visible to the naked eye in dark summer skies.",
    },
    {
        "id": "M20",
        "name": "Trifid Nebula",
        "ngc_id": "NGC 6514",
        "object_type": "Emission Nebula",
        "constellation": "Sagittarius",
        "ra_degrees": 270.6542,
        "dec_degrees": -23.0300,
        "magnitude": 6.3,
        "angular_size_arcmin": 28.0,
        "distance_ly": 4100,
        "description": "Combines an emission nebula, reflection nebula, and dark dust lanes trisecting its glowing core.",
    },
    {
        "id": "M22",
        "name": "Sagittarius Cluster",
        "ngc_id": "NGC 6656",
        "object_type": "Globular Cluster",
        "constellation": "Sagittarius",
        "ra_degrees": 279.0998,
        "dec_degrees": -23.9047,
        "magnitude": 5.1,
        "angular_size_arcmin": 32.0,
        "distance_ly": 10600,
        "description": "One of the brightest and closest globular clusters in the sky, located near the Milky Way bulge.",
    },
    {
        "id": "M6",
        "name": "Butterfly Cluster",
        "ngc_id": "NGC 6405",
        "object_type": "Open Cluster",
        "constellation": "Scorpius",
        "ra_degrees": 265.0833,
        "dec_degrees": -32.2533,
        "magnitude": 4.2,
        "angular_size_arcmin": 25.0,
        "distance_ly": 1590,
        "description": "Open star cluster above Scorpius's stinger whose bright blue and orange stars resemble butterfly wings.",
    },
    {
        "id": "M7",
        "name": "Ptolemy's Cluster",
        "ngc_id": "NGC 6475",
        "object_type": "Open Cluster",
        "constellation": "Scorpius",
        "ra_degrees": 268.4625,
        "dec_degrees": -34.7933,
        "magnitude": 3.3,
        "angular_size_arcmin": 80.0,
        "distance_ly": 980,
        "description": "Prominent naked-eye open cluster cataloged by Ptolemy in 130 CE against the rich Sagittarius star clouds.",
    },
    {
        "id": "M33",
        "name": "Triangulum Galaxy",
        "ngc_id": "NGC 598",
        "object_type": "Galaxy",
        "constellation": "Triangulum",
        "ra_degrees": 23.4621,
        "dec_degrees": 30.6599,
        "magnitude": 5.72,
        "angular_size_arcmin": 70.8,
        "distance_ly": 2730000,
        "description": "Third-largest member of the Local Group after Andromeda and the Milky Way, rich in ionized hydrogen clouds.",
    },
    {
        "id": "M44",
        "name": "Beehive Cluster",
        "ngc_id": "NGC 2632",
        "object_type": "Open Cluster",
        "constellation": "Cancer",
        "ra_degrees": 130.1000,
        "dec_degrees": 19.6667,
        "magnitude": 3.7,
        "angular_size_arcmin": 95.0,
        "distance_ly": 577,
        "description": "Known as Praesepe ('the Manger'), an ancient naked-eye open cluster containing over 1,000 stars.",
    },
    {
        "id": "M35",
        "name": "Shoe-Buckle Cluster",
        "ngc_id": "NGC 2168",
        "object_type": "Open Cluster",
        "constellation": "Gemini",
        "ra_degrees": 92.2250,
        "dec_degrees": 24.3333,
        "magnitude": 5.3,
        "angular_size_arcmin": 28.0,
        "distance_ly": 2800,
        "description": "Rich open cluster near the foot of Castor in Gemini, spanning an area nearly as wide as the Full Moon.",
    },
    {
        "id": "M4",
        "name": "Spider Globular",
        "ngc_id": "NGC 6121",
        "object_type": "Globular Cluster",
        "constellation": "Scorpius",
        "ra_degrees": 245.8967,
        "dec_degrees": -26.5257,
        "magnitude": 5.6,
        "angular_size_arcmin": 36.0,
        "distance_ly": 7200,
        "description": "One of the closest globular clusters to Earth, easily located just west of Antares.",
    },
    {
        "id": "M3",
        "name": "Canes Venatici Cluster",
        "ngc_id": "NGC 5272",
        "object_type": "Globular Cluster",
        "constellation": "Canes Venatici",
        "ra_degrees": 205.5484,
        "dec_degrees": 28.3773,
        "magnitude": 6.2,
        "angular_size_arcmin": 18.0,
        "distance_ly": 33900,
        "description": "Remarkable globular cluster containing more known variable stars (~274) than almost any other cluster.",
    },
    {
        "id": "NGC869",
        "name": "Double Cluster (h Persei)",
        "ngc_id": "NGC 869",
        "object_type": "Open Cluster",
        "constellation": "Perseus",
        "ra_degrees": 34.7500,
        "dec_degrees": 57.1333,
        "magnitude": 3.7,
        "angular_size_arcmin": 30.0,
        "distance_ly": 7500,
        "description": "Half of the spectacular Perseus Double Cluster, brimming with young blue-white supergiant stars.",
    },
    {
        "id": "NGC5139",
        "name": "Omega Centauri",
        "ngc_id": "NGC 5139",
        "object_type": "Globular Cluster",
        "constellation": "Centaurus",
        "ra_degrees": 201.6970,
        "dec_degrees": -47.4795,
        "magnitude": 3.9,
        "angular_size_arcmin": 36.3,
        "distance_ly": 15800,
        "description": "The largest and brightest globular cluster in the Milky Way, containing roughly 10 million stars.",
    },
    {
        "id": "NGC4755",
        "name": "Jewel Box Cluster",
        "ngc_id": "NGC 4755",
        "object_type": "Open Cluster",
        "constellation": "Crux",
        "ra_degrees": 193.4125,
        "dec_degrees": -60.3617,
        "magnitude": 4.2,
        "angular_size_arcmin": 10.0,
        "distance_ly": 6440,
        "description": "Dazzling southern open cluster beside Mimosa in Crux, famed for its contrasting blue and ruby-red supergiants.",
    },
    {
        "id": "NGC3372",
        "name": "Carina Nebula",
        "ngc_id": "NGC 3372",
        "object_type": "Emission Nebula",
        "constellation": "Carina",
        "ra_degrees": 161.2650,
        "dec_degrees": -59.8678,
        "magnitude": 1.0,
        "angular_size_arcmin": 120.0,
        "distance_ly": 8500,
        "description": "Colossal southern star-forming nebula housing the volatile hypergiant Eta Carinae.",
    },
]


class DsoService:
    def __init__(self):
        self.ts = load.timescale()
        self.planets = load("de421.bsp")
        self.earth = self.planets["earth"]

        self.objects: List[DeepSkyObject] = [
            DeepSkyObject(**item) for item in DSO_CATALOG_DATA
        ]
        self.by_id: Dict[str, DeepSkyObject] = {
            obj.id.upper(): obj for obj in self.objects
        }

        ra_hours = np.array([obj.ra_degrees / 15.0 for obj in self.objects])
        dec_degrees = np.array([obj.dec_degrees for obj in self.objects])
        self.skyfield_stars = Star(ra_hours=ra_hours, dec_degrees=dec_degrees)

    def get_by_id(self, dso_id: str) -> Optional[DeepSkyObject]:
        return self.by_id.get(dso_id.strip().upper())

    def get_visible_dsos(
        self,
        latitude: float,
        longitude: float,
        observation_time: Optional[datetime] = None,
        limit: int = 50,
    ) -> List[VisibleDsoItem]:
        if observation_time is None:
            observation_time = datetime.now(timezone.utc)
        elif observation_time.tzinfo is None:
            observation_time = observation_time.replace(tzinfo=timezone.utc)

        t = self.ts.from_datetime(observation_time)
        observer = self.earth + wgs84.latlon(latitude, longitude)
        apparent = observer.at(t).observe(self.skyfield_stars).apparent()
        alt, az, _ = apparent.altaz()

        alts = alt.degrees
        azs = az.degrees

        visible: List[VisibleDsoItem] = []
        for idx, obj in enumerate(self.objects):
            if alts[idx] > 0.0:
                visible.append(
                    VisibleDsoItem(
                        **obj.model_dump(),
                        altitude=round(float(alts[idx]), 2),
                        azimuth=round(float(azs[idx]), 2),
                    )
                )

        visible.sort(key=lambda item: item.magnitude)
        return visible[:limit]


dso_service = DsoService()
