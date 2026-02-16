"""Core dubbing processor."""
import os
import json
import time
import tempfile
import uuid
import subprocess
import io
import logging
from pathlib import Path
from typing import Dict, List, Tuple, Optional
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor, as_completed

import numpy as np
import soundfile as sf
from pydub import AudioSegment
import vertexai
from vertexai.generative_models import GenerativeModel, Part, HarmCategory, HarmBlockThreshold
import modal
from fastapi import UploadFile

from app.config import settings
from app.models import JobStatus
from app.system_prompt import GEMINI_SYSTEM_PROMPT
from app.services.supabase_client import supabase

logger = logging.getLogger(__name__)


class DubbingProcessor:
    """Main dubbing processor."""
    
    LANGUAGES = [
        "Hindi", "Telugu", "Tamil", "Bengali", "Marathi", 
        "Gujarati", "Kannada", "Malayalam", "Punjabi", "Odia", "Assamese"
    ]
    
    DIALECTS = {
        "Hindi": ["Delhi Hindi", "Mumbai Hindi", "Hyderabadi Hindi", "Formal Hindi", "Hinglish"],
        "Telugu": ["Telangana Telugu", "Rayalaseema Telugu", "Coastal Telugu", "Formal Telugu"],
        "Tamil": ["Chennai Tamil", "Madurai Tamil", "Coimbatore Tamil", "Formal Tamil"],
        "Bengali": ["Kolkata Bengali", "Dhaka Bengali", "Formal Bengali"],
        "Marathi": ["Mumbai Marathi", "Pune Marathi", "Formal Marathi"],
        "Gujarati": ["Ahmedabad Gujarati", "Surat Gujarati", "Formal Gujarati"],
        "Kannada": ["Bangalore Kannada", "Mysore Kannada", "Formal Kannada"],
        "Malayalam": ["Kochi Malayalam", "Thiruvananthapuram Malayalam", "Formal Malayalam"],
        "Punjabi": ["Amritsar Punjabi", "Ludhiana Punjabi", "Formal Punjabi"],
        "Odia": ["Bhubaneswar Odia", "Cuttack Odia", "Formal Odia"],
        "Assamese": ["Guwahati Assamese", "Formal Assamese"]
    }
    
    def __init__(self):
        """Initialize processor."""
        self.jobs: Dict[str, JobStatus] = {}
        self.translations: Dict[str, Dict] = {}  # Store translations for HITL mode
        self.bgm_separator_fn = None
        self.tts_class = None
        self.tts_instance = None
        self.timestamp_aligner_class = None
        self.timestamp_aligner = None
        self.lipsync_class = None
        self.lipsync_instance = None
        
        # Initialize Vertex AI
        vertexai.init(project="bubbly-lore-480912-s0", location="us-central1")
        
        self.state_dir = Path(settings.upload_dir) / "job_state"
        self.state_dir.mkdir(parents=True, exist_ok=True)
        
        # Load existing jobs from disk
        self._load_jobs()
    
    def _save_job(self, job_id: str):
        """Save job state to disk."""
        try:
            job = self.jobs.get(job_id)
            if job:
                state_file = self.state_dir / f"{job_id}.json"
                with open(state_file, 'w') as f:
                    json.dump(job.model_dump(), f, default=str)
                
                # Save translation if exists
                if job_id in self.translations:
                    trans_file = self.state_dir / f"{job_id}_translation.json"
                    with open(trans_file, 'w') as f:
                        json.dump(self.translations[job_id], f)
                        
                logger.debug(f"Saved job state for {job_id}")
        except Exception as e:
            logger.error(f"Failed to save job {job_id}: {e}")
    
    def _update_db_project(self, job_id: str, updates: Dict, user_token: str = None):
        """Sync job status to Supabase DB."""
        
        # Use token-based client if available, otherwise global client
        client = supabase
        if user_token:
            try:
                from supabase import create_client
                client = create_client(settings.supabase_url, settings.supabase_anon_key)
                client.postgrest.auth(user_token)
            except Exception as e:
                logger.warning(f"Failed to create authenticated client for DB update: {e}")
                client = supabase

        if not client: return
        
        db_updates = {}
        if "status" in updates:
            db_updates["status"] = updates["status"]
        if "video_url" in updates:
            db_updates["target_file_url"] = updates["video_url"]
        if "audio_url" in updates:
            # Fetch existing results from DB first to avoid overwriting
            existing_results = {}
            try:
                res = client.table("projects").select("results").eq("id", job_id).execute()
                if res.data and res.data[0].get("results"):
                    existing_results = res.data[0]["results"]
            except Exception as e:
                logger.warning(f"Failed to fetch existing results for merge: {e}")
            
            # Merge audio URL into existing results
            existing_results["dubbed_audio_url"] = updates["audio_url"]
            db_updates["results"] = existing_results
            
        if db_updates:
            try:
                # Update updated_at timestamp
                db_updates["updated_at"] = datetime.now().isoformat()
                result = client.table("projects").update(db_updates).eq("id", job_id).execute()
                if not result.data:
                    logger.warning(f"Supabase update returned no data for project {job_id} - row may not exist")
                else:
                    logger.info(f"Successfully synced project {job_id} to Supabase: {list(db_updates.keys())}")
            except Exception as e:
                logger.error(f"Failed to update Supabase project {job_id}: {e}", exc_info=True)

        # Handle processing duration update
        if "processing_duration_minutes" in updates:
            duration_minutes = updates["processing_duration_minutes"]
            duration_minutes = updates["processing_duration_minutes"]
            duration_seconds = duration_minutes * 60.0
            COST_PER_SECOND = 0.20  # $0.20 per second of processing
            cost_usd = round(duration_seconds * COST_PER_SECOND, 2)

            try:
                # 1. Update project results with processing time AND cost
                existing_results = {}
                res = client.table("projects").select("results").eq("id", job_id).execute()
                if res.data and res.data[0].get("results"):
                    existing_results = res.data[0]["results"]
                
                existing_results["processing_time_minutes"] = round(duration_minutes, 2)
                existing_results["processing_time_seconds"] = round(duration_seconds, 1)
                existing_results["processing_cost_usd"] = cost_usd
                existing_results["cost_per_second"] = COST_PER_SECOND
                client.table("projects").update({"results": existing_results}).eq("id", job_id).execute()

                # 2. Update user profile stats and deduct credits
                job = self.jobs.get(job_id)
                user_id = job.metadata.get("user_id") if job else None

                if user_id:
                    # Note: updating profiles usually requires SERVICE ROLE KEY or user updating own profile
                    # BUT updating 'credits' usually is restricted to service role only via trigger or RLS policy
                    # If we use user token, user might not have permission to update credits directly?
                    # We should probably use Service Role Key for this (but it's broken).
                    # Fallback: hope RLS allows user to update own profile or use broken service key (which falls back to Anon)
                    # For now, use `client` (user token) if available.
                    profile_res = client.table("profiles").select("total_minutes_dubbed, credits").eq("id", user_id).execute()
                    if profile_res.data:
                        current_minutes = profile_res.data[0].get("total_minutes_dubbed", 0.0) or 0.0
                        current_credits = profile_res.data[0].get("credits", 0.0) or 0.0
                        new_total_minutes = current_minutes + duration_minutes
                        new_credits = max(current_credits - cost_usd, 0)
                        client.table("profiles").update({
                            "total_minutes_dubbed": round(new_total_minutes, 2),
                            "credits": round(new_credits, 2)
                        }).eq("id", user_id).execute()
                        logger.info(
                            f"Job {job_id} cost: ${cost_usd:.2f} ({duration_seconds:.1f}s @ $0.20/s). "
                            f"User {user_id}: credits ${current_credits:.2f} -> ${new_credits:.2f}, "
                            f"total time {new_total_minutes:.2f} min"
                        )
            except Exception as e:
                logger.error(f"Failed to update processing stats: {e}", exc_info=True)

    def _update_job(self, job_id: str, user_token: str = None, **kwargs):
        """Update job fields and save to disk."""
        job = self.jobs.get(job_id)
        if job:
            for key, value in kwargs.items():
                setattr(job, key, value)
            self._save_job(job_id)
            
            # Sync to Supabase
            self._update_db_project(job_id, kwargs, user_token)
    
    def _upload_to_storage(self, file_path: str, bucket_name: str = "dubbed-videos", user_token: str = None) -> Optional[str]:
        """Upload file to Supabase Storage and return public URL."""
        if not os.path.exists(file_path): 
            return None
        
        # Use token-based client if available, otherwise global client
        client = supabase
        if user_token:
            try:
                from supabase import create_client
                client = create_client(settings.supabase_url, settings.supabase_anon_key)
                client.postgrest.auth(user_token) # Set auth for DB
                client.storage.session.headers.update({"Authorization": f"Bearer {user_token}"}) # Set auth for Storage
            except Exception as e:
                logger.warning(f"Failed to create authenticated client: {e}")
                client = supabase

        if not client:
            return None
            
        try:
            file_name = f"{os.path.basename(file_path)}"
            mime_type = "video/mp4" if file_path.endswith(".mp4") else "audio/wav"
            
            with open(file_path, "rb") as f:
                try:
                    client.storage.from_(bucket_name).upload(
                        file_name,
                        f,
                        {"content-type": mime_type, "upsert": "true"}
                    )
                except Exception as e:
                    logger.warning(f"Upload failed (attempting to create bucket): {e}")
                    # Try to create bucket (only works if admin/service_role or permissive RLS)
                    try:
                        client.storage.create_bucket(bucket_name, {"public": True})
                        f.seek(0)
                        client.storage.from_(bucket_name).upload(
                            file_name,
                            f,
                            {"content-type": mime_type, "upsert": "true"}
                        )
                    except Exception as bucket_err:
                        logger.error(f"Failed to create bucket/upload: {bucket_err}")
                        return None

            # Get public URL
            return client.storage.from_(bucket_name).get_public_url(file_name)
        except Exception as e:
            logger.error(f"Failed to upload to Supabase: {e}")
            return None

    def _load_jobs(self):
        """Load all jobs from disk."""
        try:
            for state_file in self.state_dir.glob("*.json"):
                if "_translation" in state_file.name:
                    continue
                    
                job_id = state_file.stem
                with open(state_file, 'r') as f:
                    job_data = json.load(f)
                    self.jobs[job_id] = JobStatus(**job_data)
                
                # Load translation if exists
                trans_file = self.state_dir / f"{job_id}_translation.json"
                if trans_file.exists():
                    with open(trans_file, 'r') as f:
                        self.translations[job_id] = json.load(f)
                
                logger.info(f"Loaded job {job_id} from disk")
        except Exception as e:
            logger.error(f"Failed to load jobs: {e}")
        
    async def test_connections(self) -> str:
        """Test API connections."""
        try:
            # Configure proxy if set in environment
            import os
            if os.getenv('HTTP_PROXY') or os.getenv('HTTPS_PROXY'):
                logger.info(f"Using proxy: HTTP_PROXY={os.getenv('HTTP_PROXY')}, HTTPS_PROXY={os.getenv('HTTPS_PROXY')}")
            
            # Test Gemini
            # Test Vertex AI (implicit via init)
            # genai.configure(api_key=gemini_api_key) - Removed
            # self.genai_client = genai - Removed
            
            # Test Modal
            self.bgm_separator_fn = modal.Function.from_name("bgm-separator-app", "separate")
            self.tts_class = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
            self.tts_instance = self.tts_class()
            self.timestamp_aligner_class = modal.Cls.from_name("audio-to-srt", "AudioToSRT")
            self.timestamp_aligner = self.timestamp_aligner_class()
            self.lipsync_class = modal.Cls.from_name("latentsync", "LatentSync")
            self.lipsync_instance = self.lipsync_class()
            
            return "All connections successful"
        except TimeoutError as e:
            raise Exception(f"Connection timeout - check your internet connection or firewall settings: {str(e)}")
        except Exception as e:
            raise Exception(f"Connection failed: {str(e)}")
    
    async def create_job(
        self,
        video: UploadFile,
        target_language: str,
        dialect: str,
        preserve_bgm: bool,
        hitl_mode: bool,
        enable_lip_sync: bool = False,
        user_id: str = None,
        user_token: str = None
    ) -> str:
        """Create a new dubbing job."""
        job_id = str(uuid.uuid4())
        
        # Save uploaded video
        video_path = Path(settings.upload_dir) / f"{job_id}_{video.filename}"
        with open(video_path, "wb") as f:
            content = await video.read()
            f.write(content)
            
        # If user_id provided (API Key), create DB record immediately
        if user_id:
             try:
                 from app.routers.auth import supabase
                 # Check for duplicates and ensure unique name
                 original_name = video.filename
                 final_name = original_name
                 
                 # Fetch existing project names for this user that match the pattern
                 # Ideally we'd do a prefix match, but fetching all names is safer for small counts
                 res = supabase.table("projects").select("name").eq("user_id", user_id).execute()
                 existing_names = {row['name'] for row in res.data} if res.data else set()
                 
                 counter = 1
                 name_root, name_ext = os.path.splitext(original_name)
                 
                 while final_name in existing_names:
                     final_name = f"{name_root} ({counter}){name_ext}"
                     counter += 1
                 
                 project_data = {
                     "id": job_id,
                     "user_id": user_id,
                     "name": final_name,
                     "status": "pending",
                     "target_language": target_language,
                     "dialect": dialect,
                     "created_at": datetime.now(timezone.utc).isoformat(),
                     "original_file_name": video.filename
                 }
                 supabase.table("projects").insert(project_data).execute()
                 logger.info(f"Created project record '{final_name}' for API user {user_id}")
             except Exception as e:
                 logger.error(f"Failed to create project record: {e}")
        
        # Create job status
        self.jobs[job_id] = JobStatus(
            job_id=job_id,
            status="pending",
            progress=0.0,
            message="Job created",
            created_at=datetime.now(),
            hitl_mode=hitl_mode,
            translation_ready=False,
            metadata={
                "video_path": str(video_path),
                "target_language": target_language,
                "dialect": dialect,
                "preserve_bgm": preserve_bgm,
                "hitl_mode": hitl_mode,
                "enable_lip_sync": enable_lip_sync,
                "user_id": user_id,
                "user_token": user_token
            }
        )
        
        # Save job state to disk
        self._save_job(job_id)
        
        return job_id
    
    async def create_simulated_job(
        self,
        video: any,
        json_data: Dict,
        target_language: str,
        dialect: str,
        preserve_bgm: bool = True,
        enable_lip_sync: bool = False
    ) -> str:
        """Create a simulated job with pre-provided JSON (bypasses Gemini)."""
        job_id = str(uuid.uuid4())
        
        # Save video
        video_path = Path(settings.upload_dir) / f"{job_id}_{video.filename}"
        content = await video.read()
        with open(video_path, "wb") as f:
            f.write(content)
        
        # Create job status with simulated flag
        self.jobs[job_id] = JobStatus(
            job_id=job_id,
            status="pending",
            progress=0.0,
            message="Simulated job created",
            created_at=datetime.now(),
            hitl_mode=False,  # Simulated jobs go straight through
            translation_ready=False,
            metadata={
                "video_path": str(video_path),
                "target_language": target_language,
                "dialect": dialect,
                "preserve_bgm": preserve_bgm,
                "hitl_mode": False,
                "simulated": True,
                "simulated_json": json_data,
                "enable_lip_sync": enable_lip_sync
            }
        )
        
        self._save_job(job_id)
        return job_id
    
    async def process_simulated_job(self, job_id: str):
        """Process a simulated job - skips Gemini, uses provided JSON."""
        job = self.jobs.get(job_id)
        if not job:
            return
        
        try:
            self._update_job(job_id, status="processing", message="Initializing Modal connections...", progress=0.05)
            
            # Initialize Modal connections if not already done
            if not self.tts_instance or not self.timestamp_aligner:
                logger.info("Initializing Modal connections for simulated job...")
                try:
                    self.bgm_separator_fn = modal.Function.from_name("bgm-separator-app", "separate")
                    self.tts_class = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
                    self.tts_instance = self.tts_class()
                    self.timestamp_aligner_class = modal.Cls.from_name("audio-to-srt", "AudioToSRT")
                    self.timestamp_aligner = self.timestamp_aligner_class()
                    self.lipsync_class = modal.Cls.from_name("latentsync", "LatentSync")
                    self.lipsync_instance = self.lipsync_class()
                    logger.info("Modal connections initialized successfully")
                except Exception as e:
                    logger.error(f"Failed to initialize Modal: {e}")
                    raise
            
            self._update_job(job_id, status="processing", message="Processing simulated job...", progress=0.1)
            
            metadata = job.metadata
            video_path = metadata["video_path"]
            target_language = metadata["target_language"]
            preserve_bgm = metadata.get("preserve_bgm", True)
            json_result = metadata.get("simulated_json", {})
            user_token = metadata.get("user_token")
            
            # Extract audio
            self._update_job(job_id, user_token=user_token, message="Extracting audio...", progress=0.2)
            audio_path = self._extract_audio(video_path)
            
            # BGM separation if needed
            bgm_path = None
            vocals_path = audio_path
            if preserve_bgm:
                self._update_job(job_id, message="Separating BGM...", progress=0.3)
                try:
                    bgm_path, vocals_path = self._separate_bgm(audio_path)
                except Exception as e:
                    logger.warning(f"BGM separation failed: {e}, continuing without")
                    vocals_path = audio_path
            
            # Normalize JSON structure
            if isinstance(json_result, list) and len(json_result) == 1:
                json_result = json_result[0]
            
            # Extract source language for alignment
            source_language = "english"
            if isinstance(json_result, dict):
                trans_metadata = json_result.get("translation_metadata", {})
                source_language = trans_metadata.get("source_language", "english")
            
            logger.info(f"Simulated job: source_language={source_language}, target_language={target_language}")
            
            # Align timestamps using Modal
            self._update_job(job_id, message="Aligning timestamps...", progress=0.4)
            json_result = self._align_timestamps(audio_path, json_result, source_language)
            
            # Store for debugging
            metadata["json_result"] = json_result
            metadata["vocals_path"] = vocals_path
            metadata["bgm_path"] = bgm_path
            metadata["audio_path"] = audio_path
            
            # Generate TTS
            self._update_job(job_id, message="Generating dubbed audio...", progress=0.6)
            tts_segments = self._process_tts_segments(json_result, vocals_path, job)
            
            self._update_job(job_id, progress=0.8)
            
            # Assemble hybrid audio
            self._update_job(job_id, message="Time-warping video to match speech...")
            warped_video, new_timeline = self._time_warp_video(video_path, tts_segments)
            
            self._update_job(job_id, message="Assembling final audio (time-warped)...", progress=0.85)
            final_audio_path = self._assemble_hybrid_timewarped(audio_path, bgm_path, tts_segments, new_timeline)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge warped video with assembled audio
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(warped_video, final_audio_path)
            
            # Apply lip-sync if enabled
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            if enable_lip_sync:
                self._update_job(job_id, message="Applying AI lip-sync...", progress=0.95)
                try:
                    final_video_path = self._apply_lip_sync(final_video_path, final_audio_path)
                except Exception as e:
                    logger.warning(f"Lip-sync failed, continuing without: {e}")
            
            # Move to outputs
            output_video = Path(settings.output_dir) / f"{job_id}_final.mp4"
            output_audio = Path(settings.output_dir) / f"{job_id}_audio.wav"
            
            os.rename(final_video_path, output_video)
            os.rename(final_audio_path, output_audio)
            
            # Upload to Supabase
            storage_video_url = self._upload_to_storage(str(output_video), user_token=user_token)
            storage_audio_url = self._upload_to_storage(str(output_audio), user_token=user_token)
            
            # Update job with results
            self._update_job(
                job_id,
                status="completed",
                progress=1.0,
                message="Simulated dubbing completed!",
                video_url=storage_video_url or f"/outputs/{output_video.name}",
                audio_url=storage_audio_url or f"/outputs/{output_audio.name}",
                completed_at=datetime.now()
            )
            self._cleanup_temp_files([video_path, audio_path])
            
            logger.info(f"Simulated job {job_id} completed successfully")
            
        except Exception as e:
            logger.error(f"Simulated job {job_id} failed: {e}", exc_info=True)
            self._update_job(
                job_id,
                status="failed",
                message=f"Processing failed: {str(e)}",
                error=str(e)
            )
    
    async def get_job_status(self, job_id: str) -> Optional[JobStatus]:
        """Get job status."""
        return self.jobs.get(job_id)
    
    async def process_job(self, job_id: str):
        """Process a dubbing job."""
        start_time = time.time()
        job = self.jobs.get(job_id)
        if not job:
            return
        
        try:
            self._update_job(job_id, user_token=job.metadata.get("user_token"), status="processing", message="Starting processing...", progress=0.1)
            
            metadata = job.metadata
            video_path = metadata["video_path"]
            target_language = metadata["target_language"]
            dialect = metadata["dialect"]
            preserve_bgm = metadata["preserve_bgm"]
            user_token = metadata.get("user_token")
            
            # Setup connections
            await self.test_connections()
            
            # Extract audio
            self._update_job(job_id, user_token=user_token, message="Extracting audio...", progress=0.2)
            audio_path = self._extract_audio(video_path)
            
            if preserve_bgm:
                # Parallel processing
                self._update_job(job_id, message="Processing translation and BGM separation...", progress=0.3)
                
                with ThreadPoolExecutor(max_workers=2) as executor:
                    gemini_future = executor.submit(
                        self._call_gemini, audio_path, target_language, dialect
                    )
                    bgm_future = executor.submit(
                        self._separate_bgm, audio_path
                    )
                    
                    json_result = gemini_future.result()
                    bgm_path, vocals_path = bgm_future.result()
                
                self._update_job(job_id, progress=0.45)
            else:
                self._update_job(job_id, message="Processing translation...", progress=0.3)
                json_result = self._call_gemini(audio_path, target_language, dialect)
                vocals_path = audio_path
                bgm_path = None
                self._update_job(job_id, progress=0.45)
            
            # Extract source language from Gemini response for alignment
            source_language = "english"  # default fallback
            if isinstance(json_result, dict):
                trans_metadata = json_result.get("translation_metadata", {})
                source_language = trans_metadata.get("source_language", "english")
            elif isinstance(json_result, list) and len(json_result) > 0:
                trans_metadata = json_result[0].get("translation_metadata", {})
                source_language = trans_metadata.get("source_language", "english")
            
            logger.info(f"Detected source language for alignment: {source_language}")
            
            # Align timestamps using Modal timestamp aligner with SOURCE language
            self._update_job(job_id, message="Aligning timestamps...", progress=0.48)
            json_result = await self._align_timestamps(audio_path, json_result, source_language)
            self._update_job(job_id, progress=0.5)
            
            # Store intermediate data for HITL mode
            metadata["json_result"] = json_result
            metadata["vocals_path"] = vocals_path
            metadata["bgm_path"] = bgm_path
            metadata["audio_path"] = audio_path
            
            # Check if HITL mode - pause for review
            if metadata.get("hitl_mode"):
                if isinstance(json_result, dict):
                    segments_list = json_result.get("segments", [])
                elif isinstance(json_result, list):
                    segments_list = json_result
                else:
                    segments_list = []
                
                # Convert segments
                simplified_segments = []
                for seg in segments_list:
                    if isinstance(seg, dict):
                        simplified_segments.append({
                            "chunk_id": seg.get("chunk_id", 0),
                            "start_time": seg.get("start_time", 0.0),
                            "end_time": seg.get("end_time", 0.0),
                            "original_text": seg.get("original_text", ""),
                            "translated_text": seg.get("translated_text", ""),
                            "speaker_id": seg.get("speaker_id", "spk_0")
                        })
                
                # Store translation for review
                self.translations[job_id] = {
                    "segments": simplified_segments,
                    "metadata": {
                        "target_language": target_language,
                        "dialect": dialect,
                        "total_segments": len(simplified_segments)
                    }
                }
                
                self._update_job(job_id, 
                    status="awaiting_review", 
                    message="Translation ready for review",
                    translation_ready=True,
                    progress=0.5
                )
                
                logger.info(f"Job {job_id} paused for review in HITL mode")
                return  # Stop here and wait for user review
            
            # Continue with automated processing
            # Process TTS segments
            self._update_job(job_id, message="Generating dubbed audio...", progress=0.6)
            
            tts_segments = self._process_tts_segments(
                json_result, vocals_path, job
            )
            
            self._update_job(job_id, progress=0.8)
            
            # Assemble audio using time-warped approach
            self._update_job(job_id, message="Time-warping video to match speech...")
            warped_video, new_timeline = self._time_warp_video(video_path, tts_segments)
            
            self._update_job(job_id, message="Assembling final audio (time-warped)...", progress=0.85)
            final_audio_path = self._assemble_hybrid_timewarped(audio_path, bgm_path, tts_segments, new_timeline)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge warped video with assembled audio
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(warped_video, final_audio_path)
            
            # Apply lip-sync if enabled
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            if enable_lip_sync:
                self._update_job(job_id, message="Applying AI lip-sync...", progress=0.95)
                try:
                    final_video_path = await self._apply_lip_sync(final_video_path, final_audio_path)
                except Exception as e:
                    error_msg = str(e)
                    if "Multi-speaker" in error_msg:
                        logger.warning(f"Lip-sync skipped due to multi-speaker detection: {e}")
                        job.metadata["lip_sync_skipped"] = "multi_speaker"
                        job.metadata["lip_sync_error"] = error_msg
                    else:
                        logger.warning(f"Lip-sync failed, continuing without: {e}")
                        job.metadata["lip_sync_skipped"] = "error"
                        job.metadata["lip_sync_error"] = error_msg
            
            # Move to outputs
            output_video = Path(settings.output_dir) / f"{job_id}_final.mp4"
            output_audio = Path(settings.output_dir) / f"{job_id}_audio.wav"
            
            os.rename(final_video_path, output_video)
            os.rename(final_audio_path, output_audio)
            
            # Upload to Supabase
            storage_video_url = self._upload_to_storage(str(output_video), user_token=user_token)
            storage_audio_url = self._upload_to_storage(str(output_audio), user_token=user_token)
            
            # Update segments count
            job.metadata["segments_count"] = len(json_result.get("segments", []))
            
            # Update job
            duration_minutes = (time.time() - start_time) / 60.0
            self._update_job(
                job_id,
                status="completed",
                progress=1.0,
                message="Processing completed successfully",
                video_url=storage_video_url or f"/outputs/{output_video.name}",
                audio_url=storage_audio_url or f"/outputs/{output_audio.name}",
                completed_at=datetime.now(),
                processing_duration_minutes=duration_minutes
            )
            
            # Cleanup
            self._cleanup_temp_files([video_path, audio_path])
            if preserve_bgm:
                self._cleanup_temp_files([bgm_path, vocals_path])
            
        except Exception as e:
            logger.error(f"Job {job_id} failed: {e}", exc_info=True)
            self._update_job(job_id, user_token=user_token if 'user_token' in locals() else None,
                status="failed",
                message="Processing failed",
                error=f"{type(e).__name__}: {str(e)}",
                completed_at=datetime.now()
            )
            
            metadata = job.metadata
            video_path = metadata["video_path"]
            target_language = metadata["target_language"]
            dialect = metadata["dialect"]
            preserve_bgm = metadata["preserve_bgm"]
            
            # Setup connections
            await self.test_connections()
            
            # Extract audio
            self._update_job(job_id, user_token=user_token, message="Extracting audio...", progress=0.2)
            audio_path = self._extract_audio(video_path)
            
            if preserve_bgm:
                # Parallel processing
                self._update_job(job_id, message="Processing translation and BGM separation...", progress=0.3)
                
                with ThreadPoolExecutor(max_workers=2) as executor:
                    gemini_future = executor.submit(
                        self._call_gemini, audio_path, target_language, dialect
                    )
                    bgm_future = executor.submit(
                        self._separate_bgm, audio_path
                    )
                    
                    json_result = gemini_future.result()
                    bgm_path, vocals_path = bgm_future.result()
                
                self._update_job(job_id, progress=0.45)
            else:
                self._update_job(job_id, message="Processing translation...", progress=0.3)
                json_result = self._call_gemini(audio_path, target_language, dialect)
                vocals_path = audio_path
                bgm_path = None
                self._update_job(job_id, progress=0.45)
            
            # Extract source language from Gemini response for alignment
            # The aligner works on original_text which is in the source language
            source_language = "english"  # default fallback
            if isinstance(json_result, dict):
                trans_metadata = json_result.get("translation_metadata", {})
                source_language = trans_metadata.get("source_language", "english")
            elif isinstance(json_result, list) and len(json_result) > 0:
                trans_metadata = json_result[0].get("translation_metadata", {})
                source_language = trans_metadata.get("source_language", "english")
            
            logger.info(f"Detected source language for alignment: {source_language}")
            
            # Align timestamps using Modal timestamp aligner with SOURCE language
            self._update_job(job_id, message="Aligning timestamps...", progress=0.48)
            json_result = await self._align_timestamps(audio_path, json_result, source_language)
            self._update_job(job_id, progress=0.5)
            
            # Store intermediate data for HITL mode
            metadata["json_result"] = json_result
            metadata["vocals_path"] = vocals_path
            metadata["bgm_path"] = bgm_path
            metadata["audio_path"] = audio_path
            
            # Check if HITL mode - pause for review
            if metadata.get("hitl_mode"):
                # Extract segments from the Gemini response
                # The response structure is: {translation_metadata: {...}, speaker_profiles: [...], segments: [...]}
                if isinstance(json_result, dict):
                    segments_list = json_result.get("segments", [])
                elif isinstance(json_result, list):
                    segments_list = json_result
                else:
                    segments_list = []
                
                # Convert segments to the simplified format expected by TranslationSegment model
                simplified_segments = []
                for seg in segments_list:
                    if isinstance(seg, dict):
                        simplified_segments.append({
                            "chunk_id": seg.get("chunk_id", 0),
                            "start_time": seg.get("start_time", 0.0),
                            "end_time": seg.get("end_time", 0.0),
                            "original_text": seg.get("original_text", ""),
                            "translated_text": seg.get("translated_text", ""),
                            "speaker_id": seg.get("speaker_id", "spk_0")
                        })
                
                # Store translation for review
                self.translations[job_id] = {
                    "segments": simplified_segments,
                    "metadata": {
                        "target_language": target_language,
                        "dialect": dialect,
                        "total_segments": len(simplified_segments)
                    }
                }
                
                self._update_job(job_id, 
                    status="awaiting_review", 
                    message="Translation ready for review",
                    translation_ready=True,
                    progress=0.5
                )
                
                logger.info(f"Job {job_id} paused for review in HITL mode")
                return  # Stop here and wait for user review
            
            # Continue with automated processing
            # Process TTS segments
            self._update_job(job_id, message="Generating dubbed audio...", progress=0.6)
            
            tts_segments = self._process_tts_segments(
                json_result, vocals_path, job
            )
            
            self._update_job(job_id, progress=0.8)
            
            # Assemble audio using time-warped approach:
            # - Time-warp video so speech segments match TTS duration
            # - Assemble audio against new timeline
            self._update_job(job_id, message="Time-warping video to match speech...")
            warped_video, new_timeline = self._time_warp_video(video_path, tts_segments)
            
            self._update_job(job_id, message="Assembling final audio (time-warped)...", progress=0.85)
            final_audio_path = self._assemble_hybrid_timewarped(audio_path, bgm_path, tts_segments, new_timeline)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge warped video with assembled audio
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(warped_video, final_audio_path)
            
            # Apply lip-sync if enabled
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            if enable_lip_sync:
                self._update_job(job_id, message="Applying AI lip-sync...", progress=0.95)
                try:
                    final_video_path = await self._apply_lip_sync(final_video_path, final_audio_path)
                except Exception as e:
                    error_msg = str(e)
                    if "Multi-speaker" in error_msg:
                        logger.warning(f"Lip-sync skipped due to multi-speaker detection: {e}")
                        job.metadata["lip_sync_skipped"] = "multi_speaker"
                        job.metadata["lip_sync_error"] = error_msg
                    else:
                        logger.warning(f"Lip-sync failed, continuing without: {e}")
                        job.metadata["lip_sync_skipped"] = "error"
                        job.metadata["lip_sync_error"] = error_msg
            
            # Move to outputs
            output_video = Path(settings.output_dir) / f"{job_id}_final.mp4"
            output_audio = Path(settings.output_dir) / f"{job_id}_audio.wav"
            
            os.rename(final_video_path, output_video)
            os.rename(final_audio_path, output_audio)
            
            # Upload to Supabase
            storage_video_url = self._upload_to_storage(str(output_video), user_token=user_token)
            storage_audio_url = self._upload_to_storage(str(output_audio), user_token=user_token)
            
            # Update segments count
            job.metadata["segments_count"] = len(json_result.get("segments", []))
            
            # Update job
            self._update_job(
                job_id,
                status="completed",
                progress=1.0,
                message="Processing completed successfully",
                video_url=storage_video_url or f"/outputs/{output_video.name}",
                audio_url=storage_audio_url or f"/outputs/{output_audio.name}",
                completed_at=datetime.now()
            )
            
            # Cleanup
            self._cleanup_temp_files([video_path, audio_path])
            if preserve_bgm:
                self._cleanup_temp_files([bgm_path, vocals_path])
            
        except Exception as e:
            logger.error(f"Job {job_id} failed: {e}", exc_info=True)
            self._update_job(job_id, user_token=user_token if 'user_token' in locals() else None,
                status="failed",
                message="Processing failed",
                error=f"{type(e).__name__}: {str(e)}",
                completed_at=datetime.now()
            )
    
    def _extract_audio(self, video_path: str) -> str:
        """Extract audio from video."""
        audio_path = video_path.replace('.mp4', '_audio.wav')
        subprocess.run([
            'ffmpeg', '-i', video_path, '-vn', '-acodec', 'pcm_s16le',
            '-ar', '44100', '-ac', '2', audio_path, '-y'
        ], check=True, capture_output=True)
        return audio_path
    
    def _call_gemini(self, audio_path: str, target_language: str, dialect: str) -> Dict:
        """Call Gemini for translation with retry logic."""
        max_retries = 3
        retry_delay = 5  # seconds
        
        for attempt in range(max_retries):
            try:
                # Read audio file bytes directly
                logger.info(f"Reading audio file: {audio_path}")
                with open(audio_path, "rb") as f:
                    audio_bytes = f.read()

                # Create Vertex AI Part
                audio_part = Part.from_data(data=audio_bytes, mime_type="audio/wav")
                
                # Instantiate Model
                model = GenerativeModel(
                    "gemini-2.5-pro",
                    system_instruction=[GEMINI_SYSTEM_PROMPT]
                )
                
                prompt = f"""
                Process the provided audio file with segmentation and translation.
                - Target Language: {target_language}
                - Dialect/Style: {dialect}
                
                IMPORTANT: Capture ALL speech from the very beginning to the very end of the audio.
                Do NOT miss any trailing words or sentences at the end. Every spoken word must appear
                in the segments array with accurate start_time and end_time timestamps.
                
                Generate complete JSON output.
                """
                logger.info(f"Calling Vertex AI for translation to {target_language} ({dialect})")
                
                try:
                    # Generate content
                    response = model.generate_content(
                        [prompt, audio_part],
                        generation_config={"response_mime_type": "application/json"}
                    )
                except Exception as api_error:
                    if attempt < max_retries - 1:
                        logger.warning(f"Vertex AI call failed (attempt {attempt + 1}), retrying in {retry_delay}s: {api_error}")
                        time.sleep(retry_delay)
                        retry_delay *= 2
                        continue
                    else:
                        raise Exception(f"Failed to call Vertex AI after {max_retries} attempts: {api_error}")
                
                # Parse JSON
                text = response.text.strip()
                logger.info(f"Vertex AI response length: {len(text)} characters")
                
                # Basic cleanup if not already clean JSON
                if text.startswith("```json"):
                    text = text[7:]
                if text.endswith("```"):
                    text = text[:-3]
                
                text = text.strip()
                try:
                    result = json.loads(text)
                except json.JSONDecodeError:
                    # Fallback for potential raw text issues
                    logger.warning("JSON parse failed, attempting loose parse")
                    # simple heuristic fix if needed, but response_mime_type should handle it
                    raise
                
                # Normalize response: Gemini sometimes returns [{"segments":...}] instead of {"segments":...}
                # Unwrap list to get consistent dict structure
                if isinstance(result, list) and len(result) == 1 and isinstance(result[0], dict):
                    logger.info("Unwrapping single-item list response from Gemini")
                    result = result[0]
                
                logger.info(f"Parsed JSON result type: {type(result)}")
                
                return result
                
            except Exception as e:
                if attempt < max_retries - 1:
                    logger.warning(f"Processing failed (attempt {attempt + 1}), retrying: {e}")
                    time.sleep(retry_delay)
                    retry_delay *= 2
                    continue
                else:
                    logger.error(f"Gemini API error after {max_retries} attempts: {e}", exc_info=True)
                    raise
    
    def _parse_srt(self, srt_content: str) -> List[Tuple[float, float, str]]:
        """
        Parse SRT content into a list of (start_time, end_time, text) tuples.
        """
        import re
        
        segments = []
        
        # Regex to match SRT blocks:
        # Number
        # Time --> Time
        # Text
        # Blank line
        
        # Split by double newlines or more to separate blocks roughly
        blocks = re.split(r'\n\s*\n', srt_content.strip())
        
        for block in blocks:
            lines = block.strip().split('\n')
            if len(lines) >= 3:
                # Line 0 is the index (ignored)
                # Line 1 is timestamps
                times = lines[1]
                # Line 2 onwards is text
                text = " ".join(lines[2:]).strip()
                
                # Parse timestamps (00:00:00,000 --> 00:00:00,000)
                time_match = re.match(r'(\d{2}):(\d{2}):(\d{2}),(\d{3})\s-->\s(\d{2}):(\d{2}):(\d{2}),(\d{3})', times)
                
                if time_match:
                    h1, m1, s1, ms1, h2, m2, s2, ms2 = map(int, time_match.groups())
                    
                    start_seconds = h1 * 3600 + m1 * 60 + s1 + ms1 / 1000.0
                    end_seconds = h2 * 3600 + m2 * 60 + s2 + ms2 / 1000.0
                    
                    segments.append((start_seconds, end_seconds, text))
        
        return segments
    
    async def _align_timestamps(self, audio_path: str, json_result: Dict, source_language: str = "english") -> Dict:
        """Call Modal timestamp aligner (AudioToSRT) to correct segment timestamps.
        
        Args:
            audio_path: Path to the audio file
            json_result: Gemini translation result containing segments with original_text
            source_language: The language of the original audio/transcript (e.g., 'Telugu', 'Hindi')
                           This is needed for proper forced alignment of the original_text.
        """
        try:
            logger.info("Calling new AudioToSRT aligner to correct segment timings...")
            
            with open(audio_path, 'rb') as f:
                audio_bytes = f.read()
            
            # Extract transcript text segments from JSON result
            # Structure can be:
            #   - dict: {"translation_metadata": {...}, "segments": [...]}
            #   - list: [{"translation_metadata": {...}, "segments": [...]}] (wrapped response)
            if isinstance(json_result, dict):
                segments = json_result.get("segments", [])
            elif isinstance(json_result, list) and len(json_result) > 0:
                # List could be a wrapped response with nested segments
                first_item = json_result[0]
                if isinstance(first_item, dict) and "segments" in first_item:
                    # It's a wrapped response: [{"segments": [...]}]
                    segments = first_item.get("segments", [])
                else:
                    # It's already a list of segments
                    segments = json_result
            else:
                logger.warning("Invalid JSON structure for alignment")
                return json_result
                
            if not segments:
                logger.warning("No segments to align")
                return json_result
            
            logger.info(f"Extracted {len(segments)} segments for alignment")
            transcript_list = [seg.get("original_text", "") for seg in segments]
            
            # Call remote Modal function
            # The method signature is: generate_srt(audio_bytes, transcript, language)
            # Pass source_language since alignment is done on original_text (source language)
            logger.info(f"Calling Modal AudioToSRT with language: {source_language}")
            srt_output = await self.timestamp_aligner.generate_srt.remote.aio(
                audio_bytes=audio_bytes,
                transcript=transcript_list,
                language=source_language
            )
            
            logger.info(f"Received SRT output of length {len(srt_output)}")
            
            # Parse SRT to get exact timestamps
            aligned_segments_data = self._parse_srt(srt_output)
            
            # Check if we have matching segment counts
            if len(aligned_segments_data) != len(segments):
                logger.warning(
                    f"Alignment mismatch: Gemini={len(segments)} segments, SRT={len(aligned_segments_data)} segments. "
                    f"Using best effort mapping. Last words may be affected if SRT has fewer segments."
                )
            
            # Update timestamps in the original JSON
            # We assume the order is preserved as we passed the transcript array
            aligned_count = 0
            for i, seg in enumerate(segments):
                if i < len(aligned_segments_data):
                    start, end, text = aligned_segments_data[i]
                    
                    # Update times
                    seg["start_time"] = start
                    seg["end_time"] = end
                    seg["duration"] = end - start
                    aligned_count += 1
                else:
                    # Segment not aligned — keep Gemini timestamps but warn
                    logger.warning(
                        f"Segment {i} ('{seg.get('original_text', '')[:40]}...') not covered by aligner, "
                        f"keeping Gemini timestamps: {seg.get('start_time')}-{seg.get('end_time')}"
                    )
            
            logger.info(f"Timestamp alignment complete. Aligned {aligned_count}/{len(segments)} segments.")
            return json_result
            
        except Exception as e:
            logger.error(f"Timestamp alignment failed: {e}", exc_info=True)
            # Return original result if alignment fails (graceful degradation)
            logger.warning("Continuing with original timestamps from Gemini")
            return json_result
    
    def _separate_bgm(self, audio_path: str) -> Tuple[str, str]:
        """Separate BGM using Modal."""
        with open(audio_path, 'rb') as f:
            audio_bytes = f.read()
        
        bgm_bytes, vocals_bytes = self.bgm_separator_fn.remote(audio_bytes)
        
        bgm_path = audio_path.replace('.wav', '_bgm.wav')
        vocals_path = audio_path.replace('.wav', '_vocals.wav')
        
        with open(bgm_path, 'wb') as f:
            f.write(bgm_bytes)
        with open(vocals_path, 'wb') as f:
            f.write(vocals_bytes)
        
        return bgm_path, vocals_path
    
    def _process_tts_segments(self, json_data: Dict, vocals_path: str, job: JobStatus) -> List[Dict]:
        """Process TTS segments with optimized parallel processing (20 workers)."""
        # Handle both dict with "segments" key and direct list
        if isinstance(json_data, list):
            segments = json_data
        elif isinstance(json_data, dict):
            segments = json_data.get("segments", [])
        else:
            raise ValueError(f"Unexpected json_data type: {type(json_data)}")
        
        if not segments:
            raise ValueError("No segments found in translation output")
        
        # Initialize TTS if needed
        if not self.tts_instance:
            logger.info("Initializing IndicF5TTS Modal connection...")
            self.tts_class = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
            self.tts_instance = self.tts_class()
        
        total_segments = len(segments)
        logger.info(f"Processing {total_segments} segments with {settings.tts_max_workers} parallel workers")
        
        def process_single_segment(i, segment):
            """Process a single segment with error handling and retry logic."""
            try:
                # Parse segment data
                if isinstance(segment, dict):
                    # Check if segment is dubbable - skip paralinguistic elements
                    is_dubbable = segment.get("is_dubbable", True)
                    if not is_dubbable:
                        logger.info(f"Skipping non-dubbable segment {i+1}: {segment.get('paralinguistic_type', 'unknown')}")
                        return None
                    
                    start_time = segment.get("start_time")
                    end_time = segment.get("end_time")
                    original_text = segment.get("original_text", "")
                    chunk_id = segment.get("chunk_id", i)
                    
                    # Handle multiple possible translation field names
                    # Priority: translated_text > adjusted_translation > transliterated_text
                    translated_text = segment.get("translated_text")
                    if not translated_text:
                        translated_text = segment.get("adjusted_translation")
                    if not translated_text:
                        translated_text = segment.get("transliterated_text")
                    
                    if not translated_text:
                        logger.warning(f"No translation found for segment {i+1}, skipping")
                        return None
                else:
                    start_time = segment[1]
                    end_time = segment[2]
                    original_text = segment[3]
                    translated_text = segment[4]
                    chunk_id = i
                
                logger.info(f"Processing segment {i+1}/{total_segments}: {start_time:.2f}s - {end_time:.2f}s")
                
                # Extract reference audio segment
                ref_audio_bytes = self._extract_segment_bytes(vocals_path, start_time, end_time)
                
                # Check for cached preview
                translation_data = self.translations.get(job.job_id)
                previews = translation_data.get("previews", {}) if translation_data else {}
                cached_preview = previews.get(chunk_id)
                
                tts_bytes = None
                
                # Use cached preview if text matches exactly
                if cached_preview and cached_preview.get("text") == translated_text:
                    try:
                        preview_path = cached_preview.get("path")
                        if os.path.exists(preview_path):
                            logger.info(f"Using cached TTS preview for chunk {chunk_id}")
                            with open(preview_path, "rb") as f:
                                tts_bytes = f.read()
                    except Exception as e:
                        logger.warning(f"Failed to read cached preview: {e}")
                
                if not tts_bytes:
                    # Call Modal TTS at natural 1x speed (no double inference)
                    # Using synthesize_speech with dubbing-optimal parameters
                    tts_bytes = self.tts_instance.synthesize_speech.remote(
                        text=translated_text,
                        ref_audio_bytes=ref_audio_bytes,
                        ref_text=original_text,
                        cfg_strength=5.0,  # Strong emotion adherence
                        nfe_step=128,      # High quality
                        sway_sampling_coef=-1.0
                    )
                
                # Save TTS result
                tts_path = f"temp_tts_{chunk_id}.wav"
                with open(tts_path, 'wb') as f:
                    f.write(tts_bytes)
                
                # Get actual TTS duration
                tts_audio = AudioSegment.from_wav(tts_path)
                tts_duration = len(tts_audio) / 1000.0  # in seconds
                
                logger.info(f"Completed segment {i+1}/{total_segments} (source={end_time-start_time:.2f}s, tts={tts_duration:.2f}s)")
                
                return {
                    "start_time": start_time,
                    "end_time": end_time,
                    "tts_audio_path": tts_path,
                    "tts_duration": tts_duration,
                    "segment_id": chunk_id,
                    "index": i
                }
                
            except Exception as e:
                logger.error(f"Error processing segment {i+1}/{total_segments}: {e}", exc_info=True)
                # Return None for failed segments - can be retried or skipped
                return None
        
        # Process segments in parallel with optimized worker count
        results = []
        completed = 0
        
        with ThreadPoolExecutor(max_workers=settings.tts_max_workers) as executor:
            # Submit all segments for parallel processing
            future_to_segment = {
                executor.submit(process_single_segment, i, segment): (i, segment)
                for i, segment in enumerate(segments)
            }
            
            # Collect results as they complete
            for future in as_completed(future_to_segment):
                result = future.result()
                if result is not None:
                    results.append(result)
                    completed += 1
                    
                    # Update progress (60% to 80% range for TTS)
                    job.progress = 0.6 + 0.2 * (completed / total_segments)
                    job.message = f"✨ Breathing life into words ({completed}/{total_segments})"
                    
                    # Log batch completion
                    if completed % settings.tts_batch_size == 0:
                        logger.info(f"Batch completed: {completed}/{total_segments} segments processed")
                else:
                    logger.warning(f"Segment failed, continuing with remaining segments")
        
        # Sort results by original index to maintain order
        results.sort(key=lambda x: x["index"])
        
        logger.info(f"TTS processing completed: {len(results)}/{total_segments} segments successful")
        
        if len(results) < total_segments:
            logger.warning(f"Some segments failed: {total_segments - len(results)} segments missing")
        
        return results
    
    def _extract_segment_bytes(self, audio_path: str, start_time: float, end_time: float) -> bytes:
        """Extract audio segment as bytes with proper formatting."""
        audio = AudioSegment.from_wav(audio_path)
        
        # Convert times to milliseconds with proper rounding
        start_ms = max(0, int(start_time * 1000))
        end_ms = min(len(audio), int(end_time * 1000))
        
        # Extract segment
        segment = audio[start_ms:end_ms]
        
        # Ensure consistent format (44.1kHz, 16-bit, stereo)
        segment = segment.set_frame_rate(44100)
        segment = segment.set_sample_width(2)  # 16-bit
        if segment.channels == 1:
            segment = segment.set_channels(2)  # Convert to stereo
        
        # Apply fade in/out to prevent clicks (5ms each)
        fade_duration = min(5, len(segment) // 4)  # 5ms or 1/4 of segment length
        if len(segment) > fade_duration * 2:
            segment = segment.fade_in(fade_duration).fade_out(fade_duration)
        
        buffer = io.BytesIO()
        segment.export(buffer, format="wav", parameters=["-ar", "44100", "-ac", "2"])
        buffer.seek(0)
        return buffer.getvalue()
    
    def _assemble_with_bgm(self, bgm_path: str, tts_segments: List[Dict]) -> str:
        """Assemble audio with BGM with proper normalization to prevent distortion."""
        try:
            bgm_audio = AudioSegment.from_wav(bgm_path)
            sorted_segments = sorted(tts_segments, key=lambda x: x["start_time"])
            
            # Reduce BGM volume to make room for TTS (prevent clipping)
            bgm_audio = bgm_audio - 6  # Reduce by 6dB
            
            for segment in sorted_segments:
                start_time = segment["start_time"]
                tts_audio_path = segment["tts_audio_path"]
                tts_audio = AudioSegment.from_wav(tts_audio_path)
                start_ms = int(start_time * 1000)
                
                # Normalize TTS audio to prevent distortion
                # Match sample rate and channels
                if tts_audio.frame_rate != bgm_audio.frame_rate:
                    tts_audio = tts_audio.set_frame_rate(bgm_audio.frame_rate)
                if tts_audio.channels != bgm_audio.channels:
                    tts_audio = tts_audio.set_channels(bgm_audio.channels)
                
                # Apply slight gain reduction to TTS to prevent clipping
                tts_audio = tts_audio - 2  # Reduce by 2dB
                
                # Overlay TTS on BGM
                bgm_audio = bgm_audio.overlay(tts_audio, position=start_ms)
                
                # Clean up
                try:
                    os.remove(tts_audio_path)
                except:
                    pass
            
            # Normalize final audio to maximize volume without clipping
            # Calculate headroom and apply gain
            max_possible_amplitude = bgm_audio.max_possible_amplitude
            current_max = bgm_audio.max
            
            if current_max > 0:
                # Calculate how much we can safely boost
                headroom_db = 20 * np.log10(max_possible_amplitude / current_max)
                # Apply conservative gain (leave 1dB headroom for safety)
                safe_gain = min(headroom_db - 1, 3)  # Cap at 3dB boost
                if safe_gain > 0:
                    bgm_audio = bgm_audio + safe_gain
            
            final_audio_path = f"final_dubbed_audio_{int(time.time())}.wav"
            bgm_audio.export(final_audio_path, format="wav", parameters=["-ar", "44100"])
            
            logger.info(f"Audio assembled successfully: {final_audio_path}")
            return final_audio_path
        except Exception as e:
            logger.error(f"Audio assembly error: {e}", exc_info=True)
            raise
    
    def _assemble_without_bgm(self, audio_path: str, tts_segments: List[Dict]) -> str:
        """Assemble audio without BGM - uses same logic as with BGM."""
        # When no BGM separation, use the original audio as base
        return self._assemble_with_bgm(audio_path, tts_segments)
    
    def _assemble_hybrid(self, original_audio_path: str, bgm_path: str, tts_segments: List[Dict]) -> str:
        """
        Hybrid assembly for maximum realism:
        - Keep ORIGINAL audio for gaps between segments (preserves natural sounds/ambience)
        - Use TTS + BGM only for speech timestamp ranges
        
        Args:
            original_audio_path: Full original audio with all sounds
            bgm_path: BGM-only track (can be None if no separation done)
            tts_segments: List of {start_time, end_time, tts_audio_path}
        """
        try:
            original = AudioSegment.from_wav(original_audio_path)
            
            # If no BGM path, use silence as BGM (TTS only for speech parts)
            if bgm_path and os.path.exists(bgm_path):
                bgm = AudioSegment.from_wav(bgm_path)
                # DO NOT reduce BGM volume. Keep it consistent with original audio gaps.
                # bgm = bgm - 6 
            else:
                bgm = AudioSegment.silent(duration=len(original), frame_rate=original.frame_rate)
            
            # Match BGM length to original
            if len(bgm) < len(original):
                bgm = bgm + AudioSegment.silent(duration=len(original) - len(bgm))
            elif len(bgm) > len(original):
                bgm = bgm[:len(original)]
            
            sorted_segs = sorted(tts_segments, key=lambda x: x["start_time"])
            
            if not sorted_segs:
                logger.warning("No TTS segments to assemble")
                final_path = f"final_dubbed_audio_{int(time.time())}.wav"
                original.export(final_path, format="wav", parameters=["-ar", "44100"])
                return final_path
            
            final = AudioSegment.empty()
            current_pos_ms = 0
            crossfade_ms = 50  # 50ms smooth transition
            
            for seg in sorted_segs:
                start_ms = int(seg["start_time"] * 1000)
                end_ms = int(seg["end_time"] * 1000)
                tts_path = seg.get("tts_audio_path")
                
                if not tts_path or not os.path.exists(tts_path):
                    logger.warning(f"TTS audio not found: {tts_path}, skipping segment")
                    continue
                
                tts_audio = AudioSegment.from_wav(tts_path)
                
                # 1. Add ORIGINAL audio for gap before this segment
                # We prioritize keeping the original "air" and ambiance in gaps
                if start_ms > current_pos_ms:
                    gap_duration = start_ms - current_pos_ms
                    if gap_duration > 0:
                        # Use BGM for gap to prevent original vocal leak
                        gap = bgm[current_pos_ms:start_ms]
                        
                        # Apply crossfade if final is not empty
                        if len(final) > 0:
                            final = final.append(gap, crossfade=crossfade_ms)
                        else:
                            final += gap
                        
                        logger.debug(f"Added BGM gap (no original voice): {current_pos_ms}ms - {start_ms}ms")
                
                # 2. Add TTS + BGM for this segment
                segment_duration_ms = end_ms - start_ms
                bgm_slice = bgm[start_ms:end_ms]
                
                # Match TTS format to BGM
                if tts_audio.frame_rate != bgm_slice.frame_rate:
                    tts_audio = tts_audio.set_frame_rate(bgm_slice.frame_rate)
                if tts_audio.channels != bgm_slice.channels:
                    tts_audio = tts_audio.set_channels(bgm_slice.channels)
                
                # Adjust TTS volume logic
                # We want TTS to be clear but blend well. 
                # -2dB is usually safe, but let's make it 0dB relative to BGM for now if users find it quiet, 
                # or keep -2dB if it's too loud. Let's stick to -1dB as a balance.
                tts_audio = tts_audio - 1 
                
                # Trim or pad TTS to match segment duration
                if len(tts_audio) > len(bgm_slice):
                    tts_audio = tts_audio[:len(bgm_slice)]
                elif len(tts_audio) < len(bgm_slice):
                    tts_audio = tts_audio + AudioSegment.silent(
                        duration=len(bgm_slice) - len(tts_audio),
                        frame_rate=tts_audio.frame_rate
                    )
                
                # Mix TTS with BGM slice
                mixed = bgm_slice.overlay(tts_audio)
                
                # Append with crossfade
                if len(final) > 0:
                    final = final.append(mixed, crossfade=crossfade_ms)
                else:
                    final += mixed
                    
                logger.debug(f"Added TTS+BGM segment: {start_ms}ms - {end_ms}ms")
                
                current_pos_ms = end_ms
            
            # 3. Add remaining audio after last segment — use BGM (no voice) to prevent leak
            if current_pos_ms < len(original):
                remaining_duration = len(original) - current_pos_ms
                if bgm_path and os.path.exists(bgm_path):
                    remainder = bgm[current_pos_ms:] if current_pos_ms < len(bgm) else AudioSegment.silent(
                        duration=remaining_duration, frame_rate=original.frame_rate
                    )
                    if len(remainder) < remaining_duration:
                        remainder = remainder + AudioSegment.silent(
                            duration=remaining_duration - len(remainder),
                            frame_rate=original.frame_rate
                        )
                else:
                    remainder = AudioSegment.silent(duration=remaining_duration, frame_rate=original.frame_rate)
                
                if len(final) > 0:
                    final = final.append(remainder, crossfade=crossfade_ms)
                else:
                    final += remainder
                logger.debug(f"Added trailing BGM/silence from {current_pos_ms}ms (no original voice)")
            
            # Normalize with safety check
            if len(final) > 0 and final.max > 0:
                max_possible = final.max_possible_amplitude
                headroom_db = 20 * np.log10(max_possible / final.max)
                safe_gain = min(headroom_db - 1, 3)
                if safe_gain > 0:
                    final = final + safe_gain
            
            final_path = f"final_dubbed_audio_{int(time.time())}.wav"
            final.export(final_path, format="wav", parameters=["-ar", "44100"])
            
            logger.info(f"Hybrid audio assembled: {final_path} ({len(final)/1000:.2f}s)")
            return final_path
            
        except Exception as e:
            logger.error(f"Hybrid audio assembly error: {e}", exc_info=True)
            raise
    
    def _time_warp_video(self, video_path: str, tts_segments: List[Dict]) -> Tuple[str, List[Dict]]:
        """
        Time-warp video so each speech segment matches TTS duration.
        Non-speech gaps remain at original speed.
        
        Returns:
            Tuple of (warped_video_path, new_timeline) where new_timeline is 
            a list of dicts with new_start, new_end, tts_audio_path, tts_duration
        """
        sorted_segs = sorted(tts_segments, key=lambda x: x["start_time"])
        
        # Get original video duration
        probe = subprocess.run(
            ['ffprobe', '-v', 'quiet', '-show_entries', 'format=duration',
             '-of', 'default=noprint_wrappers=1:nokey=1', video_path],
            capture_output=True, text=True, check=True
        )
        video_duration = float(probe.stdout.strip())
        logger.info(f"Original video duration: {video_duration:.3f}s")
        
        # Build chunk list: alternating gaps and speech segments
        chunks = []
        current_time = 0.0
        
        for seg in sorted_segs:
            src_start = seg["start_time"]
            src_end = seg["end_time"]
            src_duration = src_end - src_start
            tts_duration = seg.get("tts_duration", src_duration)
            
            # Gap before this segment (keep at 1x)
            if src_start > current_time + 0.01:  # Small epsilon to avoid micro-gaps
                chunks.append({
                    "type": "gap",
                    "src_start": current_time,
                    "src_end": src_start,
                    "speed_factor": 1.0,
                    "output_duration": src_start - current_time
                })
            
            # Robustness: Ensure tts_duration is not zero or extremely small
            tts_duration = max(0.1, tts_duration)
            
            # Speech segment (adjust speed)
            if src_duration > 0:
                speed_factor = src_duration / tts_duration
                # Allow exact speed factor calculation for perfect sync
                # speed_factor = max(0.5, min(2.0, speed_factor))  <-- REMOVED CLAMPING
                output_duration = src_duration / speed_factor
            else:
                speed_factor = 1.0
                output_duration = src_duration
            
            chunks.append({
                "type": "speech",
                "src_start": src_start,
                "src_end": src_end,
                "speed_factor": speed_factor,
                "output_duration": output_duration,
                "tts_audio_path": seg.get("tts_audio_path"),
                "tts_duration": tts_duration,
                "original_seg": seg
            })
            
            current_time = src_end
        
        # Final gap after last segment
        if current_time < video_duration - 0.01:
            chunks.append({
                "type": "gap",
                "src_start": current_time,
                "src_end": video_duration,
                "speed_factor": 1.0,
                "output_duration": video_duration - current_time
            })
        
        # Log speed adjustments
        for c in chunks:
            if c["type"] == "speech":
                action = "Maintaining"
                if c["speed_factor"] > 1.05:
                    action = "Speeding UP (Video < TTS)"
                elif c["speed_factor"] < 0.95:
                    action = "Slowing DOWN (Video > TTS)"
                    
                logger.info(
                    f"Speech [{c['src_start']:.2f}-{c['src_end']:.2f}] "
                    f"Speed={c['speed_factor']:.2f}x ({action}) → Output={c['output_duration']:.2f}s"
                )
        
        # Extract and speed-adjust each chunk using ffmpeg
        chunk_files = []
        concat_list_path = f"concat_list_{int(time.time())}.txt"
        
        try:
            for idx, chunk in enumerate(chunks):
                chunk_path = f"chunk_{idx}_{int(time.time())}.mp4"
                src_start = chunk["src_start"]
                src_end = chunk["src_end"]
                src_dur = src_end - src_start
                
                if src_dur < 0.01:
                    continue
                
                if abs(chunk["speed_factor"] - 1.0) < 0.01:
                    # No speed change needed - just extract the segment
                    subprocess.run([
                        'ffmpeg', '-y',
                        '-ss', str(src_start),
                        '-t', str(src_dur),
                        '-i', video_path,
                        '-c:v', 'libx264', '-preset', 'fast',
                        '-an',  # No audio
                        chunk_path
                    ], check=True, capture_output=True)
                else:
                    # Apply speed adjustment via setpts filter
                    # setpts = PTS * (1/speed_factor) for video
                    pts_factor = 1.0 / chunk["speed_factor"]
                    subprocess.run([
                        'ffmpeg', '-y',
                        '-ss', str(src_start),
                        '-t', str(src_dur),
                        '-i', video_path,
                        '-filter:v', f'setpts={pts_factor:.4f}*PTS',
                        '-c:v', 'libx264', '-preset', 'fast',
                        '-an',  # No audio  
                        chunk_path
                    ], check=True, capture_output=True)
                
                if os.path.exists(chunk_path) and os.path.getsize(chunk_path) > 0:
                    chunk_files.append(chunk_path)
                else:
                    logger.warning(f"Chunk {idx} empty or missing, skipping")
            
            # Write concat list
            with open(concat_list_path, 'w') as f:
                for cf in chunk_files:
                    # Use absolute path for concat
                    abs_path = os.path.abspath(cf).replace('\\', '/')
                    f.write(f"file '{abs_path}'\n")
            
            # Concatenate all chunks
            warped_path = f"warped_video_{int(time.time())}.mp4"
            subprocess.run([
                'ffmpeg', '-y',
                '-f', 'concat', '-safe', '0',
                '-i', concat_list_path,
                '-c:v', 'libx264', '-preset', 'fast',
                '-an',
                warped_path
            ], check=True, capture_output=True)
            
            # Build new timeline mapping
            new_timeline = []
            new_current = 0.0
            
            for chunk in chunks:
                if chunk["type"] == "speech":
                    new_timeline.append({
                        "new_start": new_current,
                        "new_end": new_current + chunk["output_duration"],
                        "old_start": chunk["src_start"],
                        "old_end": chunk["src_end"],
                        "tts_audio_path": chunk.get("tts_audio_path"),
                        "tts_duration": chunk.get("tts_duration"),
                        "speed_factor": chunk["speed_factor"]
                    })
                new_current += chunk["output_duration"]
            
            new_total = sum(c["output_duration"] for c in chunks)
            logger.info(f"Time-warped video: {video_duration:.2f}s → {new_total:.2f}s ({warped_path})")
            
            return warped_path, new_timeline
            
        finally:
            # Clean up chunk files
            for cf in chunk_files:
                try:
                    os.remove(cf)
                except:
                    pass
            try:
                os.remove(concat_list_path)
            except:
                pass
    
    def _assemble_hybrid_timewarped(
        self, original_audio_path: str, bgm_path: str, 
        tts_segments: List[Dict], new_timeline: List[Dict]
    ) -> str:
        """
        Assemble audio against the time-warped video timeline.
        
        - Gaps between speech segments: use original audio (untouched)  
        - Speech segments: place TTS at full natural 1x duration + BGM overlay
        
        The new_timeline tells us where each speech segment lands in the warped video.
        """
        try:
            original = AudioSegment.from_wav(original_audio_path)
            
            # Load or create BGM
            if bgm_path and os.path.exists(bgm_path):
                bgm = AudioSegment.from_wav(bgm_path)
                bgm = bgm - 6  # Reduce by 6dB
            else:
                bgm = AudioSegment.silent(duration=len(original), frame_rate=original.frame_rate)
            
            # Sort timeline by new_start
            sorted_timeline = sorted(new_timeline, key=lambda x: x["new_start"])
            
            # Also sort original tts_segments for gap audio extraction
            sorted_orig_segs = sorted(tts_segments, key=lambda x: x["start_time"])
            
            final = AudioSegment.empty()
            current_new_pos_ms = 0
            current_orig_pos_ms = 0  # Tracks position in the ORIGINAL audio for gaps
            
            for i, entry in enumerate(sorted_timeline):
                new_start_ms = int(entry["new_start"] * 1000)
                new_end_ms = int(entry["new_end"] * 1000)
                old_start_ms = int(entry["old_start"] * 1000)
                old_end_ms = int(entry["old_end"] * 1000)
                tts_path = entry.get("tts_audio_path")
                
                # 1. Add ORIGINAL audio for gap before this segment
                if new_start_ms > current_new_pos_ms:
                    # Gap in new timeline corresponds to same gap in original
                    # Use BGM instead of original audio to prevent vocal leak
                    gap_duration_ms = new_start_ms - current_new_pos_ms
                    gap_original = bgm[current_orig_pos_ms:current_orig_pos_ms + gap_duration_ms]
                    
                    # Pad if gap_original is shorter
                    if len(gap_original) < gap_duration_ms:
                        gap_original = gap_original + AudioSegment.silent(
                            duration=gap_duration_ms - len(gap_original),
                            frame_rate=original.frame_rate
                        )
                    
                    final += gap_original
                    logger.debug(f"Added BGM gap (no original voice): {current_new_pos_ms}ms - {new_start_ms}ms")
                
                # 2. Add TTS audio at full natural duration for speech segment
                if tts_path and os.path.exists(tts_path):
                    tts_audio = AudioSegment.from_wav(tts_path)
                    
                    # Match format
                    if tts_audio.frame_rate != original.frame_rate:
                        tts_audio = tts_audio.set_frame_rate(original.frame_rate)
                    if tts_audio.channels != original.channels:
                        tts_audio = tts_audio.set_channels(original.channels)
                    
                    tts_audio = tts_audio - 2  # Reduce by 2dB
                    
                    segment_duration_ms = new_end_ms - new_start_ms
                    
                    # Get BGM slice from original position, time-stretch to match TTS duration
                    bgm_slice = bgm[old_start_ms:old_end_ms]
                    if len(bgm_slice) > 0 and segment_duration_ms > 0:
                        # Simple time-stretch: change frame rate to adjust duration
                        bgm_stretch_ratio = len(bgm_slice) / segment_duration_ms if segment_duration_ms > 0 else 1.0
                        if abs(bgm_stretch_ratio - 1.0) > 0.01:
                            new_frame_rate = int(bgm_slice.frame_rate * bgm_stretch_ratio)
                            new_frame_rate = max(8000, min(96000, new_frame_rate))
                            bgm_slice = bgm_slice._spawn(bgm_slice.raw_data, overrides={
                                "frame_rate": new_frame_rate
                            }).set_frame_rate(original.frame_rate)
                    
                    # Trim or pad TTS to match the segment slot
                    if len(tts_audio) > segment_duration_ms:
                        tts_audio = tts_audio[:segment_duration_ms]
                    elif len(tts_audio) < segment_duration_ms:
                        tts_audio = tts_audio + AudioSegment.silent(
                            duration=segment_duration_ms - len(tts_audio),
                            frame_rate=tts_audio.frame_rate
                        )
                    
                    # Match BGM slice length to TTS
                    if len(bgm_slice) > segment_duration_ms:
                        bgm_slice = bgm_slice[:segment_duration_ms]
                    elif len(bgm_slice) < segment_duration_ms:
                        bgm_slice = bgm_slice + AudioSegment.silent(
                            duration=segment_duration_ms - len(bgm_slice),
                            frame_rate=original.frame_rate
                        )
                    
                    # Mix TTS with BGM
                    mixed = bgm_slice.overlay(tts_audio)
                    final += mixed
                    logger.debug(f"Added TTS+BGM: {new_start_ms}ms - {new_end_ms}ms")
                
                current_new_pos_ms = new_end_ms
                current_orig_pos_ms = old_end_ms
                
                # Clean up TTS file
                try:
                    if tts_path:
                        os.remove(tts_path)
                except:
                    pass
            
            # 3. Add remaining audio after last segment — use BGM (no voice) to prevent original voice leak
            if current_orig_pos_ms < len(original):
                remaining_duration_ms = len(original) - current_orig_pos_ms
                if bgm_path and os.path.exists(bgm_path):
                    # Use BGM-only audio for the tail (no original voice)
                    bgm_tail = bgm[current_orig_pos_ms:] if current_orig_pos_ms < len(bgm) else AudioSegment.silent(
                        duration=remaining_duration_ms, frame_rate=original.frame_rate
                    )
                    if len(bgm_tail) < remaining_duration_ms:
                        bgm_tail = bgm_tail + AudioSegment.silent(
                            duration=remaining_duration_ms - len(bgm_tail),
                            frame_rate=original.frame_rate
                        )
                    final += bgm_tail
                else:
                    # No BGM separation — use silence instead of original voice
                    final += AudioSegment.silent(duration=remaining_duration_ms, frame_rate=original.frame_rate)
                logger.debug(f"Added trailing BGM/silence from {current_orig_pos_ms}ms (no original voice)")
            
            # Normalize
            if len(final) > 0 and final.max > 0:
                max_possible = final.max_possible_amplitude
                headroom_db = 20 * np.log10(max_possible / final.max)
                safe_gain = min(headroom_db - 1, 3)
                if safe_gain > 0:
                    final = final + safe_gain
            
            final_path = f"final_dubbed_audio_{int(time.time())}.wav"
            final.export(final_path, format="wav", parameters=["-ar", "44100"])
            
            logger.info(f"Time-warped audio assembled: {final_path} ({len(final)/1000:.2f}s)")
            return final_path
            
        except Exception as e:
            logger.error(f"Time-warped audio assembly error: {e}", exc_info=True)
            raise
    
    def _merge_audio_video(self, video_path: str, audio_path: str) -> str:
        """Merge audio with video using high-quality encoding."""
        output_path = video_path.replace('.mp4', f'_final_{int(time.time())}.mp4')
        
        # Use high-quality AAC encoding with proper bitrate
        # NOTE: Do NOT use -shortest flag — it truncates the video if audio is even
        # slightly shorter, which cuts off the last words of dubbed speech.
        subprocess.run([
            'ffmpeg', '-i', video_path, '-i', audio_path,
            '-c:v', 'copy',  # Copy video stream without re-encoding
            '-c:a', 'aac',   # AAC audio codec
            '-b:a', '192k',  # High-quality audio bitrate
            '-ar', '44100',  # Sample rate
            '-ac', '2',      # Stereo
            '-map', '0:v:0', '-map', '1:a:0',  # Map video from input 0, audio from input 1
            output_path, '-y'
        ], check=True, capture_output=True)
        
        logger.info(f"Video merged successfully: {output_path}")
        return output_path
    
    async def _apply_lip_sync(self, video_path: str, audio_path: str) -> str:
        """Apply AI lip-sync to the final dubbed video using Modal LatentSync."""
        logger.info(f"Starting lip-sync on video: {video_path}")
        
        # Initialize lipsync if needed
        if not self.lipsync_instance:
            logger.info("Initializing LatentSync Modal connection...")
            self.lipsync_class = modal.Cls.from_name("latentsync", "LatentSync")
            self.lipsync_instance = self.lipsync_class()
        
        # Read video and audio bytes
        with open(video_path, 'rb') as f:
            video_bytes = f.read()
        with open(audio_path, 'rb') as f:
            audio_bytes = f.read()
        
        logger.info(f"Calling LatentSync auto_lipsync (video={len(video_bytes)} bytes, audio={len(audio_bytes)} bytes)")
        
        # Call Modal LatentSync - auto_lipsync handles single/multi-speaker detection
        output_bytes = await self.lipsync_instance.auto_lipsync.remote.aio(
            video_bytes=video_bytes,
            audio_bytes=audio_bytes
        )
        
        # Save lip-synced video
        lipsync_path = video_path.replace('.mp4', '_lipsync.mp4')
        with open(lipsync_path, 'wb') as f:
            f.write(output_bytes)
        
        logger.info(f"Lip-sync completed: {lipsync_path} ({len(output_bytes)} bytes)")
        return lipsync_path
    
    def _cleanup_temp_files(self, files: List[str]):
        """Cleanup temporary files."""
        for file_path in files:
            try:
                if os.path.exists(file_path):
                    os.remove(file_path)
            except Exception as e:
                logger.warning(f"Failed to cleanup {file_path}: {e}")

    
    async def get_translation(self, job_id: str) -> Optional[Dict]:
        """Get translation for review (HITL mode)."""
        job = self.jobs.get(job_id)
        if not job or not job.translation_ready:
            return None
        
        translation_data = self.translations.get(job_id)
        if not translation_data:
            return None
        
        return {
            "job_id": job_id,
            "segments": translation_data["segments"],
            "metadata": translation_data["metadata"]
        }
    
    async def update_translation(self, job_id: str, segments: list) -> bool:
        """Update translation segments (HITL mode)."""
        job = self.jobs.get(job_id)
        if not job or job.status != "awaiting_review":
            return False
        
        # Update stored translation
        if job_id in self.translations:
            self.translations[job_id]["segments"] = [
                {
                    "chunk_id": seg.chunk_id,
                    "start_time": seg.start_time,
                    "end_time": seg.end_time,
                    "original_text": seg.original_text,
                    "translated_text": seg.translated_text,
                    "speaker_id": seg.speaker_id
                }
                for seg in segments
            ]
            
            # Update job metadata
            job.metadata["json_result"] = {"segments": self.translations[job_id]["segments"]}
            self._update_job(job_id, status="reviewed", message="Translation reviewed, ready to continue")
            
            logger.info(f"Translation updated for job {job_id}")
            return True
        
        return False
    
    async def continue_processing(self, job_id: str):
        """Continue processing after translation review (HITL mode)."""
        job = self.jobs.get(job_id)
        if not job or job.status != "reviewed":
            logger.error(f"Cannot continue job {job_id}: invalid status")
            return
        
        try:
            self._update_job(job_id, status="processing", message="Continuing processing...", progress=0.6)
            
            metadata = job.metadata
            json_result = metadata["json_result"]
            vocals_path = metadata["vocals_path"]
            bgm_path = metadata.get("bgm_path")
            audio_path = metadata["audio_path"]
            video_path = metadata["video_path"]
            preserve_bgm = metadata["preserve_bgm"]
            
            # Process TTS segments
            self._update_job(job_id, message="Generating dubbed audio...")
            tts_segments = self._process_tts_segments(
                json_result, vocals_path, job
            )
            
            self._update_job(job_id, progress=0.8)
            
            # Assemble audio with time-warped approach
            self._update_job(job_id, message="Time-warping video to match speech...")
            warped_video, new_timeline = self._time_warp_video(video_path, tts_segments)
            
            self._update_job(job_id, message="Assembling final audio (time-warped)...", progress=0.85)
            final_audio_path = self._assemble_hybrid_timewarped(audio_path, bgm_path, tts_segments, new_timeline)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge warped video with assembled audio
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(warped_video, final_audio_path)
            
            # Apply lip-sync if enabled
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            if enable_lip_sync:
                self._update_job(job_id, message="Applying AI lip-sync...", progress=0.95)
                try:
                    final_video_path = await self._apply_lip_sync(final_video_path, final_audio_path)
                except Exception as e:
                    error_msg = str(e)
                    if "Multi-speaker" in error_msg:
                        logger.warning(f"Lip-sync skipped due to multi-speaker detection: {e}")
                        job.metadata["lip_sync_skipped"] = "multi_speaker"
                        job.metadata["lip_sync_error"] = error_msg
                    else:
                        logger.warning(f"Lip-sync failed, continuing without: {e}")
                        job.metadata["lip_sync_skipped"] = "error"
                        job.metadata["lip_sync_error"] = error_msg
            
            # Move to outputs
            output_video = Path(settings.output_dir) / f"{job_id}_final.mp4"
            output_audio = Path(settings.output_dir) / f"{job_id}_audio.wav"
            
            os.rename(final_video_path, output_video)
            os.rename(final_audio_path, output_audio)
            
            # Update job
            job.status = "completed"
            job.progress = 1.0
            job.message = "Processing completed successfully"
            job.video_url = f"/outputs/{output_video.name}"
            job.audio_url = f"/outputs/{output_audio.name}"
            job.completed_at = datetime.now()
            job.metadata["segments_count"] = len(json_result.get("segments", []))
            self._save_job(job_id)
            
            # Cleanup
            self._cleanup_temp_files([video_path, audio_path])
            if preserve_bgm and bgm_path:
                self._cleanup_temp_files([bgm_path, vocals_path])
            
            # Remove translation data
            if job_id in self.translations:
                del self.translations[job_id]
            
            logger.info(f"Job {job_id} completed successfully after review")
            
        except Exception as e:
            logger.error(f"Job {job_id} failed during continuation: {e}", exc_info=True)
            self._update_job(job_id, 
                status="failed",
                message="Processing failed",
                error=f"{type(e).__name__}: {str(e)}",
                completed_at=datetime.now()
            )
    async def preview_tts(self, job_id: str, chunk_id: int, text: str, speaker_id: str = "spk_0", force_regenerate: bool = False) -> bytes:
        """Generate TTS preview for a single chunk (HITL mode)."""
        job = self.jobs.get(job_id)
        if not job:
            raise ValueError(f"Job {job_id} not found")
        
        # Get job metadata
        metadata = job.metadata
        if not metadata:
            raise ValueError("Job metadata not found")

        vocals_path = metadata.get("vocals_path")
        if not vocals_path or not os.path.exists(vocals_path):
            raise ValueError("Source audio (vocals) not found")
            
        # Get segment details from stored translation
        translation_data = self.translations.get(job_id)
        if not translation_data:
            raise ValueError("Translation data not found")
            
        # Find the segment
        segment = next((s for s in translation_data["segments"] if s.get("chunk_id") == chunk_id), None)
        if not segment:
            raise ValueError(f"Segment {chunk_id} not found")
            
        # Check cache explicitly
        if not force_regenerate:
            previews = translation_data.get("previews", {})
            cached = previews.get(chunk_id)
            if cached and cached.get("text") == text:
                preview_path = cached.get("path")
                if os.path.exists(preview_path):
                    logger.info(f"Using cached preview for job {job_id} chunk {chunk_id}")
                    try:
                        with open(preview_path, "rb") as f:
                            return f.read()
                    except Exception as e:
                        logger.warning(f"Failed to read cached preview: {e}")
            
        original_text = segment.get("original_text", "")
        start_time = segment.get("start_time")
        end_time = segment.get("end_time")
        
        if not self.tts_instance:
            logger.info("Initializing TTS Modal connection for preview...")
            self.tts_class = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
            self.tts_instance = self.tts_class()

        # Extract reference audio for this segment
        ref_audio_bytes = self._extract_segment_bytes(vocals_path, start_time, end_time)
        
        logger.info(f"Generating preview TTS for job {job_id}, chunk {chunk_id} (force={force_regenerate})")
        
        # Call TTS - ASYNC FIX
        # Using the same high-quality settings as the main pipeline
        tts_bytes = await self.tts_instance.synthesize_speech.remote.aio(
            text=text,
            ref_audio_bytes=ref_audio_bytes,
            ref_text=original_text,
            cfg_strength=5.0,
            nfe_step=128,
            sway_sampling_coef=-1.0
        )
        
        # Cache the preview for later use in the pipeline
        try:
            # ensure previews dict exists
            if "previews" not in translation_data:
                translation_data["previews"] = {}
            
            # Save to temporary file
            preview_filename = f"{job_id}_preview_{chunk_id}_{int(time.time())}.wav"
            preview_path = os.path.join(tempfile.gettempdir(), preview_filename)
            
            with open(preview_path, "wb") as f:
                f.write(tts_bytes)
                
            # Store metadata
            translation_data["previews"][chunk_id] = {
                "text": text,
                "path": preview_path,
                "timestamp": time.time()
            }
            logger.info(f"Cached preview for chunk {chunk_id} at {preview_path}")
            
        except Exception as e:
            logger.warning(f"Failed to cache preview for chunk {chunk_id}: {e}")
        
        return tts_bytes
