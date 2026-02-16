import os
from supabase import create_client, Client
from app.config import settings
import logging

logger = logging.getLogger(__name__)

def get_supabase_client() -> Client:
    """Initialize Supabase client."""
    url = settings.supabase_url
    key = settings.supabase_service_role_key
    
    if not url:
        logger.warning("Supabase URL missing. Database operations will be disabled.")
        return None
        
    # Validation: Service Role Key should be a JWT (starts with eyJ)
    # If not, fallback to Anon Key (better than failing completely)
    if key and not key.startswith("eyJ"):
        logger.warning("SUPABASE_SERVICE_ROLE_KEY does not look like a valid JWT. Falling back to SUPABASE_ANON_KEY.")
        key = settings.supabase_anon_key
        
    if not key:
        logger.warning("No valid Supabase key found.")
        return None

    try:
        return create_client(url, key)
    except Exception as e:
        logger.error(f"Failed to initialize Supabase client: {e}")
        return None

# Global instance
supabase = get_supabase_client()
