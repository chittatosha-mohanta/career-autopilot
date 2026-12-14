from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    database_url: str = "sqlite://"
    jwt_secret: str = ""
    llm_api_key: str = ""
    free_monthly_limit: int = 20
    daily_limit: int = 5
