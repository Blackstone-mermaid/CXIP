from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DB_PATH: str = "cxip.db"
    JWT_SECRET: str = "cxip_local_dev_secret_change_in_production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    HF_API_TOKEN: str = ""

    class Config:
        env_file = ".env"

settings = Settings()
