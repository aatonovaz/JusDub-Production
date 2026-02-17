import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal, Loader2, Coffee, AlertTriangle, ArrowLeft } from "lucide-react";
import { api } from "@/services/api";

interface Props {
  onComplete: () => void;
  onRetry?: () => void;
  projectId?: string;
  uploadProgress?: number;
  error?: string | null;
}

const funMessages = [
  "🧠 Teaching our AI to pronounce 'Thiruvananthapuram' correctly...",
  "⚡ Spinning up GPUs that cost more than your rent...",
  "🎙️ Cloning voices... ethically, we promise.",
  "🔬 Running 47 neural networks. Your laptop could never.",
  "🎭 Training speech models on 10,000 hours of data... yours is next.",
  "🧪 Converting phonemes to mel-spectrograms. Yes, that's a real thing.",
  "🌍 Translating context, not just words. Google Translate is shaking.",
  "🎵 Separating vocals from BGM with surgical precision...",
  "⏱️ This would take a human translator 3 days. We do it in minutes.",
  "🤖 Our model has 1.5B parameters. It's basically overqualified for this.",
  "🎬 Aligning lip movements frame by frame. 30fps of pure dedication.",
  "🔊 Generating speech that doesn't sound like a GPS from 2005...",
  "📊 Processing audio at 24kHz. Your ears can't even tell the difference.",
  "🧬 Matching vocal timbre, pitch, and emotion. No pressure.",
  "💡 Fun fact: This pipeline has more stages than a rocket launch.",
  "🎤 Voice cloning accuracy: 95%. That last 5% is called 'personality'.",
  "🔥 Our TTS model generates audio 100x faster than real-time. You're welcome.",
  "🎯 Syncing lips to audio with <2px error. Perfectionism has a cost.",
  "☕ If you're bored, imagine explaining this tech stack at a dinner party.",
  "🛸 Running inference on Modal's cloud GPUs. Somewhere, a data center is warming up.",
];

