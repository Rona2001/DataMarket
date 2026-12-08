"""Module 1 evaluation: naive RAG vs hybrid RAG vs the agent, on one question set."""
import os

# DeepEval reports usage telemetry by default. Eval runs send nothing but LLM calls.
os.environ.setdefault("DEEPEVAL_TELEMETRY_OPT_OUT", "1")
