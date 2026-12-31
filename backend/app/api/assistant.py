from fastapi import APIRouter  # type: ignore

from app.models.assistant import AssistantRequest, AssistantResponse
from app.services.assistant_service import answer_astronomy_question

router = APIRouter(
    prefix="/assistant",
    tags=["AI Astronomy Assistant"],
)


@router.post("/ask", response_model=AssistantResponse)
def ask_assistant(request: AssistantRequest):
    return answer_astronomy_question(
        question=request.question.strip(),
        sky_context=request.sky_context,
    )
