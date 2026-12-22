"""Lazy singleton ONNX embedding model (all-MiniLM-L6-v2).

Uses fastembed instead of torch-based sentence-transformers because the
ONNX runtime needs far less RAM and produces the same 384-dim vectors.
"""
from functools import lru_cache

from app.core.config import EMBEDDING_MODEL

ONNX_MODEL = "sentence-transformers/all-MiniLM-L6-v2"


@lru_cache(maxsize=1)
def get_model():
    from fastembed import TextEmbedding

    return TextEmbedding(model_name=ONNX_MODEL)


def embedding_dimension() -> int:
    return 384


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    return [v.tolist() for v in get_model().embed(texts)]


def embed_query(text: str) -> list[float]:
    return embed_texts([text])[0]
