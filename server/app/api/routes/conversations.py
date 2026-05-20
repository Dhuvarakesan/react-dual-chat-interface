from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.dependencies import get_chat_service
from app.schemas.chat import ConversationDetailDTO, ConversationListDTO, ConversationSummaryDTO, ConversationUpdateDTO, MessageListDTO
from app.services.chat_service import ChatService


router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.get("", response_model=ConversationListDTO)
def list_conversations(
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = Query(default=None),
    chat_service: ChatService = Depends(get_chat_service),
) -> ConversationListDTO:
    return chat_service.list_conversations_page(limit=limit, cursor=cursor)


@router.get("/{conversation_id}", response_model=ConversationDetailDTO)
def get_conversation(
    conversation_id: str, chat_service: ChatService = Depends(get_chat_service)
) -> ConversationDetailDTO:
    conversation = chat_service.get_conversation(conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conversation


@router.patch("/{conversation_id}", response_model=ConversationSummaryDTO)
def update_conversation(
    conversation_id: str,
    payload: ConversationUpdateDTO,
    chat_service: ChatService = Depends(get_chat_service),
) -> ConversationSummaryDTO:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="title is required")

    conversation = chat_service.update_conversation_title(conversation_id=conversation_id, title=title)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conversation


@router.delete("/{conversation_id}", status_code=204)
def delete_conversation(
    conversation_id: str,
    chat_service: ChatService = Depends(get_chat_service),
) -> None:
    deleted = chat_service.delete_conversation(conversation_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation not found")


@router.get("/{conversation_id}/messages", response_model=MessageListDTO)
def list_messages(
    conversation_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    cursor: str | None = Query(default=None),
    chat_service: ChatService = Depends(get_chat_service),
) -> MessageListDTO:
    messages = chat_service.list_messages(conversation_id=conversation_id, limit=limit, cursor=cursor)
    if messages is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return messages
