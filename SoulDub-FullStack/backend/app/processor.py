""""Core dubbing processor."""
import os
import json
import time
import tempfile
import uuid
import subprocess
import io
import logging
import shutil
import tempfile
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
import requests
from fastapi import UploadFile

from app.config import settings
from app.models import JobStatus
from app.system_prompt import GEMINI_SYSTEM_PROMPT, GEMINI_REFINEMENT_PROMPT
from app.services.firebase import get_storage_bucket, get_firestore_client
from firebase_admin import firestore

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
        
        # Initialize Vertex AI (using project_id from settings/env if available, else hardcoded fallback)
        # Using the hardcoded one from the user's snippet for safety: "bubbly-lore-480912-s0"
        vertexai.init(project="bubbly-lore-480912-s0", location="us-central1")
        
        self.state_dir = Path(settings.upload_dir) / "job_state"
        self.state_dir.mkdir(parents=True, exist_ok=True)
        
        # Load existing jobs from disk
        self._load_jobs()
    
    def _filter_non_speech_segments(self, json_result: Dict) -> Dict:
        """Remove paralinguistic/non-speech segments that would crash the MMS aligner.
        
        MMS only handles real spoken language. Segments with laughter markers,
        standalone fillers, sound effects, or empty text will cause alignment failure.
        The pipeline automatically preserves original audio for gaps between segments,
        so removing these is safe and correct.
        """
        import re
        
        # Patterns that indicate non-speech content
        NON_SPEECH_PATTERNS = [
            r'^\s*\[.*\]\s*$',           # [laughter], [music], [applause], etc.
            r'^\s*\(.*\)\s*$',           # (laughs), (sighs), (coughs), etc.
            r'^\s*<.*>\s*$',             # <laughter>, <music>, etc.
            r'^\s*[\*].*[\*]\s*$',       # *laughs*, *sighs*, etc.
            r'^\s*(um|uh|hmm|hm|mm|ah|oh|mhm|hmm+|uh+|um+|ah+)\s*$',  # English standalone fillers
            r'^\s*ha+(ha)*\s*$',         # hahaha (laughter)
        ]
        
        # Indic script standalone filler patterns — comprehensive across all 11 scripts
        INDIC_FILLERS = {
            # Hindi/Marathi (Devanagari)
            "अम", "आह", "ओह", "उम", "हम्म", "हम", "हाँ", "ना", "हं", "अ", "ओ", "ऊँ", "हूँ",
            "हम्म्म", "आहा", "अरे", "हाहा", "हाहाहा",
            # Telugu
            "హ్మ్మ్", "అమ్", "ఆహ్", "ఓహ్", "ఉమ్", "హా", "హహహ", "హాహా", "హాహాహా", "హమ్",
            # Tamil
            "ஹ்ம்ம்", "அம்", "ஆஹ்", "ஓஹ்", "ஹஹஹ", "ஹாஹா", "ஹாஹாஹா", "ஹம்",
            # Kannada
            "ಹ್ಮ್ಮ್", "ಅಮ್", "ಆಹ್", "ಓಹ್", "ಹಹಹ", "ಹಾಹಾ", "ಹಾಹಾಹಾ", "ಹಮ್",
            # Malayalam
            "ഹ്മ്മ്", "അം", "ആഹ്", "ഓഹ്", "ഹഹഹ", "ഹാഹാ", "ഹാഹാഹാ", "ഹമ്",
            # Bengali/Assamese
            "হম্ম", "আম", "আহ", "ওহ", "হাহাহা", "হাহা", "হম",
            # Gujarati
            "હમ્મ", "અમ", "આહ", "ઓહ", "હાહાહા", "હાહા", "હમ",
            # Punjabi (Gurmukhi)
            "ਹਮਮ", "ਅਮ", "ਆਹ", "ਓਹ", "ਹਾਹਾਹਾ", "ਹਾਹਾ", "ਹਮ",
            # Odia
            "ହମ୍ମ", "ଅମ", "ଆହ", "ଓହ", "ହାହାହା", "ହାହା", "ହମ",
        }
        
        compiled_patterns = [re.compile(p, re.IGNORECASE) for p in NON_SPEECH_PATTERNS]
        
        def is_non_speech(text: str) -> bool:
            """Check if text is non-speech content."""
            if not text or not text.strip():
                return True
            stripped = text.strip()
            # Check against regex patterns
            for pattern in compiled_patterns:
                if pattern.match(stripped):
                    return True
            # Check against Indic filler set (exact match after stripping punctuation)
            clean = stripped.rstrip('।,.!?…।')
            if clean in INDIC_FILLERS:
                return True
            # Very short text (1-2 chars) that's not a meaningful Indic word
            if len(stripped) <= 2:
                return True
            # Single word check — if it's a single "word" under 5 chars, likely a filler
            words = stripped.split()
            if len(words) == 1 and len(stripped) <= 4:
                # Single very short word — probably a filler
                return True
            return False
        
        if isinstance(json_result, dict):
            segments = json_result.get("segments", [])
        elif isinstance(json_result, list):
            segments = json_result
        else:
            return json_result
        
        original_count = len(segments)
        filtered = []
        removed_texts = []
        
        for seg in segments:
            if isinstance(seg, dict):
                original_text = seg.get("original_text", "")
                translated_text = seg.get("translated_text", "")
                
                # Remove if both texts are non-speech, or if translated_text is non-speech
                if is_non_speech(translated_text) and is_non_speech(original_text):
                    removed_texts.append(f"[{original_text}] → [{translated_text}]")
                    continue
                elif is_non_speech(translated_text):
                    removed_texts.append(f"translated non-speech: [{translated_text}]")
                    continue
                    
                filtered.append(seg)
            else:
                filtered.append(seg)
        
        # Re-index chunk_ids
        for i, seg in enumerate(filtered):
            if isinstance(seg, dict):
                seg["chunk_id"] = i
        
        removed_count = original_count - len(filtered)
        if removed_count > 0:
            logger.info(f"Filtered {removed_count} non-speech segments: {removed_texts}")
        
        if isinstance(json_result, dict):
            json_result["segments"] = filtered
        elif isinstance(json_result, list):
            json_result = filtered
        
        logger.info(f"Segment filter: {original_count} → {len(filtered)} segments ({removed_count} non-speech removed)")
        return json_result
    
    def _refine_with_gemini(self, json_result: Dict, target_language: str, dialect: str) -> Dict:
        """Step 2: Text-only Gemini call to clean and refine segments.
        
        This is the second pass that:
        1. Removes paralinguistic/non-speech segments Gemini may have generated
        2. Enforces transcreation for duration matching
        3. Validates script compliance (zero English/Latin characters)
        4. Absorbs standalone fillers into adjacent speech
        
        Uses gemini-2.5-pro for maximum quality.
        Falls back to original JSON on failure.
        """
        max_retries = 2
        retry_delay = 3
        
        for attempt in range(max_retries):
            try:
                # Serialize the JSON to send to Gemini
                json_text = json.dumps(json_result, ensure_ascii=False, indent=2)
                
                logger.info(f"Step 2 refinement: sending {len(json_text)} chars to Gemini (attempt {attempt + 1})")
                
                model = GenerativeModel(
                    "gemini-2.5-pro",
                    system_instruction=[GEMINI_REFINEMENT_PROMPT]
                )
                
                prompt = f"""Clean and refine this dubbing pipeline JSON output.
Target Language: {target_language}
Dialect/Style: {dialect}

Key tasks:
1. DELETE any segment that is a standalone filler, hesitation, laughter, or non-speech sound
2. ABSORB fillers at the start/end of speech segments into the sentence naturally
3. VERIFY transcreation — each translated_text should roughly match source duration (start_time to end_time)
4. VERIFY zero English/Latin characters in translated_text and original_text
5. Re-index chunk_id values sequentially after any deletions

Here is the JSON to clean:

{json_text}"""

                response = model.generate_content(
                    [prompt],
                    generation_config={"response_mime_type": "application/json"}
                )
                
                text = response.text.strip()
                if text.startswith("```json"):
                    text = text[7:]
                if text.endswith("```"):
                    text = text[:-3]
                text = text.strip()
                
                refined = json.loads(text)
                
                # Unwrap list if needed
                if isinstance(refined, list) and len(refined) == 1 and isinstance(refined[0], dict):
                    refined = refined[0]
                
                # Validate we got segments back
                if isinstance(refined, dict) and "segments" in refined:
                    original_seg_count = len(json_result.get("segments", [])) if isinstance(json_result, dict) else len(json_result)
                    refined_seg_count = len(refined.get("segments", []))
                    logger.info(f"Step 2 refinement complete: {original_seg_count} → {refined_seg_count} segments")
                    return refined
                elif isinstance(refined, list):
                    logger.info(f"Step 2 refinement returned list of {len(refined)} segments")
                    if isinstance(json_result, dict):
                        json_result["segments"] = refined
                        return json_result
                    return refined
                else:
                    logger.warning(f"Step 2 refinement returned unexpected structure: {type(refined)}")
                    return json_result
                    
            except Exception as e:
                if attempt < max_retries - 1:
                    logger.warning(f"Step 2 refinement failed (attempt {attempt + 1}), retrying: {e}")
                    time.sleep(retry_delay)
                    retry_delay *= 2
                else:
                    logger.error(f"Step 2 refinement failed after {max_retries} attempts: {e}", exc_info=True)
                    logger.warning("Continuing with un-refined JSON (Step 1 output + filter only)")
                    return json_result
        
        return json_result
    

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
                    json.dump(self.translations[job_id], f, default=str)
                    
            logger.debug(f"Saved job state for {job_id}")
            
            # -------------------------------------------------
            # Sync status to Firestore (for Frontend updates)
            # -------------------------------------------------
            try:
                # We only need to sync key fields for the UI
                from app.services.firebase import get_firestore_client
                db = get_firestore_client()
                project_ref = db.collection("projects").document(job_id)
                
                # Prepare update payload
                update_data = {
                    "status": job.status,
                    "progress": job.progress,
                    "message": job.message,
                    "updated_at": firestore.SERVER_TIMESTAMP
                }
                
                if job.video_url: update_data["target_file_url"] = job.video_url
                if job.audio_url: update_data["results.dubbed_audio_url"] = job.audio_url
                if job.error: update_data["error"] = job.error
                if job.completed_at: 
                    # Convert to standard datetime or server entry
                    update_data["completed_at"] = job.completed_at
                
                # Optional: Sync metadata if useful
                if job.hitl_mode: update_data["hitl_mode"] = True
                if job.metadata.get("user_plan"): update_data["user_plan"] = job.metadata.get("user_plan")
                
                # Use set(merge=True) which is more robust than update()
                # It creates the document if missing and merges fields
                project_ref.set(update_data, merge=True)
                logger.info(f"Successfully synced job {job_id} status to Firestore: {job.status}")
                
            except Exception as e:
                # Log but don't crash
                 logger.warning(f"Firestore sync failed for {job_id}: {e}")
                
        except Exception as e:
            logger.error(f"Failed to save job {job_id}: {e}")
    
    def _update_job(self, job_id: str, **kwargs):
        """Update job fields and save to disk."""
        job = self.jobs.get(job_id)
        if job:
            for key, value in kwargs.items():
                setattr(job, key, value)
            self._save_job(job_id)
    
    def _load_jobs(self):
        """Load all jobs from disk."""
        try:
            for state_file in self.state_dir.glob("*.json"):
                if "_translation" in state_file.name:
                    continue
                    
                job_id = state_file.stem
                try:
                    with open(state_file, 'r') as f:
                        content = f.read()
                        if not content.strip():
                            logger.warning(f"Skipping empty state file: {state_file}")
                            continue
                        job_data = json.loads(content)
                        self.jobs[job_id] = JobStatus(**job_data)
                    logger.info(f"Loaded job {job_id} from disk")
                except json.JSONDecodeError as e:
                    logger.error(f"Failed to decode job state {state_file}: {e}")
                    # Optional: Backup/Delete corrupted file
                    # state_file.rename(state_file.with_suffix(".json.corrupt"))
                except Exception as e:
                    logger.error(f"Failed to load job {state_file}: {e}")
                
                # Load translation if exists
                trans_file = self.state_dir / f"{job_id}_translation.json"
                if trans_file.exists():
                    try:
                        with open(trans_file, 'r') as f:
                            self.translations[job_id] = json.load(f)
                    except Exception as e:
                        logger.error(f"Failed to load translation {trans_file}: {e}")
                        
        except Exception as e:
            logger.error(f"Failed to load jobs directory: {e}")
        
    async def get_translation(self, job_id: str) -> Optional[Dict]:
        """Get translation for review."""
        data = self.translations.get(job_id)
        if data:
            data["job_id"] = job_id
        return data

    async def update_translation(self, job_id: str, segments: List[Dict]) -> bool:
        """Update translation segments."""
        if job_id not in self.translations:
            return False
            
        # Update segments in memory
        self.translations[job_id]["segments"] = segments
        
        # Save to disk
        self._save_job(job_id)
        
        return True

    async def continue_processing(self, job_id: str):
        """Continue processing after human review."""
        job = self.jobs.get(job_id)
        if not job:
            return

        try:
            logger.info(f"Resuming processing for job {job_id}")
            self._update_job(job_id, status="processing", message="Resuming after review...", progress=0.55)
            
            # Get updated segments
            translation_data = self.translations.get(job_id)
            if not translation_data:
                raise Exception("Translation data lost")
                
            # Convert back to full format if needed, or just use as is for TTS
            # The TTS processor expects the full JSON structure
            # We need to merge the updated text back into the original JSON result if possible
            # OR update _process_tts_segments to handle this format
            
            # For now, let's assume we can reconstruct enough of the state
            # logic to proceed to TTS would go here
            # ...
            
            # This is a critical path. If we just added this method to fix the AttributeError,
            # we must ensure the logic flows.
            # We should update metadata["json_result"] with new segments
            json_result = job.metadata.get("json_result", {})
            
            # Update segments in json_result with reviewed data
            reviewed_segments = translation_data.get("segments", [])
            
            if isinstance(json_result, dict):
                # Update individual segments while preserving structure
                original_segments = json_result.get("segments", [])
                
                # create a map of reviewed segments by chunk_id
                reviewed_map = {s.get("chunk_id"): s for s in reviewed_segments}
                
                updated_segments = []
                for orig_seg in original_segments:
                    chunk_id = orig_seg.get("chunk_id")
                    if chunk_id in reviewed_map:
                        # Merge reviewed data (text, timing) into original segment
                        rev_seg = reviewed_map[chunk_id]
                        orig_seg.update(rev_seg)
                    updated_segments.append(orig_seg)
                
                json_result["segments"] = updated_segments
                
            elif isinstance(json_result, list):
                 # If root is list, it's just segments
                 # We can replace directly if structure matches, or merge
                 # For safety, let's map by index/id if possible, or just use reviewed list
                 # assuming it's the full list
                 json_result = reviewed_segments
            
            # Update job metadata with the fused result
            job.metadata["json_result"] = json_result
            self._save_job(job_id)

            # Step 2: Refine with Gemini (remove paralinguistics, enforce transcreation)
            target_language = job.metadata.get("target_language", "Hindi")
            dialect = job.metadata.get("dialect", "natural")
            json_result = self._refine_with_gemini(json_result, target_language, dialect)
            
            # Final safety filter: catches anything Step 2 might have missed
            json_result = self._filter_non_speech_segments(json_result)
            job.metadata["json_result"] = json_result

            logger.info(f"Merged {len(reviewed_segments)} reviewed segments for processing")
            
            # Re-trigger the TTS phase
            # Retrieve paths from metadata
            vocals_path = job.metadata.get("vocals_path")
            bgm_path = job.metadata.get("bgm_path")
            audio_path = job.metadata.get("audio_path")
            preserve_bgm = job.metadata.get("preserve_bgm", True)
            
            # Re-download video to ensure we have a valid path (temp files might be cleaned or lost)
            # We need video_path for speed adjustment and lip-sync
            self._update_job(job_id, message="Verifying media files...")
            
            # Prefer source_video_url (cloud) > video_path (metadata source) > video_url (output?)
            source_video_path = job.metadata.get("source_video_url") or job.metadata.get("video_path") or job.video_url
            
            if not source_video_path:
                 logger.error("No video path found in job metadata or status")
                 self._update_job(job_id, status="failed", error="Source video path lost")
                 return

            video_path = self._download_file(source_video_path)
            
            # Check if critical files exist
            if not vocals_path or not os.path.exists(vocals_path):
                # Fallback: re-separate? Or just fail?
                # For now, let's try to re-use the audio_path if vocals missing? 
                # Or just assume extraction logic from process_job needs to run if missing.
                # Given we are "resuming", we assume they exist. If not, we might need full restart.
                # But let's check if we can regenerate from video_path easily?
                if not audio_path or not os.path.exists(audio_path):
                    audio_path = self._extract_audio(video_path)
                
                # If we have audio but no vocals, we need to separate
                if not vocals_path or not os.path.exists(vocals_path):
                     logger.info("Vocals file missing, re-separating...")
                     bgm_path, vocals_path = self._separate_bgm(audio_path)
            
            # Continue with automated processing
            # Process TTS segments
            self._update_job(job_id, message="Generating dubbed audio (HITL)...", progress=0.6)
            
            # Use json_result which now contains the MERGED/REVIEWED segments
            tts_segments = self._process_tts_segments(
                json_result, vocals_path, job
            )
            
            self._update_job(job_id, progress=0.8)
            
            # Build timeline with per-chunk speed adjustments
            self._update_job(job_id, message="Computing speed adjustments...")
            all_segments = json_result.get("segments", []) if isinstance(json_result, dict) else json_result
            video_duration = self._get_media_duration(video_path)
            timeline = self._build_timeline(all_segments, tts_segments, video_duration)
            
            # Create speed-adjusted video
            self._update_job(job_id, message="Adjusting video playback speeds...", progress=0.85)
            adjusted_video_path = self._create_speed_adjusted_video(video_path, timeline)
            
            # Assemble smart audio
            self._update_job(job_id, message="Assembling audio tracks...")
            final_audio_path = self._assemble_smart_audio(audio_path, bgm_path, timeline, preserve_bgm)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge adjusted video with smart audio
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(adjusted_video_path, final_audio_path)
            
            # Apply lip-sync if enabled
            enable_lip_sync = job.metadata.get("enable_lip_sync", False)
            pre_analysis = job.metadata.get("pre_analysis")
            
            if enable_lip_sync:
                self._update_job(job_id, message="Applying AI lip-sync...", progress=0.95)
                try:
                    final_video_path = self._apply_lip_sync(
                        final_video_path, final_audio_path,
                        pre_analysis=pre_analysis, timeline=timeline
                    )
                except Exception as e:
                    error_msg = str(e)
                    if "Multi-speaker" in error_msg:
                        logger.warning(f"Lip-sync skipped due to multi-speaker detection: {e}")
                        job.metadata["lip_sync_skipped"] = "multi_speaker"
                        job.metadata["lip_sync_error"] = error_msg
                    else:
                        logger.warning(f"Lip-sync failed, continuing without: {e}")
                        job.metadata["lip_sync_error"] = error_msg
            
            # Apply Watermark for Free Plan (HITL Flow)
            user_plan = job.metadata.get("user_plan", "Free")
            logger.info(f"Checking for watermark application (HITL Resume). User Plan: {user_plan}")
            
            if user_plan == "Free":
                self._update_job(job_id, message="Applying watermarks (Free Plan)...")
                logger.info(f"Applying watermark to {final_video_path}")
                final_video_path = self._apply_watermark(final_video_path)
            else:
                logger.info("Skipping watermark (Paid Plan)")
            
            # Upload to GCS/Firebase
            # Define storage paths
            video_blob_name = f"outputs/{job_id}/{job_id}_final.mp4"
            audio_blob_name = f"outputs/{job_id}/{job_id}_audio.wav"
            
            logger.info(f"Uploading results for job {job_id}...")
            video_url = self._upload_file(final_video_path, video_blob_name)
            audio_url = self._upload_file(final_audio_path, audio_blob_name)
            
            # Update job
            job.status = "completed"
            job.progress = 1.0
            job.message = "Processing completed successfully"
            job.video_url = video_url
            job.audio_url = audio_url
            job.completed_at = datetime.now()
            job.metadata["segments_count"] = len(all_segments)
            
            self._save_job(job_id)
            
            # --- FAILSAFE SYNC ---
            # Explicitly sync to Firestore here to ensure frontend updates
            try:
                from app.services.firebase import get_firestore_client
                from firebase_admin import firestore
                db = get_firestore_client()
                db.collection("projects").document(job_id).set({
                    "status": "completed",
                    "progress": 1.0,
                    "target_file_url": video_url,
                    "results.dubbed_audio_url": audio_url,
                    "completed_at": firestore.SERVER_TIMESTAMP,
                    "message": "Processing completed successfully"
                }, merge=True)
                logger.info(f"Failsafe sync for job {job_id} completed")
            except Exception as e:
                logger.error(f"Failsafe sync failed: {e}")
            # ---------------------
            
            # --- CREDIT DEDUCTION (HITL) ---
            metadata = job.metadata
            if metadata.get("user_id"):
                try:
                    cost_factor = metadata.get("cost_factor", 4 if metadata.get("enable_lip_sync") else 1)
                    processed_duration = self._get_media_duration(final_video_path)
                    cost = round(processed_duration * cost_factor, 1)
                    
                    # Safety: cap at available credits
                    user_ref = db.collection("users").document(metadata["user_id"])
                    user_snap = user_ref.get()
                    if user_snap.exists:
                        current_credits = user_snap.to_dict().get("credits", 0)
                        cost = min(cost, current_credits)
                    
                    update_data = {
                        "projects_completed": firestore.Increment(1),
                        "total_seconds_dubbed": firestore.Increment(round(processed_duration, 1)),
                    }
                    if cost > 0:
                        update_data["credits"] = firestore.Increment(-cost)
                    user_ref.update(update_data)
                    
                    logger.info(f"HITL: Deducted {cost} credits for user {metadata['user_id']} ({processed_duration:.1f}s × {cost_factor}cr/s)")
                    job.metadata["cost"] = cost
                    job.metadata["processed_duration"] = processed_duration
                except Exception as e:
                    logger.error(f"Failed to deduct credits (HITL): {e}")
            # -------------------------------
            
            # Cleanup
            cleanup_files = [video_path, audio_path, adjusted_video_path, bgm_path, vocals_path, final_video_path, final_audio_path]
            self._cleanup_temp_files(cleanup_files)
            
            logger.info(f"Resume job {job_id} completed successfully")

        except Exception as e:
            logger.error(f"Failed to resume job {job_id}: {e}")
            self._update_job(job_id, status="failed", error=str(e))

    async def preview_tts(
        self, 
        job_id: str, 
        chunk_id: int, 
        text: str, 
        speaker_id: str, 
        force_regenerate: bool
    ) -> bytes:
        """Generate TTS preview for a specific segment."""
        job = self.jobs.get(job_id)
        if not job:
            raise ValueError("Job not found")

        # Initialize Modal TTS if needed
        if not self.tts_instance:
             logger.info("Initializing TTS for preview...")
             try:
                 self.tts_class = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
                 self.tts_instance = self.tts_class()
             except Exception as e:
                 logger.error(f"Failed to initialize TTS: {e}")
                 raise ValueError("TTS service unavailable")

        # Get segment details from HITL translation data
        translation_data = self.translations.get(job_id)
        if not translation_data:
             # Fallback to metadata if not in memory (e.g. strict simulated job without HITL?)
             # But this endpoint is for HITL preview.
             raise ValueError("Translation data not found")
        
        segments = translation_data.get("segments", [])
        target_segment = next((s for s in segments if s.get("chunk_id") == chunk_id), None)
        
        if not target_segment:
             raise ValueError(f"Segment {chunk_id} not found")

        # Retrieve reference audio
        start_time = target_segment.get("start_time")
        end_time = target_segment.get("end_time")
        original_text = target_segment.get("original_text", "")

        # Prefer vocals path for clean reference
        vocals_path = job.metadata.get("vocals_path")
        audio_path = job.metadata.get("audio_path")
        
        # Helper to ensure file exists locally
        def ensure_local(path):
            if path and os.path.exists(path):
                return path
            return None

        vocals_path = ensure_local(vocals_path)
        
        if not vocals_path:
             # Try audio path
             audio_path = ensure_local(audio_path)
             if not audio_path:
                 # Last resort: re-download source video and extract?
                 # This is heavy for a preview endpoint but necessary if pod restarted.
                 source_video_url = job.metadata.get("source_video_url") or job.metadata.get("video_path")
                 if source_video_url:
                     logger.info("Reference audio missing, downloading source video to extract...")
                     try:
                        local_video = self._download_file(source_video_url)
                        audio_path = self._extract_audio(local_video)
                        # Update metadata? Maybe not to avoid race conditions, but good for caching
                     except Exception as e:
                        logger.error(f"Failed to recover source audio: {e}")
        
        # Use whatever alignment audio we have (vocals preferred, else full audio)
        ref_audio_path = vocals_path or audio_path
        
        if not ref_audio_path or not os.path.exists(ref_audio_path):
             raise ValueError("Reference audio source not found and could not be recovered")

        try:
            # Extract reference audio
            ref_audio_bytes = self._extract_segment_bytes(ref_audio_path, start_time, end_time)

            # Call Modal TTS
            logger.info(f"Generating TTS preview for chunk {chunk_id}...")
            tts_bytes = self.tts_instance.synthesize_speech.remote(
                text=text,
                ref_audio_bytes=ref_audio_bytes,
                ref_text=original_text,
                cfg_strength=5.0,
                nfe_step=128,
                sway_sampling_coef=-1.0
            )

            # --- Caching Logic ---
            # Save to temp file for potential reuse
            preview_filename = f"preview_{job_id}_{chunk_id}_{int(datetime.utcnow().timestamp())}.wav"
            preview_path = str(Path(settings.temp_dir) / preview_filename)
            
            with open(preview_path, "wb") as f:
                f.write(tts_bytes)

            # Update cache in translations
            if "previews" not in translation_data:
                translation_data["previews"] = {}
            
            translation_data["previews"][chunk_id] = {
                "path": preview_path,
                "text": text,
                "timestamp": datetime.utcnow().isoformat()
            }
            # Save translation state to disk
            self._save_job(job_id)
            logger.info(f"Cached TTS preview for chunk {chunk_id} at {preview_path}")
            # ---------------------

            return tts_bytes
            
        except Exception as e:
            logger.error(f"TTS Preview generation failed: {e}")
            raise ValueError(f"TTS generation failed: {str(e)}")

    async def test_connections(self, job_id: str = None) -> str:
        """Test API connections."""
        try:
            # Configure proxy if set in environment
            import os
            if os.getenv('HTTP_PROXY') or os.getenv('HTTPS_PROXY'):
                logger.info(f"Using proxy: HTTP_PROXY={os.getenv('HTTP_PROXY')}, HTTPS_PROXY={os.getenv('HTTPS_PROXY')}")
            
            if job_id:
                self._update_job(job_id, message="Connecting to AI services (1/5)...", progress=0.11)
            
            # Test Modal
            logger.info("Testing BGM Separator connection...")
            self.bgm_separator_fn = modal.Function.from_name("bgm-separator-app", "separate")
            
            if job_id:
                self._update_job(job_id, message="Connecting to AI services (2/5)...", progress=0.13)
                
            logger.info("Testing IndicF5 TTS connection...")
            self.tts_class = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
            self.tts_instance = self.tts_class()
            
            if job_id:
                self._update_job(job_id, message="Connecting to AI services (3/5)...", progress=0.15)
                
            logger.info("Testing Audio Aligner connection...")
            self.timestamp_aligner_class = modal.Cls.from_name("audio-to-srt", "AudioToSRT")
            self.timestamp_aligner = self.timestamp_aligner_class()
            
            if job_id:
                self._update_job(job_id, message="Connecting to AI services (4/5)...", progress=0.17)
                
            logger.info("Testing LatentSync connection...")
            self.lipsync_class = modal.Cls.from_name("latentsync", "LatentSync")
            self.lipsync_instance = self.lipsync_class()
            
            if job_id:
                self._update_job(job_id, message="AI Services connected", progress=0.19)
            
            logger.info("All Modal connections initialized successfully")
            return "All connections successful"
        except TimeoutError as e:
            logger.error(f"Connection timeout: {e}")
            raise Exception(f"Connection timeout - check your internet connection or firewall settings: {str(e)}")
        except Exception as e:
            logger.error(f"Connection failed: {e}", exc_info=True)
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
                await self.test_connections(job_id)
            
            self._update_job(job_id, status="processing", message="Processing simulated job...", progress=0.1)
            
            metadata = job.metadata
            video_path = metadata["video_path"]
            target_language = metadata["target_language"]
            preserve_bgm = metadata.get("preserve_bgm", True)
            json_result = metadata.get("simulated_json", {})
            
            # Extract audio
            self._update_job(job_id, message="Extracting audio...", progress=0.2)
            audio_path = self._extract_audio(video_path)
            
            # Always separate BGM — vocals used as TTS reference
            self._update_job(job_id, message="Separating audio tracks...", progress=0.3)
            try:
                bgm_path, vocals_path = self._separate_bgm(audio_path)
            except Exception as e:
                logger.warning(f"BGM separation failed: {e}, continuing with original")
                bgm_path = None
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
            
            # Step 2: Text-only Gemini refinement — removes paralinguistics, enforces transcreation
            self._update_job(job_id, message="Refining translation...", progress=0.35)
            json_result = self._refine_with_gemini(json_result, target_language, metadata.get("dialect", "natural"))
            
            # Final safety filter
            json_result = self._filter_non_speech_segments(json_result)
            
            # Align timestamps using Modal
            self._update_job(job_id, message="Aligning timestamps...", progress=0.4)
            json_result = await self._align_timestamps(audio_path, json_result, source_language)
            
            # Store for debugging
            metadata["json_result"] = json_result
            metadata["vocals_path"] = vocals_path
            metadata["bgm_path"] = bgm_path
            metadata["audio_path"] = audio_path
            
            # ---- LIP-SYNC PHASE 1: Pre-analyze on original video ----
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            if enable_lip_sync:
                self._update_job(job_id, message="Analyzing faces for lip-sync...", progress=0.55)
                try:
                    all_segs = json_result.get("segments", []) if isinstance(json_result, dict) else json_result
                    pre_analysis = self._pre_analyze_for_lipsync(
                        video_path, audio_path, all_segs
                    )
                    metadata["pre_analysis"] = pre_analysis
                    logger.info(f"Lip-sync pre-analysis stored: {pre_analysis['num_faces']} faces")

                    if pre_analysis.get("is_multi_speaker"):
                        logger.warning("Multi-speaker detected in Phase 1. Disabling lip-sync to prevent errors.")
                        metadata["enable_lip_sync"] = False
                        self._update_job(job_id, message="Multi-speaker detected - Lip-sync disabled (experimental)")
                except Exception as e:
                    logger.error(f"Lip-sync pre-analysis failed (non-fatal): {e}", exc_info=True)
                    metadata["pre_analysis"] = None
            
            # Generate TTS
            self._update_job(job_id, message="Generating dubbed audio...", progress=0.6)
            tts_segments = self._process_tts_segments(json_result, vocals_path, job)
            
            self._update_job(job_id, progress=0.8)
            
            # Build timeline with per-chunk speed adjustments
            self._update_job(job_id, message="Computing speed adjustments...")
            all_segments = json_result.get("segments", []) if isinstance(json_result, dict) else json_result
            video_duration = self._get_media_duration(video_path)
            timeline = self._build_timeline(all_segments, tts_segments, video_duration)
            
            # Create speed-adjusted video
            self._update_job(job_id, message="Adjusting video playback speeds...", progress=0.85)
            adjusted_video_path = self._create_speed_adjusted_video(video_path, timeline)
            
            # Assemble smart audio
            self._update_job(job_id, message="Assembling audio tracks...")
            final_audio_path = self._assemble_smart_audio(audio_path, bgm_path, timeline, preserve_bgm)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge adjusted video with smart audio
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(adjusted_video_path, final_audio_path)
            
            # Apply lip-sync if enabled
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            pre_analysis = metadata.get("pre_analysis")
            if enable_lip_sync:
                self._update_job(job_id, message="Applying AI lip-sync...", progress=0.95)
                try:
                    final_video_path = self._apply_lip_sync(
                        final_video_path, final_audio_path,
                        pre_analysis=pre_analysis, timeline=timeline
                    )
                except Exception as e:
                    logger.warning(f"Lip-sync failed, continuing without: {e}")
            
            # Move to outputs
            output_video = Path(settings.output_dir) / f"{job_id}_final.mp4"
            output_audio = Path(settings.output_dir) / f"{job_id}_audio.wav"
            
            os.rename(final_video_path, output_video)
            os.rename(final_audio_path, output_audio)
            
            # Update job with results
            job.status = "completed"
            job.progress = 1.0
            job.message = "Simulated dubbing completed!"
            job.video_url = f"/outputs/{output_video.name}"
            job.audio_url = f"/outputs/{output_audio.name}"
            job.completed_at = datetime.now()
            
            self._save_job(job_id)
            self._cleanup_temp_files([video_path, audio_path, adjusted_video_path])
            self._cleanup_temp_files([bgm_path, vocals_path])
            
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
        job = self.jobs.get(job_id)
        if not job:
            return
        
        try:
            self._update_job(job_id, status="processing", message="Starting processing...", progress=0.1)
            
            metadata = job.metadata
            video_path = metadata["video_path"]
            target_language = metadata["target_language"]
            dialect = metadata["dialect"]
            preserve_bgm = metadata["preserve_bgm"]
            
            # Setup connections
            await self.test_connections(job_id)

            # --- CREDIT-BASED INPUT TRUNCATION ---
            user_credits = metadata.get("user_credits", 0)
            user_plan = metadata.get("user_plan", "Free")
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            cost_factor = metadata.get("cost_factor", 4 if enable_lip_sync else 1)
            max_processable = metadata.get("max_processable_seconds", user_credits / max(cost_factor, 1))
            
            logger.info(
                f"Processing job {job_id} | Plan: {user_plan} | Credits: {user_credits} | "
                f"Cost: {cost_factor}cr/s | Max Duration: {max_processable:.1f}s"
            )

            # Get current video duration
            current_dur = self._get_media_duration(video_path)
            
            # Truncate to credit-based limit
            if max_processable > 0 and current_dur > max_processable:
                self._update_job(
                    job_id, 
                    message=f"Credits limit: Processing first {max_processable:.1f}s of {current_dur:.1f}s video "
                            f"({user_credits} credits × {'0.25' if cost_factor == 4 else '1'}s/credit)"
                )
                logger.info(f"Truncating input from {current_dur:.1f}s to {max_processable:.1f}s (credit-based)")
                video_path = self._truncate_media(video_path, max_processable)
                metadata["video_path"] = video_path
                metadata["truncated_to"] = max_processable
                self._save_job(job_id)
            # -------------------------

            # Upload source video to Cloud Storage for persistence (if not already simulated/uploaded)
            if not metadata.get("source_video_url") and not metadata.get("simulated"):
                 try:
                     logger.info(f"Uploading source video {video_path} to Cloud Storage...")
                     source_blob_name = f"inputs/{job_id}_{os.path.basename(video_path)}"
                     source_url = self._upload_file(video_path, source_blob_name)
                     metadata["source_video_url"] = source_url
                     self._save_job(job_id)
                     logger.info(f"Source video uploaded to: {source_url}")
                 except Exception as e:
                     logger.warning(f"Failed to upload source video (continuing with local): {e}")
            
            # Extract audio
            # Extract audio
            self._update_job(job_id, message="Extracting audio...", progress=0.2)
            audio_path = self._extract_audio(video_path)
            
            # Always separate BGM — vocals used as TTS reference, BGM mixed back if preserve_bgm
            self._update_job(job_id, message="Processing translation and separating audio...", progress=0.3)
            
            with ThreadPoolExecutor(max_workers=2) as executor:
                gemini_future = executor.submit(
                    self._call_gemini, audio_path, target_language, dialect
                )
                bgm_future = executor.submit(
                    self._separate_bgm, audio_path
                )
                
                json_result = gemini_future.result()
                bgm_path, vocals_path = bgm_future.result()
            
            # Step 2: Text-only Gemini refinement — removes paralinguistics, enforces transcreation
            self._update_job(job_id, message="Refining translation (Step 2)...", progress=0.42)
            json_result = self._refine_with_gemini(json_result, target_language, dialect)
            
            # Final safety filter: catches anything Step 2 might have missed
            json_result = self._filter_non_speech_segments(json_result)
            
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
            
            # ---- LIP-SYNC PHASE 1: Pre-analyze on original video ----
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            pre_analysis = None
            
            if enable_lip_sync:
                self._update_job(job_id, message="Analyzing faces for lip-sync...", progress=0.52)
                try:
                    segments = json_result.get("segments", []) if isinstance(json_result, dict) else json_result
                    pre_analysis = self._pre_analyze_for_lipsync(
                        video_path, audio_path, segments
                    )
                    metadata["pre_analysis"] = pre_analysis
                    logger.info(f"Lip-sync pre-analysis stored: {pre_analysis['num_faces']} faces")
                    
                    if pre_analysis.get("is_multi_speaker"):
                        logger.warning("Multi-speaker detected in Phase 1. Disabling lip-sync to prevent errors.")
                        metadata["enable_lip_sync"] = False
                        self._update_job(job_id, message="Multi-speaker detected - Lip-sync disabled (experimental)")
                except Exception as e:
                    logger.error(f"Lip-sync pre-analysis failed (non-fatal): {e}", exc_info=True)
                    pre_analysis = None
                    metadata["pre_analysis"] = None
            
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
            
            # Build timeline with per-chunk speed adjustments
            self._update_job(job_id, message="Computing speed adjustments...")
            all_segments = json_result.get("segments", []) if isinstance(json_result, dict) else json_result
            video_duration = self._get_media_duration(video_path)
            timeline = self._build_timeline(all_segments, tts_segments, video_duration)
            
            # Create speed-adjusted video
            self._update_job(job_id, message="Adjusting video playback speeds...", progress=0.85)
            adjusted_video_path = self._create_speed_adjusted_video(video_path, timeline)
            
            # Assemble smart audio
            self._update_job(job_id, message="Assembling audio tracks...")
            final_audio_path = self._assemble_smart_audio(audio_path, bgm_path, timeline, preserve_bgm)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge adjusted video with smart audio
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(adjusted_video_path, final_audio_path)
            
            # Apply lip-sync if enabled
            enable_lip_sync = metadata.get("enable_lip_sync", False)
            pre_analysis = metadata.get("pre_analysis")
            if enable_lip_sync:
                self._update_job(job_id, message="Applying AI lip-sync...", progress=0.95)
                try:
                    final_video_path = self._apply_lip_sync(
                        final_video_path, final_audio_path,
                        pre_analysis=pre_analysis, timeline=timeline
                    )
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
            
            # Apply Watermark for Free Plan
            logger.info(f"Checking for watermark application. User Plan: {user_plan}")
            if user_plan == "Free":
                self._update_job(job_id, message="Applying watermarks (Free Plan)...")
                logger.info(f"Applying watermark to {final_video_path}")
                final_video_path = self._apply_watermark(final_video_path)
            else:
                logger.info("Skipping watermark (Paid Plan)")

            # Upload to GCS/Firebase
            # Define storage paths
            video_blob_name = f"outputs/{job_id}/{job_id}_final.mp4"
            audio_blob_name = f"outputs/{job_id}/{job_id}_audio.wav"
            
            logger.info(f"Uploading results for job {job_id}...")
            video_url = self._upload_file(final_video_path, video_blob_name)
            audio_url = self._upload_file(final_audio_path, audio_blob_name)
            
            # Update job
            job.status = "completed"
            job.progress = 1.0
            job.message = "Processing completed successfully"
            job.video_url = video_url
            job.audio_url = audio_url
            job.completed_at = datetime.now()
            job.metadata["segments_count"] = len(json_result.get("segments", []))
            
            # --- CREDIT DEDUCTION ---
            if metadata.get("user_id"):
                try:
                    from app.services.firebase import get_firestore_client, firestore
                    db = get_firestore_client()
                    
                    # Calculate cost based on FINAL output duration
                    processed_duration = self._get_media_duration(final_video_path)
                    
                    # Use cost_factor from metadata (set by api.py)
                    cost_factor = metadata.get("cost_factor", 4 if enable_lip_sync else 1)
                    cost = round(processed_duration * cost_factor, 1)
                    
                    # Safety: re-read current credits and cap deduction
                    user_ref = db.collection("users").document(metadata["user_id"])
                    user_snap = user_ref.get()
                    if user_snap.exists:
                        current_credits = user_snap.to_dict().get("credits", 0)
                        cost = min(cost, current_credits)  # Never go negative
                    
                    update_data = {
                        "projects_completed": firestore.Increment(1),
                        "total_seconds_dubbed": firestore.Increment(round(processed_duration, 1)),
                    }
                    if cost > 0:
                        update_data["credits"] = firestore.Increment(-cost)
                    user_ref.update(update_data)
                    
                    logger.info(
                        f"Deducted {cost} credits for user {metadata['user_id']} "
                        f"(Duration: {processed_duration:.1f}s × {cost_factor}cr/s)"
                    )
                    
                    # Add cost to metadata for record
                    job.metadata["cost"] = cost
                    job.metadata["processed_duration"] = processed_duration
                except Exception as e:
                    logger.error(f"Failed to deduct credits: {e}")
            # ------------------------
            
            self._save_job(job_id)
            self._cleanup_temp_files([video_path, audio_path, adjusted_video_path])
            self._cleanup_temp_files([bgm_path, vocals_path, final_video_path, final_audio_path])
            
            logger.info(f"Simulated job {job_id} completed successfully")
            self._save_job(job_id)
            
            # Cleanup
            self._cleanup_temp_files([video_path, audio_path, adjusted_video_path])
            self._cleanup_temp_files([bgm_path, vocals_path])
            
        except Exception as e:
            logger.error(f"Job {job_id} failed: {e}", exc_info=True)
            self._update_job(job_id,
                status="failed",
                message="Processing failed",
                error=f"{type(e).__name__}: {str(e)}",
                completed_at=datetime.now()
            )
    
    def _download_file(self, url: str) -> str:
        """Download file from URL or return local path."""
        if not url:
            raise ValueError("Empty file path/URL provided")
            
        # 0. Clean the input
        # Remove quotes if present (sometimes passed in args)
        url = url.strip().strip("'").strip('"')
        
        # 1. Check if it's a remote URL
        is_remote = url.lower().startswith(('http://', 'https://', 'gs://'))
        
        if not is_remote:
            # IT IS A LOCAL PATH
            
            # A. Direct Check
            if os.path.exists(url):
                logger.info(f"files found at {url}")
                return url
                
            # B. Check absoluth path resolution
            abs_path = os.path.abspath(url)
            if os.path.exists(abs_path):
                 return abs_path
            
            # C. Check in common directories (Uploads, Temp, Current)
            filename = os.path.basename(url)
            candidates = [
                Path(settings.upload_dir) / filename,
                Path(settings.temp_dir) / filename,
                Path(".") / filename,
                Path("uploads") / filename # explicitly check ./uploads
            ]
            
            for candidate in candidates:
                if candidate.exists():
                    logger.info(f"Found local file at {candidate} (resolved from {url})")
                    return str(candidate)
            
            # D. If still not found, we cannot proceed for local file
            # Log debug info to help user
            logger.error(f"Local file not found: {url}")
            logger.error(f"CWD: {os.getcwd()}")
            logger.error(f"Searched candidates: {[str(c) for c in candidates]}")
            raise FileNotFoundError(f"Source file not found: {url}")

        # 2. Remote Download
        # Determine filename
        filename = os.path.basename(url.split("?")[0])
        if not filename:
            filename = f"downloaded_{uuid.uuid4()}.tmp"
            
        local_path = str(Path(settings.temp_dir) / filename)
        
        try:
            logger.info(f"Downloading {url} to {local_path}...")
            with requests.get(url, stream=True) as r:
                r.raise_for_status()
                with open(local_path, 'wb') as f:
                    for chunk in r.iter_content(chunk_size=8192):
                        f.write(chunk)
            return local_path
        except Exception as e:
            logger.error(f"Failed to download {url}: {e}")
            raise e
    
    def _extract_audio(self, video_path: str) -> str:
        """Extract audio from video."""
        audio_path = video_path.replace('.mp4', '_audio.wav')
        subprocess.run([
            'ffmpeg', '-i', video_path, '-vn', '-acodec', 'pcm_s16le',
            '-ar', '44100', '-ac', '2', audio_path, '-y'
        ], check=True, capture_output=True)
        return audio_path
    
    def _download_file(self, url: str) -> str:
        """Download file from URL or return local path."""
        # Handle local paths
        if url.startswith("/") or url.startswith("C:") or url.startswith("."):
             # If it looks like a path, verify existence
             # Note: Cloud Run won't have persistent disk, so this only works
             # if the file is in /tmp or synced volume.
             # But for 'outputs/' it might be a relative URL we need to resolve?
             # If it starts with /outputs/, it might be a relative web path.
             if os.path.exists(url):
                 return url
             
             # If it's a relative path starting with /outputs
             if url.startswith("/outputs/"):
                  local_path = "." + url
                  if os.path.exists(local_path):
                      return local_path
        
        # Determine filename
        filename = os.path.basename(url.split("?")[0]) # Handle signed URLs
        if not filename:
            filename = f"downloaded_{uuid.uuid4()}.tmp"
            
        local_path = str(Path(settings.temp_dir) / filename)
        
        # If it's a GCS URL or http/https
        try:
            import requests
            logger.info(f"Downloading {url} to {local_path}...")
            # For GCS signed URLs or public URLs
            with requests.get(url, stream=True) as r:
                r.raise_for_status()
                with open(local_path, 'wb') as f:
                    for chunk in r.iter_content(chunk_size=8192):
                        f.write(chunk)
            return local_path
        except Exception as e:
            logger.error(f"Failed to download {url}: {e}")
            # If download fails, we might be in trouble.
            # Check if it was a blob path?
            raise e
    
    def _upload_file(self, local_path: str, destination_path: str) -> str:
        """Upload file to GCS/Firebase Storage and return public URL."""
        try:
            bucket = get_storage_bucket()
            blob = bucket.blob(destination_path)
            
            logger.info(f"Uploading {local_path} to {destination_path}...")
            blob.upload_from_filename(local_path)
            
            # Make public or generate signed URL
            # For Firebase, we usually want a public download URL or a long-lived signed URL
            # verify_token might be needed for secure access, but for now let's make it public-read?
            # Or better, just generate a signed URL valid for 7 days
            try:
                blob.make_public()
                url = blob.public_url
            except Exception:
                # If make_public fails (e.g. uniform access control), use signed URL
                url = blob.generate_signed_url(expiration=604800) # 7 days
                
            logger.info(f"Upload successful: {url}")
            return url
        except Exception as e:
            logger.error(f"Failed to upload {local_path}: {e}")
            # Fallback to local path if upload fails (though this won't work on Cloud Run)
            return "/outputs/" + os.path.basename(local_path)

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
        """Call Modal timestamp aligner (AudioToSRT) to correct segment timestamps."""
        try:
            logger.info("Calling new AudioToSRT aligner to correct segment timings...")
            
            with open(audio_path, 'rb') as f:
                audio_bytes = f.read()
            
            if isinstance(json_result, dict):
                segments = json_result.get("segments", [])
            elif isinstance(json_result, list) and len(json_result) > 0:
                first_item = json_result[0]
                if isinstance(first_item, dict) and "segments" in first_item:
                    segments = first_item.get("segments", [])
                else:
                    segments = json_result
            else:
                logger.warning("Invalid JSON structure for alignment")
                return json_result
                
            if not segments:
                logger.warning("No segments to align")
                return json_result
            
            logger.info(f"Extracted {len(segments)} segments for alignment")
            transcript_list = [seg.get("original_text", "") for seg in segments]
            
            logger.info(f"Calling Modal AudioToSRT with language: {source_language}")
            srt_output = await self.timestamp_aligner.generate_srt.remote.aio(
                audio_bytes=audio_bytes,
                transcript=transcript_list,
                language=source_language
            )
            
            logger.info(f"Received SRT output of length {len(srt_output)}")
            
            aligned_segments_data = self._parse_srt(srt_output)
            
            if len(aligned_segments_data) != len(segments):
                logger.warning(f"Alignment mismatch: JSON has {len(segments)} segments, SRT has {len(aligned_segments_data)}. Using best effort mapping.")
            
            for i, seg in enumerate(segments):
                if i < len(aligned_segments_data):
                    start, end, text = aligned_segments_data[i]
                    seg["start_time"] = start
                    seg["end_time"] = end
                    seg["duration"] = end - start
            
            logger.info(f"Timestamp alignment complete. Updated {min(len(segments), len(aligned_segments_data))} segments.")
            return json_result
            
        except Exception as e:
            logger.error(f"Timestamp alignment failed: {e}", exc_info=True)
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
        if isinstance(json_data, list):
            segments = json_data
        elif isinstance(json_data, dict):
            segments = json_data.get("segments", [])
        else:
            raise ValueError(f"Unexpected json_data type: {type(json_data)}")
        
        if not segments:
            raise ValueError("No segments found in translation output")
        
        total_segments = len(segments)
        logger.info(f"Processing {total_segments} segments with {settings.tts_max_workers} parallel workers")
        
        def process_single_segment(i, segment):
            """Process a single segment with error handling and retry logic."""
            try:
                if isinstance(segment, dict):
                    is_dubbable = segment.get("is_dubbable", True)
                    if not is_dubbable:
                        logger.info(f"Skipping non-dubbable segment {i+1}")
                        return None
                    
                    start_time = segment.get("start_time")
                    end_time = segment.get("end_time")
                    original_text = segment.get("original_text", "")
                    chunk_id = segment.get("chunk_id", i)
                    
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
                    # Call Modal TTS with caching/optimal parameters (HEAD version)
                    tts_bytes = self.tts_instance.synthesize_speech.remote(
                        text=translated_text,
                        ref_audio_bytes=ref_audio_bytes,
                        ref_text=original_text,
                        cfg_strength=5.0,  # Strong emotion adherence
                        nfe_step=128,      # High quality
                        sway_sampling_coef=-1.0
                    )
                
                tts_path = f"temp_tts_{chunk_id}.wav"
                with open(tts_path, 'wb') as f:
                    f.write(tts_bytes)
                
                tts_audio_check = AudioSegment.from_wav(tts_path)
                tts_duration_sec = len(tts_audio_check) / 1000.0
                
                return {
                    "start_time": start_time,
                    "end_time": end_time,
                    "tts_audio_path": tts_path,
                    "tts_duration": tts_duration_sec,
                    "segment_id": chunk_id,
                    "index": i
                }
                
            except Exception as e:
                logger.error(f"Error processing segment {i+1}/{total_segments}: {e}", exc_info=True)
                return None
        
        results = []
        completed = 0
        
        with ThreadPoolExecutor(max_workers=settings.tts_max_workers) as executor:
            future_to_segment = {
                executor.submit(process_single_segment, i, segment): (i, segment)
                for i, segment in enumerate(segments)
            }
            
            for future in as_completed(future_to_segment):
                result = future.result()
                if result is not None:
                    results.append(result)
                    completed += 1
                    
                    job.progress = 0.6 + 0.2 * (completed / total_segments)
                    job.message = f"✨ Breathing life into words ({completed}/{total_segments})"
                    
                    if completed % settings.tts_batch_size == 0:
                        logger.info(f"Batch completed: {completed}/{total_segments} segments processed")
                else:
                    logger.warning(f"Segment failed, continuing with remaining segments")
        
        results.sort(key=lambda x: x["index"])
        
        logger.info(f"TTS processing completed: {len(results)}/{total_segments} segments successful")
        
        return results

    def _extract_segment_bytes(self, audio_path: str, start: float, end: float) -> bytes:
        """Extract audio segment as bytes."""
        segment_path = f"temp_seg_{uuid.uuid4()}.wav"
        duration = end - start
        if duration < 0.1:  # protect against tiny segments
            duration = 0.1
            
        subprocess.run([
            'ffmpeg', '-ss', str(start), '-t', str(duration),
            '-i', audio_path, '-acodec', 'pcm_s16le', '-ar', '24000', '-ac', '1',
            segment_path, '-y'
        ], check=True, capture_output=True)
        
        with open(segment_path, 'rb') as f:
            data = f.read()
            
        os.remove(segment_path)
        return data

    def _build_timeline(self, segments: List[Dict], tts_results: List[Dict], video_duration: float) -> List[Dict]:
        """Build timeline for speed adjustment."""
        timeline = []
        current_time = 0.0
        
        # Sort TTS results by index/segment_id for consistent ordering
        tts_map = {res["index"]: res for res in tts_results}
        
        # Determine total segments to process
        num_segments = len(segments)
        
        for i in range(num_segments):
            seg = segments[i]
            # Handle both list and dict formats safely
            if isinstance(seg, dict):
                start = seg.get("start_time")
                end = seg.get("end_time") 
                # Use adjusted text if available, else translated
                text = seg.get("adjusted_translation") or seg.get("translated_text")
            else:
                start = seg[1]
                end = seg[2]
                text = seg[4]
            
            # Fill gap before this segment with original video speed (1.0)
            if start > current_time:
                gap_duration = start - current_time
                if gap_duration > 0.05:
                    timeline.append({
                        "type": "original",
                        "start": current_time,
                        "end": start,
                        "duration": gap_duration,
                        "speed": 1.0,
                        "source_start": current_time,
                        "source_end": start
                    })
            
            # Process the segment itself
            tts_res = tts_map.get(i)
            
            if tts_res:
                tts_dur = tts_res["tts_duration"]
                original_dur = end - start
                
                # Check speed limits (0.85x - 1.15x)
                if tts_dur > 0:
                    speed = original_dur / tts_dur
                    
                    # Clamp speed
                    if speed < 0.85:
                        speed = 0.85
                        # We need to slow down video significantly to match long audio
                        # This extends video duration
                    elif speed > 1.15:
                        speed = 1.15
                        # We need to speed up video to match short audio
                        # This shortens video duration
                    
                    # Final duration of this chunk in the output video
                    final_dur = original_dur / speed
                    
                    timeline.append({
                        "type": "dubbed",
                        "start": start,
                        "end": end,
                        "duration": final_dur,
                        "speed": speed,
                        "tts_path": tts_res["tts_audio_path"],
                        "source_start": start,
                        "source_end": end,
                        "text": text
                    })
            else:
                # No TTS (e.g. non-dubbable or failed), keep original
                dur = end - start
                timeline.append({
                    "type": "original",
                    "start": start,
                    "end": end,
                    "duration": dur,
                    "speed": 1.0,
                    "source_start": start,
                    "source_end": end
                })
            
            current_time = end
            
        # Handle trailing video content
        if current_time < video_duration:
            timeline.append({
                "type": "original",
                "start": current_time,
                "end": video_duration,
                "duration": video_duration - current_time,
                "speed": 1.0,
                "source_start": current_time,
                "source_end": video_duration
            })
            
        return timeline

    def _create_speed_adjusted_video(self, video_path: str, timeline: List[Dict]) -> str:
        """Create a new video file with speed-adjusted segments."""
        output_path = video_path.replace(".mp4", "_adjusted_video.mp4")
        
        # Create a complex filter for ffmpeg to trim and setpts
        inputs = []
        filter_complex = []
        
        # To avoid command line length limits, we'll write a concatenation file
        # But for speed adjustment we need re-encoding.
        # Let's break it down: extracting segments and concatenating is safer.
        
        segment_files = []
        
        try:
            for i, chunk in enumerate(timeline):
                seg_path = f"temp_vseg_{i}.mp4"
                
                start = chunk["start"]
                end = chunk["end"] - start # This is duration for -t
                speed = chunk["speed"]
                
                # Calculate pts (presentation timestamp) scaling
                # setpts=PTS/speed -> if speed is 0.5 (slow down), PTS doubles
                pts_factor = 1.0 / speed
                
                # FFmpeg command to extract and speed-adjust
                cmd = [
                    'ffmpeg', '-ss', str(start), '-t', str(end),
                    '-i', video_path,
                    '-filter:v', f"setpts={pts_factor}*PTS",
                    '-an', # Remove audio, we rebuild it later
                    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23',
                    seg_path, '-y'
                ]
                
                subprocess.run(cmd, check=True, capture_output=True)
                segment_files.append(seg_path)
            
            # Concatenate all segments
            concat_list_path = "temp_concat_list.txt"
            with open(concat_list_path, "w") as f:
                for seg in segment_files:
                    f.write(f"file '{os.path.abspath(seg)}'\n")
            
            subprocess.run([
                'ffmpeg', '-f', 'concat', '-safe', '0',
                '-i', concat_list_path,
                '-c', 'copy', output_path, '-y'
            ], check=True, capture_output=True)
            
            # Cleanup segments
            for seg in segment_files:
                if os.path.exists(seg):
                    os.remove(seg)
            if os.path.exists(concat_list_path):
                os.remove(concat_list_path)
                
            return output_path
            
        except Exception as e:
            logger.error(f"Video speed adjustment failed: {e}")
            # Fallback: return original (won't sync perfectly but better than crash)
            return video_path

    def _assemble_smart_audio(self, original_audio: str, bgm_path: str, timeline: List[Dict], preserve_bgm: bool) -> str:
        """Compose final audio from TTS and original segments."""
        output_path = original_audio.replace(".wav", "_final.wav")
        combined_audio = AudioSegment.empty()
        
        # Cache original audio to avoid repeated loads
        orig = AudioSegment.from_wav(original_audio)
        
        for chunk in timeline:
            if chunk["type"] == "dubbed" and "tts_path" in chunk:
                # Add TTS audio
                tts = AudioSegment.from_wav(chunk["tts_path"])
                combined_audio += tts
                
                # Clean up TTS file
                if os.path.exists(chunk["tts_path"]):
                    os.remove(chunk["tts_path"])
            else:
                # Add original audio segment
                start_ms = int(chunk["source_start"] * 1000)
                end_ms = int(chunk["source_end"] * 1000)
                segment = orig[start_ms:end_ms]
                
                # If speed adjusted (unlikely for "original" type, but possible logic)
                # For "original" type chunks speed is 1.0, so no stretching needed
                combined_audio += segment
        
        # If BGM needs to be preserved and mixed back
        if preserve_bgm and bgm_path and os.path.exists(bgm_path):
            bgm = AudioSegment.from_wav(bgm_path)
            
            # Adjust BGM length to match new combined audio length
            if len(bgm) < len(combined_audio):
                # Loop BGM if too short
                loops = len(combined_audio) // len(bgm) + 1
                bgm = bgm * loops
            
            bgm = bgm[:len(combined_audio)]
            
            # Reduce BGM volume slightly to ensure voice clarity
            bgm = bgm - 3 
            
            combined_audio = combined_audio.overlay(bgm)
        
        combined_audio.export(output_path, format="wav")
        return output_path

    def _merge_audio_video(self, video_path: str, audio_path: str) -> str:
        """Merge final video and audio."""
        output_path = video_path.replace(".mp4", "_merged.mp4")
        subprocess.run([
            'ffmpeg', '-i', video_path, '-i', audio_path,
            '-c:v', 'copy', '-c:a', 'aac',
            '-map', '0:v:0', '-map', '1:a:0',
            output_path, '-y'
        ], check=True, capture_output=True)
        return output_path

    
    def _pre_analyze_for_lipsync(self, video_path: str, audio_path: str, segments: List[Dict]) -> Dict:
        """Pre-analyze video for lip-sync suitability using Modal."""
        try:
            with open(video_path, 'rb') as vf, open(audio_path, 'rb') as af:
                video_bytes = vf.read()
                audio_bytes = af.read()
            
            # Check for multiple speakers in segments
            speaker_ids = set()
            for s in segments:
                if isinstance(s, dict):
                    speaker_ids.add(s.get("speaker_id", "spk_0"))
            
            is_multi_speaker = len(speaker_ids) > 1
            
            logger.info("Calling LatentSync pre-analysis...")
            analysis_result = self.lipsync_instance.pre_analyze.remote(
                video_bytes=video_bytes,
                audio_bytes=audio_bytes
            )
            
            # If our heuristic detected multi-speaker, force the flag
            if is_multi_speaker:
                analysis_result["is_multi_speaker"] = True
                
            return analysis_result
            
        except Exception as e:
            logger.warning(f"Lip-sync pre-analysis failed: {e}")
            return {"is_multi_speaker": False, "num_faces": 0} # Safe fallback

    def _apply_lip_sync(self, video_path: str, audio_path: str, pre_analysis: Dict, timeline: List[Dict]) -> str:
        """Apply LatentSync lip-synchronization."""
        output_path = video_path.replace(".mp4", "_lipsync.mp4")
        
        try:
            with open(video_path, 'rb') as vf, open(audio_path, 'rb') as af:
                video_bytes = vf.read()
                audio_bytes = af.read()
            
            logger.info("Starting LatentSync inference via Modal...")
            
            # Call Modal LatentSync
            generated_video_bytes = self.lipsync_instance.sync.remote(
                video_bytes=video_bytes,
                audio_bytes=audio_bytes,
                pre_analysis=pre_analysis
            )
            
            with open(output_path, 'wb') as f:
                f.write(generated_video_bytes)
                
            return output_path
            
        except Exception as e:
            logger.error(f"Lip-sync application failed: {e}")
            # Fallback to original video if sync fails
            return video_path

    def _get_media_duration(self, path: str) -> float:
        """Get duration of media file in seconds."""
        try:
            cmd = [
                'ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                '-of', 'default=noprint_wrappers=1:nokey=1', path
            ]
            result = subprocess.run(cmd, capture_output=True, text=True, check=True)
            return float(result.stdout.strip())
        except Exception as e:
            logger.error(f"Failed to get duration for {path}: {e}")
            return 0.0

    def _cleanup_temp_files(self, paths: List[Optional[str]]):
        """Clean up temporary files."""
        for path in paths:
            if path and os.path.exists(path):
                try:
                    os.remove(path)
                    logger.debug(f"Removed temp file: {path}")
                except Exception as e:
                    logger.warning(f"Failed to remove temp file {path}: {e}")


    def _truncate_media(self, video_path: str, max_duration: float) -> str:
        """Truncate media to max duration if needed."""
        current_duration = self._get_media_duration(video_path)
        if current_duration <= max_duration:
            return video_path
            
        logger.info(f"Truncating media from {current_duration}s to {max_duration}s due to plan limits")
        output_path = video_path.replace(".mp4", f"_truncated_{max_duration}s.mp4")
        
        try:
            subprocess.run([
                'ffmpeg', '-i', video_path, '-t', str(max_duration),
                '-c', 'copy', output_path, '-y'
            ], check=True, capture_output=True)
            return output_path
        except Exception as e:
            logger.error(f"Failed to truncate media: {e}")
            # Fallback check - if copy failed (e.g. keyframe issues), try re-encoding
            try:
                subprocess.run([
                    'ffmpeg', '-i', video_path, '-t', str(max_duration),
                    '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac',
                    output_path, '-y'
                ], check=True, capture_output=True)
                return output_path
            except Exception as e2:
                logger.error(f"Failed to truncate media (re-encode): {e2}")
                return video_path

    def _apply_watermark(self, video_path: str) -> str:
        """Apply JusDub watermarks with 45° rotated grid + center logo + branding."""
        output_path = video_path.replace(".mp4", "_watermarked.mp4")
        
        try:
            # Step 1: Get video dimensions via ffprobe
            probe_cmd = [
                'ffprobe', '-v', 'error',
                '-select_streams', 'v:0',
                '-show_entries', 'stream=width,height',
                '-of', 'csv=p=0:s=x',
                video_path
            ]
            result = subprocess.run(probe_cmd, capture_output=True, text=True, check=True)
            dims = result.stdout.strip().split('x')
            width, height = int(dims[0]), int(dims[1])
            logger.info(f"Video dimensions: {width}x{height}")
            
            # Step 2: Create transparent PNG overlay with 45° rotated text using PIL
            from PIL import Image, ImageDraw, ImageFont
            import math
            
            # Create a canvas large enough that after 45° rotation it covers the video
            diagonal = int(math.sqrt(width**2 + height**2))
            txt_layer = Image.new('RGBA', (diagonal, diagonal), (0, 0, 0, 0))
            draw = ImageDraw.Draw(txt_layer)
            
            # Font size scales with video height
            font_size = max(height // 15, 30)
            try:
                font = ImageFont.truetype("arial.ttf", font_size)
            except Exception:
                try:
                    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
                except Exception:
                    font = ImageFont.load_default()
            
            text = "JusDub"
            # Calculate text size for spacing
            bbox = draw.textbbox((0, 0), text, font=font)
            text_w = bbox[2] - bbox[0]
            text_h = bbox[3] - bbox[1]
            
            # Grid spacing: generous gaps to avoid overlap after rotation
            spacing_x = int(text_w * 2.5)
            spacing_y = int(text_h * 4)
            
            # White text with transparency (alpha ~100/255 ≈ 40%)
            text_color = (255, 255, 255, 100)
            
            # Draw grid of text across the large canvas
            for x in range(0, diagonal, spacing_x):
                for y in range(0, diagonal, spacing_y):
                    draw.text((x, y), text, fill=text_color, font=font)
            
            # Rotate 45 degrees
            txt_layer = txt_layer.rotate(45, resample=Image.BICUBIC, expand=False,
                                         center=(diagonal // 2, diagonal // 2))
            
            # Crop to video dimensions (centered)
            crop_x = (diagonal - width) // 2
            crop_y = (diagonal - height) // 2
            txt_layer = txt_layer.crop((crop_x, crop_y, crop_x + width, crop_y + height))
            
            # Save overlay PNG
            overlay_path = video_path.replace(".mp4", "_wm_overlay.png")
            txt_layer.save(overlay_path, "PNG")
            logger.info(f"Created 45° watermark overlay: {overlay_path}")
            
            # Step 3: Composite overlay + center logo + branding via FFmpeg
            # Use min(w,h) for font size so text never overflows on portrait or landscape
            center_text = "JusDub Free"
            filter_str = (
                f"[0:v][1:v]overlay=0:0,"
                f"drawtext=text='{center_text}':x=(w-text_w)/2:y=(h-text_h)/2:"
                f"fontsize='if(lt(w,h),w/12,h/10)':fontcolor=white@0.5:"
                f"box=1:boxcolor=black@0.5:boxborderw=8,"
                f"drawtext=text='Dubbed with JusDub':x=w-tw-20:y=h-th-20:"
                f"fontsize='if(lt(w,h),w/25,h/30)':fontcolor=white@0.9:"
                f"box=1:boxcolor=black@0.6:boxborderw=5"
            )
            
            cmd = [
                'ffmpeg', '-i', video_path, '-i', overlay_path,
                '-filter_complex', filter_str,
                '-c:a', 'copy',
                output_path, '-y'
            ]
            
            subprocess.run(cmd, check=True, capture_output=True)
            
            # Cleanup overlay
            try:
                os.remove(overlay_path)
            except Exception:
                pass
                
            logger.info(f"Watermarked video saved: {output_path}")
            return output_path
        except Exception as e:
            logger.error(f"Watermarking failed: {e}")
            return video_path

# Global instance
processor = DubbingProcessor()
