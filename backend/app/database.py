from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from .config import Settings

url = make_url(Settings().database_url)
if url.drivername == "postgresql":
    url = url.set(drivername="postgresql+psycopg2")
engine = create_engine(url)
SessionLocal = sessionmaker(bind=engine)


def get_db():
    with SessionLocal() as session:
        yield session
