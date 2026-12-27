from datetime import datetime
from fastapi import APIRouter, HTTPException, Query  # type: ignore

from app.models.dso import DeepSkyObject, VisibleDsoResponse
from app.services.dso_service import dso_service

router = APIRouter(
    prefix="/dso",
    tags=["Deep Sky Objects"],
)


@router.get("/visible", response_model=VisibleDsoResponse)
def get_visible_dsos(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    limit: int = Query(50, ge=1, le=200),
):
    objects = dso_service.get_visible_dsos(
        latitude=latitude,
        longitude=longitude,
        observation_time=datetime.now().astimezone(),
        limit=limit,
    )
    return VisibleDsoResponse(
        latitude=latitude,
        longitude=longitude,
        count=len(objects),
        objects=objects,
    )


@router.get("/{dso_id}", response_model=DeepSkyObject)
def get_dso_by_id(dso_id: str):
    obj = dso_service.get_by_id(dso_id)
    if obj is None:
        raise HTTPException(
            status_code=404,
            detail=f"Deep Sky Object '{dso_id}' not found in catalog",
        )
    return obj
