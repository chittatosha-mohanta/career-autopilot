from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from .config import Settings

engine = create_engine(Settings().database_url)
SessionLocal = sessionmaker(bind=engine)


def get_db():
    with SessionLocal() as session:
        yield session
