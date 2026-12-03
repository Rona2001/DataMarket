"""
Hybrid retrieval over dataset cards.

  chunks   card -> one dataset chunk + one chunk per column
  embed    multilingual sentence embeddings (fastembed, ONNX, CPU)
  store    Postgres: full-text (tsvector, EN + FR stemming) + pgvector (HNSW)
  search   lexical | vector | hybrid (reciprocal rank fusion) | hybrid + cross-encoder rerank
  metrics  recall@k, MRR, column hit@k against a labelled query set
"""
