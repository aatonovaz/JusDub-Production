"""API routes."""
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, BackgroundTasks, Header
from fastapi.responses import JSONResponse
from typing import Optional
import logging

from app.processor import DubbingProcessor
from app.models import (
    DubbingRequest,
    DubbingResponse,
    JobStatus,
    ConnectionTestResponse,
    TranslationReview,
    TranslationUpdate,
    TranslationSegment,
    TTSPreviewRequest,
    StatusResponse,
    ServiceStatus,
    Incident
)

logger = logging.getLogger(__name__)
router = APIRouter()

# Global processor instance
processor = DubbingProcessor()


@router.get("/status", response_model=StatusResponse)
async def get_system_status():
    """Get system status dashboard data."""
    # Mock data for now - could be replaced with real health checks later
    return StatusResponse(
        overall_status="operational",
        services=[
            ServiceStatus(name="Web Application", status="operational", icon="Globe"),
            ServiceStatus(name="API Server", status="operational", icon="Server"),
            ServiceStatus(name="Database", status="operational", icon="Database"),
            ServiceStatus(name="AI Engine", status="operational", icon="Cpu"),
            ServiceStatus(name="Payment Systems", status="operational", icon="Activity")
        ],
        incidents=[]
    )


@router.post("/test-connection", response_model=ConnectionTestResponse)
async def test_connection():
    """Test API connections."""
    try:
        result = await processor.test_connections()
        return ConnectionTestResponse(
            success=True,
            message=result,
            gemini_connected=True,
            modal_connected=True
        )
    except Exception as e:
        logger.error(f"Connection test failed: {e}")
        return ConnectionTestResponse(
            success=False,
            message=str(e),
            gemini_connected=False,
            modal_connected=False
        )


@router.post("/dub", response_model=DubbingResponse)
async def create_dubbing_job(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    target_language: str = Form(...),
    dialect: str = Form(...),
    preserve_bgm: str = Form("true"),
    hitl_mode: str = Form("false"),
    enable_lip_sync: str = Form("false"),
    # Auth args:
    authorization: Optional[str] = Header(None),
    x_api_key: Optional[str] = Header(None, alias="X-API-Key")
):
    """
    Create a new dubbing job.
    Authenticated via Bearer Token (Frontend) OR X-API-Key (Programmatic).
    """
    logger.info(f"Received dubbing job request: video={video.filename}, lang={target_language}, dialect={dialect}")
    
    # 1. Resolve User
    user_id = None
    
    # Check API Key first
    if x_api_key:
        from app.routers.auth import supabase # Re-use client
        # Find user by API key
        res = supabase.table("profiles").select("id").eq("api_key", x_api_key).execute()
        if res.data:
            user_id = res.data[0]['id']
            logger.info(f"Authenticated via API Key for user {user_id}")
        else:
            raise HTTPException(401, "Invalid API Key")
            
    # Check Bearer Token
    elif authorization and authorization.startswith("Bearer "):
         try:
             token = authorization.split(" ")[1]
             from app.routers.auth import supabase # Re-use client
             user = supabase.auth.get_user(token)
             if user and user.user:
                 user_id = user.user.id
                 logger.info(f"Authenticated via Bearer Token for user {user_id}")
             else:
                 logger.warning("Invalid Bearer token provided or user not found")
         except Exception as e:
             logger.error(f"Failed to resolve user from Bearer token: {e}")
             # We proceed without user_id (anonymous/untracked in backend) but log error
             pass
    else:
        # No auth provided?
        # If the endpoint was previously public-ish or handled differently, we might break it.
        # But 'create_project' in api.ts sends token.
        # Let's enforce finding a user if we want strict attribution.
        # For now, we'll proceed but log warning if no auth.
        logger.warning("No authentication provided for dubbing job")
        pass

    """Create a new dubbing job."""
    logger.info(f"Received dubbing job request: video={video.filename}, lang={target_language}, dialect={dialect}, preserve_bgm={preserve_bgm}, hitl_mode={hitl_mode}")
    
    try:
        # Convert string booleans to actual booleans
        preserve_bgm_bool = preserve_bgm.lower() in ('true', '1', 'yes')
        hitl_mode_bool = hitl_mode.lower() in ('true', '1', 'yes')
        enable_lip_sync_bool = enable_lip_sync.lower() in ('true', '1', 'yes')
        
        logger.info(f"Converted booleans: preserve_bgm={preserve_bgm_bool}, hitl_mode={hitl_mode_bool}, enable_lip_sync={enable_lip_sync_bool}")
        
        # Validate file
        if not video.filename.endswith(('.mp4', '.avi', '.mov', '.mkv')):
            logger.error(f"Invalid video format: {video.filename}")
            raise HTTPException(400, "Invalid video format")
        
        if authorization and authorization.startswith("Bearer "):
            user_token = authorization.split(" ")[1]
        
        logger.info("Creating job...")
        # Create job
        job_id = await processor.create_job(
            video=video,
            target_language=target_language,
            dialect=dialect,
            preserve_bgm=preserve_bgm_bool,
            hitl_mode=hitl_mode_bool,
            enable_lip_sync=enable_lip_sync_bool,
            user_id=user_id, # Pass resolved user_id
            user_token=user_token # Pass valid JWT for storage/db ops
        )
        
        logger.info(f"Job created with ID: {job_id}, starting background processing...")
        # Start processing in background
        background_tasks.add_task(
            processor.process_job,
            job_id
        )
        
        logger.info(f"Job {job_id} submitted successfully")
        return DubbingResponse(
            job_id=job_id,
            status="processing",
            message="Job created successfully"
        )
        
    except Exception as e:
        logger.error(f"Job creation failed: {e}", exc_info=True)
        raise HTTPException(500, str(e))


