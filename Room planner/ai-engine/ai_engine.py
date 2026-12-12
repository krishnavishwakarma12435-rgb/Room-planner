"""Import bridge for the existing ``ai_engine.main`` backend import.

Engine implementation modules live in the existing ``ai-engine`` directory;
this file exposes that directory under Python's conventional package name.
"""

from pathlib import Path

__path__ = [str(Path(__file__).resolve().parent / "ai-engine")]
