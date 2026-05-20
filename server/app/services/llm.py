from __future__ import annotations

import asyncio

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_openai import AzureChatOpenAI

from app.core.config import get_settings
from app.core.logging import get_logger


LOGGER = get_logger("app.services.llm")


class MockChatModel(BaseChatModel):
    @property
    def _llm_type(self) -> str:
        return "mock-chat-model"

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):  # type: ignore[override]
        last_content = ""
        if messages:
            last_content = getattr(messages[-1], "content", "")
        content = f"Mock response: {last_content}"
        return self._create_chat_result([AIMessage(content=content)])

    def _create_chat_result(self, generations):
        from langchain_core.outputs import ChatGeneration, ChatResult

        wrapped = [ChatGeneration(message=message) for message in generations]
        return ChatResult(generations=wrapped)

    async def _agenerate(self, messages, stop=None, run_manager=None, **kwargs):  # type: ignore[override]
        return await asyncio.to_thread(self._generate, messages, stop, run_manager, **kwargs)


def create_chat_model() -> BaseChatModel:
    settings = get_settings()
    if all(
        [
            settings.openai_api_key,
            settings.azure_openai_endpoint,
            settings.openai_api_version,
            settings.openai_model,
        ]
    ):
        LOGGER.info("azure chat model configured", extra={"deployment": settings.openai_model})
        return AzureChatOpenAI(
            api_key=settings.openai_api_key,
            azure_endpoint=settings.azure_openai_endpoint,
            api_version=settings.openai_api_version,
            azure_deployment=settings.openai_model,
            temperature=0.2,
        )

    LOGGER.warning("azure config missing, falling back to mock model")
    return MockChatModel()
