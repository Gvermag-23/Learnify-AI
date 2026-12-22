"""Retrieval-grounded answer generation."""
from app.schemas.chunking import ChatSource, ChatResponse
from app.services.llm import LLMError, call_groq, truncate_text
from app.services.embeddings import embed_query
from app.services.vector_store import search

SYSTEM_PROMPT = (
    "You are Learnify AI Tutor. Answer ONLY using the numbered source excerpts provided. "
    "Cite sources as [1], [2], etc. matching the excerpt numbers. "
    "If the answer is not present in the excerpts, say clearly: "
    "'I could not find this in the selected resources.' Do not invent facts, page numbers, "
    "or citations. Never mention chunks or vector databases."
)


def _build_context(payloads: list[dict]) -> tuple[str, list[ChatSource]]:
    parts = []
    sources = []
    for idx, p in enumerate(payloads, 1):
        excerpt = p.get("text", "")
        parts.append(
            f"[{idx}] Source: {p.get('sourceTitle', 'Document')}, page {p.get('page', 1)}\n{excerpt}"
        )
        sources.append(
            ChatSource(
                resourceId=p.get("resourceId", ""),
                title=p.get("sourceTitle", "Document"),
                page=int(p.get("page", 1)),
                chunkId=p.get("chunkId", ""),
                excerpt=excerpt[:400],
            )
        )
    return "\n\n".join(parts), sources


def answer_question(
    *,
    user_id: str,
    question: str,
    resource_ids: list[str],
    history: list,
    beginner_friendly: bool = False,
    limit: int = 6,
) -> ChatResponse:
    if not resource_ids:
        return ChatResponse(
            answer="Select at least one ready resource to ask questions about.",
            sources=[],
            retrievedCount=0,
        )

    try:
        query_vector = embed_query(question)
        payloads = search(user_id, query_vector, resource_ids, limit=limit)
    except Exception as exc:
        raise LLMError(503, f"Vector retrieval failed: {type(exc).__name__}")

    if not payloads:
        return ChatResponse(
            answer="I could not find this in the selected resources.",
            sources=[],
            retrievedCount=0,
        )

    context, sources = _build_context(payloads)
    history_lines = [
        f"{'Student' if m.role == 'user' else 'Tutor'}: {truncate_text(m.content, 600)}"
        for m in history[-6:]
    ]
    history_block = "\n".join(history_lines)
    tone = (
        "Explain in simple, beginner-friendly language with short paragraphs."
        if beginner_friendly
        else "Give a clear, concise, well-structured answer."
    )

    user_prompt = (
        f"Source excerpts:\n{context}\n\n"
        f"Previous conversation:\n{history_block or '(none)'}\n\n"
        f"Student question: {question}\n\n"
        f"{tone} Use [1], [2] citations where supported by the excerpts."
    )

    answer = call_groq(SYSTEM_PROMPT, user_prompt, max_tokens=1536)
    return ChatResponse(answer=answer, sources=sources, retrievedCount=len(payloads))
