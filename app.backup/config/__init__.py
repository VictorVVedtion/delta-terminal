"""
Configuration module for Delta Terminal.

Provides centralized configuration management using Pydantic Settings.
"""

from app.config.settings import Settings, settings

__all__ = ["Settings", "settings"]
