"""
==============================================================================
Modal Audio Timestamper - Client Script
==============================================================================

A simple Python script to call the deployed AudioToSRT Modal function.
This script reads an audio file, sends it along with a transcript to the
Modal serverless function, and saves the generated SRT subtitle file.

USAGE
-----
    python call_modal_srt.py

REQUIREMENTS
------------
    - Modal CLI installed and authenticated (`pip install modal` + `modal setup`)
    - The audio-to-srt app deployed (`modal deploy modal-deployment.py`)

==============================================================================
"""

import modal
from pathlib import Path


def generate_srt_from_modal(
    audio_path: str | Path,
    transcript: list[str],
    language: str = "english",
    output_path: str | Path | None = None,
) -> str:
    """
    Generate SRT subtitles using the deployed Modal AudioToSRT function.

    Args:
        audio_path: Path to the audio file (any format ffmpeg supports)
        transcript: List of text segments to align with the audio.
                    Each string becomes one SRT entry.
        language: Language name or ISO code (e.g., "hindi", "telugu", "english")
        output_path: Optional path to save the SRT file. If None, returns content only.

    Returns:
        SRT file content as a string

    Example:
        >>> srt = generate_srt_from_modal(
        ...     audio_path="audio.mp3",
        ...     transcript=["First line.", "Second line.", "Third line."],
        ...     language="english",
        ...     output_path="output.srt"
        ... )
    """
    audio_path = Path(audio_path)
    if not audio_path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    # Read audio file as bytes
    with open(audio_path, "rb") as f:
        audio_bytes = f.read()

    print(f"📁 Audio file: {audio_path}")
    print(f"📊 Audio size: {len(audio_bytes) / 1024:.2f} KB")
    print(f"📝 Transcript segments: {len(transcript)}")
    print(f"🌐 Language: {language}")
    print(f"\n⏳ Calling Modal function...")

    # Get the deployed function using modal.Cls.from_name
    AudioToSRT = modal.Cls.from_name("audio-to-srt", "AudioToSRT")
    generator = AudioToSRT()

    # Call the remote method
    srt_content = generator.generate_srt.remote(
        audio_bytes=audio_bytes,
        transcript=transcript,
        language=language,
    )

    print(f"✅ SRT generated successfully!")

    # Save to file if output path provided
    if output_path:
        output_path = Path(output_path)
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(srt_content)
        print(f"💾 Saved to: {output_path}")

    return srt_content


def main():
    """
    Example usage with hardcoded inputs.
    Modify these values to match your audio and transcript.
    """
    # ============================================
    # CONFIGURE THESE VALUES FOR YOUR USE CASE
    # ============================================

    # Path to your audio file
    AUDIO_FILE = r"C:\Projects\Modal-Audio_Timestamper\predub.mp3"

    # Your transcript - each item becomes one SRT entry
    TRANSCRIPT = [
        "ఈ ఫోన్స్ అన్నీ మనకి 30,000 రూపాయల లోపే వస్తున్నాయి.",
        "30,000 రూపాయల లోపు అసలు ఏ ఫోన్ కొనాలి?",
        "ఒకవేళ మీరు ఆటగాళ్లు, గేమ్స్ ఆడతారు,పొద్దున్న నుంచి సాయంత్రం దాకా మేము గేమింగ్ తప్పితే ఇంకేమీ ఆడము మా ఫోన్లో అనుకుంటే,",
        "రెండు ఫోన్స్ ఉన్నాయి అక్కడ ఆప్షన్స్.",
        "ఒకటి ఐకూ నియో టెన్, ఇంకొకటి వచ్చేసరికి పోకో ఎఫ్ సెవెన్.",
        "రెండూ 8s Gen 4 ప్రాసెసర్ తోనే వస్తున్నాయి.",
    ]

    # Language of the audio
    LANGUAGE = "telugu"

    # Output file path
    OUTPUT_FILE = r"C:\Projects\Modal-Audio_Timestamper\output1.srt"

    # ============================================
    # RUN THE SRT GENERATION
    # ============================================

    try:
        srt_content = generate_srt_from_modal(
            audio_path=AUDIO_FILE,
            transcript=TRANSCRIPT,
            language=LANGUAGE,
            output_path=OUTPUT_FILE,
        )

        print("\n" + "=" * 60)
        print("GENERATED SRT CONTENT:")
        print("=" * 60)
        print(srt_content)

    except FileNotFoundError as e:
        print(f"❌ Error: {e}")
    except Exception as e:
        print(f"❌ Error calling Modal function: {e}")
        raise


if __name__ == "__main__":
    main()
