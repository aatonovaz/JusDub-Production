"""Application configuration."""
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    """Application settings."""
    
    # Common
    project_name: str = "JusDub"
    environment: str = "development"
    log_level: str = "info"
    
    # AI Services
    gemini_api_key: str = ""
    vertex_project_id: str = ""
    vertex_location: str = "us-central1"
    
    modal_token_id: str = ""
    modal_token_secret: str = ""
    
    # GCP / Firebase
    # GCP / Firebase
    google_cloud_project: str = "bubbly-lore-480912-s0"
    firebase_storage_bucket: str = "bubbly-lore-480912-s0-jusdub-storage"  # Validated via list_buckets
    
    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    reload: bool = True
    
    # CORS - will be parsed from comma-separated string
    allowed_origins: str = "http://localhost:3000,http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:8080,http://127.0.0.1:8080,http://127.0.0.1:3000,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175"
    
    # Razorpay
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    
    # Upload
    max_upload_size: int = 500_000_000  # 500MB
    upload_dir: str = "./uploads"
    output_dir: str = "./outputs"
    temp_dir: str = "./temp"
    
    # TTS Processing Optimization
    tts_max_workers: int = 20  # Concurrent TTS workers (Modal can handle 100)
    tts_batch_size: int = 20   # Segments per batch
    tts_timeout: int = 120     # Timeout per segment (seconds)
    
    class Config:
        env_file = ".env"
        case_sensitive = False
    
    def get_allowed_origins(self) -> List[str]:
        """Parse allowed origins from comma-separated string."""
        return [origin.strip() for origin in self.allowed_origins.split(",")]


settings = Settings()
