import hashlib
import logging
import math
import os
import re
import uuid
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    MatchValue,
    PointStruct,
    VectorParams,
)
from rank_bm25 import BM25Okapi

logger = logging.getLogger(__name__)
router = APIRouter()

QDRANT_URL = os.getenv("QDRANT_URL", "http://localhost:6333")
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
OLLAMA_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2")
FALLBACK_DIM = 128

TOKEN_RE = re.compile(r"[a-z0-9]+")


class EmbedRequest(BaseModel):
    document: str
    metadata: Dict[str, Any] = Field(default_factory=dict)
    collection: str = "environment_docs"


class QueryRequest(BaseModel):
    query: str
    region_id: Optional[str] = None
    collection: str = "environment_docs"
    limit: int = 10


class SearchResult(BaseModel):
    id: str
    score: float
    content: str
    metadata: Dict[str, Any]


class QueryResponse(BaseModel):
    results: List[SearchResult]
    answer: Optional[str] = None
    embedding_mode: str
    llm_mode: str


def _get_qdrant() -> QdrantClient:
    return QdrantClient(url=QDRANT_URL, timeout=10.0)


def _tokenize(text: str) -> List[str]:
    return TOKEN_RE.findall(text.lower())


def _hash_embed(text: str, dim: int = FALLBACK_DIM) -> List[float]:
    """Deterministic L2-normalized token-hashing embedding fallback."""
    vec = [0.0] * dim
    tokens = _tokenize(text)
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.blake2b(tok.encode("utf-8"), digest_size=8).digest()
        h = int.from_bytes(digest, "little")
        idx = h % dim
        sign = 1.0 if ((h >> 8) & 1) == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(x * x for x in vec))
    if norm > 0:
        vec = [x / norm for x in vec]
    return vec


async def _embed_text(text: str) -> Tuple[List[float], str]:
    """Use Ollama embeddings when reachable; otherwise deterministic hashed vectors."""
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.post(
                f"{OLLAMA_BASE_URL}/api/embeddings",
                json={"model": OLLAMA_EMBED_MODEL, "prompt": text},
            )
            if resp.status_code == 200:
                embedding = resp.json().get("embedding")
                if isinstance(embedding, list) and len(embedding) > 0:
                    return [float(x) for x in embedding], "ollama"
    except Exception as exc:
        logger.debug("Ollama embeddings unavailable (%s); using lexical hash fallback", exc)
    return _hash_embed(text), "lexical_hash"


def _ensure_collection(client: QdrantClient, name: str, vector_size: int) -> None:
    if client.collection_exists(name):
        return
    client.create_collection(
        collection_name=name,
        vectors_config=VectorParams(size=vector_size, distance=Distance.COSINE),
    )


def _build_filter(region_id: Optional[str]) -> Optional[Filter]:
    if not region_id:
        return None
    return Filter(
        must=[
            FieldCondition(
                key="region_id",
                match=MatchValue(value=str(region_id)),
            )
        ]
    )


def _hybrid_rerank(query: str, hits: List[SearchResult]) -> List[SearchResult]:
    if len(hits) <= 1:
        return hits
    corpus = [_tokenize(h.content) for h in hits]
    query_tokens = _tokenize(query)
    if not query_tokens or all(len(doc) == 0 for doc in corpus):
        return hits
    bm25 = BM25Okapi(corpus)
    bm25_scores = bm25.get_scores(query_tokens)
    max_bm25 = max(bm25_scores) if len(bm25_scores) > 0 else 0.0
    rescored: List[SearchResult] = []
    for hit, b_score in zip(hits, bm25_scores):
        norm_b = (float(b_score) / max_bm25) if max_bm25 > 0 else 0.0
        combined = round(0.65 * hit.score + 0.35 * norm_b, 4)
        rescored.append(
            SearchResult(
                id=hit.id,
                score=combined,
                content=hit.content,
                metadata=hit.metadata,
            )
        )
    rescored.sort(key=lambda r: r.score, reverse=True)
    return rescored


