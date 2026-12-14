"""01_profile_vault owns this interface and its future implementation."""


def parse_profile(resume_pdf: bytes) -> dict:
    """Return structured profile fields from an uploaded resume."""
    raise NotImplementedError
