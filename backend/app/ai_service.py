"""
AI generation service for AI Proposal Writer.

Responsibility: turn user-supplied, factual project data into professional
business language. Critical facts (price, timeline, client name, etc.) always
come from the user's input -- the AI is instructed to organize and phrase,
never invent commitments.

If ANTHROPIC_API_KEY is not configured, this module automatically falls back
to a deterministic template-based generator so the application remains fully
runnable end-to-end without any external API key.
"""
import json
import logging
import re
from typing import Optional, Tuple

from .config import settings
from . import models

logger = logging.getLogger("proposal_writer.ai")

# Ten sections at "detailed" length need far more than the old 2000-token cap,
# which truncated the JSON and silently triggered the template fallback.
MAX_OUTPUT_TOKENS = {"short": 3000, "standard": 5000, "detailed": 8000}

SECTION_KEYS = [
    "executive_summary",
    "requirements_summary",
    "proposed_solution",
    "scope",
    "deliverables",
    "technology_stack",
    "timeline",
    "pricing",
    "assumptions",
    "next_steps",
]

LENGTH_WORD_TARGET = {
    "short": "1-2 short paragraphs (or 3-4 bullets) per section",
    "standard": "2-3 paragraphs (or 5-7 bullets) per section",
    "detailed": "3-5 paragraphs (or 8-12 bullets) per section, with more elaboration",
}

TONE_GUIDE = {
    "professional": "clear, confident, professional business tone",
    "friendly": "warm, approachable, friendly but still credible tone",
    "formal": "formal, precise, corporate tone",
    "persuasive": "persuasive, benefit-led sales tone that still stays honest and specific",
}


def _build_prompt(proposal: models.Proposal, tone: str, length: str) -> str:
    facts = f"""
CLIENT FACTS (must be preserved exactly as given, never invented or altered):
- Client name: {proposal.client_name}
- Client company: {proposal.client_company or "Not provided"}
- Project title: {proposal.project_title}
- Requirements (raw, from client/user): {proposal.requirements}
- Budget: {f"${proposal.budget}" if proposal.budget else "Not provided - do not invent a number"}
- Timeline: {f"{proposal.timeline_weeks} weeks" if proposal.timeline_weeks else "Not provided - do not invent a duration"}
- Technology preferences: {proposal.technology_preferences or "None specified - recommend suitable technology"}
""".strip()

    return f"""You are a professional proposal writer helping a freelancer or agency respond to a client lead.

Turn the CLIENT FACTS below into a structured business proposal. Write in a {TONE_GUIDE.get(tone, TONE_GUIDE['professional'])}.
Length guidance: {LENGTH_WORD_TARGET.get(length, LENGTH_WORD_TARGET['standard'])}.

STRICT RULES:
1. Never invent a specific price or deadline that was not provided. If budget or timeline is missing, write reasonable planning language (e.g. "to be finalized based on scope") instead of a fabricated number.
2. Preserve every fact given exactly (names, numbers, requirements) - do not contradict or embellish them.
3. Organize the proposal using exactly these sections, in this order: Executive Summary, Requirements Summary, Proposed Solution, Scope, Deliverables, Technology Stack, Timeline, Pricing, Assumptions, Next Steps.
4. Output ONLY valid JSON (no markdown fences, no commentary) with exactly these keys:
   {json.dumps(SECTION_KEYS)}
   Each value must be a single string (use "\\n\\n" between paragraphs, or "- " prefixed lines for bullets).

{facts}

Respond with the JSON object only."""


def _coerce_section(value) -> Optional[str]:
    """Models occasionally return a list/dict instead of a string. Normalise to text."""
    if isinstance(value, str):
        return value
    if isinstance(value, (list, tuple)):
        return "\n".join(f"- {str(v).strip()}" for v in value if str(v).strip())
    if isinstance(value, dict):
        return "\n".join(f"- {k}: {v}" for k, v in value.items())
    if value is None:
        return ""
    return str(value)


def _extract_json(text: str) -> dict:
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Tolerate stray commentary around the object
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            return json.loads(text[start:end + 1])
        raise


def _call_anthropic(prompt: str, length: str = "standard") -> Tuple[Optional[dict], Optional[str]]:
    """Returns (content, failure_reason). Exactly one of the two is None."""
    if not settings.ANTHROPIC_API_KEY:
        return None, "No ANTHROPIC_API_KEY is configured"
    try:
        import anthropic
        client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        response = client.messages.create(
            model=settings.ANTHROPIC_MODEL,
            max_tokens=MAX_OUTPUT_TOKENS.get(length, MAX_OUTPUT_TOKENS["standard"]),
            messages=[{"role": "user", "content": prompt}],
        )
        text = "".join(
            block.text for block in response.content if getattr(block, "type", None) == "text"
        )
        if getattr(response, "stop_reason", None) == "max_tokens":
            logger.warning("AI response was truncated at max_tokens (length=%s)", length)
            return None, "The AI response was cut off before it finished"
        data = _extract_json(text)
        missing = [k for k in SECTION_KEYS if k not in data]
        if missing:
            logger.warning("AI response missing sections: %s", missing)
            return None, "The AI response was missing some sections"
        return {k: _coerce_section(data[k]) for k in SECTION_KEYS}, None
    except Exception as exc:  # network, auth, rate limit, bad JSON...
        logger.warning("AI generation failed: %s: %s", type(exc).__name__, exc)
        return None, "The AI request failed"


