# Save this file as bgm_separator.py

import modal
import subprocess
from pathlib import Path

# Define the container image with all necessary dependencies and model files.
# The model is downloaded during the image build process for faster cold starts.
separator_image = (
    modal.Image.debian_slim(python_version="3.10")
    # Install system packages for downloading and audio processing.
    .apt_install("aria2", "ffmpeg")
    .pip_install(
        # Latest version includes the overlap_add tensor mismatch fix (GitHub #113)
        "audio-separator[gpu]",
        "torch",
        "torchaudio",
        "numpy",
        "soundfile",  # For defensive audio pre-processing
    )
    .run_commands(
        # Create a directory for the models
        "mkdir -p /models",
        # Download the required model files using the now-installed aria2c
        "aria2c https://huggingface.co/Eddycrack864/Drumsep/resolve/main/modelo_final.th -d /models -o drumsep.th",
        "aria2c https://github.com/TRvlvr/model_repo/releases/download/all_public_uvr_models/model_bs_roformer_ep_317_sdr_12.9755.ckpt -d /models -o model_bs_roformer_ep_317_sdr_12.9755.ckpt",
    )
)

app = modal.App(
    "bgm-separator-app",
    image=separator_image,
)

ROFORMER_MODEL = "model_bs_roformer_ep_317_sdr_12.9755.ckpt"

# Chunk size used by the BS-Roformer model: 8 seconds at 44.1kHz
CHUNK_SAMPLES_44100 = 44100 * 8  # 352800 samples


def _pad_audio_to_safe_length(input_path: Path) -> None:
    """
    Normalize audio to 44.1kHz and pad to a length that's a clean multiple of
    the BS-Roformer model's chunk size (352800 samples = 8s at 44.1kHz).

    The model internally resamples all audio to 44.1kHz, so padding at the
    original sample rate won't help — we must ensure alignment at 44.1kHz.
    """
    import soundfile as sf
    import numpy as np
    import librosa

    TARGET_SR = 44100
    CHUNK_SIZE = TARGET_SR * 8  # 352800 samples — the model's fixed chunk size

    data, sr = sf.read(str(input_path))

    # Step 1: Resample to 44.1kHz if needed (model always works at 44.1kHz internally)
    if sr != TARGET_SR:
        print(f"Resampling audio from {sr}Hz to {TARGET_SR}Hz for model compatibility.")
        # librosa expects (samples,) or (samples, channels) — transpose if multi-channel
        if data.ndim == 2:
            # librosa wants (channels, samples) for multi-channel
            data = librosa.resample(data.T, orig_sr=sr, target_sr=TARGET_SR).T
        else:
            data = librosa.resample(data, orig_sr=sr, target_sr=TARGET_SR)
        sr = TARGET_SR

    # Step 2: Pad to a clean multiple of the chunk size
    total_samples = len(data)
    remainder = total_samples % CHUNK_SIZE
    if remainder == 0:
        print(f"Audio ({total_samples} samples @ {sr}Hz) is already chunk-aligned. No padding needed.")
    else:
        pad_length = CHUNK_SIZE - remainder
        print(f"Audio ({total_samples} samples @ {sr}Hz) has remainder {remainder}. "
              f"Padding with {pad_length} silent samples.")
        if data.ndim == 1:
            data = np.pad(data, (0, pad_length), mode='constant')
        else:
            data = np.pad(data, ((0, pad_length), (0, 0)), mode='constant')

    sf.write(str(input_path), data, sr)




@app.function(
    gpu="L40S",
    # Use a fresh container for each job for maximum reliability.
    max_inputs=1,
    timeout=600,  # 10 minutes
)
def separate(audio_bytes: bytes) -> tuple[bytes, bytes]:
    """
    Separates vocals and background music from an audio file.

    Args:
        audio_bytes: The input audio file as bytes.

    Returns:
        A tuple containing (background_music_bytes, vocals_bytes).
    """
    import tempfile
    import uuid

    with tempfile.TemporaryDirectory() as tmpdir:
        temp_path = Path(tmpdir)
        job_id = str(uuid.uuid4())
        input_path = temp_path / f"{job_id}_input.wav"

        with open(input_path, "wb") as f:
            f.write(audio_bytes)

        # Defensive: pad audio to safe chunk-aligned length to prevent
        # overlap_add tensor mismatch on edge-case audio lengths
        _pad_audio_to_safe_length(input_path)

        command = [
            "audio-separator",
            str(input_path),
            f"--model_filename={ROFORMER_MODEL}",
            f"--model_file_dir=/models",
            f"--output_dir={str(temp_path)}",
            "--output_format=wav",
        ]
        print("Starting BGM separation...")

        try:
            subprocess.run(
                command, check=True, capture_output=True, text=True, encoding="utf-8"
            )
        except subprocess.CalledProcessError as e:
            print("BGM separation command failed.")
            print("Return Code:", e.returncode)
            print("Stdout:", e.stdout)
            print("Stderr:", e.stderr)
            raise

        print("BGM separation complete.")

        # Dynamically find the output files.
        # The tool generates two new .wav files in the temp directory.
        output_files = sorted(
            [p for p in temp_path.glob("*.wav") if p.name != input_path.name]
        )

        print(f"Found output files: {output_files}")

        if len(output_files) != 2:
            raise FileNotFoundError(
                f"Expected 2 output files, but found {len(output_files)}. "
                "The separation process may have failed to produce the correct stems."
            )

        # By convention of the tool, the accompaniment/BGM comes first alphabetically.
        bgm_path = output_files[0]
        vocals_path = output_files[1]

        bgm_bytes = bgm_path.read_bytes()
        vocals_bytes = vocals_path.read_bytes()

        return bgm_bytes, vocals_bytes