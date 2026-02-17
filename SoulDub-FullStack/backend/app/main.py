"""FastAPI main application."""
import logging
import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path

from app.config import settings
from app.api import router

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="SoulDub API",
    description="AI-powered video dubbing with voice preservation",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create directories
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
Path(settings.output_dir).mkdir(parents=True, exist_ok=True)

# Mount output files
app.mount("/outputs", StaticFiles(directory=settings.output_dir), name="outputs")

# Include API router
app.include_router(router, prefix="/api")

# Include Auth router
from app.routers import auth
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])

# Include Payment router
from app.routers import payment
app.include_router(payment.router, prefix="/api/payment", tags=["payment"])

# ---------- Serve Built Frontend (Production) ----------
STATIC_DIR = Path(__file__).parent.parent / "static"

if STATIC_DIR.exists():
    logger.info(f"Serving frontend from {STATIC_DIR}")
    # Mount /assets separately so Vite's hashed assets are served correctly
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")
    
    # Mount /samples for demo videos
    samples_dir = STATIC_DIR / "samples"
    if samples_dir.exists():
        app.mount("/samples", StaticFiles(directory=str(samples_dir)), name="frontend-samples")

    # Serve other static files at root (favicon, manifest, etc.)
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve frontend SPA — any non-API path returns index.html."""
        file_path = STATIC_DIR / full_path
        if full_path and file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(STATIC_DIR / "index.html"))
else:
    logger.info("No static/ directory found — running in API-only mode (local dev)")

    @app.get("/")
    async def root():
        """Root endpoint (dev mode)."""
        return {
            "message": "SoulDub API",
            "version": "1.0.0",
            "docs": "/api/docs"
        }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.reload,
        log_level=settings.log_level,
        access_log=True
    )

