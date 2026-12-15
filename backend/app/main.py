from contextlib import asynccontextmanager

from fastapi import FastAPI

from .database import engine
from .models import Base
from .routers import applications, interview_prep, jobs, outreach, profile, quota


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="Career Autopilot", lifespan=lifespan)
for module in (quota, profile, jobs, applications, outreach, interview_prep):
    app.include_router(module.router)


@app.get("/health")
def health():
    return {"status": "ok"}
