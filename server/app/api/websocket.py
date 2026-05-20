import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.api.dependencies import get_chat_service
from app.core.logging import get_logger
from app.schemas.chat import WebSocketEventDTO, WebSocketRequestDTO


router = APIRouter(tags=["websocket"])
LOGGER = get_logger("app.api.websocket")


@router.websocket("/ws/chat")
async def chat_socket(websocket: WebSocket) -> None:
    chat_service = get_chat_service()
    await websocket.accept()
    LOGGER.info("websocket connected", extra={"client": str(websocket.client)})

    await websocket.send_text(
        WebSocketEventDTO(type="conversation.list", conversations=chat_service.list_conversations()).model_dump_json()
    )

    try:
        while True:
            raw_message = await websocket.receive_text()
            try:
                payload = WebSocketRequestDTO(**json.loads(raw_message))
            except Exception as exc:  # noqa: BLE001
                LOGGER.exception("invalid websocket payload")
                await websocket.send_text(WebSocketEventDTO(type="error", error=str(exc)).model_dump_json())
                continue

            if payload.type == "ping":
                await websocket.send_text(WebSocketEventDTO(type="pong").model_dump_json())
                continue

            if payload.type == "conversation.load":
                if not payload.conversation_id:
                    await websocket.send_text(
                        WebSocketEventDTO(type="error", error="conversation_id is required").model_dump_json()
                    )
                    continue
                conversation = chat_service.get_conversation(payload.conversation_id)
                if conversation is None:
                    await websocket.send_text(
                        WebSocketEventDTO(type="error", error="Conversation not found").model_dump_json()
                    )
                    continue
                await websocket.send_text(
                    WebSocketEventDTO(
                        type="conversation.detail",
                        conversation_id=conversation.id,
                        messages=conversation.messages,
                    ).model_dump_json()
                )
                continue

            if payload.type == "chat.send":
                if not payload.content or not payload.content.strip():
                    await websocket.send_text(WebSocketEventDTO(type="error", error="content is required").model_dump_json())
                    continue

                LOGGER.info(
                    "websocket chat request",
                    extra={"conversation_id": payload.conversation_id, "content_length": len(payload.content)},
                )

                async for result, delta, text in chat_service.stream_response(payload.conversation_id, payload.content):
                    await websocket.send_text(
                        WebSocketEventDTO(
                            type="chat.chunk",
                            conversation_id=result.conversation_id,
                            message_id=result.message_id,
                            delta=delta,
                            text=text,
                            role="assistant",
                            agent_name=result.agent_name,
                        ).model_dump_json()
                    )

                conversation = chat_service.get_conversation(result.conversation_id)
                await websocket.send_text(
                    WebSocketEventDTO(
                        type="chat.done",
                        conversation_id=result.conversation_id,
                        message_id=result.message_id,
                        text=result.assistant_text,
                        role="assistant",
                        agent_name=result.agent_name,
                        conversations=chat_service.list_conversations(),
                        messages=conversation.messages if conversation else None,
                    ).model_dump_json()
                )
                continue

    except WebSocketDisconnect:
        LOGGER.info("websocket disconnected", extra={"client": str(websocket.client)})
