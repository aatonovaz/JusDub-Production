"""Auth routes."""
from fastapi import APIRouter, HTTPException, Depends, Header
from app.config import settings
from supabase import create_client, Client
import secrets
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

# Initialize Supabase client
# We use the service role key for admin operations (updating profiles)
# But here we should ideally use the user's token. 
# However, to update the api_key column securely, we might need service role if RLS blocks it.
# Let's try to stick to standard flow: User calls this, we verify their token, then we update their profile.
supabase: Client = create_client(settings.supabase_url, settings.supabase_service_role_key or settings.supabase_anon_key)

async def get_current_user(authorization: str = Header(..., alias="Authorization")):
    """Verify Supabase JWT and return user."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Invalid token format")
    
    token = authorization.split(" ")[1]
    
    try:
        user = supabase.auth.get_user(token)
        if not user:
             raise HTTPException(401, "Invalid token")
        return user.user
    except Exception as e:
        logger.error(f"Auth failed: {e}")
        raise HTTPException(401, "Authentication failed")

@router.post("/generate-api-key")
async def generate_api_key(user = Depends(get_current_user)):
    """Generate a new API key for the user."""
    try:
        logger.info(f"Generating API key for user {user.id}...")
        
        # Generate format: sk_live_...
        new_key = f"sk_live_{secrets.token_urlsafe(24)}"
        logger.info(f"Generated key string (length: {len(new_key)})")
        
        # Update profile
        logger.info("Attempting to update profile...")
        response = supabase.table("profiles").update({"api_key": new_key}).eq("id", user.id).execute()
        logger.info(f"Update response: {response}")
        
        # Check for error in data (supabase-py might return data as None on error, or raise exception)
        # If response.data is empty list, it means no row was updated (maybe ID mismatch?)
        if not response.data:
            logger.error(f"No data returned from update. User ID used: {user.id}")
            # Ensure the user exists in profiles
            check = supabase.table("profiles").select("id").eq("id", user.id).execute()
            logger.info(f"Profile check: {check.data}")
            if not check.data:
                 logger.error("User profile does not exist!")
                 raise HTTPException(404, "User profile not found")
            
            raise HTTPException(500, "Failed to update API key (no rows updated)")
            
        logger.info(f"Success! API key updated.")
        return {"api_key": new_key}
        
    except Exception as e:
        logger.error(f"Generate API key error TRACEBACK: {e}", exc_info=True)
        raise HTTPException(500, f"Internal Error: {str(e)}")

@router.get("/api-key")
async def get_api_key(user = Depends(get_current_user)):
    """Get the current API key (masked)."""
    try:
        data = supabase.table("profiles").select("api_key").eq("id", user.id).execute()
        
        if not data.data:
            return {"api_key": None}
            
        key = data.data[0].get("api_key")
        if not key:
            return {"api_key": None}
            
        # Mask key: sk_live_...ABCD
        masked = f"{key[:8]}...{key[-4:]}"
        return {"api_key": masked, "full_key_preview": key} # Sending full key for now to simplify UI copying
        
    except Exception as e:
        logger.error(f"Get API key error: {e}")
        raise HTTPException(500, str(e))
