"""
Embedding and reranking models behind two small protocols.

Defaults are chosen for a commercial product running on CPU:
  embedder  paraphrase-multilingual-MiniLM-L12-v2: 384 dims, 0.22 GB, Apache-2.0
  reranker  bge-reranker-v2-m3 (int8): multilingual cross-encoder, 0.57 GB, Apache-2.0
jina-reranker-v2-multilingual was ruled out: CC-BY-NC, not usable commercially.

HashEmbedder / OverlapReranker are deterministic stand-ins for tests: no model
download, same output every time.
"""
from __future__ import annotations

import hashlib
import math
import re
from collections.abc import Sequence
from typing import Protocol

import numpy as np

from datrust_agent.retrieval.text import fold

DEFAULT_EMBEDDER = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
DEFAULT_RERANKER = "BAAI/bge-reranker-v2-m3-int8"


class Embedder(Protocol):
    name: str
    dim: int

    def embed(self, texts: Sequence[str]) -> list[list[float]]: ...


class Reranker(Protocol):
    name: str

    def score(self, query: str, texts: Sequence[str]) -> list[float]: ...


class FastEmbedEmbedder:
    def __init__(self, model: str = DEFAULT_EMBEDDER) -> None:
        from fastembed import TextEmbedding

        self.name = model
        self._model = TextEmbedding(model_name=model)
        self.dim = len(next(iter(self._model.embed(["dimension probe"]))))

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        return [vector.tolist() for vector in self._model.embed(list(texts))]


class FastEmbedReranker:
    def __init__(self, model: str = DEFAULT_RERANKER) -> None:
        from fastembed.rerank.cross_encoder import TextCrossEncoder

        self.name = model
        self._model = TextCrossEncoder(model_name=model)

    def score(self, query: str, texts: Sequence[str]) -> list[float]:
        return [float(s) for s in self._model.rerank(query, list(texts))]


_TOKEN = re.compile(r"[a-z0-9]+")


class HashEmbedder:
    """Bag of hashed tokens, L2-normalised. Similar wording -> similar vectors. Tests only."""

    def __init__(self, dim: int = 64) -> None:
        self.name = f"hash-{dim}"
        self.dim = dim

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        vectors = []
        for text in texts:
            vector = np.zeros(self.dim)
            for token in _TOKEN.findall(fold(text)):
                vector[int(hashlib.md5(token.encode()).hexdigest(), 16) % self.dim] += 1.0
            norm = float(np.linalg.norm(vector)) or 1.0
            vectors.append((vector / norm).tolist())
        return vectors


class OverlapReranker:
    """Share of query tokens found in the text. Tests only."""

    name = "overlap"

    def score(self, query: str, texts: Sequence[str]) -> list[float]:
        q = set(_TOKEN.findall(fold(query)))
        return [len(q & set(_TOKEN.findall(fold(t)))) / math.sqrt(len(q) or 1) for t in texts]
