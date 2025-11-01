# Save this file as indicf5_official_modal.py

import modal
from pathlib import Path
import io

tts_image = (
    modal.Image.debian_slim(python_version="3.10")
    .apt_install("git", "ffmpeg")
    .pip_install(
        "torch>=2.0.0",
        "torchaudio>=2.0.0", 
        "torchcodec",
        "transformers<4.50",  # Exact version from requirements.txt
        "soundfile",
        "safetensors",
        "huggingface_hub",
        "hf_transfer",
        "numpy<=1.26.4",  # Exact version constraint
        "requests",
        "git+https://github.com/ai4bharat/IndicF5.git",  # Official repo
    )
    .env({"HF_HUB_ENABLE_HF_TRANSFER": "1"})
)

app = modal.App(
    "indicf5-official",
    image=tts_image,
)

model_cache_volume = modal.Volume.from_name(
    "indicf5-official-cache", create_if_missing=True
)
MODEL_CACHE_PATH = "/model_cache"
MODEL_REPO_ID = "ai4bharat/IndicF5"  # Official model ID

@app.function(volumes={MODEL_CACHE_PATH: model_cache_volume}, secrets=[modal.Secret.from_name("huggingface-secret")])
def download_model():
    from transformers import AutoModel
    
    model = AutoModel.from_pretrained(
        MODEL_REPO_ID, 
        trust_remote_code=True, 
        cache_dir=MODEL_CACHE_PATH
    )
    print(f"Model downloaded successfully to {MODEL_CACHE_PATH}")

@app.cls(
    gpu="L40S",
    volumes={MODEL_CACHE_PATH: model_cache_volume},
    enable_memory_snapshot=True,
    secrets=[modal.Secret.from_name("huggingface-secret")],
    timeout=180,
)
class IndicF5TTS:
    @modal.enter()
    def load_model(self):
        import torch
        from transformers import AutoModel
        
        print("Loading IndicF5 model...")
        
        # Load model exactly like the official demo
        self.model = AutoModel.from_pretrained(
            MODEL_REPO_ID, 
            trust_remote_code=True,
            cache_dir=MODEL_CACHE_PATH
        )
        
        # Set device exactly like official demo
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        print("Device", self.device)
        
        # Move to device exactly like official demo
        self.model = self.model.to(self.device)
        
        print("Model loaded successfully.")

    @modal.method()
    def synthesize_speech(
        self,
        text: str,
        ref_audio_bytes: bytes,
        ref_text: str,
    ) -> bytes:
        import tempfile
        import numpy as np
        import soundfile as sf
        import io
        
        # Validate inputs exactly like official demo
        if not ref_audio_bytes or ref_text.strip() == "":
            raise ValueError("Error: Please provide a reference audio and its corresponding text.")
        
        # Load reference audio from bytes
        audio_data, sample_rate = sf.read(io.BytesIO(ref_audio_bytes))
        
        # Calculate source duration for double inference logic
        source_duration = len(audio_data) / sample_rate
        print(f"Source audio duration: {source_duration:.3f}s")
        
        # Save reference audio directly without resampling (exact match to official)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as temp_audio:
            sf.write(temp_audio.name, audio_data, samplerate=sample_rate, format='WAV')
            temp_audio.flush()
            
            try:
                # DOUBLE INFERENCE LOGIC - Step 1: Generate at speed=1.0 to measure duration
                print("Step 1: Generating test audio at speed=1.0 to measure target duration...")
                self.model.config.speed = 1.0
                
                audio_test = self.model(text, ref_audio_path=temp_audio.name, ref_text=ref_text)
                
                # Normalize test audio like official demo
                if audio_test.dtype == np.int16:
                    audio_test = audio_test.astype(np.float32) / 32768.0
                
                # Calculate target duration (IndicF5 outputs at 24kHz)
                target_duration = len(audio_test) / 24000
                print(f"Target audio duration: {target_duration:.3f}s")
                
                # Step 2: Compute required speed to match source duration
                required_speed = target_duration / (source_duration + 1e-6)  # Add small epsilon to avoid division by zero
                print(f"Required speed adjustment: {required_speed:.3f}x")
                
                # Step 3: Generate final audio with exact duration match
                print("Step 2: Generating final audio with speed adjustment...")
                self.model.config.speed = float(required_speed)
                
                final_audio = self.model(text, ref_audio_path=temp_audio.name, ref_text=ref_text)
                
                # Normalize final output exactly like official demo
                if final_audio.dtype == np.int16:
                    final_audio = final_audio.astype(np.float32) / 32768.0
                
                # Verify final duration
                final_duration = len(final_audio) / 24000
                print(f"Final audio duration: {final_duration:.3f}s (target: {source_duration:.3f}s)")
                print(f"Duration difference: {abs(final_duration - source_duration):.3f}s")
                
                # Convert to bytes for return
                buffer = io.BytesIO()
                sf.write(buffer, final_audio, samplerate=24000, format="WAV")
                buffer.seek(0)
                
                return buffer.getvalue()
                
            finally:
                # Clean up temporary file
                import os
                try:
                    os.unlink(temp_audio.name)
                except:
                    pass

    @modal.method() 
    def synthesize_speech_simple(
        self,
        text: str,
        ref_audio_bytes: bytes,
        ref_text: str,
    ) -> bytes:
        """Simple synthesis without double inference - like original official demo"""
        import tempfile
        import numpy as np
        import soundfile as sf
        import io
        
        # Validate inputs exactly like official demo
        if not ref_audio_bytes or ref_text.strip() == "":
            raise ValueError("Error: Please provide a reference audio and its corresponding text.")
        
        # Load reference audio from bytes
        audio_data, sample_rate = sf.read(io.BytesIO(ref_audio_bytes))
        
        # Save reference audio directly without resampling (exact match to official)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as temp_audio:
            sf.write(temp_audio.name, audio_data, samplerate=sample_rate, format='WAV')
            temp_audio.flush()
            
            try:
                # Call model exactly like official demo - simple and direct
                audio = self.model(text, ref_audio_path=temp_audio.name, ref_text=ref_text)
                
                # Normalize output exactly like official demo
                if audio.dtype == np.int16:
                    audio = audio.astype(np.float32) / 32768.0
                
                # Convert to bytes for return
                buffer = io.BytesIO()
                sf.write(buffer, audio, samplerate=24000, format="WAV")
                buffer.seek(0)
                
                return buffer.getvalue()
                
            finally:
                # Clean up temporary file
                import os
                try:
                    os.unlink(temp_audio.name)
                except:
                    pass

