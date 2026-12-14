"""02_resume_tailor owns this interface and its future implementation."""


def generate_documents(profile: dict, job_description: str) -> tuple[bytes, str]:
    """Return a tailored PDF and cover letter."""
    raise NotImplementedError
