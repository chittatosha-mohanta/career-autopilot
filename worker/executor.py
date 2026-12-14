"""Worker executor interface. This module owns only this browser operation."""


def fill_form(fields: dict, resume_pdf: bytes) -> bytes:
    """Return a screenshot after filling fields and attaching the PDF."""
    raise NotImplementedError
