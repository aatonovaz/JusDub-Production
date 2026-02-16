"""Pydantic models."""
from pydantic import BaseModel
from typing import Optional, Dict, List
from datetime import datetime


class DubbingRequest(BaseModel):
    """Dubbing request model."""
    target_language: str
    dialect: str
    preserve_bgm: bool = True
    hitl_mode: bool = False  # Human-in-the-loop mode


class TranslationSegment(BaseModel):
    """Translation segment model."""
    chunk_id: int
    start_time: float
    end_time: float
    original_text: str
    translated_text: str
    speaker_id: str = "spk_0"


class TranslationReview(BaseModel):
    """Translation review response."""
    job_id: str
    segments: list[TranslationSegment]
    metadata: dict


class TranslationUpdate(BaseModel):
    """Translation update request."""
    segments: list[TranslationSegment]


class DubbingResponse(BaseModel):
    """Dubbing response model."""
    job_id: str
    status: str
    message: str


class JobStatus(BaseModel):
    """Job status model."""
    job_id: str
    status: str  # pending, processing, awaiting_review, reviewed, completed, failed
    progress: float  # 0.0 to 1.0
    message: str
    video_url: Optional[str] = None
    audio_url: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
    error: Optional[str] = None
    metadata: Optional[Dict] = None
    hitl_mode: bool = False
    translation_ready: bool = False  # True when translation is ready for review


class ConnectionTestResponse(BaseModel):
    """Connection test response."""
    success: bool
    message: str
    gemini_connected: bool
    modal_connected: bool


class TTSPreviewRequest(BaseModel):
    """Request model for TTS preview."""
    chunk_id: int
    text: str
    speaker_id: str = "spk_0"
    force_regenerate: bool = False


class ServiceStatus(BaseModel):
    """Service status model."""
    name: str
    status: str  # operational, degraded, outage
    icon: str    # Icon name for frontend mapping


class Incident(BaseModel):
    """Incident model."""
    id: int
    title: str
    status: str  # investigating, identified, monitoring, resolved, completed
    date: str
    duration: str
    description: str


class StatusResponse(BaseModel):
    """Status page response."""
    overall_status: str  # operational, partial_outage, major_outage
    services: List[ServiceStatus]
    incidents: List[Incident]