# Test function with official examples
@app.function()
def test_with_official_examples():
    """Test using the exact examples from official demo"""
    import requests
    import io
    import soundfile as sf
    
    tts = IndicF5TTS()
    
    # Official examples from the demo
    EXAMPLES = [
        {
            "audio_name": "PAN_F (Happy)",
            "audio_url": "https://github.com/AI4Bharat/IndicF5/raw/refs/heads/main/prompts/PAN_F_HAPPY_00002.wav",
            "ref_text": "ਇੱਕ ਗ੍ਰਾਹਕ ਨੇ ਸਾਡੀ ਬੇਮਿਸਾਲ ਸੇਵਾ ਬਾਰੇ ਦਿਲੋਂਗਵਾਹੀ ਦਿੱਤੀ ਜਿਸ ਨਾਲ ਸਾਨੂੰ ਅਨੰਦ ਮਹਿਸੂਸ ਹੋਇਆ।",
            "synth_text": "मैं बिना किसी चिंता के अपने दोस्तों को अपने ऑटोमोबाइल एक्सपर्ट के पास भेज देता हूँ क्योंकि मैं जानता हूँ कि वह निश्चित रूप से उनकी सभी जरूरतों पर खरा उतरेगा।"
        },
        {
            "audio_name": "TAM_F (Happy)",
            "audio_url": "https://github.com/AI4Bharat/IndicF5/raw/refs/heads/main/prompts/TAM_F_HAPPY_00001.wav",
            "ref_text": "நான் நெனச்ச மாதிரியே அமேசான்ல பெரிய தள்ளுபடி வந்திருக்கு. கம்மி காசுக்கே அந்தப் புது சேம்சங் மாடல வாங்கிடலாம்.",
            "synth_text": "ഭക്ഷണത്തിന് ശേഷം തൈര് സാദം കഴിച്ചാൽ ഒരു ഉഷാറാണ്!"
        }
    ]
    
    results = []
    
    for i, example in enumerate(EXAMPLES):
        try:
            print(f"\nTesting example {i+1}: {example['audio_name']}")
            
            # Download reference audio
            response = requests.get(example["audio_url"], timeout=30)
            if response.status_code == 200:
                print(f"Downloaded {len(response.content)} bytes of reference audio")
                
                # Test synthesis with double inference (duration matching)
                result = tts.synthesize_speech.remote(
                    example["synth_text"],
                    response.content,
                    example["ref_text"]
                )
                
                print(f"Generated {len(result)} bytes of synthesized audio with duration matching")
                results.append({
                    "example": example["audio_name"],
                    "success": True,
                    "size": len(result)
                })
                
            else:
                print(f"Failed to download audio: {response.status_code}")
                results.append({
                    "example": example["audio_name"],
                    "success": False,
                    "error": f"Download failed: {response.status_code}"
                })
                
        except Exception as e:
            print(f"Error testing example {i+1}: {e}")
            results.append({
                "example": example["audio_name"],
                "success": False,
                "error": str(e)
            })
    
    return results

