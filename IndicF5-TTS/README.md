# IndicF5-TTS Modal Deployment - Developer Documentation

This repository contains the deployment code for the **IndicF5-TTS Engine**, a high-fidelity, multilingual text-to-speech system optimized for **dubbing and lip-sync applications**. It leverages the F5-TTS architecture with flow matching and runs on **Modal** for serverless GPU inference.

## 🚀 Key Features

- **Duration-Aware Synthesis**: Uses a **Double Inference Strategy** to match the target speech duration to the source reference audio, critical for dubbing.
- **Strict Speed Control**: Automatically adjusts speech rate but clamps it between **0.85x and 1.15x** to prevent unnatural artifacts.
- **Smart Silence Handling**: features an energy-based silence trimmer that removes trailing silence while preserving speech onsets.
- **High-Quality Inference**: Configured with high NFE steps (128) and strong CFG guidance (5.0) for emotional expressiveness.
- **Model Caching**: Uses Modal Volumes to cache the 10GB+ model weights, ensuring fast cold starts.
- **Gradio Interface**: Includes a user-friendly frontend for testing and generation.

---

## 📂 Project Structure

- **`IndicF5-TTS.py`**: The core backend application deployed on Modal.
    - Defines the `IndicF5TTS` class and the `synthesize_speech` Modal method.
    - Handles model loading, inference logic, duration matching, and audio processing.
- **`gradio_app.py`**: The frontend client.
    - Connects to the deployed Modal app.
    - Provides a UI for text input, reference audio upload, and advanced parameter tuning.
- **`simple-test.py`**: A minimal script for testing the deployment programmatically.

---

## 🛠️ Setup & Prerequisites

1.  **Modal Account**: Ensure you have a Modal account and the CLI installed (`pip install modal`).
2.  **Hugging Face Token**: The app requires a secret named `huggingface-secret` in your Modal dashboard containing your `HF_TOKEN`.
3.  **Python Environment**: Python 3.10+ recommended.

### Install Dependencies

```bash
pip install modal gradio soundfile pydub numpy
```

*Note: The backend dependencies are managed automatically by the Modal image definition in `IndicF5-TTS.py`.*

---

## ☁️ Deployment

To deploy the backend to Modal:

```bash
modal deploy IndicF5-TTS.py
```

This will:
1.  Build the container image (installing PyTorch, IndicF5, etc.).
2.  Create/Update the `indicf5-official` app on Modal.
3.  Expose the `IndicF5TTS` class and its methods.

**Model Weights**: The first run will download the model weights to the `indicf5-official-cache` volume. Subsequent runs will be much faster.

---

## 🖥️ Running the Client

To start the Gradio interface locally:

```bash
python gradio_app.py
```

Open the provided local URL (usually `http://127.0.0.1:7860`) in your browser.

---

## 🧩 Architecture Details

### The `synthesize_speech` Pipeline

The core logic in `IndicF5-TTS.py` follows these steps:

1.  **Input Validation**: Checks reference audio and text.
2.  **Duration Probing (Pass 1)**: Runs inference at 1.0x speed to determine the "natural" duration of the generated speech.
3.  **Speed Calculation**: Compares "natural" duration with reference audio duration.
    -   Calculates a `speed_ratio`.
    -   **Clamping**: Restricts the ratio to `[0.85, 1.15]`.
4.  **Target Inference (Pass 2)**: Re-runs inference with the calculated `speed` and `fix_duration` parameters to align the output with the reference.
5.  **Post-Processing**:
    -   **Shift-Left**: Detects and removes leading silence to ensure immediate speech onset.
    -   **Normalization**: Converts audio to float32 range [-1, 1].
    -   **Trailing Silence Trim**: Removes excess silence at the end using an energy threshold/RMS check.

### Advanced Parameters

The engine exposes several advanced parameters for fine-tuning:

| Parameter | Default | Description |
| :--- | :--- | :--- |
| **Simple / Advanced Mode** | - | Handled by Gradio UI toggle. |
| **CFG Strength** | `5.0` | **Classifier-Free Guidance**. Higher values (e.g., 5.0 - 10.0) force the model to adhere more strictly to the reference audio's style and emotion. |
| **Sway Sampling Coef** | `-1.0` | Controls flow matching trajectory. `-1.0` is standard for F5-TTS. Adjusting this is experimental. |
| **NFE Steps** | `128` | **Number of Function Evaluations**. Higher steps (e.g., 64, 128) result in better audio quality but slower generation. 32 is standard/fast. |

---

## 🐛 Troubleshooting

-   **"Model not found"**: Ensure the `huggingface-secret` is set in Modal.
-   **Audio Format Errors**: The Gradio app automatically converts inputs to WAV before sending to Modal. If using the API directly, ensure you send valid WAV bytes.
-   **Cold Start Latency**: The first request after a period of inactivity may take longer (~1-2 mins) as the container boots and loads the model into GPU memory. Subsequent requests are fast.

---

## 📜 API Reference

### `IndicF5TTS.synthesize_speech`

```python
def synthesize_speech(
    self,
    text: str,                 # Target text to synthesize
    ref_audio_bytes: bytes,    # Reference audio for voice cloning/style transfer
    ref_text: str,             # Transcript of the reference audio
    cfg_strength: float = 5.0, # Emotion/Style guidance
    sway_sampling_coef: float = -1.0, # Sampling strategy
    nfe_step: int = 128,       # Quality/Steps
) -> bytes:                    # Returns WAV audio bytes
```
