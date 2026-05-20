from sqlalchemy import and_, delete, func, or_, select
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

    def update_conversation_title(self, conversation_id: str, title: str) -> ConversationModel | None:
        conversation = self.session.get(ConversationModel, conversation_id)
        if conversation is None:
            return None

        conversation.title = title
        conversation.updated_at = func.now()
        self.session.flush()
        return conversation

    def delete_conversation(self, conversation_id: str) -> bool:
        conversation = self.session.get(ConversationModel, conversation_id)
        if conversation is None:
            return False

        self.session.delete(conversation)
        self.session.flush()
        return True

    def list_conversations(self, limit: int = 20, cursor: str | None = None) -> tuple[list[tuple[ConversationModel, int]], str | None]:
        query = (
            select(ConversationModel, func.count(MessageModel.id))
            .outerjoin(MessageModel, MessageModel.conversation_id == ConversationModel.id)
            .group_by(ConversationModel.id)
            .order_by(ConversationModel.updated_at.desc())
            .limit(limit + 1)
        )

        if cursor:
            pivot = self.session.get(ConversationModel, cursor)
            if pivot is not None:
                query = query.where(
                    or_(
                        ConversationModel.updated_at < pivot.updated_at,
                        and_(ConversationModel.updated_at == pivot.updated_at, ConversationModel.id < pivot.id),
                    )
                )

        rows = list(self.session.execute(query).all())
        next_cursor = None
        if len(rows) > limit:
            rows = rows[:limit]
            next_cursor = rows[-1][0].id

        return rows, next_cursor

    def list_messages(
        self,
        conversation_id: str,
        limit: int = 50,
        cursor: str | None = None,
        include_deleted: bool = False,
    ) -> tuple[list[MessageModel], str | None]:
        query = select(MessageModel).where(MessageModel.conversation_id == conversation_id)
        if not include_deleted:
            query = query.where(MessageModel.is_deleted.is_(False))

        query = query.order_by(MessageModel.created_at.desc(), MessageModel.id.desc()).limit(limit + 1)

        if cursor:
            pivot = self.session.get(MessageModel, cursor)
            if pivot is not None and pivot.conversation_id == conversation_id:
                query = query.where(
                    or_(
                        MessageModel.created_at < pivot.created_at,
                        and_(MessageModel.created_at == pivot.created_at, MessageModel.id < pivot.id),
                    )
                )

        rows = list(self.session.execute(query).scalars().all())
        next_cursor = None
        if len(rows) > limit:
            rows = rows[:limit]
            next_cursor = rows[-1].id

        rows.reverse()
        return rows, next_cursor

    def get_message(self, message_id: str) -> MessageModel | None:
        return self.session.get(MessageModel, message_id)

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

    def update_message(self, message_id: str, content: str) -> MessageModel | None:
        message = self.session.get(MessageModel, message_id)
        if message is None:
            return None

        message.content = content
        message.updated_at = func.now()
        message.metadata_json = {**(message.metadata_json or {}), "edited": True}

        conversation = self.session.get(ConversationModel, message.conversation_id)
        if conversation is not None:
            conversation.updated_at = func.now()

        self.session.flush()
        return message

    def delete_message(self, message_id: str, soft_delete: bool = True) -> tuple[MessageModel | None, bool]:
        message = self.session.get(MessageModel, message_id)
        if message is None:
            return None, False

        conversation_id = message.conversation_id

        if soft_delete:
            message.is_deleted = True
            message.content = ""
            message.updated_at = func.now()
            message.metadata_json = {**(message.metadata_json or {}), "deleted": True}
        else:
            self.session.execute(delete(MessageModel).where(MessageModel.id == message_id))

        remaining_count = self.session.execute(
            select(func.count(MessageModel.id)).where(MessageModel.conversation_id == conversation_id).where(MessageModel.id != message_id)
        ).scalar_one()

        conversation_deleted = False
        if remaining_count == 0:
            conversation = self.session.get(ConversationModel, conversation_id)
            if conversation is not None:
                self.session.delete(conversation)
                conversation_deleted = True
        else:
            conversation = self.session.get(ConversationModel, conversation_id)
            if conversation is not None:
                conversation.updated_at = func.now()

        self.session.flush()
        return message if soft_delete else None, conversation_deleted
