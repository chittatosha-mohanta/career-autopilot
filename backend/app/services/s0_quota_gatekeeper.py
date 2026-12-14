"""00_billing_quota owns this interface and its future implementation."""


def allow_application(user_id: str, daily_count: int, monthly_count: int) -> bool:
    """Decide eligibility under daily and monthly quota policy."""
    raise NotImplementedError
