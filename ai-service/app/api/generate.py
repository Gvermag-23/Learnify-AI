from fastapi import APIRouter, Depends, HTTPException
from pydantic import ValidationError

from app.core.security import require_service_secret
from app.schemas.generation import (
    FlashcardsRequest,
    FlashcardsResponse,
    NotesResponse,
    QuizRequest,
    QuizResponse,
    SummaryRequest,
    SummaryResponse,
)
from app.services.llm import LLMError, call_groq, call_groq_json, split_sections, truncate_text

router = APIRouter(dependencies=[Depends(require_service_secret)])

STYLE_PROMPTS = {
    "short": "Write a concise summary of 3-5 sentences capturing the core ideas.",
    "detailed": "Write a thorough, structured summary covering all major concepts, definitions and relationships.",
    "bullets": "Write the summary as clear bullet points (- ) grouped by topic.",
    "chapter": "Organize the summary chapter by chapter or section by section with headings.",
    "beginner": "Explain the material in simple, beginner-friendly language with short paragraphs and no unexplained jargon.",
    "exam": "Create an exam-focused summary highlighting key definitions, formulas, facts, and likely exam topics.",
}

SYSTEM_BASE = (
    "You are a careful study assistant. Use ONLY the provided source text. "
    "Never invent facts, citations, or page numbers. If the source does not contain "
    "enough information, say so explicitly."
)


def _handle_error(exc: Exception):
    if isinstance(exc, LLMError):
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    if isinstance(exc, ValidationError):
        raise HTTPException(status_code=502, detail="AI output failed schema validation")
    raise HTTPException(status_code=500, detail="Generation failed")


@router.post("/summary", response_model=SummaryResponse)
def generate_summary(request: SummaryRequest):
    """Generate a summary; long documents are summarized by section then combined."""
    style_instruction = STYLE_PROMPTS[request.style]
    sections = split_sections(request.text)

    try:
        if len(sections) == 1:
            summary = call_groq(
                SYSTEM_BASE,
                f"{style_instruction}\n\nSource text:\n{truncate_text(sections[0])}",
                max_tokens=2048,
            )
        else:
            part_summaries = []
            for idx, section in enumerate(sections, 1):
                part = call_groq(
                    SYSTEM_BASE,
                    f"Summarize section {idx} of {len(sections)} factually and concisely.\n\n"
                    f"Section text:\n{truncate_text(section)}",
                    max_tokens=1024,
                )
                part_summaries.append(f"Section {idx}:\n{part}")
            combined = "\n\n".join(part_summaries)
            summary = call_groq(
                SYSTEM_BASE,
                f"{style_instruction}\n\nCombine these section summaries into one coherent "
                f"summary without adding new facts.\n\n{combined}",
                max_tokens=2048,
            )

        return SummaryResponse(summary=summary, style=request.style, sectionsProcessed=len(sections))
    except Exception as exc:
        _handle_error(exc)


@router.post("/notes", response_model=NotesResponse)
def generate_notes(request: SummaryRequest):
    """Generate structured study notes as validated JSON."""
    prompt = (
        "Create structured study notes from the source text.\n"
        "Return ONLY a valid JSON object with this exact shape:\n"
        '{"title": "Short title", "sections": [{"heading": "Section title", "points": ["point 1", "point 2"]}]}\n'
        "Include 3-8 sections with 2-6 concise bullet points each. Base everything on the source text.\n\n"
        f"Source text:\n{truncate_text(request.text)}"
    )
    try:
        data = call_groq_json(SYSTEM_BASE, prompt, max_tokens=3072)
        return NotesResponse.model_validate(data)
    except Exception as exc:
        _handle_error(exc)


@router.post("/flashcards", response_model=FlashcardsResponse)
def generate_flashcards(request: FlashcardsRequest):
    """Generate question/answer flashcards as validated JSON."""
    prompt = (
        f"Create exactly {request.count} flashcards from the source text.\n"
        "Return ONLY a valid JSON object with this exact shape:\n"
        '{"cards": [{"front": "Question or term", "back": "Short, accurate answer"}]}\n'
        "Each front must test a distinct concept from the text. Keep backs concise (1-2 sentences).\n\n"
        f"Source text:\n{truncate_text(request.text)}"
    )
    try:
        data = call_groq_json(SYSTEM_BASE, prompt, max_tokens=3072)
        return FlashcardsResponse.model_validate(data)
    except Exception as exc:
        _handle_error(exc)


@router.post("/quiz", response_model=QuizResponse)
def generate_quiz(request: QuizRequest):
    """Generate a validated quiz with explanations."""
    format_rule = {
        "mcq": 'Use only "mcq" questions with exactly 4 options.',
        "true_false": 'Use only "true_false" questions with options ["True", "False"].',
        "mixed": 'Mix "mcq" (4 options) and "true_false" questions.',
    }[request.format]
    topics_rule = (
        f"Focus specifically on these topics or chapters: {request.topics}."
        if request.topics.strip()
        else "Cover the main topics across the source text."
    )

    prompt = (
        f"Create a {request.difficulty} difficulty quiz with exactly {request.count} questions. "
        f"{format_rule} {topics_rule}\n"
        "Return ONLY a valid JSON object with this exact shape:\n"
        '{"title": "Quiz title", "questions": [{"type": "mcq", "question": "...", '
        '"options": ["A", "B", "C", "D"], "correctAnswer": "A", "explanation": "..."}]}\n'
        "For true_false, set options to [\"True\", \"False\"] and correctAnswer to \"True\" or \"False\".\n"
        "correctAnswer must exactly match one of options. Every question needs a short explanation "
        "grounded in the source text. Never invent facts.\n\n"
        f"Source text:\n{truncate_text(request.text)}"
    )
    try:
        data = call_groq_json(SYSTEM_BASE, prompt, max_tokens=4096)
        return QuizResponse.model_validate(data)
    except Exception as exc:
        _handle_error(exc)
