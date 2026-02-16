
import sys
import os
from unittest.mock import MagicMock

# Add backend to path
backend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
sys.path.append(backend_path)

# Mock external dependencies
sys.modules["vertexai"] = MagicMock()
sys.modules["vertexai.generative_models"] = MagicMock()
sys.modules["modal"] = MagicMock()
sys.modules["fastapi"] = MagicMock()
sys.modules["numpy"] = MagicMock()
sys.modules["soundfile"] = MagicMock()
sys.modules["pydub"] = MagicMock()

# Mock internal app modules that might cause issues if not found or if they have their own dependencies
# We want to import processor.py real logic, but mock its imports
sys.modules["app.config"] = MagicMock()
sys.modules["app.models"] = MagicMock()
sys.modules["app.system_prompt"] = MagicMock()
sys.modules["app.services"] = MagicMock()
sys.modules["app.services.supabase_client"] = MagicMock()

# Configure mocks
sys.modules["app.config"].settings = MagicMock()
sys.modules["app.config"].settings.upload_dir = "uploads"
sys.modules["app.config"].settings.output_dir = "outputs"
sys.modules["app.config"].settings.tts_max_workers = 1
sys.modules["app.config"].settings.tts_batch_size = 1

# Setup Pydub mock
from pydub import AudioSegment

class MockAudioSegment:
    def __init__(self, name="MOCK", duration_ms=1000):
        self.name = name
        self.duration_ms = duration_ms
        self.frame_rate = 44100
        self.channels = 2
        self.max = 100
        self.max_possible_amplitude = 32768
    
    def __len__(self):
        return self.duration_ms
    
    def __getitem__(self, item):
        start = item.start if item.start is not None else 0
        end = item.stop if item.stop is not None else self.duration_ms
        return MockAudioSegment(f"{self.name}[{start}:{end}]", duration_ms=end-start)
    
    def __add__(self, other):
        return MockAudioSegment(f"({self.name}+{other.name})", duration_ms=self.duration_ms + len(other))
    
    def append(self, other, crossfade=0):
        return MockAudioSegment(f"({self.name}+{other.name})", duration_ms=self.duration_ms + len(other) - crossfade)
    
    def overlay(self, other, position=0):
        return MockAudioSegment(f"({self.name}||{other.name})", duration_ms=max(self.duration_ms, position + len(other)))
    
    def set_frame_rate(self, rate): return self
    def set_channels(self, channels): return self
    def set_sample_width(self, width): return self
    def fade_in(self, duration): return self
    def fade_out(self, duration): return self
    def _spawn(self, data, overrides={}): return self
    
    def export(self, path, format=None, parameters=None):
        print(f"EXPORTED to {path}: {self.name}")

    @classmethod
    def from_wav(cls, path):
        if "original" in path:
            return cls("ORIGINAL", 60000) # 1 min
        elif "bgm" in path:
            return cls("BGM", 60000)
        elif "tts" in path:
            return cls(f"TTS({os.path.basename(path)})", 2000)
        return cls(f"FILE({path})")
    
    @classmethod
    def silent(cls, duration=0, frame_rate=44100):
        return cls("SILENCE", duration)
    
    @classmethod
    def empty(cls):
        return cls("EMPTY", 0)

# Apply mock to the already mocked pydub module
sys.modules["pydub"].AudioSegment = MockAudioSegment

# Now import processor
try:
    from app.processor import DubbingProcessor
    print("Successfully imported DubbingProcessor")
except ImportError as e:
    print(f"Failed to import: {e}")
    sys.exit(1)

def test_reproduction():
    print("Running reproduction test...")
    processor = DubbingProcessor()
    
    # Setup inputs
    original_path = "original.wav"
    bgm_path = "bgm.wav"
    
    # Create dummy TTS files so existence checks pass
    with open("tts1.wav", "w") as f: f.write("dummy")
    with open("tts2.wav", "w") as f: f.write("dummy")
    
    # Timeline with gaps
    # 0-500ms: Gap
    # 500-1500ms: Speech (TTS1)
    # 1500-3000ms: Gap
    # 3000-4000ms: Speech (TTS2)
    
    new_timeline = [
        {"new_start": 0.5, "new_end": 1.5, "old_start": 0.5, "old_end": 1.5, "tts_audio_path": "tts1.wav"},
        {"new_start": 3.0, "new_end": 4.0, "old_start": 3.0, "old_end": 4.0, "tts_audio_path": "tts2.wav"}
    ]
    
    # We need tts_segments list as well for fallback logic, but it's used for gap calculation logic
    # Actually _assemble_hybrid_timewarped uses new_timeline for positioning and original audio for gaps
    
    try:
        # Patch os.path.exists to always return True for our fake files
        with os.path.exists as original_exists: # This syntax is wrong for patching invalid function
             pass
    except:
        pass

    # Use patch context managers for file ops
    with patch("os.path.exists", return_value=True), \
         patch("app.processor.logger") as mock_logger:
        
        processor._assemble_hybrid_timewarped(original_path, bgm_path, [], new_timeline)
        
        # Check logs/output to see if ORIGINAL was used for gaps
        # The MockAudioSegment print output will show us the composition
        # expected: (EMPTY + ORIGINAL[0:500] + (BGM...||TTS...) + ORIGINAL[1500:3000] ...)

if __name__ == "__main__":
    test_reproduction()
