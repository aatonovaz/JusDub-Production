import gradio as gr
import modal
import tempfile
import soundfile as sf
import io
import os
from pathlib import Path
from pydub import AudioSegment

# Connect to the Modal app
try:
    print("Connecting to deployed IndicF5 TTS app...")
    TTSClass = modal.Cls.from_name("indicf5-official", "IndicF5TTS")
    tts = TTSClass()
    print("Connected successfully.")
except Exception as e:
    print(f"Error connecting to Modal app: {e}")
    tts = None

def generate_speech(text, ref_audio, ref_text, cfg_strength, sway_sampling_coef, nfe_step):
    if tts is None:
        raise gr.Error("Could not connect to Modal app.")
    
    if not text:
        raise gr.Error("Please enter text to synthesize.")
    
    if not ref_audio:
        raise gr.Error("Please provide reference audio.")
        
    if not ref_text:
        raise gr.Error("Please provide reference text.")

    print(f"Synthesizing text: {text}")
    print(f"Reference text: {ref_text}")
    print(f"Params: cfg={cfg_strength}, sway={sway_sampling_coef}, nfe={nfe_step}")
    
    # Gradio passes audio as a tuple (sample_rate, numpy array) or filepath depending on type.
    # If type="filepath", it passes a string path.
    
    # Read reference audio and convert to WAV format
    # Gradio may save audio as .webm, .ogg, .mp4, etc. which soundfile on the
    # Modal server can't parse from raw BytesIO without a file extension hint.
    # Converting to WAV here ensures the server always receives a recognized format.
    try:
        ref_audio_path = Path(ref_audio)
        print(f"Reference audio path: {ref_audio_path} (suffix: {ref_audio_path.suffix})")
        
        # Use pydub to convert any format to WAV (requires ffmpeg)
        audio_segment = AudioSegment.from_file(str(ref_audio_path))
        wav_buffer = io.BytesIO()
        audio_segment.export(wav_buffer, format="wav")
        ref_audio_bytes = wav_buffer.getvalue()
        print(f"Converted to WAV: {len(ref_audio_bytes)} bytes")
    except Exception as e:
        raise gr.Error(f"Error reading/converting reference audio: {e}")

    try:
        # Call the normal synthesize_speech method (duration matched)
        # using .remote() as shown in simple-test.py
        output_audio_bytes = tts.synthesize_speech.remote(
            text, 
            ref_audio_bytes, 
            ref_text,
            cfg_strength=float(cfg_strength),
            sway_sampling_coef=float(sway_sampling_coef),
            nfe_step=int(nfe_step)
        )
        
        # Save to a temporary file to return to Gradio
        # Using a fixed name to avoid clutter or tempfile
        output_path = "output_generated.wav"
        with open(output_path, "wb") as f:
            f.write(output_audio_bytes)
            
        return output_path
        
    except Exception as e:
        raise gr.Error(f"Synthesis failed: {e}")

# Define the Gradio interface
with gr.Blocks(title="IndicF5 TTS Generator") as demo:
    gr.Markdown("# IndicF5 TTS Generator (Modal Integration)")
    gr.Markdown("Uses the deployed IndicF5-TTS Modal app with duration matching.")
    
    with gr.Row():
        with gr.Column():
            text_input = gr.Textbox(
                label="Text to Synthesize", 
                placeholder="Enter the text you want to generate...",
                lines=3
            )
            
            ref_audio_input = gr.Audio(
                label="Reference Audio",
                type="filepath" # Send filepath to function
            )
            
            ref_text_input = gr.Textbox(
                label="Reference Audio Text",
                placeholder="Enter the text corresponding to the reference audio...",
                lines=2
            )
            
            with gr.Accordion("Advanced Settings", open=True):
                cfg_slider = gr.Number(
                    label="CFG Strength (Emotion)",
                    value=5.0,
                    info="Higher = More emotion/style. No upper limit (try 50+!)."
                )
                sway_slider = gr.Number(
                    label="Sway Sampling Coef",
                    value=-1.0,
                    info="-1.0 = Standard. 0.0 or positive = Experimental."
                )
                nfe_slider = gr.Number(
                    label="NFE Steps (Quality)",
                    value=128,
                    precision=0, # Force integer
                    info="Higher = Better quality (slower). Standard=32. No upper limit."
                )
            
            generate_btn = gr.Button("Generate Speech", variant="primary")
            
        with gr.Column():
            audio_output = gr.Audio(label="Generated Audio")
            
    generate_btn.click(
        fn=generate_speech,
        inputs=[text_input, ref_audio_input, ref_text_input, cfg_slider, sway_slider, nfe_slider],
        outputs=audio_output
    )

if __name__ == "__main__":
    demo.launch()
