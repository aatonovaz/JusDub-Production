# Save as: test_indicf5_advanced.py
"""
Advanced test script for IndicF5 TTS Modal deployment.
Supports both simple and duration-matched synthesis.
"""

import sys
import time
import modal
import soundfile as sf
from pathlib import Path

def log(msg: str):
    print(f"[LOG] {msg}")

def get_audio_duration(audio_path: Path) -> float:
    """Get duration of audio file in seconds"""
    try:
        import soundfile as sf
        data, sample_rate = sf.read(str(audio_path))
        return len(data) / sample_rate
    except ImportError:
        # Fallback if soundfile not available locally
        return 3.0  # Default duration

def main():
    if len(sys.argv) < 4 or len(sys.argv) > 5:
        print("Usage: python test_indicf5_advanced.py <text> <path_to_ref_audio> <ref_text> [method]")
        print("\nMethods:")
        print("  matched  - Duration-matched synthesis (default)")
        print("  simple   - Simple synthesis (like official demo)")
        print("\nExample:")
        print('python test_indicf5_advanced.py "Hello world" ./reference.wav "Reference audio text" matched')
        sys.exit(1)

    text = sys.argv[1]
    ref_audio_path = Path(sys.argv[2]).expanduser().resolve()
    ref_text = sys.argv[3]
    method = sys.argv[4] if len(sys.argv) == 5 else "matched"

    if method not in ["matched", "simple"]:
        print(f"[ERROR] Invalid method '{method}'. Use 'matched' or 'simple'")
        sys.exit(1)

    if not ref_audio_path.exists():
        print(f"[ERROR] Reference audio not found: {ref_audio_path}")
        sys.exit(1)

    # Get reference audio duration
    ref_duration = get_audio_duration(ref_audio_path)
    
    log(f"Reference audio: {ref_audio_path.name} (duration: {ref_duration:.2f}s)")
    log(f"Reference text: {ref_text}")
    log(f"Synthesis text: {text}")
    log(f"Synthesis method: {method}")

    # Connect to deployed TTS
    try:
        log("Connecting to deployed IndicF5 TTS app...")
        TTSClass = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
        tts = TTSClass()
        log("Connected successfully.")
    except Exception as e:
        print(f"[ERROR] Could not connect to deployed app: {e}")
        print("[INFO] Make sure the app is deployed with: modal deploy indicf5_official_modal.py")
        sys.exit(1)

    # Read reference audio
    ref_audio_bytes = ref_audio_path.read_bytes()
    
    log(f"Starting TTS synthesis ({method})...")
    start = time.time()

    try:
        if method == "matched":
            # Duration-matched synthesis with double inference
            output_audio_bytes = tts.synthesize_speech.remote(text, ref_audio_bytes, ref_text)
        else:
            # Simple synthesis like official demo
            output_audio_bytes = tts.synthesize_speech_simple.remote(text, ref_audio_bytes, ref_text)
    except Exception as e:
        print(f"[ERROR] TTS synthesis failed: {e}")
        sys.exit(1)

    elapsed = time.time() - start
    log(f"Synthesis completed in {elapsed:.2f} seconds")
    log(f"Generated {len(output_audio_bytes)} bytes of audio data")

    # Create outputs folder
    output_dir = Path(__file__).parent / "outputs"
    output_dir.mkdir(exist_ok=True)

    # Save with method in filename
    timestamp = int(time.time())
    out_path = output_dir / f"tts_{method}_{timestamp}.wav"
    out_path.write_bytes(output_audio_bytes)

    # Try to get output duration for comparison
    try:
        output_duration = get_audio_duration(out_path)
        log(f"Output duration: {output_duration:.2f}s")
        if method == "matched":
            duration_diff = abs(output_duration - ref_duration)
            log(f"Duration difference: {duration_diff:.3f}s")
            if duration_diff < 0.1:
                log("✅ Duration matching successful!")
            else:
                log("⚠️ Duration matching may need adjustment")
    except:
        log("Could not analyze output duration locally")

    log("Output saved successfully:")
    print(f"Synthesized Audio Path: {out_path.resolve()}")

if __name__ == "__main__":
    main()