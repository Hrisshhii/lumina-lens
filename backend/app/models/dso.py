from typing import List, Literal, Optional
from pydantic import BaseModel

DsoType = Literal[
    "Galaxy",
    "Emission Nebula",
    "Planetary Nebula",
    "Supernova Remnant",
    "Globular Cluster",
    "Open Cluster",
]


class DeepSkyObject(BaseModel):
    id: str
    name: str
    ngc_id: Optional[str] = None
    object_type: DsoType
    constellation: str
    ra_degrees: float
    dec_degrees: float
    magnitude: float
    angular_size_arcmin: float
    distance_ly: float
    description: str


class VisibleDsoItem(DeepSkyObject):
    altitude: float
    azimuth: float


class VisibleDsoResponse(BaseModel):
    latitude: float
    longitude: float
    count: int
    objects: List[VisibleDsoItem]