const ProcessingStep = ({ onComplete, projectId, uploadProgress = 0, error, onRetry }: Props) => {
  const [logs, setLogs] = useState<{ msg: string; type: string }[]>(
    // If we already have a projectId (HITL resume), show immediate feedback
    projectId ? [{ msg: "> Resuming processing pipeline...", type: 'info' }] : []
  );
  const [progress, setProgress] = useState(projectId ? 10 : 0);
  const [done, setDone] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [funMsgIndex, setFunMsgIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const mountTimeRef = useRef<number>(Date.now());

  // Rotate fun messages every 4 seconds
  useEffect(() => {
    if (done || error) return;
    const interval = setInterval(() => {
      setFunMsgIndex(prev => (prev + 1) % funMessages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [done, error]);

  // Handle Upload Progress & Errors
  useEffect(() => {
    if (error) {
      setLogs(prev => [...prev, { msg: `🚨 Upload Error: ${error}`, type: 'error' }]);
      return;
    }

    if (!projectId) {
      // We are uploading
      setProgress(uploadProgress);

      if (uploadProgress === 0) {
        if (logs.length === 0) setLogs([{ msg: "> Starting secure upload...", type: 'info' }]);
      } else if (uploadProgress < 100) {
        // Throttle logs to avoid spam
        const lastMsg = logs[logs.length - 1]?.msg;
        if (lastMsg !== "> Uploading video content...") {
          setLogs(prev => [...prev, { msg: "> Uploading video content...", type: 'info' }]);
        }
      } else if (uploadProgress === 100) {
        const lastMsg = logs[logs.length - 1]?.msg;
        if (lastMsg !== "> Upload completed. Waiting for server...") {
          setLogs(prev => [...prev, { msg: "> Upload completed. Waiting for server...", type: 'success' }]);
        }
      }
    }
  }, [uploadProgress, projectId, error]);

  useEffect(() => {
    if (!projectId || error) return;

    const pollStatus = async () => {
      try {
        const status = await api.getJobStatus(projectId);

        // Update progress — ensure it never goes backwards
        const backendProgress = Math.round(status.progress * 100);
        setProgress(prev => Math.max(prev, backendProgress));

        // Add log if message changed or it's new
        setLogs(prev => {
          const lastLog = prev[prev.length - 1];
          if (!lastLog || lastLog.msg !== `> ${status.message}`) {
            return [...prev, { msg: `> ${status.message}`, type: 'info' }];
          }
          return prev;
        });

        if (status.status === 'completed' || status.status === 'downloaded') {
          setProgress(100);
          setLogs(prev => [...prev, { msg: "✅ Processing complete!", type: 'success' }]);

          // Store video URL for inline display
          if (status.video_url) {
            setVideoUrl(status.video_url);
          }

          // Ensure minimum 3s on screen so user sees progress, not a flash
          const elapsed = Date.now() - mountTimeRef.current;
          const minDisplayTime = 3000;
          const waitTime = Math.max(0, minDisplayTime - elapsed);

          if (pollingRef.current) clearTimeout(pollingRef.current);
          setTimeout(() => {
            setDone(true);
            // Give user 2s to see the 100% state before transitioning
            setTimeout(onComplete, 2000);
          }, waitTime);
        } else if (status.status === 'failed') {
          setLogs(prev => [...prev, { msg: `❌ Job Failed: ${status.error || 'Unknown error'}`, type: 'error' }]);
          if (pollingRef.current) clearTimeout(pollingRef.current);
        } else if (status.status === 'awaiting_review') {
          // If HITL, we might consider it 'done' for this step to move to review
          setDone(true);
          if (pollingRef.current) clearTimeout(pollingRef.current);

          const elapsed = Date.now() - mountTimeRef.current;
          const waitTime = Math.max(0, 2000 - elapsed);
          setTimeout(onComplete, waitTime);
        } else {
          pollingRef.current = setTimeout(pollStatus, 2000);
        }
      } catch (err) {
        console.error("Polling error:", err);
        setLogs(prev => [...prev, { msg: "⚠️ Connection issue... retrying", type: 'warning' }]);
        pollingRef.current = setTimeout(pollStatus, 5000);
      }
    };

    pollStatus();

    return () => {
      if (pollingRef.current) clearTimeout(pollingRef.current);
    };
  }, [projectId, onComplete, error]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-3xl mx-auto"
    >
      <div className="text-center mb-6">
        <h2 className="font-display text-3xl font-bold mb-2 flex items-center justify-center gap-3">
          <Terminal className="w-7 h-7 text-primary" />
          Processing Pipeline
        </h2>
        <p className="text-muted-foreground text-sm">Your video is being transformed by our neural engine</p>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs text-muted-foreground mb-2">
          <span>{projectId ? "Processing" : "Uploading"}</span>
          <span className={error ? "text-destructive" : ""}>{Math.round(progress)}%</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${error ? "bg-destructive" : "bg-gradient-to-r from-primary via-accent to-primary"}`}
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      {/* Fun rotating message (Hidden on Error) */}
      {!done && !error && (
        <div className="mb-4 rounded-xl glass border border-primary/20 px-4 py-3 flex items-center gap-3 overflow-hidden">
          <Coffee className="w-4 h-4 text-primary flex-shrink-0" />
          <AnimatePresence mode="wait">
            <motion.p
              key={funMsgIndex}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="text-sm text-muted-foreground italic"
            >
              {funMessages[funMsgIndex]}
            </motion.p>
          </AnimatePresence>
        </div>
      )}

      {/* Error Message Action */}
      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-4 p-4 rounded-xl bg-destructive/10 border border-destructive/30 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            <div>
              <p className="font-medium text-destructive">Upload Failed</p>
              <p className="text-xs text-destructive/80">{error}</p>
            </div>
          </div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="px-4 py-2 rounded-lg bg-background/50 hover:bg-background/80 text-sm font-medium transition-colors border border-border/50 flex items-center gap-2"
            >
              <ArrowLeft className="w-3 h-3" /> Go Back
            </button>
          )}
        </motion.div>
      )}

      {/* Terminal */}
      <div className="rounded-2xl glass border border-border/30 overflow-hidden">
        {/* Terminal header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/30 bg-[hsl(var(--glass-bg)/0.8)]">
          <div className="w-3 h-3 rounded-full bg-destructive/60" />
          <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
          <div className="w-3 h-3 rounded-full bg-green-500/60" />
          <span className="ml-2 text-xs text-muted-foreground font-mono">jusdub-pipeline</span>
        </div>

        {/* Terminal body */}
        <div
          ref={containerRef}
          className="p-4 h-[350px] overflow-y-auto font-mono text-sm space-y-1 scroll-smooth"
          style={{ scrollbarWidth: 'thin' }}
        >
          {logs.length === 0 && (
            <div className="text-muted-foreground animate-pulse">Initializing connection...</div>
          )}
          {logs.map((log, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={`
                ${log.type === 'success' ? 'text-green-400' : ''}
                ${log.type === 'error' ? 'text-red-400' : ''}
                ${log.type === 'warning' ? 'text-yellow-400' : ''}
                ${log.type === 'info' ? 'text-muted-foreground' : ''}
              `}
            >
              {log.msg}
            </motion.div>
          ))}

          {/* Blinking cursor */}
          {!done && !error && (
            <motion.span
              animate={{ opacity: [1, 0, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="inline-block w-2 h-4 bg-primary ml-1"
            />
          )}
        </div>
      </div>

      {/* Inline video preview when done */}
      {done && videoUrl && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 rounded-2xl glass border border-green-500/30 overflow-hidden"
        >
          <div className="px-4 py-2 border-b border-border/30 bg-green-500/10 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs font-medium text-green-400">Your dubbed video is ready!</span>
          </div>
          <video
            src={videoUrl}
            controls
            autoPlay={false}
            className="w-full max-h-[300px] object-contain bg-black"
          />
        </motion.div>
      )}

      {/* Status */}
      <div className="mt-4 flex items-center justify-center gap-2 text-sm">
        {done ? (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="text-green-400 flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-green-400" />
            Pipeline complete — moving to next step...
          </motion.span>
        ) : error ? (
          <span className="text-destructive flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Process halted
          </span>
        ) : (
          <span className="text-muted-foreground flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            {projectId ? "Processing..." : "Uploading..."}
          </span>
        )}
      </div>
    </motion.div>
  );
};

export default ProcessingStep;

