"""API routes."""
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, BackgroundTasks, Header
from fastapi.responses import JSONResponse
from typing import Optional
import logging
from firebase_admin import firestore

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


@router.post("/waitlist")
async def join_waitlist(data: dict):
    """Store a waitlist submission in Firestore for easy access."""
    try:
        from app.services.firebase import get_firestore_client
        from datetime import datetime
        db = get_firestore_client()
        
        doc_ref = db.collection("waitlist").document()
        doc_ref.set({
            "name": data.get("name", ""),
            "email": data.get("email", ""),
            "plan": data.get("plan", "Creator"),
            "use_case": data.get("useCase", ""),
            "monthly_minutes": data.get("monthlyMinutes", ""),
            "languages": data.get("languages", ""),
            "message": data.get("message", ""),
            "submitted_at": datetime.utcnow().isoformat(),
            "status": "pending",
        })
        
        logger.info(f"Waitlist signup: {data.get('email')} for {data.get('plan')} plan")
        return {"success": True}
    except Exception as e:
        logger.error(f"Waitlist submission failed: {e}")
        raise HTTPException(500, "Failed to submit waitlist entry")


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
    print(f"DEBUG: Received dubbing job request: video={video.filename}, lang={target_language}")
    
    # 1. Resolve User
    user_id = None
    
    # Check API Key first
    if x_api_key:
        try:
            from app.services.firebase import get_firestore_client
            db = get_firestore_client()
            # Find user by API key - Firestore requires a query
            # Ideally 'api_key' should be indexed
            users_ref = db.collection("users")
            query = users_ref.where("api_key", "==", x_api_key).limit(1)
            results = query.stream()
            
            for doc in results:
                user_id = doc.id
                logger.info(f"Authenticated via API Key for user {user_id}")
                break
                
            if not user_id:
                raise HTTPException(401, "Invalid API Key")
        except Exception as e:
            logger.error(f"API Key auth failed: {e}")
            raise HTTPException(401, "Invalid API Key")
            
    # Check Bearer Token
    elif authorization and authorization.startswith("Bearer "):
         try:
             token = authorization.split(" ")[1]
             from firebase_admin import auth
             decoded_token = auth.verify_id_token(token)
             user_id = decoded_token['uid']
             logger.info(f"Authenticated via Bearer Token for user {user_id}")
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

        # ---------------------------------------------------------
        # Sync to Firestore (Move logic from Frontend to Backend)
        # ---------------------------------------------------------
        try:
            from app.services.firebase import get_firestore_client
            from firebase_admin import firestore
            
            db = get_firestore_client()
            project_ref = db.collection("projects").document(job_id)
            
            project_data = {
                "id": job_id,
                "user_id": user_id,
                "name": video.filename,  # Use filename as project name initially
                "status": "pending",
                "target_language": target_language,
                "dialect": dialect,
                "source_file_url": video.filename,
                "original_file_name": video.filename,
                "created_at": firestore.SERVER_TIMESTAMP,
                "settings": {
                    "bgmPreservation": str(preserve_bgm_bool),
                    "hitlMode": str(hitl_mode_bool),
                    "lipSync": str(enable_lip_sync_bool)
                }
            }
            
            # If user is anonymous, we might not have user_id, but we should still create the project?
            # If user_id is None, it won't show up in anyone's dashboard.
            if user_id:
                project_ref.set(project_data)
                logger.info(f"Created Firestore project document for job {job_id}")
            else:
                logger.warning(f"Skipping Firestore project creation for job {job_id} (No User ID)")
        except Exception as e:
            logger.error(f"Failed to sync project to Firestore: {e}")
            # Non-blocking, but UI won't update


        # Check credits if user is authenticated
        if user_id:
            try:
                from app.services.firebase import get_firestore_client
                db = get_firestore_client()
                user_ref = db.collection("users").document(user_id)
                user_doc = user_ref.get()
                
                if user_doc.exists:
                    user_data = user_doc.to_dict()
                    credits = user_data.get("credits", 0)
                    plan = user_data.get("plan", "Free")
                    
                    if credits <= 0:
                        raise HTTPException(
                            402, 
                            "You have 0 credits remaining. "
                            "Each new account gets 20 free credits. "
                            "Please upgrade your plan to continue dubbing."
                        )
                    
                    # Calculate max processable duration from credits
                    # 1 credit = 1s audio-only, 1 credit = 0.25s lip-sync (4 credits/s)
                    enable_lip_sync_flag = enable_lip_sync.lower() == "true" if isinstance(enable_lip_sync, str) else bool(enable_lip_sync)
                    cost_factor = 4 if enable_lip_sync_flag else 1
                    max_processable_seconds = credits / cost_factor
                    
                    logger.info(
                        f"User {user_id}: {credits} credits, plan={plan}, "
                        f"lip_sync={enable_lip_sync_flag}, cost_factor={cost_factor}x, "
                        f"max_processable={max_processable_seconds:.1f}s"
                    )
                    
                    # Store credit info in job metadata for the processor
                    processor._update_job(job_id, metadata={
                        **processor.jobs[job_id].metadata, 
                        "user_credits": credits,
                        "user_plan": plan,
                        "cost_factor": cost_factor,
                        "max_processable_seconds": max_processable_seconds,
                    })
                else:
                    logger.warning(f"User {user_id} authenticated but no DB record found.")
            except HTTPException:
                raise
            except Exception as e:
                logger.error(f"Failed to check credits: {e}")
                pass
        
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


