from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    DATABASE_URL: str = "postgresql://proposal_user:proposal_pass@localhost:5432/proposal_writer"

    # "development" or "production". Production refuses to start with the default SECRET_KEY.
    ENVIRONMENT: str = "development"

    # Auth
    SECRET_KEY: str = "insecure-dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # AI
    AI_PROVIDER: str = "anthropic"
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-sonnet-4-6"

    # CORS
    FRONTEND_ORIGIN: str = "http://localhost:5173"


INSECURE_SECRETS = {"insecure-dev-secret-change-me", "change-this-to-a-long-random-secret"}

settings = Settings()

