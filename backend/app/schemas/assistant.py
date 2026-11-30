from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class AssistantChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    language: str = Field(default="en", max_length=15)
    session_id: Optional[str] = Field(default="default")


class AssistantChatResponse(BaseModel):
    reply: str
    language: str
    provider: str  # "gemini", "openai", or "local-fallback"
    suggested_questions: List[str] = []
    session_id: str


class ChatMessageOut(BaseModel):
    id: int
    sender: str
    message: str
    language: str
    created_at: datetime

    model_config = {"from_attributes": True}
