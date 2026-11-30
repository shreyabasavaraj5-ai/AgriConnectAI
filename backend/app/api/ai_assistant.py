from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.auth.dependencies import get_optional_user
from app.database.session import get_db
from app.models.misc import ChatHistory
from app.models.user import User
from app.schemas.assistant import AssistantChatRequest, AssistantChatResponse, ChatMessageOut
from app.services.ai_service import generate_assistant_reply

router = APIRouter(prefix="/api/assistant", tags=["Agri AI Assistant"])


@router.post("/chat", response_model=AssistantChatResponse)
async def chat_with_assistant(
    payload: AssistantChatRequest,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    session_id = payload.session_id or (f"user_{current_user.id}" if current_user else "guest_default")
    lang = payload.language or (current_user.preferred_language if current_user else "en")

    # Persist user message
    db.add(
        ChatHistory(
            user_id=current_user.id if current_user else None,
            session_id=session_id,
            sender="user",
            message=payload.message.strip(),
            language=lang,
        )
    )

    reply, provider, suggestions = await generate_assistant_reply(
        db=db,
        user=current_user,
        message=payload.message.strip(),
        language=lang,
    )

    db.add(
        ChatHistory(
            user_id=current_user.id if current_user else None,
            session_id=session_id,
            sender="assistant",
            message=reply,
            language=lang,
        )
    )
    db.commit()

    return AssistantChatResponse(
        reply=reply,
        language=lang,
        provider=provider,
        suggested_questions=suggestions,
        session_id=session_id,
    )


@router.get("/history", response_model=List[ChatMessageOut])
def get_chat_history(
    session_id: str = Query(default="default"),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(ChatHistory)
    if current_user:
        query = query.filter(ChatHistory.user_id == current_user.id)
    else:
        query = query.filter(ChatHistory.session_id == session_id)
    messages = query.order_by(ChatHistory.created_at.asc()).limit(50).all()
    return [ChatMessageOut.model_validate(m) for m in messages]


@router.delete("/history")
def clear_chat_history(
    session_id: str = Query(default="default"),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(ChatHistory)
    if current_user:
        query = query.filter(ChatHistory.user_id == current_user.id)
    else:
        query = query.filter(ChatHistory.session_id == session_id)
    query.delete()
    db.commit()
    return {"message": "Chat history cleared."}
