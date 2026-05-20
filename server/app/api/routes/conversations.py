from fastapi import APIRouter, Depends, HTTPException

from app.api.dependencies import get_chat_service
from app.schemas.chat import ConversationDetailDTO, ConversationSummaryDTO
from app.services.chat_service import ChatService


router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.get("", response_model=list[ConversationSummaryDTO])
def list_conversations(chat_service: ChatService = Depends(get_chat_service)) -> list[ConversationSummaryDTO]:
    return chat_service.list_conversations()


@router.get("/{conversation_id}", response_model=ConversationDetailDTO)
def get_conversation(
    conversation_id: str, chat_service: ChatService = Depends(get_chat_service)
) -> ConversationDetailDTO:
    conversation = chat_service.get_conversation(conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conversation
