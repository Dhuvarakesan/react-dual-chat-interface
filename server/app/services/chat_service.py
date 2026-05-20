from __future__ import annotations

import asyncio
from dataclasses import dataclass

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from app.agents.factory import MultiAgentGraph
from app.core.config import get_settings
from app.core.database import session_scope
from app.core.logging import get_logger
from app.repositories.chat_repository import ChatRepository
from app.schemas.chat import (
    ConversationDetailDTO,
    ConversationListDTO,
    ConversationSummaryDTO,
    CursorPageDTO,
    MessageDTO,
    MessageListDTO,
)


LOGGER = get_logger("app.services.chat")


@dataclass
class GeneratedResponse:
    conversation_id: str
    message_id: str
    assistant_text: str
    agent_name: str
    metadata: dict


class ChatService:
    def __init__(self, graph: MultiAgentGraph) -> None:
        self.graph = graph
        self.settings = get_settings()

    def list_conversations(self) -> list[ConversationSummaryDTO]:
        return self.list_conversations_page().items

    def list_conversations_page(self, limit: int = 20, cursor: str | None = None) -> ConversationListDTO:
        with session_scope() as session:
            repository = ChatRepository(session)
            rows, next_cursor = repository.list_conversations(limit=limit, cursor=cursor)
            return ConversationListDTO(
                items=[
                    ConversationSummaryDTO(
                        id=conversation.id,
                        title=conversation.title,
                        created_at=conversation.created_at,
                        updated_at=conversation.updated_at,
                        message_count=message_count,
                        metadata=conversation.metadata_json,
                    )
                    for conversation, message_count in rows
                ],
                page=CursorPageDTO(next_cursor=next_cursor, has_more=next_cursor is not None),
            )

    def get_conversation(self, conversation_id: str) -> ConversationDetailDTO | None:
        with session_scope() as session:
            repository = ChatRepository(session)
            conversation = repository.get_conversation(conversation_id)
            if conversation is None:
                return None

            return ConversationDetailDTO(
                id=conversation.id,
                title=conversation.title,
                created_at=conversation.created_at,
                updated_at=conversation.updated_at,
                message_count=len(conversation.messages),
                metadata=conversation.metadata_json,
                messages=[self._to_message_dto(message) for message in conversation.messages if not message.is_deleted],
            )

    def update_conversation_title(self, conversation_id: str, title: str) -> ConversationSummaryDTO | None:
        with session_scope() as session:
            repository = ChatRepository(session)
            conversation = repository.update_conversation_title(conversation_id=conversation_id, title=title)
            if conversation is None:
                return None

            conversation = repository.get_conversation(conversation_id)
            if conversation is None:
                return None

            return ConversationSummaryDTO(
                id=conversation.id,
                title=conversation.title,
                created_at=conversation.created_at,
                updated_at=conversation.updated_at,
                message_count=len(conversation.messages),
                metadata=conversation.metadata_json,
            )

    def delete_conversation(self, conversation_id: str) -> bool:
        with session_scope() as session:
            repository = ChatRepository(session)
            return repository.delete_conversation(conversation_id)

    def list_messages(self, conversation_id: str, limit: int = 50, cursor: str | None = None) -> MessageListDTO | None:
        with session_scope() as session:
            repository = ChatRepository(session)
            conversation = repository.get_conversation(conversation_id)
            if conversation is None:
                return None

            messages, next_cursor = repository.list_messages(conversation_id=conversation_id, limit=limit, cursor=cursor)
            return MessageListDTO(
                items=[self._to_message_dto(message) for message in messages],
                page=CursorPageDTO(next_cursor=next_cursor, has_more=next_cursor is not None),
            )

    def update_message(self, message_id: str, content: str) -> MessageDTO | None:
        with session_scope() as session:
            repository = ChatRepository(session)
            message = repository.update_message(message_id=message_id, content=content)
            if message is None:
                return None
            return self._to_message_dto(message)

    def delete_message(self, message_id: str, soft_delete: bool = True) -> tuple[MessageDTO | None, bool]:
        with session_scope() as session:
            repository = ChatRepository(session)
            message, conversation_deleted = repository.delete_message(message_id=message_id, soft_delete=soft_delete)
            if message is None:
                return None, conversation_deleted
            return self._to_message_dto(message), conversation_deleted

    async def create_response(self, conversation_id: str | None, content: str) -> GeneratedResponse:
        title = self._build_title(content)

        with session_scope() as session:
            repository = ChatRepository(session)
            conversation = repository.get_or_create_conversation(conversation_id=conversation_id, title=title)
            conversation_metadata = dict(conversation.metadata_json or {})
            user_message_metadata = {"source": "websocket"}
            pending_route = conversation_metadata.get("pending_route")
            confirmation_status = None
            is_new_question = not pending_route  # Track if this is a fresh question needing classification

            if pending_route:
                resolved_route = self._resolve_route_confirmation(content, pending_route)
                if resolved_route is None:
                    assistant_text = self._build_route_retry_prompt(pending_route)
                    repository.add_message(
                        conversation.id,
                        role="user",
                        content=content,
                        metadata={**user_message_metadata, "confirmation_attempt": True},
                    )
                    assistant_message = repository.add_message(
                        conversation.id,
                        role="assistant",
                        content=assistant_text,
                        agent_name="supervisor",
                        metadata={
                            "source": "supervisor",
                            "confirmation_required": True,
                            "pending_route": pending_route,
                        },
                    )
                    return GeneratedResponse(
                        conversation_id=conversation.id,
                        message_id=assistant_message.id,
                        assistant_text=assistant_text,
                        agent_name="supervisor",
                        metadata=assistant_message.metadata_json,
                    )

                confirmation_status = "confirmed" if resolved_route == pending_route else "corrected"
                user_message_metadata.update(
                    {
                        "confirmation_attempt": True,
                        "pending_route": pending_route,
                        "resolved_route": resolved_route,
                        "confirmation_status": confirmation_status,
                    }
                )
                conversation.metadata_json = {
                    **conversation_metadata,
                    "confirmed_route": resolved_route,
                }
                conversation.metadata_json.pop("pending_route", None)
                conversation_metadata = dict(conversation.metadata_json)

            repository.add_message(conversation.id, role="user", content=content, metadata=user_message_metadata)
            conversation = repository.get_conversation(conversation.id)

        if conversation is None:
            raise ValueError("Conversation was not found after persisting the user message")

        graph_messages = [self._to_langchain_message(message.role, message.content) for message in conversation.messages]

        LOGGER.info("agent execution started", extra={"conversation_id": conversation.id})
        state_input = {"messages": graph_messages}
        if confirmation_status:
            # User confirmed/corrected - pass the resolved route to skip re-classification
            state_input["route"] = conversation_metadata.get("confirmed_route", pending_route)
            state_input["confirmation_status"] = confirmation_status
        else:
            # New question - ensure fresh classification by clearing any stale state
            state_input["confirmation_status"] = None
            state_input["requires_confirmation"] = None

        state = await self.graph.ainvoke(state_input, thread_id=conversation.id)
        requires_confirmation = state.get("requires_confirmation", False)
        agent_name = state.get("selected_agent", "general")

        if requires_confirmation:
            pending_route = state.get("route", "general")
            assistant_text = self._build_route_confirmation_prompt(pending_route)
            assistant_metadata = {
                "source": "supervisor",
                "confirmation_required": True,
                "pending_route": pending_route,
            }

            with session_scope() as session:
                repository = ChatRepository(session)
                conversation = repository.get_or_create_conversation(conversation_id=conversation.id, title=title)
                conversation.metadata_json = {
                    **(conversation.metadata_json or {}),
                    "pending_route": pending_route,
                }
                assistant_message = repository.add_message(
                    conversation.id,
                    role="assistant",
                    content=assistant_text,
                    agent_name="supervisor",
                    metadata=assistant_metadata,
                )

            LOGGER.info(
                "agent confirmation requested",
                extra={"conversation_id": conversation.id, "pending_route": pending_route},
            )
            return GeneratedResponse(
                conversation_id=conversation.id,
                message_id=assistant_message.id,
                assistant_text=assistant_text,
                agent_name="supervisor",
                metadata=assistant_metadata,
            )

        assistant_text = getattr(state.get("messages", [])[-1], "content", "")
        assistant_metadata = {"source": "langgraph"}

        if confirmation_status:
            assistant_metadata["confirmation_status"] = confirmation_status
            assistant_metadata["resolved_route"] = agent_name

        with session_scope() as session:
            repository = ChatRepository(session)
            conversation = repository.get_or_create_conversation(conversation_id=conversation.id, title=title)
            # Clear pending/confirmed route after agent completes so next message triggers fresh confirmation
            conversation.metadata_json = {
                **(conversation.metadata_json or {}),
            }
            conversation.metadata_json.pop("pending_route", None)
            conversation.metadata_json.pop("confirmed_route", None)
            assistant_message = repository.add_message(
                conversation.id,
                role="assistant",
                content=assistant_text,
                agent_name=agent_name,
                metadata=assistant_metadata,
            )

        LOGGER.info(
            "agent execution completed",
            extra={"conversation_id": conversation.id, "agent_name": agent_name, "assistant_length": len(assistant_text)},
        )
        return GeneratedResponse(
            conversation_id=conversation.id,
            message_id=assistant_message.id,
            assistant_text=assistant_text,
            agent_name=agent_name,
            metadata=assistant_message.metadata_json,
        )

    async def stream_response(self, conversation_id: str | None, content: str):
        result = await self.create_response(conversation_id=conversation_id, content=content)
        previous = ""
        chunk_size = self.settings.stream_chunk_size
        delay = self.settings.stream_chunk_delay_ms / 1000

        for index in range(0, len(result.assistant_text), chunk_size):
            current = result.assistant_text[: index + chunk_size]
            delta = current[len(previous) :]
            previous = current
            yield result, delta, current
            await asyncio.sleep(delay)

        if not result.assistant_text:
            yield result, "", ""

    @staticmethod
    def _build_title(content: str) -> str:
        trimmed = content.strip()
        if not trimmed:
            return "New conversation"
        return trimmed[:40] + ("..." if len(trimmed) > 40 else "")

    @staticmethod
    def _to_langchain_message(role: str, content: str):
        if role == "assistant":
            return AIMessage(content=content)
        if role == "system":
            return SystemMessage(content=content)
        return HumanMessage(content=content)

    @staticmethod
    def _to_message_dto(message) -> MessageDTO:
        return MessageDTO(
            id=message.id,
            role=message.role,
            content=message.content,
            created_at=message.created_at,
            updated_at=message.updated_at,
            agent_name=message.agent_name,
            metadata=message.metadata_json,
            is_deleted=message.is_deleted,
        )

    @staticmethod
    def _build_route_confirmation_prompt(route: str) -> str:
        label = "math" if route == "math" else "generic"
        return (
            f"I classified your request as {label}. "
            "Reply 'yes' to continue, or reply with 'math' or 'generic' to change it."
        )

    @staticmethod
    def _build_route_retry_prompt(route: str) -> str:
        label = "math" if route == "math" else "generic"
        return (
            f"I still have {label} selected for this request. "
            "Please reply 'yes' to confirm, or reply with 'math' or 'generic' to change it."
        )

    @staticmethod
    def _resolve_route_confirmation(content: str, pending_route: str) -> str | None:
        normalized = content.strip().lower()
        compact = " ".join(normalized.split())

        if compact in {"yes", "y", "ok", "okay", "confirm", "confirmed", "proceed", "continue"}:
            return pending_route

        if "math" in compact:
            return "math"

        if any(token in compact for token in {"generic", "general"}):
            return "general"

        return None
