import json
import re
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import io

from .. import models, schemas, security, ai_service, pdf_service
from ..database import get_db

router = APIRouter(prefix="/proposals", tags=["proposals"])


def _serialize_proposal(p: models.Proposal, notice: Optional[str] = None) -> schemas.ProposalOut:
    return schemas.ProposalOut(
        id=p.id,
        client_name=p.client_name,
        client_company=p.client_company,
        client_email=p.client_email,
        project_title=p.project_title,
        requirements=p.requirements,
        budget=p.budget,
        timeline_weeks=p.timeline_weeks,
        technology_preferences=p.technology_preferences,
        tone=p.tone,
        length=p.length,
        status=p.status,
        current_content=json.loads(p.current_content) if p.current_content else None,
        generation_notice=notice,
        created_at=p.created_at,
        updated_at=p.updated_at,
    )


def _get_owned_proposal(proposal_id: str, db: Session, user: models.User) -> models.Proposal:
    # Postgres raises a DB error (-> HTTP 500) when a non-UUID string is compared to a UUID column.
    try:
        uuid.UUID(proposal_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Proposal not found")
    proposal = db.query(models.Proposal).filter(models.Proposal.id == proposal_id).first()
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    if proposal.owner_id != user.id:
        raise HTTPException(status_code=403, detail="You do not have access to this proposal")
    return proposal


@router.get("/stats", response_model=schemas.DashboardStats)
def dashboard_stats(db: Session = Depends(get_db), user: models.User = Depends(security.get_current_user)):
    proposals = db.query(models.Proposal).filter(models.Proposal.owner_id == user.id).all()
    total = len(proposals)
    draft = sum(1 for p in proposals if p.status == models.ProposalStatus.draft)
    generated = sum(1 for p in proposals if p.status in (models.ProposalStatus.generated, models.ProposalStatus.edited))
    approved = sum(1 for p in proposals if p.status == models.ProposalStatus.approved)
    pipeline = sum(float(p.budget) for p in proposals if p.budget)
    return schemas.DashboardStats(
        total_proposals=total, draft=draft, generated=generated, approved=approved,
        total_pipeline_value=pipeline,
    )


@router.post("", response_model=schemas.ProposalOut, status_code=status.HTTP_201_CREATED)
def create_proposal(payload: schemas.ProposalCreate, db: Session = Depends(get_db),
                     user: models.User = Depends(security.get_current_user)):
    proposal = models.Proposal(owner_id=user.id, **payload.model_dump())
    db.add(proposal)
    db.commit()
    db.refresh(proposal)
    return _serialize_proposal(proposal)


@router.get("", response_model=List[schemas.ProposalListOut])
def list_proposals(db: Session = Depends(get_db), user: models.User = Depends(security.get_current_user)):
    proposals = (
        db.query(models.Proposal)
        .filter(models.Proposal.owner_id == user.id)
        .order_by(models.Proposal.updated_at.desc())
        .all()
    )
    return [
        schemas.ProposalListOut(
            id=p.id, client_name=p.client_name, client_company=p.client_company,
            client_email=p.client_email, project_title=p.project_title, status=p.status,
            budget=p.budget, timeline_weeks=p.timeline_weeks, tone=p.tone, length=p.length,
            has_content=bool(p.current_content), created_at=p.created_at, updated_at=p.updated_at,
        )
        for p in proposals
    ]


@router.get("/{proposal_id}", response_model=schemas.ProposalOut)
def get_proposal(proposal_id: str, db: Session = Depends(get_db), user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)
    return _serialize_proposal(proposal)


@router.put("/{proposal_id}", response_model=schemas.ProposalOut)
def update_proposal(proposal_id: str, payload: schemas.ProposalUpdate, db: Session = Depends(get_db),
                     user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(proposal, field, value)
    db.commit()
    db.refresh(proposal)
    return _serialize_proposal(proposal)


@router.delete("/{proposal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_proposal(proposal_id: str, db: Session = Depends(get_db), user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)
    db.delete(proposal)
    db.commit()
    return None


@router.post("/{proposal_id}/duplicate", response_model=schemas.ProposalOut, status_code=status.HTTP_201_CREATED)
def duplicate_proposal(proposal_id: str, db: Session = Depends(get_db),
                        user: models.User = Depends(security.get_current_user)):
    """Copy a proposal (facts + current content) into a new one. It always needs a fresh review/approval."""
    src = _get_owned_proposal(proposal_id, db, user)
    copy = models.Proposal(
        owner_id=user.id,
        client_name=src.client_name, client_company=src.client_company, client_email=src.client_email,
        project_title=f"{src.project_title} (copy)"[:200],
        requirements=src.requirements, budget=src.budget, timeline_weeks=src.timeline_weeks,
        technology_preferences=src.technology_preferences, tone=src.tone, length=src.length,
        current_content=src.current_content,
        status=models.ProposalStatus.edited if src.current_content else models.ProposalStatus.draft,
    )
    db.add(copy)
    db.flush()
    if src.current_content:
        db.add(models.ProposalVersion(
            proposal_id=copy.id, version_number=1, content=src.current_content, source="edit",
        ))
    db.commit()
    db.refresh(copy)
    return _serialize_proposal(copy)


@router.post("/{proposal_id}/generate", response_model=schemas.ProposalOut)
def generate_proposal(proposal_id: str, payload: schemas.GenerateRequest, db: Session = Depends(get_db),
                       user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)

    tone = payload.tone.value if payload.tone else proposal.tone.value
    length = payload.length.value if payload.length else proposal.length.value

    if payload.tone:
        proposal.tone = payload.tone
    if payload.length:
        proposal.length = payload.length

    content, source, notice = ai_service.generate_proposal_content(proposal, tone=tone, length=length)
    content_json = json.dumps(content)

    next_version_number = (
        db.query(models.ProposalVersion)
        .filter(models.ProposalVersion.proposal_id == proposal.id)
        .count() + 1
    )
    version = models.ProposalVersion(
        proposal_id=proposal.id, version_number=next_version_number,
        content=content_json, source=source,
    )
    db.add(version)

    proposal.current_content = content_json
    proposal.status = models.ProposalStatus.generated
    db.commit()
    db.refresh(proposal)
    return _serialize_proposal(proposal, notice=notice)


@router.put("/{proposal_id}/content", response_model=schemas.ProposalOut)
def edit_proposal_content(proposal_id: str, payload: schemas.EditContentRequest, db: Session = Depends(get_db),
                           user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)
    content_json = json.dumps(payload.content)

    next_version_number = (
        db.query(models.ProposalVersion)
        .filter(models.ProposalVersion.proposal_id == proposal.id)
        .count() + 1
    )
    version = models.ProposalVersion(
        proposal_id=proposal.id, version_number=next_version_number,
        content=content_json, source="edit",
    )
    db.add(version)

    proposal.current_content = content_json
    proposal.status = models.ProposalStatus.edited
    db.commit()
    db.refresh(proposal)
    return _serialize_proposal(proposal)


@router.post("/{proposal_id}/approve", response_model=schemas.ProposalOut)
def approve_proposal(proposal_id: str, db: Session = Depends(get_db), user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)
    if not proposal.current_content:
        raise HTTPException(status_code=400, detail="Generate a proposal before approving it")
    proposal.status = models.ProposalStatus.approved
    db.commit()
    db.refresh(proposal)
    return _serialize_proposal(proposal)


@router.get("/{proposal_id}/versions", response_model=List[schemas.ProposalVersionOut])
def list_versions(proposal_id: str, db: Session = Depends(get_db), user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)
    out = []
    for v in proposal.versions:
        out.append(schemas.ProposalVersionOut(
            id=v.id, version_number=v.version_number, content=json.loads(v.content),
            source=v.source, created_at=v.created_at,
        ))
    return out


@router.get("/{proposal_id}/pdf")
def export_pdf(proposal_id: str, db: Session = Depends(get_db), user: models.User = Depends(security.get_current_user)):
    proposal = _get_owned_proposal(proposal_id, db, user)
    if not proposal.current_content:
        raise HTTPException(status_code=400, detail="Generate a proposal before exporting a PDF")

    content = json.loads(proposal.current_content)
    pdf_bytes = pdf_service.build_proposal_pdf(proposal, content)

    # Keep the header value safe: quotes, slashes, newlines or non-ASCII in a title must not break it.
    safe = re.sub(r"[^A-Za-z0-9._-]+", "_", proposal.project_title).strip("._-")[:80] or "proposal"
    filename = f"{safe}_proposal.pdf"
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
