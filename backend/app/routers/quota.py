"""HTTP endpoints owned by the quota module."""

from fastapi import APIRouter

router = APIRouter(prefix="/quota", tags=["quota"])
