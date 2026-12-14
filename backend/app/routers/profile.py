"""HTTP endpoints owned by the profile module."""

from fastapi import APIRouter

router = APIRouter(prefix="/profile", tags=["profile"])
