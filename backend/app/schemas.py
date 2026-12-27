from datetime import datetime
from decimal import Decimal
from typing import Optional, List

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from .models import ProposalStatus, Tone, Length

# Section keys the proposal body must use (kept here to avoid a circular import with ai_service).
SECTION_KEYS = [
    "executive_summary", "requirements_summary", "proposed_solution", "scope", "deliverables",
    "technology_stack", "timeline", "pricing", "assumptions", "next_steps",
]

# Numeric(12, 2) holds up to 10 integer digits.
MAX_BUDGET = Decimal("9999999999.99")
MAX_TIMELINE_WEEKS = 520


# ---------- Auth ----------

class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    company_name: Optional[str] = None
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    full_name: str
    company_name: Optional[str]
    email: EmailStr
    created_at: datetime

    class Config:
        from_attributes = True


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    company_name: Optional[str] = Field(default=None, max_length=150)

    @model_validator(mode="after")
    def _no_null_name(self):
        if "full_name" in self.model_fields_set and self.full_name is None:
            raise ValueError("full_name cannot be null")
        return self


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Proposals ----------

class ProposalCreate(BaseModel):
    client_name: str
    client_company: Optional[str] = None
    client_email: Optional[EmailStr] = None
    project_title: str
    requirements: str = Field(min_length=10)
    budget: Optional[Decimal] = Field(default=None, ge=0, le=MAX_BUDGET, decimal_places=2)
    timeline_weeks: Optional[int] = Field(default=None, ge=1, le=MAX_TIMELINE_WEEKS)
    technology_preferences: Optional[str] = None
    tone: Tone = Tone.professional
    length: Length = Length.standard


class ProposalUpdate(BaseModel):
    """Partial update. Status is intentionally NOT editable here: use /generate, /content and /approve."""
    client_name: Optional[str] = None
    client_company: Optional[str] = None
    client_email: Optional[EmailStr] = None
    project_title: Optional[str] = None
    requirements: Optional[str] = Field(default=None, min_length=10)
    budget: Optional[Decimal] = Field(default=None, ge=0, le=MAX_BUDGET, decimal_places=2)
    timeline_weeks: Optional[int] = Field(default=None, ge=1, le=MAX_TIMELINE_WEEKS)
    technology_preferences: Optional[str] = None
    tone: Optional[Tone] = None
    length: Optional[Length] = None

    @model_validator(mode="after")
    def _no_null_for_required_fields(self):
        # These columns are NOT NULL, so an explicit null must be rejected (not just omitted).
        for name in ("client_name", "project_title", "requirements", "tone", "length"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class GenerateRequest(BaseModel):
    tone: Optional[Tone] = None
    length: Optional[Length] = None
    regenerate: bool = False


class EditContentRequest(BaseModel):
    content: dict  # structured sections, see SECTION_KEYS

    @field_validator("content")
    @classmethod
    def _validate_sections(cls, value: dict):
        unknown = [k for k in value if k not in SECTION_KEYS]
        if unknown:
            raise ValueError(f"Unknown section(s): {', '.join(unknown)}")
        cleaned = {}
        for key, text in value.items():
            if text is None:
                text = ""
            if not isinstance(text, str):
                raise ValueError(f"Section '{key}' must be text")
            if len(text) > 50_000:
                raise ValueError(f"Section '{key}' is too long")
            cleaned[key] = text
        return cleaned


class ProposalVersionOut(BaseModel):
    id: str
    version_number: int
    content: dict
    source: str
    created_at: datetime

    class Config:
        from_attributes = True


class ProposalOut(BaseModel):
    id: str
    client_name: str
    client_company: Optional[str]
    client_email: Optional[str]
    project_title: str
    requirements: str
    budget: Optional[Decimal]
    timeline_weeks: Optional[int]
    technology_preferences: Optional[str]
    tone: Tone
    length: Length
    status: ProposalStatus
    current_content: Optional[dict] = None
    # Set only on a /generate response when the template fallback was used instead of the AI.
    generation_notice: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProposalListOut(BaseModel):
    id: str
    client_name: str
    client_company: Optional[str] = None
    client_email: Optional[str] = None
    project_title: str
    status: ProposalStatus
    budget: Optional[Decimal]
    timeline_weeks: Optional[int] = None
    tone: Optional[Tone] = None
    length: Optional[Length] = None
    has_content: bool = False
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DashboardStats(BaseModel):
    total_proposals: int
    draft: int
    generated: int
    approved: int
    total_pipeline_value: float
