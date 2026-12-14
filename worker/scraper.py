"""Worker scraper interface. This module owns only this browser operation."""


def recent_jobs(target_urls: list[str]) -> list[dict]:
    """Return listings from the last 24 hours for the supplied targets."""
    raise NotImplementedError
