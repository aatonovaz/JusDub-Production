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

# ---- Dubbing-optimal inference parameters ----
DUBBING_SEED = 42  # Fixed seed for deterministic, reproducible output
DUBBING_NFE_STEP = 128  # High quality, slower
DUBBING_CFG_STRENGTH = 5.0  # Strong emotion adherence
DUBBING_SWAY_SAMPLING_COEF = -1.0  # Sway sampling coefficient (aggressive early sampling)


def seed_everything(seed=DUBBING_SEED):
    """Set deterministic seed for reproducible inference — matches F5-TTS seed_everything()."""
    import random
    import os
    import torch
    random.seed(seed)
    os.environ["PYTHONHASHSEED"] = str(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False
    print(f"[DEBUG] SEED: Set deterministic seed = {seed}")


def trim_trailing_silence(audio_np, sample_rate=24000, silence_threshold_db=-40, min_silence_ms=50, max_trim_seconds=0.2):
    """Trim ONLY trailing silence/padding from audio using energy-based detection.
    Does NOT trim leading silence to preserve speech onset.
    Returns trimmed audio with debug stats.
    
    Args:
        silence_threshold_db: Silence threshold in dB (default -40dB, less aggressive than -50dB)
        max_trim_seconds: Maximum amount of trailing silence to remove (default 0.2s)
    """
    import numpy as np
    
    original_len = len(audio_np)
    original_duration = original_len / sample_rate
    
    # Convert threshold from dB to linear amplitude
    silence_threshold = 10 ** (silence_threshold_db / 20.0)
    
    # Use a sliding window to detect where meaningful audio ends
    frame_size = int(sample_rate * min_silence_ms / 1000)  # frame size in samples
    if frame_size < 1:
        frame_size = 1
    
    # Find the last frame that exceeds the silence threshold (scan backwards)
    last_active_sample = original_len
    for i in range(original_len - frame_size, -1, -frame_size):
        frame = audio_np[max(0, i):i + frame_size]
        frame_rms = np.sqrt(np.mean(frame ** 2))
        if frame_rms > silence_threshold:
            last_active_sample = min(i + frame_size, original_len)
            break
    else:
        # Entire audio is below threshold — don't trim everything
        last_active_sample = original_len
    
    # Limit max trim to prevent over-trimming
    max_trim_samples = int(max_trim_seconds * sample_rate)
    trailing_trim_samples = original_len - last_active_sample
    if trailing_trim_samples > max_trim_samples:
        last_active_sample = original_len - max_trim_samples
        trailing_trim_samples = max_trim_samples
    
    # NO leading silence trim — preserve speech onset
    trimmed_audio = audio_np[:last_active_sample]
    trimmed_len = len(trimmed_audio)
    trimmed_duration = trimmed_len / sample_rate
    
    print(f"[DEBUG] TRIM SILENCE (TRAILING ONLY): threshold={silence_threshold_db}dB ({silence_threshold:.6f} linear)")
    print(f"[DEBUG] TRIM SILENCE: frame_size={frame_size} samples ({min_silence_ms}ms)")
    print(f"[DEBUG] TRIM SILENCE: max_trim_limit={max_trim_seconds}s ({max_trim_samples} samples)")
    print(f"[DEBUG] TRIM SILENCE: original={original_len} samples ({original_duration:.3f}s)")
    print(f"[DEBUG] TRIM SILENCE: trailing_trimmed={trailing_trim_samples} samples ({trailing_trim_samples/sample_rate:.3f}s)")
    print(f"[DEBUG] TRIM SILENCE: result={trimmed_len} samples ({trimmed_duration:.3f}s)")
    print(f"[DEBUG] TRIM SILENCE: {'NO TRAILING PADDING' if trailing_trim_samples == 0 else f'REMOVED {trailing_trim_samples} trailing samples'}")
    
    return trimmed_audio


def debug_text_representation(text, ref_text):
    """Log the character-level text representation that the model will process.
    IndicF5/F5-TTS uses convert_char_to_pinyin() which keeps Indic scripts as raw
    characters (high phonetic orthography) and converts Chinese to pinyin.
    """
    print(f"\n[DEBUG] --- TEXT REPRESENTATION (CHARACTER-LEVEL) ---")
    
    # Show character-by-character breakdown of input text
    text_chars = list(text)
    print(f"[DEBUG] Input text: '{text}'")
    print(f"[DEBUG] Character count: {len(text_chars)}")
    print(f"[DEBUG] Characters: {text_chars}")
    
    # Show Unicode codepoints for each character
    text_unicode = [(c, f'U+{ord(c):04X}', f'{ord(c)}') for c in text]
    print(f"[DEBUG] Unicode breakdown:")
    for char, code, dec in text_unicode:
        import unicodedata
        try:
            name = unicodedata.name(char)
        except ValueError:
            name = "UNKNOWN"
        print(f"[DEBUG]   '{char}' → {code} (dec={dec}) [{name}]")
    
    # Show ref_text character breakdown
    ref_chars = list(ref_text)
    print(f"\n[DEBUG] Ref text: '{ref_text}'")
    print(f"[DEBUG] Ref character count: {len(ref_chars)}")
    print(f"[DEBUG] Ref characters: {ref_chars}")
    
    # Try to call convert_char_to_pinyin to show how F5-TTS will tokenize it
    try:
        from f5_tts.model.utils import convert_char_to_pinyin
        # F5-TTS concatenates ref_text + gen_text before tokenizing
        combined = ref_text + text
        tokenized = convert_char_to_pinyin([combined])
        print(f"\n[DEBUG] F5-TTS convert_char_to_pinyin result:")
        print(f"[DEBUG]   Input: '{combined}'")
        print(f"[DEBUG]   Output tokens ({len(tokenized[0])} items): {tokenized[0]}")
        print(f"[DEBUG]   Token types: {[type(t).__name__ for t in tokenized[0][:20]]}{'...' if len(tokenized[0]) > 20 else ''}")
        
        # Also tokenize gen_text alone to see its representation
        gen_tokenized = convert_char_to_pinyin([text])
        print(f"[DEBUG]   Gen text alone ({len(gen_tokenized[0])} items): {gen_tokenized[0]}")
    except Exception as e:
        print(f"[DEBUG] Could not call convert_char_to_pinyin: {e}")
        print(f"[DEBUG] (This is expected if f5_tts package structure differs)")
    
    # Try to show vocabulary mapping
    try:
        from f5_tts.model.utils import get_tokenizer
        # IndicF5 likely uses a custom charset vocab
        # Try common dataset names used by IndicF5
        for dataset_name in ['indicf5', 'Emilia_ZH_EN']:
            try:
                vocab_map, vocab_size = get_tokenizer(dataset_name, tokenizer='char')
                if vocab_map:
                    print(f"\n[DEBUG] Vocabulary (dataset={dataset_name}): {vocab_size} tokens")
                    # Show which tokens the text maps to
                    text_token_ids = [vocab_map.get(c, -1) for c in text]
                    print(f"[DEBUG] Text token IDs: {text_token_ids}")
                    oov_chars = [c for c in text if c not in vocab_map]
                    print(f"[DEBUG] OOV characters: {oov_chars if oov_chars else 'None (all in vocab)'}")
                    break
            except Exception:
                continue
    except Exception as e:
        print(f"[DEBUG] Could not inspect vocabulary: {e}")
    
    print(f"[DEBUG] --- END TEXT REPRESENTATION ---\n")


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
        import time
        
        print("=" * 80)
        print("[DEBUG] ===== MODEL LOADING STARTED =====")
        load_start = time.time()
        
        print(f"[DEBUG] Model repo: {MODEL_REPO_ID}")
        print(f"[DEBUG] Cache path: {MODEL_CACHE_PATH}")
        print(f"[DEBUG] PyTorch version: {torch.__version__}")
        print(f"[DEBUG] CUDA available: {torch.cuda.is_available()}")
        if torch.cuda.is_available():
            print(f"[DEBUG] CUDA device count: {torch.cuda.device_count()}")
            print(f"[DEBUG] CUDA device name: {torch.cuda.get_device_name(0)}")
            print(f"[DEBUG] CUDA memory allocated: {torch.cuda.memory_allocated(0) / 1024**2:.1f} MB")
            print(f"[DEBUG] CUDA memory reserved: {torch.cuda.memory_reserved(0) / 1024**2:.1f} MB")
            try:
                props = torch.cuda.get_device_properties(0)
                total_mem = getattr(props, 'total_memory', None) or getattr(props, 'total_mem', 0)
                print(f"[DEBUG] CUDA total memory: {total_mem / 1024**3:.1f} GB")
            except Exception as e:
                print(f"[DEBUG] Could not get CUDA total memory: {e}")
        
        # Load model exactly like the official demo
        self.model = AutoModel.from_pretrained(
            MODEL_REPO_ID, 
            trust_remote_code=True,
            cache_dir=MODEL_CACHE_PATH
        )
        
        # Set device exactly like official demo
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        print(f"[DEBUG] Selected device: {self.device}")
        
        # Move to device exactly like official demo
        self.model = self.model.to(self.device)
        
        # ---- Set optimal dubbing inference parameters on model config ----
        print(f"\n[DEBUG] --- SETTING DUBBING-OPTIMAL INFERENCE PARAMS ---")
        self.model.config.speed = 1.0  # Will be overridden per-call for duration matching
        
        # Try to set nfe_step, cfg_strength, sway_sampling_coef on config
        for param_name, param_value in [
            ('nfe_step', DUBBING_NFE_STEP),
            ('cfg_strength', DUBBING_CFG_STRENGTH),
            ('sway_sampling_coef', DUBBING_SWAY_SAMPLING_COEF),
            ('seed', DUBBING_SEED),
        ]:
            if hasattr(self.model.config, param_name):
                old_val = getattr(self.model.config, param_name)
                setattr(self.model.config, param_name, param_value)
                print(f"[DEBUG]   config.{param_name}: {old_val} -> {param_value} (SET)")
            else:
                setattr(self.model.config, param_name, param_value)
                print(f"[DEBUG]   config.{param_name}: NOT PRESENT -> {param_value} (ADDED)")
        
        print(f"[DEBUG] Dubbing params applied: seed={DUBBING_SEED}, nfe_step={DUBBING_NFE_STEP}, "
              f"cfg_strength={DUBBING_CFG_STRENGTH}, sway_sampling_coef={DUBBING_SWAY_SAMPLING_COEF}")
        
        load_elapsed = time.time() - load_start
        print(f"[DEBUG] Model loaded in {load_elapsed:.2f}s")
        
        # ---- Model architecture introspection (wrapped in try/except — never crash) ----
        try:
            print(f"[DEBUG] Model class: {type(self.model).__name__}")
            print(f"[DEBUG] Model config type: {type(self.model.config).__name__}")
            
            config_dict = vars(self.model.config) if hasattr(self.model.config, '__dict__') else {}
            print(f"[DEBUG] Model config attributes ({len(config_dict)} total):")
            for k, v in sorted(config_dict.items()):
                val_str = str(v)
                if len(val_str) > 200:
                    val_str = val_str[:200] + "..."
                print(f"[DEBUG]   config.{k} = {val_str}")
            
            total_params = sum(p.numel() for p in self.model.parameters())
            print(f"[DEBUG] Total parameters: {total_params:,}")
            
            if torch.cuda.is_available():
                print(f"[DEBUG] GPU memory after load: {torch.cuda.memory_allocated(0) / 1024**2:.1f} MB allocated")
        except Exception as introspect_err:
            print(f"[DEBUG] Introspection error (non-fatal): {introspect_err}")
        
        print("[DEBUG] ===== MODEL LOADING COMPLETE =====")
        print("=" * 80)

    @modal.method()
    def synthesize_speech(
        self,
        text: str,
        ref_audio_bytes: bytes,
        ref_text: str,
        cfg_strength: float = 2.5,
        sway_sampling_coef: float = -1.0,
        nfe_step: int = 32,
    ) -> bytes:
        import tempfile
        import numpy as np
        import soundfile as sf
        import io
        import time
        import torch
        
        synth_start = time.time()
        print("\n" + "=" * 80)
        print("[DEBUG] ===== SYNTHESIZE_SPEECH (DURATION-MATCHED) STARTED =====")
        
        # ---- Step 0: Input validation & inspection ----
        print(f"[DEBUG] --- STEP 0: INPUT INSPECTION ---")
        print(f"[DEBUG] text (type={type(text).__name__}, len={len(text)}): '{text}'")
        print(f"[DEBUG] text repr: {repr(text)}")
        print(f"[DEBUG] ref_text (type={type(ref_text).__name__}, len={len(ref_text)}): '{ref_text}'")
        print(f"[DEBUG] ref_text repr: {repr(ref_text)}")
        print(f"[DEBUG] ref_audio_bytes type: {type(ref_audio_bytes).__name__}")
        print(f"[DEBUG] ref_audio_bytes length: {len(ref_audio_bytes)} bytes ({len(ref_audio_bytes)/1024:.1f} KB)")
        
        # Inspect first bytes for format signature
        header = ref_audio_bytes[:32] if len(ref_audio_bytes) >= 32 else ref_audio_bytes
        print(f"[DEBUG] ref_audio_bytes header (first 32 bytes hex): {header.hex()}")
        print(f"[DEBUG] ref_audio_bytes header (ASCII where printable): {''.join(chr(b) if 32 <= b < 127 else '.' for b in header)}")
        
        # Detect format from magic bytes
        format_hint = "unknown"
        if ref_audio_bytes[:4] == b'RIFF':
            format_hint = "WAV (RIFF)"
        elif ref_audio_bytes[:4] == b'fLaC':
            format_hint = "FLAC"
        elif ref_audio_bytes[:3] == b'ID3' or ref_audio_bytes[:2] == b'\xff\xfb':
            format_hint = "MP3"
        elif ref_audio_bytes[:4] == b'OggS':
            format_hint = "OGG"
        elif ref_audio_bytes[:4] == b'\x1aE\xdf\xa3':
            format_hint = "WebM/MKV (EBML)"
        elif ref_audio_bytes[4:8] == b'ftyp':
            format_hint = "MP4/M4A (ftyp)"
        print(f"[DEBUG] Detected audio format from magic bytes: {format_hint}")
        
        # Validate inputs
        if not ref_audio_bytes or ref_text.strip() == "":
            raise ValueError("Error: Please provide a reference audio and its corresponding text.")
        print(f"[DEBUG] Input validation PASSED")
        
        # ---- Step 1: Decode reference audio ----
        print(f"\n[DEBUG] --- STEP 1: DECODE REFERENCE AUDIO ---")
        decode_start = time.time()
        audio_data, sample_rate = sf.read(io.BytesIO(ref_audio_bytes))
        decode_elapsed = time.time() - decode_start
        
        print(f"[DEBUG] Decoded in {decode_elapsed*1000:.1f}ms")
        print(f"[DEBUG] audio_data type: {type(audio_data).__name__}, dtype: {audio_data.dtype}")
        print(f"[DEBUG] audio_data shape: {audio_data.shape}")
        print(f"[DEBUG] audio_data ndim: {audio_data.ndim}")
        print(f"[DEBUG] Sample rate: {sample_rate} Hz")
        
        num_samples = audio_data.shape[0]
        num_channels = audio_data.shape[1] if audio_data.ndim > 1 else 1
        source_duration = num_samples / sample_rate
        
        print(f"[DEBUG] Channels: {num_channels}")
        print(f"[DEBUG] Total samples: {num_samples:,}")
        print(f"[DEBUG] Source duration: {source_duration:.3f}s")
        print(f"[DEBUG] audio_data min: {audio_data.min():.6f}, max: {audio_data.max():.6f}")
        print(f"[DEBUG] audio_data mean: {audio_data.mean():.6f}, std: {audio_data.std():.6f}")
        print(f"[DEBUG] audio_data RMS: {np.sqrt(np.mean(audio_data**2)):.6f}")
        
        # ---- Step 2: Save reference audio to temp WAV ----
        print(f"\n[DEBUG] --- STEP 2: SAVE REFERENCE TO TEMP WAV ---")
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as temp_audio:
            sf.write(temp_audio.name, audio_data, samplerate=sample_rate, format='WAV')
            temp_audio.flush()
            
            import os
            temp_size = os.path.getsize(temp_audio.name)
            print(f"[DEBUG] Temp file path: {temp_audio.name}")
            print(f"[DEBUG] Temp file size: {temp_size} bytes ({temp_size/1024:.1f} KB)")
            
            # Verify temp file can be re-read
            verify_data, verify_sr = sf.read(temp_audio.name)
            print(f"[DEBUG] Temp file re-read verification: shape={verify_data.shape}, sr={verify_sr}, dtype={verify_data.dtype}")
            print(f"[DEBUG] Temp file re-read match: shapes_match={verify_data.shape == audio_data.shape}, sr_match={verify_sr == sample_rate}")
            
            try:
                # ---- Step 3: Model config state before inference ----
                print(f"\n[DEBUG] --- STEP 3: MODEL STATE BEFORE INFERENCE ---")
                print(f"[DEBUG] Model class: {type(self.model).__name__}")
                print(f"[DEBUG] Model device: {self.device}")
                
                # ---- Step 3b: Text representation debug ----
                debug_text_representation(text, ref_text)
                
                # ---- Step 4: Calculate fix_duration for precise duration matching ----
                print(f"\n[DEBUG] --- STEP 4: CALCULATE fix_duration FOR DURATION MATCHING ---")
                
                # Calculate target mel frames using the IndicF5 internal formula
                target_sample_rate = 24000
                hop_length = 256  # From IndicF5 utils_infer.py
                target_mel_frames = int(source_duration * target_sample_rate / hop_length)
                
                print(f"[DEBUG] Source duration: {source_duration:.3f}s")
                print(f"[DEBUG] Target sample rate: {target_sample_rate} Hz")
                print(f"[DEBUG] Hop length: {hop_length} samples")
                print(f"[DEBUG] Calculated target mel frames: {target_mel_frames}")
                
                # ---- Step 4b: Stability Logic - Dynamic Padding ----
                # Problem 1: Short text/audio causes noise in Flow Matching.
                # Solution: Pad text to minimum length (20 chars) using space + dots.
                original_text_len = len(text)
                target_min_len = 20
                if len(text) < target_min_len:
                    padding_needed = target_min_len - len(text) - 1  # -1 for leading space
                    if padding_needed > 0:
                        padding_dots = "." * padding_needed
                        text = " " + text + padding_dots
                        print(f"[DEBUG] STABILITY: Padded text to {target_min_len} chars (len={len(text)})")
                        print(f"[DEBUG] Original: '{text[1:-padding_needed]}'")
                        print(f"[DEBUG] Padded:   '{text}'")
                    else:
                        text = " " + text + "."
                        print(f"[DEBUG] STABILITY: Minor padding applied: '{text}'")
                
                # ---- Step 5: DOUBLE INFERENCE Strategy ----
                # Pass 1: "Probe" - Generate naturally to measure intrinsic duration.
                # Pass 2: "Target" - Generate with calculated speed + fix_duration.
                
                print(f"\n[DEBUG] --- STEP 5: DOUBLE INFERENCE (Speed Fixing) ---")
                
                # --- PASS 1: Probe Natural Duration ---
                print(f"[DEBUG] >> PASS 1: Probing Natural Duration (speed=1.0, fix_duration=None)")
                
                seed_everything(DUBBING_SEED)
                
                # Config for Pass 1
                self.model.config.speed = 1.0
                self.model.config.fix_duration = None  # Let it flow naturally
                self.model.config.nfe_step = nfe_step
                self.model.config.cfg_strength = cfg_strength
                self.model.config.sway_sampling_coef = sway_sampling_coef
                self.model.config.remove_sil = False
                
                # Monkey-patch Pass 1
                try:
                    import f5_tts.infer.utils_infer as utils_infer
                    utils_infer.nfe_step = nfe_step
                    utils_infer.cfg_strength = cfg_strength
                    utils_infer.sway_sampling_coef = sway_sampling_coef
                    utils_infer.speed = 1.0
                    utils_infer.fix_duration = None
                    utils_infer.remove_sil = False
                except: pass

                t1_start = time.time()
                audio_pass1 = self.model(text, ref_audio_path=temp_audio.name, ref_text=ref_text)
                t1_elapsed = time.time() - t1_start
                
                # Measure Pass 1 Duration (removing start/end silence for accuracy)
                # Simple threshold check
                threshold_linear = 10 ** (-40 / 20) # -40dB
                
                # Convert to float for analysis if needed, but model output is likely int16/float
                # Let's assume audio_pass1 is numpy array. 
                # If int16, scale to float. If float, use as is.
                if audio_pass1.dtype == np.int16:
                   audio_pass1_float = audio_pass1.astype(np.float32) / 32768.0
                else:
                   audio_pass1_float = audio_pass1.astype(np.float32)
                   
                mask1 = np.abs(audio_pass1_float) > threshold_linear
                if np.any(mask1):
                    p1_start = np.argmax(mask1)
                    p1_end = len(mask1) - np.argmax(mask1[::-1])
                    p1_active_samples = p1_end - p1_start
                    p1_active_duration = p1_active_samples / 24000
                else:
                    p1_active_duration = len(audio_pass1) / 24000 # Fallback
                
                print(f"[DEBUG] PASS 1 Result: Total={len(audio_pass1)/24000:.3f}s, Active={p1_active_duration:.3f}s")
                
                # Calculate Speed Ratio
                # Target: source_duration
                # Formula: speed = active_duration / source_duration
                # If active is 10s and source is 5s, we need speed=2.0 (fast).
                speed_ratio = p1_active_duration / source_duration
                
                # Clamp speed for safety
                speed_ratio = max(0.85, min(speed_ratio, 1.15)) # 0.85x to 1.15x as requested
                
                print(f"[DEBUG] Speed Calculation:")
                print(f"[DEBUG]   Natural Active: {p1_active_duration:.3f}s")
                print(f"[DEBUG]   Target Source:  {source_duration:.3f}s")
                print(f"[DEBUG]   Raw Ratio:      {p1_active_duration / source_duration:.3f}")
                print(f"[DEBUG]   Clamped Speed:  {speed_ratio:.3f}")
                
                # --- PASS 2: Generate with Target Speed & Duration ---
                print(f"\n[DEBUG] >> PASS 2: Generating Target (speed={speed_ratio:.3f}, fix_duration={source_duration:.3f}s)")
                
                seed_everything(DUBBING_SEED) # Reset seed for consistency
                
                # Config for Pass 2
                self.model.config.speed = speed_ratio
                self.model.config.fix_duration = source_duration # Enforce exact frame count
                # Note: fix_duration overrules speed for total frames, 
                # but speed might affect internal conditioning if used.
                
                # Monkey-patch Pass 2
                try:
                    utils_infer.speed = speed_ratio
                    utils_infer.fix_duration = source_duration
                except: pass

                t2_start = time.time()
                raw_audio = self.model(text, ref_audio_path=temp_audio.name, ref_text=ref_text)
                t2_elapsed = time.time() - t2_start
                
                print(f"[DEBUG] PASS 2 Completed in {t2_elapsed:.3f}s")
                
                # ---- Step 5a: Shift-Left Strategy (Sync Fix) ----
                print(f"\n[DEBUG] --- STEP 5a: SHIFT-LEFT (SYNC FIX) ---")
                
                # Detect speech start
                if raw_audio.dtype == np.int16:
                   raw_float = raw_audio.astype(np.float32) / 32768.0
                else:
                   raw_float = raw_audio.astype(np.float32)
                   
                mask = np.abs(raw_float) > threshold_linear
                if np.any(mask):
                    first_active = np.argmax(mask)
                else:
                    first_active = 0
                
                start_silence_sec = first_active / 24000
                print(f"[DEBUG] Detected start silence: {start_silence_sec:.3f}s ({first_active} samples)")
                
                if first_active > 0:
                    # SHIFT LEFT: Slice [first_active:]
                    shifted_audio = raw_audio[first_active:]
                    
                    # PAD END: Add 'first_active' zeros to end
                    padding = np.zeros(first_active, dtype=raw_audio.dtype)
                    final_audio = np.concatenate((shifted_audio, padding))
                    
                    print(f"[DEBUG] SHIFT-LEFT APPLIED:")
                    print(f"[DEBUG]   Trimmed start: -{first_active} samples")
                    print(f"[DEBUG]   Padded end:    +{first_active} samples")
                else:
                    final_audio = raw_audio
                    print(f"[DEBUG] No leading silence detected.")

                print(f"[DEBUG] final_audio shape after shift: {final_audio.shape}")
                
                if torch.cuda.is_available():
                    print(f"[DEBUG] GPU memory after inference: {torch.cuda.memory_allocated(0) / 1024**2:.1f} MB allocated")
                
                # Normalize final output
                print(f"\n[DEBUG] --- STEP 5b: NORMALIZE FINAL AUDIO ---")
                print(f"[DEBUG] Pre-normalization dtype: {final_audio.dtype}")
                if final_audio.dtype == np.int16:
                    final_audio = final_audio.astype(np.float32) / 32768.0
                    print(f"[DEBUG] Applied int16->float32 normalization (/32768.0)")
                else:
                    print(f"[DEBUG] No int16 normalization needed (dtype={final_audio.dtype})")
                print(f"[DEBUG] Post-normalization dtype: {final_audio.dtype}")
                print(f"[DEBUG] Post-normalization min: {final_audio.min():.6f}, max: {final_audio.max():.6f}")
                print(f"[DEBUG] Post-normalization mean: {final_audio.mean():.6f}, std: {final_audio.std():.6f}")
                print(f"[DEBUG] Post-normalization RMS: {np.sqrt(np.mean(final_audio**2)):.6f}")
                
                # ---- Step 5c: TRIM TRAILING SILENCE (conservative, max 0.2s) ----
                print(f"\n[DEBUG] --- STEP 5c: TRIM TRAILING SILENCE (CONSERVATIVE) ---")
                pre_trim_len = len(final_audio)
                final_audio = trim_trailing_silence(final_audio, sample_rate=24000)
                post_trim_len = len(final_audio)
                print(f"[DEBUG] Trim result: {pre_trim_len} → {post_trim_len} samples (removed {pre_trim_len - post_trim_len})")
                
                # ---- Step 6: Final duration verification ----
                print(f"\n[DEBUG] --- STEP 6: FINAL DURATION VERIFICATION (POST-TRIM) ---")
                final_duration = len(final_audio) / 24000
                final_diff = abs(final_duration - source_duration)
                final_variance_pct = (final_diff / source_duration * 100) if source_duration > 0 else float('inf')
                
                print(f"[DEBUG] Final audio samples: {len(final_audio):,}")
                print(f"[DEBUG] Final audio duration: {final_duration:.3f}s")
                print(f"[DEBUG] Target (source) duration: {source_duration:.3f}s")
                print(f"[DEBUG] Absolute difference: {final_diff:.3f}s")
                print(f"[DEBUG] Duration variance: {final_variance_pct:.1f}%")
                print(f"[DEBUG] Duration match quality: {'EXCELLENT (<5%)' if final_variance_pct < 5 else 'GOOD (<10%)' if final_variance_pct < 10 else 'ACCEPTABLE (<15%)' if final_variance_pct < 15 else 'NEEDS ADJUSTMENT (>15%)'}")
                
                # ---- Step 8: Encode output WAV to bytes ----
                print(f"\n[DEBUG] --- STEP 8: ENCODE OUTPUT TO WAV BYTES ---")
                buffer = io.BytesIO()
                sf.write(buffer, final_audio, samplerate=24000, format="WAV")
                buffer.seek(0)
                output_bytes = buffer.getvalue()
                
                print(f"[DEBUG] Output WAV size: {len(output_bytes)} bytes ({len(output_bytes)/1024:.1f} KB)")
                output_header = output_bytes[:32]
                print(f"[DEBUG] Output WAV header (hex): {output_header.hex()}")
                print(f"[DEBUG] Output WAV header (ASCII): {''.join(chr(b) if 32 <= b < 127 else '.' for b in output_header)}")
                
                # ---- Summary ----
                total_elapsed = time.time() - synth_start
                print(f"\n[DEBUG] --- SYNTHESIS SUMMARY ---")
                print(f"[DEBUG] Approach: DOUBLE-INFERENCE Speed Fixing")
                print(f"[DEBUG] Input text: '{text}' ({len(text)} chars)")
                print(f"[DEBUG] Ref text: '{ref_text}' ({len(ref_text)} chars)")
                print(f"[DEBUG] Source duration (target): {source_duration:.3f}s")
                try:
                    print(f"[DEBUG] Pass 1 Speed Ratio: {speed_ratio:.3f}")
                except:
                    print(f"[DEBUG] Pass 1 Speed Ratio: N/A")
                print(f"[DEBUG] Final output duration: {final_duration:.3f}s")
                print(f"[DEBUG] Duration error: {final_diff:.3f}s ({final_variance_pct:.1f}%)")
                print(f"[DEBUG] Inference time (Pass 2): {t2_elapsed:.3f}s")
                print(f"[DEBUG] Total wall time: {total_elapsed:.3f}s")
                print(f"[DEBUG] Output size: {len(output_bytes)} bytes")
                print("[DEBUG] ===== SYNTHESIZE_SPEECH COMPLETE =====")
                print("=" * 80 + "\n")
                
                return output_bytes
                
            finally:
                # Clean up temporary file
                try:
                    os.unlink(temp_audio.name)
                    print(f"[DEBUG] Cleaned up temp file: {temp_audio.name}")
                except Exception as cleanup_err:
                    print(f"[DEBUG] Failed to clean up temp file: {cleanup_err}")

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
        import time
        import torch
        
        synth_start = time.time()
        print("\n" + "=" * 80)
        print("[DEBUG] ===== SYNTHESIZE_SPEECH_SIMPLE STARTED =====")
        
        # ---- Step 0: Input inspection ----
        print(f"[DEBUG] --- STEP 0: INPUT INSPECTION ---")
        print(f"[DEBUG] text (len={len(text)}): '{text}'")
        print(f"[DEBUG] ref_text (len={len(ref_text)}): '{ref_text}'")
        print(f"[DEBUG] ref_audio_bytes: {len(ref_audio_bytes)} bytes ({len(ref_audio_bytes)/1024:.1f} KB)")
        header = ref_audio_bytes[:32] if len(ref_audio_bytes) >= 32 else ref_audio_bytes
        print(f"[DEBUG] Audio header (hex): {header.hex()}")
        
        format_hint = "unknown"
        if ref_audio_bytes[:4] == b'RIFF':
            format_hint = "WAV"
        elif ref_audio_bytes[:4] == b'OggS':
            format_hint = "OGG"
        elif ref_audio_bytes[:4] == b'\x1aE\xdf\xa3':
            format_hint = "WebM"
        elif ref_audio_bytes[4:8] == b'ftyp':
            format_hint = "MP4/M4A"
        print(f"[DEBUG] Detected format: {format_hint}")
        
        # Validate inputs
        if not ref_audio_bytes or ref_text.strip() == "":
            raise ValueError("Error: Please provide a reference audio and its corresponding text.")
        
        # ---- Step 1: Decode reference audio ----
        print(f"\n[DEBUG] --- STEP 1: DECODE REFERENCE AUDIO ---")
        decode_start = time.time()
        audio_data, sample_rate = sf.read(io.BytesIO(ref_audio_bytes))
        decode_elapsed = time.time() - decode_start
        
        print(f"[DEBUG] Decoded in {decode_elapsed*1000:.1f}ms")
        print(f"[DEBUG] shape={audio_data.shape}, dtype={audio_data.dtype}, sr={sample_rate}")
        print(f"[DEBUG] Duration: {audio_data.shape[0]/sample_rate:.3f}s, Channels: {audio_data.shape[1] if audio_data.ndim > 1 else 1}")
        print(f"[DEBUG] min={audio_data.min():.6f}, max={audio_data.max():.6f}, mean={audio_data.mean():.6f}, std={audio_data.std():.6f}")
        
        # ---- Step 2: Save to temp WAV ----
        print(f"\n[DEBUG] --- STEP 2: SAVE TO TEMP WAV ---")
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as temp_audio:
            sf.write(temp_audio.name, audio_data, samplerate=sample_rate, format='WAV')
            temp_audio.flush()
            
            import os
            temp_size = os.path.getsize(temp_audio.name)
            print(f"[DEBUG] Temp path: {temp_audio.name}, size: {temp_size} bytes")
            
            try:
                # ---- Step 3: Model state ----
                print(f"\n[DEBUG] --- STEP 3: MODEL STATE ---")
                print(f"[DEBUG] Model: {type(self.model).__name__}, device: {self.device}")
                print(f"[DEBUG] config.speed: {getattr(self.model.config, 'speed', 'NOT SET')}")
                if torch.cuda.is_available():
                    print(f"[DEBUG] GPU memory: {torch.cuda.memory_allocated(0) / 1024**2:.1f} MB")
                
                # ---- Step 3b: Text representation debug ----
                debug_text_representation(text, ref_text)
                
                # ---- Step 4: Inference ----
                print(f"\n[DEBUG] --- STEP 4: INFERENCE ---")
                
                # Set deterministic seed before inference
                seed_everything(DUBBING_SEED)
                
                # Set inference params
                self.model.config.speed = 1.0
                self.model.config.nfe_step = DUBBING_NFE_STEP
                self.model.config.cfg_strength = DUBBING_CFG_STRENGTH
                self.model.config.sway_sampling_coef = DUBBING_SWAY_SAMPLING_COEF
                print(f"[DEBUG] INFERENCE PARAMS: speed={self.model.config.speed}, "
                      f"nfe_step={DUBBING_NFE_STEP}, cfg_strength={DUBBING_CFG_STRENGTH}, "
                      f"sway_sampling_coef={DUBBING_SWAY_SAMPLING_COEF}, seed={DUBBING_SEED}")
                print(f"[DEBUG] Calling model(text='{text}', ref_audio_path='{temp_audio.name}', ref_text='{ref_text}')")
                
                infer_start = time.time()
                audio = self.model(text, ref_audio_path=temp_audio.name, ref_text=ref_text)
                infer_elapsed = time.time() - infer_start
                
                print(f"[DEBUG] Inference completed in {infer_elapsed:.3f}s")
                print(f"[DEBUG] audio type={type(audio).__name__}, dtype={audio.dtype}, shape={audio.shape}")
                print(f"[DEBUG] audio min={audio.min()}, max={audio.max()}")
                print(f"[DEBUG] audio mean={np.mean(audio.astype(np.float64)):.6f}, std={np.std(audio.astype(np.float64)):.6f}")
                print(f"[DEBUG] audio samples: {audio.shape[0]:,}, duration: {audio.shape[0]/24000:.3f}s")
                print(f"[DEBUG] audio first 10: {audio[:10]}")
                print(f"[DEBUG] audio last 10: {audio[-10:]}")
                
                if torch.cuda.is_available():
                    print(f"[DEBUG] GPU memory after inference: {torch.cuda.memory_allocated(0) / 1024**2:.1f} MB")
                
                # ---- Step 5: Normalize ----
                print(f"\n[DEBUG] --- STEP 5: NORMALIZE ---")
                if audio.dtype == np.int16:
                    audio = audio.astype(np.float32) / 32768.0
                    print(f"[DEBUG] Applied int16->float32 normalization")
                else:
                    print(f"[DEBUG] No normalization needed (dtype={audio.dtype})")
                print(f"[DEBUG] Post-norm: dtype={audio.dtype}, min={audio.min():.6f}, max={audio.max():.6f}, RMS={np.sqrt(np.mean(audio**2)):.6f}")
                
                # ---- Step 5b: TRIM TRAILING SILENCE (NO PADDING) ----
                print(f"\n[DEBUG] --- STEP 5b: TRIM SILENCE (ZERO PADDING GUARANTEE) ---")
                pre_trim_len = len(audio)
                audio = trim_trailing_silence(audio, sample_rate=24000)
                post_trim_len = len(audio)
                print(f"[DEBUG] Trim result: {pre_trim_len} → {post_trim_len} samples (removed {pre_trim_len - post_trim_len})")
                
                # ---- Step 6: Encode output ----
                print(f"\n[DEBUG] --- STEP 6: ENCODE OUTPUT ---")
                buffer = io.BytesIO()
                sf.write(buffer, audio, samplerate=24000, format="WAV")
                buffer.seek(0)
                output_bytes = buffer.getvalue()
                
                print(f"[DEBUG] Output WAV size: {len(output_bytes)} bytes ({len(output_bytes)/1024:.1f} KB)")
                
                total_elapsed = time.time() - synth_start
                print(f"\n[DEBUG] --- SIMPLE SYNTHESIS SUMMARY ---")
                print(f"[DEBUG] Total wall time: {total_elapsed:.3f}s")
                print(f"[DEBUG] Inference time: {infer_elapsed:.3f}s")
                print(f"[DEBUG] Output duration: {audio.shape[0]/24000:.3f}s")
                print(f"[DEBUG] Output size: {len(output_bytes)} bytes")
                print("[DEBUG] ===== SYNTHESIZE_SPEECH_SIMPLE COMPLETE =====")
                print("=" * 80 + "\n")
                
                return output_bytes
                
            finally:
                try:
                    os.unlink(temp_audio.name)
                    print(f"[DEBUG] Cleaned up temp file: {temp_audio.name}")
                except Exception as cleanup_err:
                    print(f"[DEBUG] Failed to clean up temp file: {cleanup_err}")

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