async def _retrieve(request: QueryRequest) -> Tuple[List[SearchResult], str]:
    vector, embed_mode = await _embed_text(request.query)
    client = _get_qdrant()
    if not client.collection_exists(request.collection):
        return [], embed_mode

    info = client.get_collection(request.collection)
    cfg = info.config.params.vectors
    expected_size = getattr(cfg, "size", None)
    if expected_size and len(vector) != expected_size:
        vector = _hash_embed(request.query, dim=expected_size)
        embed_mode = "lexical_hash"

    response = client.query_points(
        collection_name=request.collection,
        query=vector,
        query_filter=_build_filter(request.region_id),
        limit=max(1, min(request.limit, 50)),
        with_payload=True,
    )
    hits: List[SearchResult] = []
    for pt in response.points:
        payload = pt.payload or {}
        content = str(payload.get("content", ""))
        metadata = payload.get("metadata") if isinstance(payload.get("metadata"), dict) else {}
        hits.append(
            SearchResult(
                id=str(pt.id),
                score=round(float(pt.score), 4),
                content=content,
                metadata=metadata,
            )
        )
    return _hybrid_rerank(request.query, hits), embed_mode


async def _generate_answer(query: str, results: List[SearchResult]) -> Tuple[str, str]:
    if not results:
        return (
            "No indexed environmental documents matched this query yet. "
            "Embed documents via POST /rag/embed to enable grounded retrieval.",
            "none",
        )

    context_lines = [f"[{i + 1}] {r.content[:500]}" for i, r in enumerate(results[:5])]
    context = "\n".join(context_lines)
    prompt = (
        "Answer the geospatial monitoring question using ONLY the context below.\n\n"
        f"Context:\n{context}\n\n"
        f"Question: {query}\n\nConcise Answer:"
    )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{OLLAMA_BASE_URL}/api/generate",
                json={"model": OLLAMA_MODEL, "prompt": prompt, "stream": False},
            )
            if resp.status_code == 200:
                answer = (resp.json().get("response") or "").strip()
                if answer:
                    return answer, "ollama"
    except Exception as exc:
        logger.debug("Ollama generation unavailable (%s); returning extractive summary", exc)

    summary = " ".join(r.content.strip()[:220] for r in results[:3] if r.content.strip())
    return (
        f"Retrieved {len(results)} matching document(s) (LLM unavailable, extractive excerpt): {summary}",
        "extractive_fallback",
    )


@router.post("/embed")
async def embed_document(request: EmbedRequest):
    if not request.document.strip():
        raise HTTPException(status_code=400, detail="Document text cannot be empty")
    try:
        vector, embed_mode = await _embed_text(request.document)
        client = _get_qdrant()
        _ensure_collection(client, request.collection, len(vector))

        info = client.get_collection(request.collection)
        expected_size = getattr(info.config.params.vectors, "size", None)
        if expected_size and len(vector) != expected_size:
            vector = _hash_embed(request.document, dim=expected_size)
            embed_mode = "lexical_hash"

        doc_id = str(request.metadata.get("document_id") or uuid.uuid4())
        payload: Dict[str, Any] = {
            "content": request.document,
            "metadata": request.metadata,
        }
        if request.metadata.get("region_id") is not None:
            payload["region_id"] = str(request.metadata["region_id"])

        client.upsert(
            collection_name=request.collection,
            points=[PointStruct(id=doc_id, vector=vector, payload=payload)],
        )
        return {
            "status": "success",
            "document_id": doc_id,
            "collection": request.collection,
            "embedding_mode": embed_mode,
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed to embed document: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Embedding failed: {exc}")


@router.post("/search")
async def search_vectors(request: QueryRequest):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")
    try:
        results, embed_mode = await _retrieve(request)
        return {"results": [r.model_dump() for r in results], "embedding_mode": embed_mode}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Vector search failed: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Search failed: {exc}")


@router.post("/query", response_model=QueryResponse)
async def query_rag(request: QueryRequest):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")
    try:
        results, embed_mode = await _retrieve(request)
        answer, llm_mode = await _generate_answer(request.query, results)
        return QueryResponse(
            results=results,
            answer=answer,
            embedding_mode=embed_mode,
            llm_mode=llm_mode,
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("RAG query failed: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"RAG query failed: {exc}")
