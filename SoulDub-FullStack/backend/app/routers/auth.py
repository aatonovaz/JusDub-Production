"""Auth routes."""
from fastapi import APIRouter, HTTPException, Depends, Header
from app.config import settings
from firebase_admin import auth, firestore
from app.services.firebase import get_firestore_client
import secrets
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

db = get_firestore_client()

async def get_current_user(authorization: str = Header(..., alias="Authorization")):
    """Verify Firebase ID Token and return user dict."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Invalid token format")
    
    token = authorization.split(" ")[1]
    
    try:
        # Verify the ID token
        decoded_token = auth.verify_id_token(token)
        uid = decoded_token['uid']
        return decoded_token # Return the whole token payload
    except Exception as e:
        logger.error(f"Auth failed: {e}")
        raise HTTPException(401, "Authentication failed")

@router.post("/sync")
async def sync_user(user = Depends(get_current_user)):
    """
    Sync user profile from Firebase Auth to Firestore.
    Creates profile if not exists. Returns profile data.
    Bypasses client-side Firestore rules by using Admin SDK.
    """
    try:
        uid = user['uid']
        logger.info(f"Syncing user profile for {uid}...")
        
        user_ref = db.collection('users').document(uid)
        doc = user_ref.get()
        
        if doc.exists:
            logger.info(f"User {uid} found in Firestore.")
            user_data = doc.to_dict()
        else:
            logger.info(f"User {uid} not found. Creating new profile...")
            user_data = {
                'id': uid,
                'full_name': user.get('name') or user.get('email', '').split('@')[0] or 'User',
                'email': user.get('email'),
                'avatar_url': user.get('picture'),
                'credits': 20,
                'plan': 'Free',
                'created_at': firestore.SERVER_TIMESTAMP,
                'total_minutes_dubbed': 0,
                'projects_completed': 0
            }
            user_ref.set(user_data)
            logger.info(f"User {uid} created successfully.")
            
        # Return serializable data (handle timestamps if needed, but JSON response usually handles basic types)
        # We might need to convert SERVER_TIMESTAMP if we returned it, but 'user_data' from .to_dict() has real timestamps.
        # However, for the *just created* dict, 'created_at' is a Sentinel. 
        # So we should probably re-fetch or just return what we have (sanitized).
        
        # Determine fallback values if keys missing
        details = {
            'id': uid,
            'name': user_data.get('full_name', 'User'),
            'email': user_data.get('email', ''),
            'plan': user_data.get('plan', 'Free'),
            'credits': user_data.get('credits', 0),
            'avatar': user_data.get('avatar_url', ''),
            'totalSecondsDubbed': user_data.get('total_seconds_dubbed', user_data.get('total_minutes_dubbed', 0) * 60),
            'projectsCompleted': user_data.get('projects_completed', 0),
            'projectsDeleted': user_data.get('projects_deleted', 0),
            'termsAcceptedAt': user_data.get('terms_accepted_at', None),
        }
        return details

    except Exception as e:
        logger.error(f"Sync user failed: {e}", exc_info=True)
        raise HTTPException(500, f"Failed to sync user: {str(e)}")


@router.post("/generate-api-key")
async def generate_api_key(user = Depends(get_current_user)):
    """Generate a new API key for the user (stored in Firestore)."""
    try:
        uid = user['uid']
        logger.info(f"Generating API key for user {uid}...")
        
        # Generate format: sk_live_...
        new_key = f"sk_live_{secrets.token_urlsafe(24)}"
        logger.info(f"Generated key string (length: {len(new_key)})")
        
        # Update user document in Firestore 'users' collection
        user_ref = db.collection('users').document(uid)
        
        # Set with merge=True to create if not exists or update
        user_ref.set({
            'api_key': new_key,
            'email': user.get('email'),
            'updated_at': firestore.SERVER_TIMESTAMP
        }, merge=True)
            
        logger.info(f"Success! API key updated for {uid}.")
        return {"api_key": new_key}
        
    except Exception as e:
        logger.error(f"Generate API key error TRACEBACK: {e}", exc_info=True)
        raise HTTPException(500, f"Internal Error: {str(e)}")

@router.get("/api-key")
async def get_api_key(user = Depends(get_current_user)):
    """Get the current API key (masked)."""
    try:
        uid = user['uid']
        doc = db.collection('users').document(uid).get()
        
        if not doc.exists:
            return {"api_key": None}
            
        data = doc.to_dict()
        key = data.get("api_key")
        
        if not key:
            return {"api_key": None}
            
        # Mask key: sk_live_...ABCD
        masked = f"{key[:8]}...{key[-4:]}"
        return {"api_key": masked, "full_key_preview": key} # Sending full key for now to simplify UI copying
        
    except Exception as e:
        logger.error(f"Get API key error: {e}")
        raise HTTPException(500, str(e))


@router.post("/accept-terms")
async def accept_terms(user = Depends(get_current_user)):
    """Record that user accepted Terms, Privacy Policy, and Data Collection consent."""
    try:
        uid = user['uid']
        from datetime import datetime
        now = datetime.utcnow().isoformat()
        
        user_ref = db.collection('users').document(uid)
        user_ref.set({
            'terms_accepted_at': now,
            'consent_version': '2026-02-17',
        }, merge=True)
        
        logger.info(f"Terms accepted by user {uid} at {now}")
        return {"success": True, "termsAcceptedAt": now}
    except Exception as e:
        logger.error(f"Accept terms error: {e}", exc_info=True)
        raise HTTPException(500, f"Failed to record consent: {str(e)}")
