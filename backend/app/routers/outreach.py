"""HTTP endpoints owned by the outreach module."""

from fastapi import APIRouter

router = APIRouter(prefix="/outreach", tags=["outreach"])
