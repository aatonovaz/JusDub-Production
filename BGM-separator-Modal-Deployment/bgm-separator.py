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
        "audio-separator[gpu]==0.17.5",
        "torch==2.1.2",
        "torchaudio==2.1.2",
        "numpy<2.0",  # Pin numpy to a version compatible with torch 2.1.2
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

        # **FIX:** Instead of assuming filenames, dynamically find the output files.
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