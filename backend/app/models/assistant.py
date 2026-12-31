from typing import List, Optional
from pydantic import BaseModel, Field


class ContextStar(BaseModel):
    hip: int
    name: str
    altitude: float
    azimuth: float
    magnitude: float


class ContextDso(BaseModel):
    id: str
    name: str
    object_type: str
    constellation: str
    magnitude: float
    altitude: Optional[float] = None
    azimuth: Optional[float] = None


class SkyContext(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    target_object: Optional[str] = None
    visible_stars: List[ContextStar] = Field(default_factory=list)
    visible_dsos: List[ContextDso] = Field(default_factory=list)


class AssistantRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)
    sky_context: Optional[SkyContext] = None


class AssistantResponse(BaseModel):
    answer: str
    mode: str  # "llm" | "astrophysics_engine"
    referenced_objects: List[str] = Field(default_factory=list)
    suggested_followups: List[str] = Field(default_factory=list)