@router.get("/job/{job_id}", response_model=JobStatus)
async def get_job_status(job_id: str):
    """Get job status."""
    try:
        status = await processor.get_job_status(job_id)
        if not status:
            raise HTTPException(404, "Job not found")
        return status
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Status check failed: {e}")
        raise HTTPException(500, str(e))


@router.get("/languages")
async def get_languages():
    """Get supported languages and dialects."""
    return {
        "languages": processor.LANGUAGES,
        "dialects": processor.DIALECTS
    }



@router.get("/job/{job_id}/translation", response_model=TranslationReview)
async def get_translation(job_id: str):
    """Get translation for review (HITL mode)."""
    try:
        translation = await processor.get_translation(job_id)
        if not translation:
            raise HTTPException(404, "Translation not found or not ready")
        return translation
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get translation failed: {e}")
        raise HTTPException(500, str(e))


@router.post("/job/{job_id}/translation")
async def update_translation(
    job_id: str,
    translation: TranslationUpdate,
    background_tasks: BackgroundTasks
):
    """Update translation and continue processing (HITL mode)."""
    try:
        success = await processor.update_translation(job_id, translation.segments)
        if not success:
            raise HTTPException(404, "Job not found or not in review state")
        
        # Continue processing in background
        background_tasks.add_task(
            processor.continue_processing,
            job_id
        )
        
        return {"message": "Translation updated, processing continues"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Update translation failed: {e}")
        raise HTTPException(500, str(e))


@router.post("/job/{job_id}/preview-tts")
async def preview_tts_endpoint(
    job_id: str,
    request: TTSPreviewRequest
):
    """Generate TTS preview for a specific segment."""
    try:
        from fastapi.responses import StreamingResponse
        import io
        
        audio_bytes = await processor.preview_tts(
            job_id=job_id,
            chunk_id=request.chunk_id,
            text=request.text,
            speaker_id=request.speaker_id,
            force_regenerate=request.force_regenerate
        )
        
        return StreamingResponse(
            io.BytesIO(audio_bytes),
            media_type="audio/wav"
        )
    except ValueError as e:
        raise HTTPException(404, str(e))
    except Exception as e:
        logger.error(f"TTS preview failed: {e}")
        raise HTTPException(500, str(e))


@router.post("/simulate", response_model=DubbingResponse)
async def simulate_dubbing(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    json_data: str = Form(...),
    target_language: str = Form("Hindi"),
    dialect: str = Form("Delhi Hindi"),
    preserve_bgm: str = Form("true"),
    enable_lip_sync: str = Form("false"),
):
    """
    Debug endpoint: simulate dubbing with manual JSON input.
    Skips Gemini API call and uses provided JSON, then runs rest of pipeline.
    """
    logger.info(f"Received SIMULATE request: video={video.filename}, lang={target_language}")
    
    try:
        import json as json_module
        
        # Parse the JSON data
        try:
            parsed_json = json_module.loads(json_data)
        except json_module.JSONDecodeError as e:
            raise HTTPException(400, f"Invalid JSON: {str(e)}")
        
        # Validate file
        if not video.filename.endswith(('.mp4', '.avi', '.mov', '.mkv')):
            raise HTTPException(400, "Invalid video format")
        
        preserve_bgm_bool = preserve_bgm.lower() in ('true', '1', 'yes')
        enable_lip_sync_bool = enable_lip_sync.lower() in ('true', '1', 'yes')
        
        # Create job with simulated JSON
        job_id = await processor.create_simulated_job(
            video=video,
            json_data=parsed_json,
            target_language=target_language,
            dialect=dialect,
            preserve_bgm=preserve_bgm_bool,
            enable_lip_sync=enable_lip_sync_bool
        )
        
        logger.info(f"Simulated job created with ID: {job_id}")
        
        # Start processing in background (skips Gemini)
        background_tasks.add_task(
            processor.process_simulated_job,
            job_id
        )
        
        return DubbingResponse(
            job_id=job_id,
            status="processing",
            message="Simulated job created - bypassing Gemini API"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Simulate job failed: {e}", exc_info=True)
        raise HTTPException(500, str(e))

