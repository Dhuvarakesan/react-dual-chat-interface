from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class MessageDTO(BaseModel):
    id: str
    role: Literal["user", "assistant", "system"]
    content: str
    created_at: datetime
    updated_at: datetime | None = None
    agent_name: str | None = None
    metadata: dict = Field(default_factory=dict)
    is_deleted: bool = False


class ConversationSummaryDTO(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int
    metadata: dict = Field(default_factory=dict)


class ConversationDetailDTO(ConversationSummaryDTO):
    messages: list[MessageDTO]


class CursorPageDTO(BaseModel):
    next_cursor: str | None = None
    has_more: bool


class ConversationListDTO(BaseModel):
    items: list[ConversationSummaryDTO]
    page: CursorPageDTO


class MessageListDTO(BaseModel):
    items: list[MessageDTO]
    page: CursorPageDTO


class MessageUpdateDTO(BaseModel):
    content: str


class ConversationUpdateDTO(BaseModel):
    title: str


class ChatRequestDTO(BaseModel):
    conversation_id: str | None = None
    content: str


class WebSocketRequestDTO(BaseModel):
    type: Literal["chat.send", "conversation.load", "ping"]
    conversation_id: str | None = None
    content: str | None = None


class WebSocketEventDTO(BaseModel):
    type: str
    conversation_id: str | None = None
    message_id: str | None = None
    text: str | None = None
    delta: str | None = None
    role: str | None = None
    agent_name: str | None = None
    conversations: list[ConversationSummaryDTO] | None = None
    messages: list[MessageDTO] | None = None
    error: str | None = None
