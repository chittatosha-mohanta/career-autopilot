from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    database_url: str = (
        f"sqlite:///{Path(__file__).resolve().parents[1] / 'career-autopilot.sqlite3'}"
    )
    secure_cookies: bool = False
    jwt_secret: str = ""
    llm_api_key: str = ""
    free_monthly_limit: int = 20
    daily_limit: int = 5
