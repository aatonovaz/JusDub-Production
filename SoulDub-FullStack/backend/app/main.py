"""FastAPI main application."""
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path

from app.config import settings
from app.api import router

# Setup logging
log_format = '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
logging.basicConfig(
    level=logging.INFO,
    format=log_format
)
logger = logging.getLogger(__name__)

# Prevent duplicate startup messages (uvicorn.error has its own handler)
logging.getLogger("uvicorn.error").propagate = False

# Ensure access logs are visible with our format
_access_logger = logging.getLogger("uvicorn.access")
_access_logger.handlers = []
_access_handler = logging.StreamHandler()
_access_handler.setFormatter(logging.Formatter(log_format))
_access_logger.addHandler(_access_handler)
_access_logger.setLevel(logging.INFO)
_access_logger.propagate = False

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

# Mount static files
app.mount("/outputs", StaticFiles(directory=settings.output_dir), name="outputs")

# Include API router
app.include_router(router, prefix="/api")

# Include Auth router
from app.routers import auth
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])

# Include Payment router
from app.routers import payment
app.include_router(payment.router, prefix="/api/payment", tags=["payment"])


@app.get("/")
async def root():
    """Root endpoint."""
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
