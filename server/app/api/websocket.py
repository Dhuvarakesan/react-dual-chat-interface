import asyncio
import contextlib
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

    # Track active streaming task for abort support
    active_task: asyncio.Task | None = None
    abort_event = asyncio.Event()

    async def handle_streaming(conversation_id: str | None, content: str) -> None:
        """Handle the streaming response in a cancellable task."""
        nonlocal abort_event
        abort_event.clear()
        result = None
        text = ""

        try:
            async for result, delta, text in chat_service.stream_response(conversation_id, content):
                # Check if aborted
                if abort_event.is_set():
                    LOGGER.info("streaming aborted by user", extra={"conversation_id": conversation_id})
                    break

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

            if result is not None:
                if abort_event.is_set():
                    # Send aborted event
                    await websocket.send_text(
                        WebSocketEventDTO(
                            type="chat.aborted",
                            conversation_id=result.conversation_id,
                            message_id=result.message_id,
                            text=text if text else "",
                            role="assistant",
                            agent_name=result.agent_name,
                        ).model_dump_json()
                    )
                else:
                    # Send done event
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

        except asyncio.CancelledError:
            LOGGER.info("streaming task cancelled", extra={"conversation_id": conversation_id})
            if result is not None:
                await websocket.send_text(
                    WebSocketEventDTO(
                        type="chat.aborted",
                        conversation_id=result.conversation_id,
                        message_id=result.message_id,
                        text="",
                        role="assistant",
                    ).model_dump_json()
                )
            raise

    async def cancel_active_task() -> None:
        nonlocal active_task
        abort_event.set()
        if active_task and not active_task.done():
            active_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await active_task
        active_task = None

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

            if payload.type == "chat.abort":
                LOGGER.info("abort requested", extra={"conversation_id": payload.conversation_id})
                await cancel_active_task()
                continue

            if payload.type == "chat.send":
                if not payload.content or not payload.content.strip():
                    await websocket.send_text(WebSocketEventDTO(type="error", error="content is required").model_dump_json())
                    continue

                # Cancel any existing streaming task
                await cancel_active_task()

                LOGGER.info(
                    "websocket chat request",
                    extra={"conversation_id": payload.conversation_id, "content_length": len(payload.content)},
                )

                # Start new streaming task
                abort_event.clear()
                active_task = asyncio.create_task(handle_streaming(payload.conversation_id, payload.content))

                def clear_completed_task(completed_task: asyncio.Task) -> None:
                    nonlocal active_task
                    if active_task is completed_task:
                        active_task = None
                    with contextlib.suppress(asyncio.CancelledError):
                        completed_task.exception()

                active_task.add_done_callback(clear_completed_task)

                continue

    except WebSocketDisconnect:
        LOGGER.info("websocket disconnected", extra={"client": str(websocket.client)})
        # Clean up any active task
        await cancel_active_task()