def _template_fallback(proposal: models.Proposal, tone: str, length: str) -> dict:
    """Deterministic, dependency-free proposal generator used when no AI
    provider is configured or the AI call fails, so the app always works."""

    client_display = proposal.client_company or proposal.client_name
    budget_line = (
        f"an estimated budget of ${proposal.budget:,.2f}"
        if proposal.budget else
        "a budget to be finalized once scope is confirmed"
    )
    timeline_line = (
        f"an estimated timeline of {proposal.timeline_weeks} weeks"
        if proposal.timeline_weeks else
        "a timeline to be confirmed based on final scope"
    )
    tech = proposal.technology_preferences or "a modern, reliable technology stack suited to the project's requirements"

    requirements_lines = [line.strip("-• ").strip() for line in re.split(r"[\n,]", proposal.requirements) if line.strip()]
    if not requirements_lines:
        requirements_lines = [proposal.requirements.strip()]

    return {
        "executive_summary": (
            f"This proposal outlines our recommended approach for {proposal.project_title}, prepared for "
            f"{client_display}. Based on the requirements shared with us, we have structured a solution with "
            f"{budget_line} and {timeline_line}. Our goal is to deliver a reliable, well-tested outcome that "
            f"meets the stated requirements and supports {client_display}'s objectives."
        ),
        "requirements_summary": "\n".join(f"- {r}" for r in requirements_lines),
        "proposed_solution": (
            f"We propose to design and build {proposal.project_title} using {tech}. The solution will directly "
            f"address each requirement listed above, with an emphasis on reliability, usability, and maintainability. "
            f"We will work in short review cycles so {client_display} can validate progress throughout the engagement."
        ),
        "scope": (
            "The engagement covers requirement analysis and planning, design, implementation, testing, "
            "and a final review/handover phase. Any requests outside the requirements listed above will be "
            "handled as a separate change request to keep timeline and budget predictable."
        ),
        "deliverables": "\n".join([
            "- A working solution covering all listed requirements",
            "- Source code / configuration handover",
            "- Basic documentation for setup and usage",
            "- A review and feedback session before final handover",
        ]),
        "technology_stack": (
            f"{tech}. The stack will be finalized during the initial planning phase to best match the "
            f"requirements and any constraints {client_display} may have."
        ),
        "timeline": (
            f"We estimate {timeline_line}, broken into planning, build, and review/handover phases. "
            f"A detailed week-by-week schedule will be shared once scope is confirmed."
        ),
        "pricing": (
            f"Based on the requirements shared, we propose {budget_line}. "
            "A detailed cost breakdown can be provided once scope and any optional add-ons are finalized."
        ),
        "assumptions": "\n".join([
            "- Requirements are as described above; major scope changes may affect timeline and budget",
            "- Timely feedback and access to any needed resources will be provided by the client",
            "- Content, credentials, or third-party accounts required for the project will be shared promptly",
        ]),
        "next_steps": (
            f"To move forward, please review this proposal and share any questions or requested changes. "
            f"Upon approval, we will schedule a kickoff call with {client_display} to confirm the final scope, "
            f"timeline, and payment schedule before work begins."
        ),
    }


def generate_proposal_content(
    proposal: models.Proposal, tone: Optional[str] = None, length: Optional[str] = None
) -> Tuple[dict, str, Optional[str]]:
    """Returns (content, source, notice).

    source is "ai" when the model produced the content, or "template" when the
    built-in fallback did. notice is a user-facing sentence, set only on fallback.
    """
    if not tone:
        tone = proposal.tone.value if hasattr(proposal.tone, "value") else str(proposal.tone)
    if not length:
        length = proposal.length.value if hasattr(proposal.length, "value") else str(proposal.length)

    reason = "AI generation is disabled (AI_PROVIDER is not \"anthropic\")"
    if settings.AI_PROVIDER == "anthropic":
        prompt = _build_prompt(proposal, tone, length)
        result, reason = _call_anthropic(prompt, length)
        if result:
            return result, "ai", None

    notice = (
        f"{reason}, so this draft was built from a generic template instead of AI. "
        "Review it carefully, or try Regenerate."
    )
    return _template_fallback(proposal, tone, length), "template", notice
