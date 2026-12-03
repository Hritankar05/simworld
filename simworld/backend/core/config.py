"""SIMWORLD Configuration — reads from .env via pydantic-settings."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application-wide settings sourced from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── API Keys ──────────────────────────────────────────────────────────
    NVIDIA_API_KEY: str = "nvapi-your-key-here"

    # ── Database ──────────────────────────────────────────────────────────
    DATABASE_URL: str = (
        "postgresql+asyncpg://simworld:simworld@localhost:5432/simworld"
    )

    # ── Redis ─────────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379"

    # ── NVIDIA NIM Models ─────────────────────────────────────────────────
    NVIDIA_MODEL_TICK: str = "nvidia/nemotron-3.5-bolt-e4b"
    NVIDIA_MODEL_SITUATION: str = "nvidia/nemotron-3.5-lightning-30b-a3b"
    NVIDIA_MODEL_PREDICT: str = "nvidia/nemotron-3.5-lightning-30b-a3b"

    # ── Simulation Tuning ─────────────────────────────────────────────────
    TICK_SPEED_MS: int = 1500
    TRAINING_THRESHOLD: int = 100
    MODEL_QUALITY_THRESHOLD: float = 0.80

    # ── General ───────────────────────────────────────────────────────────
    LOG_LEVEL: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    CORS_ORIGINS: list[str] = ["*"]

    @property
    def tick_speed_seconds(self) -> float:
        """Convenience: tick speed in seconds."""
        return self.TICK_SPEED_MS / 1000.0


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Cached singleton accessor for Settings."""
    return Settings()


def nvidia_chat_options(model: str) -> dict:
    """Keep reasoning tokens out of short, structured Simworld responses."""
    if model.startswith("nvidia/nemotron-3.5-"):
        return {"chat_template_kwargs": {"enable_thinking": False}}
    return {}
