"""
Loads backend/.env into os.environ (no python-dotenv dependency) so optional
settings such as ANTHROPIC_API_KEY / GEMINI_API_KEY / RINSETU_SANDBOX can be
set without exporting shell variables. Import this module FIRST in main.py.
"""

import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")


def load_dotenv(path: str = ENV_PATH) -> None:
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key, value = key.strip(), value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


load_dotenv()
