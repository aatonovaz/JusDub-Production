
import os
import sys
import logging
from unittest.mock import MagicMock

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Mock AudioSegment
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
        return MockAudioSegment(f"({self.name} + {other.name})", duration_ms=self.duration_ms + len(other))
    
    def append(self, other, crossfade=0):
        # Indicate append in name
        return MockAudioSegment(f"({self.name} -> {other.name})", duration_ms=self.duration_ms + len(other) - crossfade)

    def overlay(self, other, position=0):
        return MockAudioSegment(f"({self.name} || {other.name})", duration_ms=max(self.duration_ms, position + len(other)))
    
    def set_frame_rate(self, rate): return self
    def set_channels(self, channels): return self
    def set_sample_width(self, width): return self
    def fade_in(self, duration): return self
    def fade_out(self, duration): return self
    def _spawn(self, data, overrides={}): return self
    
    def export(self, path, format=None, parameters=None):
        print(f"EXPORTED FINAL AUDIO: {self.name}")

    @classmethod
    def from_wav(cls, path):
        if "original" in path:
            return cls("ORIGINAL", 60000)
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

AudioSegment = MockAudioSegment

# Copied method from processor.py (with minimal necessary adjustments)
def assemble_hybrid_timewarped(original_audio_path, bgm_path, tts_segments, new_timeline):
    try:
        original = AudioSegment.from_wav(original_audio_path)
        
        # Load or create BGM
        if bgm_path and os.path.exists(bgm_path):
            bgm = AudioSegment.from_wav(bgm_path)
            # bgm = bgm - 6  # Reduce by 6dB (ignored in mock)
        else:
            bgm = AudioSegment.silent(duration=len(original), frame_rate=original.frame_rate)
        
        # Sort timeline by new_start
        sorted_timeline = sorted(new_timeline, key=lambda x: x["new_start"])
        
        # Also sort original tts_segments for gap audio extraction (unused variable in original code essentially)
        sorted_orig_segs = sorted(tts_segments, key=lambda x: x["start_time"])
        
        final = AudioSegment.empty()
        current_new_pos_ms = 0
        current_orig_pos_ms = 0  # Tracks position in the ORIGINAL audio for gaps
        
        for i, entry in enumerate(sorted_timeline):
            new_start_ms = int(entry["new_start"] * 1000)
            new_end_ms = int(entry["new_end"] * 1000)
            old_start_ms = int(entry["old_start"] * 1000)
            old_end_ms = int(entry["old_end"] * 1000)
            tts_path = entry.get("tts_audio_path")
            
            # 1. Add ORIGINAL audio for gap before this segment
            if new_start_ms > current_new_pos_ms:
                # Gap in new timeline corresponds to same gap in original
                gap_duration_ms = new_start_ms - current_new_pos_ms
                # gap_original = original[current_orig_pos_ms:current_orig_pos_ms + gap_duration_ms] << OLD CAUSE OF BUG
                
                # FIXED: use BGM
                gap_original = bgm[current_orig_pos_ms:current_orig_pos_ms + gap_duration_ms]
                
                # Pad if gap_original is shorter
                if len(gap_original) < gap_duration_ms:
                    gap_original = gap_original + AudioSegment.silent(
                        duration=gap_duration_ms - len(gap_original),
                        frame_rate=original.frame_rate
                    )
                
                if len(final) > 0:
                     final = final.append(gap_original, crossfade=50)
                else:
                     final = final + gap_original
                
                logger.debug(f"Added original audio gap: {current_new_pos_ms}ms - {new_start_ms}ms")
            
            # 2. Add TTS audio at full natural duration for speech segment
            if tts_path and os.path.exists(tts_path):
                tts_audio = AudioSegment.from_wav(tts_path)
                
                segment_duration_ms = new_end_ms - new_start_ms
                
                # Get BGM slice from original position, time-stretch to match TTS duration
                bgm_slice = bgm[old_start_ms:old_end_ms]
                
                # ... (omitting complex stretch logic for mock speed) ...
                
                # Mix TTS with BGM
                mixed = bgm_slice.overlay(tts_audio)
                if len(final) > 0:
                     final = final.append(mixed, crossfade=50)
                else:
                     final = final + mixed
            
            current_new_pos_ms = new_end_ms
            current_orig_pos_ms = old_end_ms
            
        # 3. Add remaining audio after last segment
        if current_orig_pos_ms < len(original):
            remaining_duration_ms = len(original) - current_orig_pos_ms
            if bgm_path and os.path.exists(bgm_path):
                # Use BGM-only audio for the tail (no original voice)
                bgm_tail = bgm[current_orig_pos_ms:]
                if len(final) > 0:
                     final = final.append(bgm_tail, crossfade=50)
                else:
                     final = final + bgm_tail
            else:
                 pass # simplified
            
        final.export("final.wav", format="wav")
        return final
        
    except Exception as e:
        logger.error(f"Hybrid audio assembly error: {e}", exc_info=True)
        raise

def test_logic():
    # Setup inputs
    original_path = "original.wav"
    bgm_path = "bgm.wav"
    
    # Create dummy files
    if not os.path.exists("tts1.wav"): open("tts1.wav", "w").close()
    if not os.path.exists("tts2.wav"): open("tts2.wav", "w").close()
    if not os.path.exists(original_path): open(original_path, "w").close()
    if not os.path.exists(bgm_path): open(bgm_path, "w").close()
    
    new_timeline = [
        {"new_start": 2.0, "new_end": 4.0, "old_start": 2.0, "old_end": 4.0, "tts_audio_path": "tts1.wav"},
    ]
    
    print("\n--- Running Assembly Logic ---")
    final = assemble_hybrid_timewarped(original_path, bgm_path, [], new_timeline)
    print("\n--- Composition Result ---")
    print(final.name)
    
    # Verification
    # We expect to see BGM[...] in the gap (0-2s)
    if "BGM[0:2000]" in final.name:
        print("\n[SUCCESS] Logic uses BGM audio for gaps.")
    elif "ORIGINAL[0:2000]" in final.name:
        print("\n[FAIL] Logic still uses ORIGINAL audio for gaps.")
    else:
        print("\n[?] Unexpected output found.")

if __name__ == "__main__":
    test_logic()
