import gradio as gr
import modal
import re
from pathlib import Path
import tempfile
import os

# ==============================================================================
# Language Configuration
# ==============================================================================
LANGUAGE_MAP = {
    "assamese": "asm", "bengali": "ben", "gujarati": "guj", "hindi": "hin",
    "kannada": "kan", "malayalam": "mal", "marathi": "mar", "odia": "ori",
    "oriya": "ori", "punjabi": "pan", "tamil": "tam", "telugu": "tel",
    "english": "eng", "urdu": "urd", "spanish": "spa", "french": "fra",
    "german": "deu", "japanese": "jpn", "korean": "kor", "chinese": "cmn",
    "arabic": "ara", "russian": "rus", "portuguese": "por",
}
LANGUAGE_CHOICES = sorted(list(LANGUAGE_MAP.keys()))

# ==============================================================================
# Helper Functions
# ==============================================================================
def parse_srt(srt_path):
    """
    Parses an SRT file and extracts the text content.
    Returns a list of strings, where each string is the text of a subtitle block.
    """
    try:
        with open(srt_path, "r", encoding="utf-8") as f:
            content = f.read()
    except UnicodeDecodeError:
        with open(srt_path, "r", encoding="utf-8-sig") as f:
            content = f.read()

    # Regex to find SRT blocks
    # Logic:
    # 1. Block number
    # 2. Timestamp -> Timestamp
    # 3. Text (can be multiple lines)
    # 4. Blank line
    
    # Normalize line endings
    content = content.replace("\r\n", "\n").replace("\r", "\n")
    
    # Split by double newlines to roughly separate blocks
    blocks = re.split(r'\n\n+', content.strip())
    
    transcript = []
    
    for block in blocks:
        lines = block.strip().split('\n')
        # Filter out lines that are just numbers (indices) or timestamps
        text_lines = []
        for line in lines:
            line = line.strip()
            # Skip empty lines
            if not line:
                continue
            # Skip numeric index (e.g., "1")
            if line.isdigit():
                continue
            # Skip timestamp line (e.g., "00:00:00,000 --> 00:00:00,000")
            if '-->' in line:
                continue
                
            text_lines.append(line)
        
        if text_lines:
            # Join multi-line text in a single block with space or newline
            # Typically for realignment, we treat the block as one unit
            transcript.append(" ".join(text_lines))
            
    return transcript

def align_subtitles(audio_path, srt_file, language):
    """
    Main handler for the Gradio interface.
    """
    if not audio_path:
        return "Please upload an audio file.", None
    if not srt_file:
        return "Please upload an SRT file.", None
        
    print(f"Processing audio: {audio_path}")
    print(f"Processing SRT: {srt_file.name}")
    print(f"Language: {language}")
    
    try:
        # 1. Parse SRT
        transcript = parse_srt(srt_file.name)
        if not transcript:
            return "Could not extract any text from the SRT file. Please check the format.", None
            
        print(f"Extracted {len(transcript)} lines from SRT.")
        
        # 2. Read Audio
        with open(audio_path, "rb") as f:
            audio_bytes = f.read()
            
        # 3. Call Modal Function
        print("Connecting to Modal...")
        AudioToSRT = modal.Cls.from_name("audio-to-srt", "AudioToSRT")
        generator = AudioToSRT()
        
        print("Sending request to Modal...")
        new_srt_content = generator.generate_srt.remote(
            audio_bytes=audio_bytes,
            transcript=transcript,
            language=language
        )
        
        # 4. Save Output
        output_path = Path("aligned_output.srt")
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(new_srt_content)
            
        return new_srt_content, str(output_path.absolute())
        
    except Exception as e:
        import traceback
        error_msg = f"An error occurred:\n{str(e)}\n\n{traceback.format_exc()}"
        print(error_msg)
        return error_msg, None

# ==============================================================================
# Gradio Interface
# ==============================================================================
with gr.Blocks(title="Modal Audio Timestamper") as demo:
    gr.Markdown(
        """
        # 🎙️ Modal Audio Timestamper (SRT Aligner)
        
        Upload your audio and an existing SRT file (with correct text but potentially wrong timestamps).
        The tool will use **Facebook MMS** (via Modal) to force-align the text to the audio and generate
        a new SRT file with precise, framewise timestamps.
        """
    )
    
    with gr.Row():
        with gr.Column():
            audio_input = gr.Audio(label="Input Audio", type="filepath")
            srt_input = gr.File(label="Input SRT (Text Source)", file_types=[".srt"])
            language_input = gr.Dropdown(
                choices=LANGUAGE_CHOICES,
                value="english",
                label="Audio Language"
            )
            process_btn = gr.Button("🚀 Align & Generate SRT", variant="primary")
            
        with gr.Column():
            output_text = gr.Textbox(label="Generated SRT Content", lines=20)
            output_file = gr.File(label="Download aligned_output.srt")
            
    process_btn.click(
        fn=align_subtitles,
        inputs=[audio_input, srt_input, language_input],
        outputs=[output_text, output_file]
    )

if __name__ == "__main__":
    demo.launch()
