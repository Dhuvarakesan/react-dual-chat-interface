from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


load_dotenv(Path(__file__).resolve().parents[2] / ".env")


class Settings(BaseSettings):
    app_name: str = "multi-agent-chat-server"
    environment: str = Field(default="development", alias="ENVIRONMENT")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    api_prefix: str = "/api"
    allowed_origins: str = Field(default="http://localhost:8080", alias="ALLOWED_ORIGINS")

    database_url: str = Field(default="sqlite:///./chat_app.db", alias="DATABASE_URL")

    openai_api_key: str | None = Field(default=None, alias="OPENAI_API_KEY")
    azure_openai_endpoint: str | None = Field(default=None, alias="AZURE_OPENAI_ENDPOINT")
    openai_api_version: str | None = Field(default=None, alias="OPENAI_API_VERSION")
    openai_model: str | None = Field(default=None, alias="OPENAI_MODEL")

    stream_chunk_size: int = Field(default=24, alias="STREAM_CHUNK_SIZE")
    stream_chunk_delay_ms: int = Field(default=25, alias="STREAM_CHUNK_DELAY_MS")

    model_config = SettingsConfigDict(populate_by_name=True, extra="ignore")

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def uses_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
