"""Worker form_mapper interface. This module owns only this browser operation."""


def map_fields(dom: str, profile: dict) -> dict:
    """Return a field mapping from a form snapshot and profile."""
    raise NotImplementedError
