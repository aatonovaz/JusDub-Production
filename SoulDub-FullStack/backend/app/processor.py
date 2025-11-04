"""Core dubbing processor."""
import os
import json
import time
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
import google.generativeai as genai
import modal
from fastapi import UploadFile

from app.config import settings
from app.models import JobStatus
from app.system_prompt import GEMINI_SYSTEM_PROMPT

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
        self.genai_client = None
        self.bgm_separator_fn = None
        self.tts_class = None
        self.tts_instance = None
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
        
    async def test_connections(self, gemini_api_key: str) -> str:
        """Test API connections."""
        try:
            # Configure proxy if set in environment
            import os
            if os.getenv('HTTP_PROXY') or os.getenv('HTTPS_PROXY'):
                logger.info(f"Using proxy: HTTP_PROXY={os.getenv('HTTP_PROXY')}, HTTPS_PROXY={os.getenv('HTTPS_PROXY')}")
            
            # Test Gemini
            genai.configure(api_key=gemini_api_key)
            self.genai_client = genai
            
            # Test Modal
            self.bgm_separator_fn = modal.Function.from_name("bgm-separator-app", "separate")
            self.tts_class = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
            self.tts_instance = self.tts_class()
            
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
        gemini_api_key: str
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
                "gemini_api_key": gemini_api_key
            }
        )
        
        # Save job state to disk
        self._save_job(job_id)
        
        return job_id
    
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
            gemini_api_key = metadata["gemini_api_key"]
            
            # Setup connections
            await self.test_connections(gemini_api_key)
            
            # Extract audio
            self._update_job(job_id, message="Extracting audio...", progress=0.2)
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
                
                self._update_job(job_id, progress=0.5)
            else:
                self._update_job(job_id, message="Processing translation...", progress=0.3)
                json_result = self._call_gemini(audio_path, target_language, dialect)
                vocals_path = audio_path
                bgm_path = None
                self._update_job(job_id, progress=0.5)
            
            # Store intermediate data for HITL mode
            metadata["json_result"] = json_result
            metadata["vocals_path"] = vocals_path
            metadata["bgm_path"] = bgm_path
            metadata["audio_path"] = audio_path
            
            # Check if HITL mode - pause for review
            if metadata.get("hitl_mode"):
                # Store translation for review
                self.translations[job_id] = {
                    "segments": json_result.get("segments", json_result) if isinstance(json_result, dict) else json_result,
                    "metadata": {
                        "target_language": target_language,
                        "dialect": dialect,
                        "total_segments": len(json_result.get("segments", json_result) if isinstance(json_result, dict) else json_result)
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
            
            # Assemble audio
            self._update_job(job_id, message="Assembling final audio...")
            if preserve_bgm:
                final_audio_path = self._assemble_with_bgm(bgm_path, tts_segments)
            else:
                final_audio_path = self._assemble_without_bgm(audio_path, tts_segments)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge with video
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(video_path, final_audio_path)
            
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
            if preserve_bgm:
                self._cleanup_temp_files([bgm_path, vocals_path])
            
        except Exception as e:
            logger.error(f"Job {job_id} failed: {e}", exc_info=True)
            self._update_job(job_id,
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
                # Upload audio with retry
                logger.info(f"Uploading audio file (attempt {attempt + 1}/{max_retries}): {audio_path}")
                
                try:
                    audio_file = self.genai_client.upload_file(path=audio_path)
                    logger.info(f"Audio file uploaded successfully: {audio_file.name}")
                except Exception as upload_error:
                    if attempt < max_retries - 1:
                        logger.warning(f"Upload failed (attempt {attempt + 1}), retrying in {retry_delay}s: {upload_error}")
                        time.sleep(retry_delay)
                        retry_delay *= 2  # Exponential backoff
                        continue
                    else:
                        raise Exception(f"Failed to upload audio after {max_retries} attempts: {upload_error}")
                
                # System prompt (simplified version)
                system_prompt = GEMINI_SYSTEM_PROMPT
                
                # Call Gemini API
                model = self.genai_client.GenerativeModel(
                    model_name="models/gemini-2.5-pro",
                    system_instruction=system_prompt
                )
                
                prompt = f"""
                Process the provided audio file with segmentation and translation.
                - Target Language: {target_language}
                - Dialect/Style: {dialect}
                Generate complete JSON output.
                """
                logger.info(f"Calling Gemini API for translation to {target_language} ({dialect})")
                
                try:
                    response = model.generate_content([prompt, audio_file])
                except Exception as api_error:
                    if attempt < max_retries - 1:
                        logger.warning(f"API call failed (attempt {attempt + 1}), retrying in {retry_delay}s: {api_error}")
                        time.sleep(retry_delay)
                        retry_delay *= 2
                        continue
                    else:
                        raise Exception(f"Failed to call Gemini API after {max_retries} attempts: {api_error}")
                
                # Parse JSON
                text = response.text.strip()
                logger.info(f"Gemini response length: {len(text)} characters")
                
                if text.startswith("```json"):
                    text = text[7:]
                if text.endswith("```"):
                    text = text[:-3]
                
                text = text.strip()
                result = json.loads(text)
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
        
        total_segments = len(segments)
        logger.info(f"Processing {total_segments} segments with {settings.tts_max_workers} parallel workers")
        
        def process_single_segment(i, segment):
            """Process a single segment with error handling and retry logic."""
            try:
                # Parse segment data
                if isinstance(segment, dict):
                    start_time = segment.get("start_time")
                    end_time = segment.get("end_time")
                    translated_text = segment.get("translated_text")
                    original_text = segment.get("original_text", "")
                    chunk_id = segment.get("chunk_id", i)
                else:
                    start_time = segment[1]
                    end_time = segment[2]
                    original_text = segment[3]
                    translated_text = segment[4]
                    chunk_id = i
                
                logger.info(f"Processing segment {i+1}/{total_segments}: {start_time:.2f}s - {end_time:.2f}s")
                
                # Extract reference audio segment
                ref_audio_bytes = self._extract_segment_bytes(vocals_path, start_time, end_time)
                
                # Call Modal TTS with timeout handling
                tts_bytes = self.tts_instance.synthesize_speech.remote(
                    translated_text, ref_audio_bytes, original_text
                )
                
                # Save TTS result
                tts_path = f"temp_tts_{chunk_id}.wav"
                with open(tts_path, 'wb') as f:
                    f.write(tts_bytes)
                
                logger.info(f"Completed segment {i+1}/{total_segments}")
                
                return {
                    "start_time": start_time,
                    "end_time": end_time,
                    "tts_audio_path": tts_path,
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
    
    def _merge_audio_video(self, video_path: str, audio_path: str) -> str:
        """Merge audio with video using high-quality encoding."""
        output_path = video_path.replace('.mp4', f'_final_{int(time.time())}.mp4')
        
        # Use high-quality AAC encoding with proper bitrate
        subprocess.run([
            'ffmpeg', '-i', video_path, '-i', audio_path,
            '-c:v', 'copy',  # Copy video stream without re-encoding
            '-c:a', 'aac',   # AAC audio codec
            '-b:a', '192k',  # High-quality audio bitrate
            '-ar', '44100',  # Sample rate
            '-ac', '2',      # Stereo
            '-map', '0:v:0', '-map', '1:a:0',  # Map video from input 0, audio from input 1
            '-shortest',     # Match shortest stream duration
            output_path, '-y'
        ], check=True, capture_output=True)
        
        logger.info(f"Video merged successfully: {output_path}")
        return output_path
    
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
            
            # Assemble audio
            self._update_job(job_id, message="Assembling final audio...")
            if preserve_bgm and bgm_path:
                final_audio_path = self._assemble_with_bgm(bgm_path, tts_segments)
            else:
                final_audio_path = self._assemble_without_bgm(audio_path, tts_segments)
            
            self._update_job(job_id, progress=0.9)
            
            # Merge with video
            self._update_job(job_id, message="Creating final video...")
            final_video_path = self._merge_audio_video(video_path, final_audio_path)
            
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
