import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    Column, String, Text, DateTime, ForeignKey, Integer, Enum, Numeric
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from .database import Base


def gen_uuid():
    return str(uuid.uuid4())


class ProposalStatus(str, enum.Enum):
    draft = "draft"
    generated = "generated"
    edited = "edited"
    approved = "approved"


class Tone(str, enum.Enum):
    professional = "professional"
    friendly = "friendly"
    formal = "formal"
    persuasive = "persuasive"


class Length(str, enum.Enum):
    short = "short"
    standard = "standard"
    detailed = "detailed"


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    full_name = Column(String(150), nullable=False)
    company_name = Column(String(150), nullable=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    proposals = relationship("Proposal", back_populates="owner", cascade="all, delete-orphan")


class Proposal(Base):
    __tablename__ = "proposals"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    owner_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)

    # Client / project info (source-of-truth facts the AI must not invent)
    client_name = Column(String(150), nullable=False)
    client_company = Column(String(150), nullable=True)
    client_email = Column(String(255), nullable=True)
    project_title = Column(String(200), nullable=False)
    requirements = Column(Text, nullable=False)
    budget = Column(Numeric(12, 2), nullable=True)
    timeline_weeks = Column(Integer, nullable=True)
    technology_preferences = Column(Text, nullable=True)

    tone = Column(Enum(Tone), default=Tone.professional)
    length = Column(Enum(Length), default=Length.standard)

    status = Column(Enum(ProposalStatus), default=ProposalStatus.draft)

    current_content = Column(Text, nullable=True)  # latest generated/edited proposal body (JSON string)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    owner = relationship("User", back_populates="proposals")
    versions = relationship(
        "ProposalVersion", back_populates="proposal",
        cascade="all, delete-orphan", order_by="ProposalVersion.version_number"
    )


class ProposalVersion(Base):
    __tablename__ = "proposal_versions"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    proposal_id = Column(UUID(as_uuid=False), ForeignKey("proposals.id"), nullable=False)
    version_number = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)  # JSON string of structured sections
    source = Column(String(20), default="ai")  # "ai" | "edit"
    created_at = Column(DateTime, default=datetime.utcnow)

    proposal = relationship("Proposal", back_populates="versions")
