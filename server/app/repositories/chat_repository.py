from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.logging import get_logger
from app.db.models import ConversationModel, MessageModel


LOGGER = get_logger("app.repositories.chat")


class ChatRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get_or_create_conversation(self, conversation_id: str | None, title: str) -> ConversationModel:
        conversation = None
        if conversation_id:
            conversation = self.session.get(ConversationModel, conversation_id)

        if conversation is None:
            conversation = ConversationModel(id=conversation_id or None, title=title)
            self.session.add(conversation)
            self.session.flush()
            LOGGER.info("conversation created", extra={"conversation_id": conversation.id})
        elif conversation.title == "New conversation" and title:
            conversation.title = title

        return conversation

    def get_conversation(self, conversation_id: str) -> ConversationModel | None:
        query = (
            select(ConversationModel)
            .options(selectinload(ConversationModel.messages))
            .where(ConversationModel.id == conversation_id)
        )
        return self.session.execute(query).scalar_one_or_none()

    def list_conversations(self) -> list[tuple[ConversationModel, int]]:
        query = (
            select(ConversationModel, func.count(MessageModel.id))
            .outerjoin(MessageModel, MessageModel.conversation_id == ConversationModel.id)
            .group_by(ConversationModel.id)
            .order_by(ConversationModel.updated_at.desc())
        )
        return list(self.session.execute(query).all())

    def add_message(
        self,
        conversation_id: str,
        role: str,
        content: str,
        agent_name: str | None = None,
        metadata: dict | None = None,
    ) -> MessageModel:
        message = MessageModel(
            conversation_id=conversation_id,
            role=role,
            content=content,
            agent_name=agent_name,
            metadata_json=metadata or {},
        )
        self.session.add(message)

        conversation = self.session.get(ConversationModel, conversation_id)
        if conversation is not None:
            conversation.updated_at = func.now()

        self.session.flush()
        LOGGER.info(
            "message persisted",
            extra={"conversation_id": conversation_id, "message_id": message.id, "role": role, "agent_name": agent_name},
        )
        return message
