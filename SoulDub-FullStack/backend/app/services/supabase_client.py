import os
from supabase import create_client, Client
from app.config import settings
import logging

logger = logging.getLogger(__name__)

def get_supabase_client() -> Client:
    """Initialize Supabase client."""
    url = settings.supabase_url
    key = settings.supabase_service_role_key
    
    if not url or not key:
        logger.warning("Supabase URL or Service Role Key missing. Database operations will be disabled.")
        return None
        
    try:
        return create_client(url, key)
    except Exception as e:
        logger.error(f"Failed to initialize Supabase client: {e}")
        return None

# Global instance
supabase = get_supabase_client()