# Enhanced synthesis endpoint with duration matching
@app.function()
def synthesize_with_duration_matching(text: str, ref_audio_url: str, ref_text: str):
    """Synthesis endpoint with double inference for exact duration matching"""
    import requests
    
    tts = IndicF5TTS()
    
    # Download reference audio
    response = requests.get(ref_audio_url)
    if response.status_code != 200:
        raise ValueError(f"Failed to download reference audio: {response.status_code}")
    
    # Synthesize with double inference
    result = tts.synthesize_speech.remote(text, response.content, ref_text)
    
    return result

# Simple synthesis endpoint (like original official demo)
@app.function()
def synthesize_simple(text: str, ref_audio_url: str, ref_text: str):
    """Simple synthesis endpoint without duration matching"""
    import requests
    
    tts = IndicF5TTS()
    
    # Download reference audio
    response = requests.get(ref_audio_url)
    if response.status_code != 200:
        raise ValueError(f"Failed to download reference audio: {response.status_code}")
    
    # Synthesize simple
    result = tts.synthesize_speech_simple.remote(text, response.content, ref_text)
    
    return result

# Local development function to compare both methods
@app.local_entrypoint()
def main():
    """Local test that compares simple vs duration-matched synthesis"""
    
    # Test with the first official example
    text = "मैं बिना किसी चिंता के अपने दोस्तों को अपने ऑटोमोबाइल एक्सपर्ट के पास भेज देता हूँ।"
    ref_audio_url = "https://github.com/AI4Bharat/IndicF5/raw/refs/heads/main/prompts/PAN_F_HAPPY_00002.wav"
    ref_text = "ਇੱਕ ਗ੍ਰਾਹਕ ਨੇ ਸਾਡੀ ਬੇਮਿਸਾਲ ਸੇਵਾ ਬਾਰੇ ਦਿਲੋਂਗਵਾਹੀ ਦਿੱਤੀ ਜਿਸ ਨਾਲ ਸਾਨੂੰ ਅਨੰਦ ਮਹਿਸੂਸ ਹੋਇਆ।"
    
    print("Testing simple synthesis (like official demo)...")
    result_simple = synthesize_simple.remote(text, ref_audio_url, ref_text)
    
    print("Testing synthesis with duration matching (double inference)...")
    result_matched = synthesize_with_duration_matching.remote(text, ref_audio_url, ref_text)
    
    # Save both results locally
    with open("synthesized_simple.wav", "wb") as f:
        f.write(result_simple)
    
    with open("synthesized_duration_matched.wav", "wb") as f:
        f.write(result_matched)
    
    print(f"Simple synthesis: {len(result_simple)} bytes - saved as 'synthesized_simple.wav'")
    print(f"Duration-matched synthesis: {len(result_matched)} bytes - saved as 'synthesized_duration_matched.wav'")
    print("Compare the two files to see the difference in duration matching!")