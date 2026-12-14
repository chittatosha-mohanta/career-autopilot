"""HTTP endpoints owned by the jobs module."""

from fastapi import APIRouter

router = APIRouter(prefix="/jobs", tags=["jobs"])
