"""Application configuration."""
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    """Application settings."""
    
    # Common
    project_name: str = "SoulDub"
    environment: str = "development"
    log_level: str = "info"
    
    # AI Services
    gemini_api_key: str = ""
    vertex_project_id: str = ""
    vertex_location: str = "us-central1"
    
    modal_token_id: str = ""
    modal_token_secret: str = ""
    
    # Supabase
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_db_password: str = ""
    
    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    reload: bool = True
    
    # CORS - will be parsed from comma-separated string
    allowed_origins: str = "http://localhost:3000,http://localhost:5173"
    
    # Razorpay
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    
    # Upload
    max_upload_size: int = 500_000_000  # 500MB
    upload_dir: str = "./uploads"
    output_dir: str = "./outputs"
    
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
