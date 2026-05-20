from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.api.dependencies import get_chat_service
from app.schemas.chat import MessageDTO, MessageUpdateDTO
from app.services.chat_service import ChatService


router = APIRouter(prefix="/messages", tags=["messages"])


@router.patch("/{message_id}", response_model=MessageDTO)
def update_message(
    message_id: str,
    payload: MessageUpdateDTO,
    chat_service: ChatService = Depends(get_chat_service),
) -> MessageDTO:
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=400, detail="content is required")

    message = chat_service.update_message(message_id=message_id, content=content)
    if message is None:
        raise HTTPException(status_code=404, detail="Message not found")
    return message


@router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_message(
    message_id: str,
    soft_delete: bool = Query(default=True),
    chat_service: ChatService = Depends(get_chat_service),
) -> Response:
    message, _conversation_deleted = chat_service.delete_message(message_id=message_id, soft_delete=soft_delete)
    if message is None and soft_delete:
        raise HTTPException(status_code=404, detail="Message not found")
    if message is None and not soft_delete:
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
