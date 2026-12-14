"""HTTP endpoints owned by the applications module."""

from fastapi import APIRouter

router = APIRouter(prefix="/applications", tags=["applications"])
