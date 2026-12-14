"""HTTP endpoints owned by the interview_prep module."""

from fastapi import APIRouter

router = APIRouter(prefix="/interview_prep", tags=["interview_prep"])
