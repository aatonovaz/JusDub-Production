# Save this file as test_bgm_separator.py

"""
Testing script for the BGM Separator Modal deployment.
This script validates the deployed function by sending test audio and verifying outputs.
"""

import modal
from pathlib import Path
import time
import sys


def test_with_local_file(audio_path: str):
    """
    Test the deployed separator function with a local audio file.

    Args:
        audio_path: Path to the local audio file to test with.
    """
    print(f"\n{'='*60}")
    print("Testing BGM Separator with local file")
    print(f"{'='*60}\n")

    # Load the deployed app
    print("Loading deployed Modal app...")
    try:
        # Correct way to call a deployed Modal function
        f = modal.Function.from_name("bgm-separator-app", "separate")
    except modal.exception.NotFoundError:
        print("❌ Error: App 'bgm-separator-app' not found.")
        print("Make sure the app is deployed first by running:")
        print("  modal deploy bgm_separator.py")
        sys.exit(1)

    print("✓ App loaded successfully\n")

    # Read the input audio file
    audio_file = Path(audio_path)
    if not audio_file.exists():
        print(f"❌ Error: File '{audio_path}' not found.")
        sys.exit(1)

    print(f"Reading audio file: {audio_file.name}")
    print(f"File size: {audio_file.stat().st_size / 1024 / 1024:.2f} MB\n")

    with open(audio_file, "rb") as f_audio:
        audio_bytes = f_audio.read()

    # Call the deployed function
    print("Calling deployed separation function...")
    print("This may take a few minutes depending on audio length and cold start...\n")

    start_time = time.time()

    try:
        bgm_bytes, vocals_bytes = f.remote(audio_bytes)
        elapsed_time = time.time() - start_time

        print(f"\n✓ Separation completed successfully!")
        print(f"Time taken: {elapsed_time:.2f} seconds\n")

        # Validate outputs
        print("Output validation:")
        print(f"  - BGM size: {len(bgm_bytes) / 1024 / 1024:.2f} MB")
        print(f"  - Vocals size: {len(vocals_bytes) / 1024 / 1024:.2f} MB")

        if len(bgm_bytes) == 0 or len(vocals_bytes) == 0:
            print("\n❌ Warning: One or both outputs are empty!")
            return False

        # Save outputs
        output_dir = Path("test_outputs")
        output_dir.mkdir(exist_ok=True)

        stem_name = audio_file.stem
        bgm_output = output_dir / f"{stem_name}_bgm.wav"
        vocals_output = output_dir / f"{stem_name}_vocals.wav"

        with open(bgm_output, "wb") as f_out:
            f_out.write(bgm_bytes)
        with open(vocals_output, "wb") as f_out:
            f_out.write(vocals_bytes)

        print(f"\n✓ Outputs saved:")
        print(f"  - BGM: {bgm_output}")
        print(f"  - Vocals: {vocals_output}")

        return True

    except Exception as e:
        elapsed_time = time.time() - start_time
        print(f"\n❌ Error during separation (after {elapsed_time:.2f}s):")
        print(f"  {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        return False


def test_with_sample_audio():
    """
    Test with a generated sample audio (sine wave).
    Useful when you don't have a test file handy.
    """
    print(f"\n{'='*60}")
    print("Testing BGM Separator with generated sample audio")
    print(f"{'='*60}\n")

    try:
        import numpy as np
        import wave
        import io
    except ImportError:
        print("❌ Error: numpy is required for generating sample audio")
        print("Install with: pip install numpy")
        sys.exit(1)

    # Generate a simple 5-second stereo sine wave
    print("Generating 5-second sample audio (440 Hz sine wave)...")
    sample_rate = 44100
    duration = 5
    frequency = 440

    t = np.linspace(0, duration, int(sample_rate * duration))
    audio_data = np.sin(2 * np.pi * frequency * t)

    # Convert to 16-bit PCM
    audio_data = (audio_data * 32767).astype(np.int16)

    # Create WAV file in memory
    buffer = io.BytesIO()
    with wave.open(buffer, 'wb') as wav_file:
        wav_file.setnchannels(2)  # Stereo
        wav_file.setsampwidth(2)  # 16-bit
        wav_file.setframerate(sample_rate)
        # Duplicate mono to stereo
        stereo_data = np.column_stack((audio_data, audio_data))
        wav_file.writeframes(stereo_data.tobytes())

    audio_bytes = buffer.getvalue()
    print(f"✓ Generated audio size: {len(audio_bytes) / 1024:.2f} KB\n")

    # Load the deployed app
    print("Loading deployed Modal app...")
    try:
        f = modal.Function.from_name("bgm-separator-app", "separate")
    except modal.exception.NotFoundError:
        print("❌ Error: App 'bgm-separator-app' not found.")
        print("Make sure the app is deployed first.")
        sys.exit(1)

    print("✓ App loaded successfully\n")

    # Call the function
    print("Calling deployed separation function...")
    start_time = time.time()

    try:
        bgm_bytes, vocals_bytes = f.remote(audio_bytes)
        elapsed_time = time.time() - start_time

        print(f"\n✓ Separation completed successfully!")
        print(f"Time taken: {elapsed_time:.2f} seconds\n")

        print("Output validation:")
        print(f"  - BGM size: {len(bgm_bytes) / 1024:.2f} KB")
        print(f"  - Vocals size: {len(vocals_bytes) / 1024:.2f} KB")

        return True

    except Exception as e:
        elapsed_time = time.time() - start_time
        print(f"\n❌ Error during separation (after {elapsed_time:.2f}s):")
        print(f"  {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        return False


def test_error_handling():
    """
    Test error handling with invalid inputs.
    """
    print(f"\n{'='*60}")
    print("Testing error handling")
    print(f"{'='*60}\n")

    # Load the deployed app
    try:
        f = modal.Function.from_name("bgm-separator-app", "separate")
    except modal.exception.NotFoundError:
        print("❌ Error: App not found. Skipping error handling tests.")
        return False

    print("Test 1: Empty bytes input")
    try:
        result = f.remote(b"")
        print("❌ Should have raised an error for empty input")
        return False
    except Exception as e:
        print(f"✓ Correctly raised error: {type(e).__name__}")

    print("\nTest 2: Invalid audio data")
    try:
        result = f.remote(b"not valid audio data")
        print("❌ Should have raised an error for invalid audio")
        return False
    except Exception as e:
        print(f"✓ Correctly raised error: {type(e).__name__}")

    return True


def main():
    """
    Main test runner.
    """
    print("\n" + "="*60)
    print("BGM Separator Modal Function Test Suite")
    print("="*60)

    # Check if a file path was provided
    if len(sys.argv) > 1:
        audio_path = sys.argv[1]
        success = test_with_local_file(audio_path)
    else:
        print("\nNo audio file provided. Testing with generated sample audio.")
        print("Usage: python test_bgm_separator.py <path_to_audio_file>\n")
        success = test_with_sample_audio()

    # Run error handling tests
    print("\n" + "="*60)
    print("Running additional tests...")
    print("="*60)
    error_test_success = test_error_handling()

    # Summary
    print(f"\n{'='*60}")
    print("Test Summary")
    print(f"{'='*60}")
    print(f"Main test: {'✓ PASSED' if success else '❌ FAILED'}")
    print(f"Error handling: {'✓ PASSED' if error_test_success else '❌ FAILED'}")
    print(f"{'='*60}\n")

    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()