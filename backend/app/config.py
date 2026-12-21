"""Application configuration loaded from the environment.

Every secret lives here, server-side. The desktop client never holds provider
API keys or the Fernet key — it only talks to this API.
"""

from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

INSECURE_DEFAULT_SECRET = "geminigpt-dev-insecure-secret-key-change-in-production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    database_url: str = "sqlite:///./geminigpt.db"
    fernet_key: str = ""
    secret_key: str = INSECURE_DEFAULT_SECRET
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    cors_origins: str = "http://localhost:5173,tauri://localhost,http://tauri.localhost"
    api_prefix: str = "/api/v1"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @model_validator(mode="after")
    def _guard_production_secrets(self):
        if self.is_production:
            if self.secret_key == INSECURE_DEFAULT_SECRET or not self.secret_key:
                raise ValueError("SECRET_KEY must be set to a strong value in production.")
            if not self.fernet_key:
                raise ValueError("FERNET_KEY must be set in production.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
