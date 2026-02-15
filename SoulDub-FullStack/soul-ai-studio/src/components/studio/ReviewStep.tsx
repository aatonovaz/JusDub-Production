import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Edit3, Save, RotateCcw, CheckCircle, Clock, Hash, Play, Volume2, Loader2, RefreshCw, AlertCircle } from "lucide-react";
import { api } from "@/services/api";

interface Segment {
  chunk_id: number;
  start_time: number;
  end_time: number;
  original_text: string;
  translated_text: string;
  edited?: boolean;
}

interface TranslationData {
  metadata: {
    target_language: string;
    dialect: string;
    total_segments: number;
  };
  segments: Segment[];
}

interface Props {
  onApprove: (segments: Segment[]) => Promise<void>;
  onBack: () => void;
  language: string;
  dialect: string;
  initialSegments?: Segment[];
  jobId: string;
}

const ReviewStep = ({ onApprove, onBack, language, dialect, initialSegments, jobId }: Props) => {
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [saving, setSaving] = useState(false);
  const [originalSegments, setOriginalSegments] = useState<Segment[]>([]);

  useEffect(() => {
    if (initialSegments) {
      setSegments(initialSegments);
      setOriginalSegments(initialSegments);
      setLoading(false);
    } else if (jobId) {
      loadTranslation();
    }
  }, [jobId, initialSegments]);

  const loadTranslation = async () => {
    setLoading(true);
    let retries = 3;
    while (retries > 0) {
      try {
        const data = await api.getTranslation(jobId);
        setSegments(data.segments);
        setOriginalSegments(data.segments);
        setError(null);
        setLoading(false);
        return;
      } catch (err: any) {
        retries--;
        if (retries > 0) {
          // Wait before retrying (translation may not be ready yet)
          await new Promise(r => setTimeout(r, 2000));
        } else {
          setError(err.message || "Failed to load translation");
          setLoading(false);
        }
      }
    }
  };

  const startEdit = (seg: Segment) => {
    setEditingId(seg.chunk_id);
    setEditText(seg.translated_text);
  };

  const saveEdit = (chunkId: number) => {
    setSegments(segments.map(s =>
      s.chunk_id === chunkId ? { ...s, translated_text: editText, edited: true } : s
    ));
    setEditingId(null);
  };

  const resetAll = () => {
    setSegments(originalSegments);
    setEditingId(null);
  };

  const handleApprove = async () => {
    try {
      setSaving(true);
      // Pass segments to Studio.tsx which handles backend communication
      await onApprove(segments);
    } catch (err: any) {
      setError(err.message || "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Loading translation...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <AlertCircle className="w-12 h-12 text-destructive mb-4" />
        <h3 className="text-lg font-bold text-destructive mb-2">Error Loading Translation</h3>
        <p className="text-muted-foreground mb-4">{error}</p>
        <button onClick={loadTranslation} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">
          Retry
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-5xl mx-auto"
    >
      <div className="text-center mb-6">
        <h2 className="font-display text-3xl font-bold mb-2">Review & Edit Translation</h2>
        <p className="text-muted-foreground text-sm">Perfect every segment before final generation</p>
      </div>

      {/* Metadata bar */}
      <div className="flex flex-wrap gap-4 mb-6 justify-center">
        {[
          { icon: Globe2Icon, label: "Language", value: language },
          { icon: WandIcon, label: "Dialect", value: dialect },
          { icon: HashIcon, label: "Segments", value: segments.length.toString() },
        ].map((item, i) => (
          <div key={i} className="glass rounded-xl px-4 py-2 flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{item.label}:</span>
            <span className="font-medium text-primary">{item.value}</span>
          </div>
        ))}
      </div>

      {/* Segments List */}
      <div className="space-y-3 mb-6 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
        {segments.map((seg, i) => (
          <motion.div
            key={seg.chunk_id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`
              rounded-2xl glass border p-4 transition-all
              ${seg.edited ? 'border-accent/40 bg-accent/5' : 'border-border/30'}
            `}
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono glass px-2 py-1 rounded-lg text-primary">
                  <Hash className="w-3 h-3 inline" />{seg.chunk_id}
                </span>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {seg.start_time.toFixed(2)}s — {seg.end_time.toFixed(2)}s
                </span>
                {seg.edited && (
                  <span className="text-xs text-accent bg-accent/10 px-2 py-0.5 rounded-full">edited</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {editingId === seg.chunk_id ? (
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => saveEdit(seg.chunk_id)}
                    className="p-1.5 rounded-lg text-green-400 hover:bg-green-400/10"
                  >
                    <Save className="w-4 h-4" />
                  </motion.button>
                ) : (
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => startEdit(seg)}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    <Edit3 className="w-4 h-4" />
                  </motion.button>
                )}
              </div>
            </div>

            {/* Original */}
            <div className="mb-2">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Original</span>
              <p className="text-sm text-foreground/80">{seg.original_text}</p>
            </div>

            {/* Translated */}
            <div>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Translated</span>
              {editingId === seg.chunk_id ? (
                <div className="flex flex-col gap-2 mt-1">
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={2}
                    className="w-full p-2 rounded-xl glass border border-primary/30 bg-transparent text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                    autoFocus
                  />
                  <div className="flex justify-end">
                    <PlayButton jobId={jobId} segment={seg} text={editText} />
                  </div>
                </div>
              ) : (
                <div className="flex justify-between items-start gap-4 mt-1">
                  <p className="text-sm text-foreground font-medium flex-1 self-center">{seg.translated_text}</p>
                  <PlayButton jobId={jobId} segment={seg} text={seg.translated_text} />
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-4">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={resetAll}
          className="px-6 py-3.5 rounded-xl glass border border-border/50 text-muted-foreground hover:text-foreground transition-all font-medium flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" /> Reset Changes
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.02, y: -2 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleApprove}
          disabled={saving}
          className="flex-1 py-3.5 rounded-xl btn-gradient text-white font-semibold flex items-center justify-center gap-2 relative overflow-hidden group"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              <CheckCircle className="w-4 h-4" /> Approve & Continue
            </>
          )}
        </motion.button>
      </div>
    </motion.div>
  );
};

// --- PlayButton Component ---

interface PlayButtonProps {
  jobId: string;
  segment: Segment;
  text: string;
}

function PlayButton({ jobId, segment, text }: PlayButtonProps) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [lastGeneratedText, setLastGeneratedText] = useState<string | null>(null);

  useEffect(() => {
    if (lastGeneratedText && text !== lastGeneratedText) {
      if (audio) {
        audio.pause();
        audio.src = '';
        setAudio(null);
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
      }
      setPlaying(false);
      setLastGeneratedText(null);
    }
  }, [text, lastGeneratedText, audio, audioUrl]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (audio) {
        audio.pause();
        audio.src = '';
      }
    };
  }, []);

  const handlePlay = async (forceRegenerate = false) => {
    if (playing && audio) {
      audio.pause();
      audio.currentTime = 0;
      setPlaying(false);
      return;
    }

    if (audioUrl && !forceRegenerate) {
      const newAudio = new Audio(audioUrl);
      newAudio.onended = () => setPlaying(false);
      newAudio.onerror = (e) => {
        console.error("Audio playback error (cached)", e);
        setPlaying(false);
        setAudioUrl(null);
      };
      setAudio(newAudio);
      newAudio.play().catch(e => {
        console.error("Play failed", e);
        setPlaying(false);
      });
      setPlaying(true);
      return;
    }

    try {
      setLoading(true);
      const blob = await api.previewTTS(
        jobId,
        segment.chunk_id,
        text,
        'spk_0', // Default single speaker for now
        forceRegenerate
      );

      const url = URL.createObjectURL(blob);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(url);
      setLastGeneratedText(text);

      const newAudio = new Audio(url);
      newAudio.onended = () => setPlaying(false);
      newAudio.onerror = (e) => {
        console.error("Audio playback error (new)", e);
        setPlaying(false);
        setLoading(false);
        alert("Failed to play generated audio");
      };

      setAudio(newAudio);
      newAudio.play().catch(e => {
        console.error("Play failed", e);
        setPlaying(false);
        alert("Playback failed: " + (e as Error).message);
      });
      setPlaying(true);
    } catch (err) {
      console.error("TTS Preview failed:", err);
      alert("Failed to generate TTS preview");
    } finally {
      setLoading(false);
    }
  };

  if (!audioUrl && !loading) {
    return (
      <button
        onClick={() => handlePlay(false)}
        className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 text-primary hover:bg-primary/30 rounded-lg text-xs font-medium transition-colors"
      >
        <Play className="w-3 h-3" />
        Generate Speech
      </button>
    );
  }

  if (loading) {
    return (
      <button disabled className="flex items-center gap-2 px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs font-medium cursor-not-allowed">
        <Loader2 className="w-3 h-3 animate-spin" />
        Generating...
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => handlePlay(false)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${playing
          ? 'bg-amber-500/20 text-amber-500 hover:bg-amber-500/30'
          : 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
          }`}
      >
        {playing ? (
          <>
            <div className="w-3 h-3 bg-current rounded-sm animate-pulse" />
            Stop
          </>
        ) : (
          <>
            <Play className="w-3 h-3" />
            Play Audio
          </>
        )}
      </button>

      <button
        onClick={() => handlePlay(true)}
        className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 text-muted-foreground hover:bg-muted/80 hover:text-foreground rounded-lg text-xs font-medium transition-colors"
        title="Regenerate TTS"
      >
        <RefreshCw className="w-3 h-3" />
        Regenerate
      </button>
    </div>
  );
}

// Inline mini icon components for metadata bar
const Globe2Icon = () => <span>🌐</span>;
const WandIcon = () => <span>✨</span>;
const HashIcon = () => <span>#</span>;

export default ReviewStep;
