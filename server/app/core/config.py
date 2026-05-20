from functools import lru_cache
from pathlib import Path
from urllib.parse import quote_plus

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

    database_url: str | None = Field(default=None, alias="DATABASE_URL")
    db_user: str | None = Field(default=None, alias="DB_USER")
    db_password: str | None = Field(default=None, alias="DB_PASSWORD")
    db_name: str | None = Field(default=None, alias="DB_NAME")
    db_host: str | None = Field(default=None, alias="DB_HOST")
    db_port: int = Field(default=5432, alias="DB_PORT")
    db_schema: str = Field(default="public", alias="DB_SCHEMA")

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
    def resolved_database_url(self) -> str:
        if self.database_url:
            return self.database_url

        missing = [
            name
            for name, value in {
                "DB_USER": self.db_user,
                "DB_PASSWORD": self.db_password,
                "DB_NAME": self.db_name,
                "DB_HOST": self.db_host,
            }.items()
            if not value
        ]

        if missing:
            missing_fields = ", ".join(missing)
            raise ValueError(f"Missing required PostgreSQL settings: {missing_fields}")

        quoted_user = quote_plus(self.db_user or "")
        quoted_password = quote_plus(self.db_password or "")
        return f"postgresql+psycopg://{quoted_user}:{quoted_password}@{self.db_host}:{self.db_port}/{self.db_name}"

    @property
    def uses_postgres(self) -> bool:
        return self.resolved_database_url.startswith("postgresql")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