@router.get("/projects")
async def get_projects(authorization: Optional[str] = Header(None)):
    """Get all projects for the authenticated user (uses admin SDK)."""
    try:
        # Extract user ID from Bearer token
        user_id = None
        if authorization and authorization.startswith("Bearer "):
            token = authorization.replace("Bearer ", "")
            try:
                import firebase_admin.auth as fb_auth
                decoded = fb_auth.verify_id_token(token)
                user_id = decoded.get("uid")
            except Exception as e:
                logger.warning(f"Token verification failed: {e}")
        
        if not user_id:
            return {"projects": []}
        
        # Query Firestore with admin SDK (no security rule issues)
        from app.services.firebase import get_firestore_client
        db = get_firestore_client()
        
        projects_ref = db.collection("projects")
        # Simple filter only — no order_by to avoid needing a composite index
        q = projects_ref.where(filter=firestore.FieldFilter("user_id", "==", user_id))
        
        docs = q.stream()
        
        projects = []
        for doc in docs:
            p = doc.to_dict()
            p["id"] = doc.id
            
            # Format timestamp
            created_at = p.get("created_at")
            if created_at and hasattr(created_at, 'isoformat'):
                p["created_at"] = created_at.isoformat()
            
            # Get video/audio URLs from Firestore or from in-memory job state
            video_url = p.get("target_file_url")
            audio_url = p.get("results", {}).get("dubbed_audio_url") if isinstance(p.get("results"), dict) else None
            
            # Self-heal: if completed but missing URLs, try job state
            if p.get("status") == "completed" and (not video_url or not audio_url):
                job = processor.jobs.get(doc.id)
                if job:
                    if not video_url and job.video_url:
                        video_url = job.video_url
                    if not audio_url and job.audio_url:
                        audio_url = job.audio_url
            
            projects.append({
                "_id": doc.id,
                "name": p.get("name", "Untitled"),
                "status": p.get("status", "unknown"),
                "createdAt": p.get("created_at"),
                "targetLanguage": p.get("target_language"),
                "dialect": p.get("dialect"),
                "originalFileName": p.get("original_file_name") or p.get("name", ""),
                "dubbedVideoUrl": video_url,
                "dubbedAudioUrl": audio_url,
                "results": p.get("results") if isinstance(p.get("results"), dict) else None,
            })
        
        # Sort by created_at descending (done in Python since we skip Firestore order_by)
        projects.sort(key=lambda p: p.get("createdAt") or "", reverse=True)
        
        return {"projects": projects}
        
    except Exception as e:
        logger.error(f"Failed to fetch projects: {e}", exc_info=True)
        return {"projects": []}


@router.delete("/projects/{project_id}")
async def delete_project(project_id: str, authorization: Optional[str] = Header(None)):
    """Delete a project using admin SDK (bypasses security rules)."""
    try:
        # Verify user
        user_id = None
        if authorization:
            token = authorization.replace("Bearer ", "")
            try:
                import firebase_admin.auth as fb_auth
                decoded = fb_auth.verify_id_token(token)
                user_id = decoded.get("uid")
            except Exception as e:
                logger.warning(f"Token verification failed: {e}")
        
        if not user_id:
            raise HTTPException(401, "Unauthorized")
        
        from app.services.firebase import get_firestore_client
        db = get_firestore_client()
        
        # Verify the project belongs to this user
        project_ref = db.collection("projects").document(project_id)
        project_snap = project_ref.get()
        
        if not project_snap.exists:
            raise HTTPException(404, "Project not found")
        
        project_data = project_snap.to_dict()
        if project_data.get("user_id") != user_id:
            raise HTTPException(403, "Not your project")
        
        # Delete the project
        project_ref.delete()
        
        # Increment projects_deleted counter
        user_ref = db.collection("users").document(user_id)
        user_snap = user_ref.get()
        if user_snap.exists:
            user_ref.update({"projects_deleted": firestore.Increment(1)})
        
        logger.info(f"Deleted project {project_id} for user {user_id}")
        return {"success": True}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete project: {e}", exc_info=True)
        raise HTTPException(500, f"Failed to delete project: {str(e)}")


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
        success = await processor.update_translation(job_id, [s.dict() for s in translation.segments])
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

