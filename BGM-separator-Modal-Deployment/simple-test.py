# Save as: test_bgm_separator_min.py
"""
Minimal test script for deployed Modal BGM Separator
- Takes one audio file as input
- Calls deployed function
- Saves outputs (BGM + Vocals) in ./outputs/
- Logs progress and prints final paths
"""

import sys
import time
import modal
from pathlib import Path

def log(msg: str):
    print(f"[LOG] {msg}")

def main():
    if len(sys.argv) != 2:
        print("Usage: python test_bgm_separator_min.py <path_to_audio_file>")
        sys.exit(1)

    audio_path = Path(sys.argv[1]).expanduser().resolve()
    if not audio_path.exists():
        print(f"[ERROR] Input file not found: {audio_path}")
        sys.exit(1)

    log(f"Input file: {audio_path.name}")
    log(f"Size: {audio_path.stat().st_size / 1024 / 1024:.2f} MB")

    # Load deployed Modal function
    try:
        log("Connecting to deployed Modal function...")
        separator_fn = modal.Function.from_name("bgm-separator-app", "separate")
        log("Connected successfully.")
    except Exception as e:
        print(f"[ERROR] Could not connect to deployed function: {e}")
        sys.exit(1)

    # Read audio bytes
    audio_bytes = audio_path.read_bytes()

    # Call the remote function
    log("Starting separation process...")
    start_time = time.time()
    try:
        bgm_bytes, vocals_bytes = separator_fn.remote(audio_bytes)
    except Exception as e:
        print(f"[ERROR] Separation failed: {e}")
        sys.exit(1)
    elapsed = time.time() - start_time
    log(f"Separation completed in {elapsed:.2f} seconds")

    # Create outputs folder
    output_dir = Path(__file__).parent / "outputs"
    output_dir.mkdir(exist_ok=True)

    # Save outputs
    bgm_path = output_dir / f"{audio_path.stem}_bgm.wav"
    vocals_path = output_dir / f"{audio_path.stem}_vocals.wav"
    bgm_path.write_bytes(bgm_bytes)
    vocals_path.write_bytes(vocals_bytes)

    # Final output
    log("Outputs saved successfully:")
    print(f"BGM Path:    {bgm_path.resolve()}")
    print(f"Vocals Path: {vocals_path.resolve()}")

if __name__ == "__main__":
    main()