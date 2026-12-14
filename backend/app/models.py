from sqlalchemy import JSON, Column, ForeignKey, Integer, String
from sqlalchemy.orm import declarative_base

Base = declarative_base()


class User(Base):
    __tablename__ = "student_accounts"
    id = Column(Integer, primary_key=True)
    email = Column(String(254), unique=True, nullable=False)
    password_hash = Column(String(180), nullable=False)
    profile = Column(JSON, nullable=True)


class StudentSession(Base):
    __tablename__ = "student_sessions"
    token_hash = Column(String(64), primary_key=True)
    user_id = Column(Integer, ForeignKey("student_accounts.id"), nullable=False)
    expires = Column(Integer, nullable=False)


class SubscriptionQuota:
    """Reserved SubscriptionQuota model. Persistence schema belongs to the core owner."""


class TargetSite:
    """Reserved TargetSite model. Persistence schema belongs to the core owner."""


class JobListing:
    """Reserved JobListing model. Persistence schema belongs to the core owner."""


class AppliedJob:
    """Reserved AppliedJob model. Persistence schema belongs to the core owner."""
